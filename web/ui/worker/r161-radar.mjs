// R161 — rotas do radar de licitações (somente consulta ao PNCP; nada é cadastrado).
// Mesma porta das fases comerciais (a2RuntimeMode "F4": local de teste ou produção F3–F7 já
// habilitada); exige JWT do Access, sessão ativa e vínculo com a empresa (papel de leitura).
// A sessão da busca é do USUÁRIO na EMPRESA: outra pessoa ou outra empresa nunca a vê.
//  GET  /api/v1/companies/:c/radar/modalidades
//  POST /api/v1/companies/:c/radar/buscas                 (parâmetros) → busca inicial (20)
//  GET  /api/v1/companies/:c/radar/buscas/:id             → mesma sessão, mesma ordem
//  POST /api/v1/companies/:c/radar/buscas/:id/ampliar     {expectedVersion} → +10 (até 50)
//  GET  /api/v1/companies/:c/radar/contratacoes/:cnpj/:ano/:seq → ficha oficial (itens e documentos)
import {a2RuntimeMode} from "./a2-runtime-gate.mjs";
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {DomainError} from "../../src/r7/domain.mjs";
import {createPncpClient,createD1PncpCache,PncpError,validateRadarParams,radarParamsHash,initialRadarState,
 runRadarStep,RADAR_LIMITS,fetchContract,urlModalities,classifyDeadline} from "../../src/pncp/index.mjs";
const PATH=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/radar\/(modalidades|buscas|contratacoes)(?:\/([A-Za-z0-9_-]{16,64}|\d{14}))?(?:\/(ampliar|\d{4}))?(?:\/(\d{1,10}))?$/;
const HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"private, no-store, max-age=0",
 "x-content-type-options":"nosniff","x-frame-options":"DENY","referrer-policy":"no-referrer",
 "content-security-policy":"default-src 'none'; frame-ancestors 'none'","vary":"cf-access-jwt-assertion"};
const SESSION_TTL_MS=2*3600_000;
const json=(v,status=200,method="GET")=>new Response(method==="HEAD"?null:JSON.stringify(v),{status,headers:HEADERS});
// Lista de referência para quando o catálogo oficial não responde (IDs oficiais do PNCP).
export const MODALIDADES_REFERENCIA=Object.freeze([
 {id:6,nome:"Pregão - Eletrônico"},{id:8,nome:"Dispensa"},{id:4,nome:"Concorrência - Eletrônica"},
 {id:9,nome:"Inexigibilidade"},{id:7,nome:"Pregão - Presencial"},{id:5,nome:"Concorrência - Presencial"},
 {id:12,nome:"Credenciamento"},{id:1,nome:"Leilão - Eletrônico"},{id:3,nome:"Concurso"},{id:2,nome:"Diálogo Competitivo"},
 {id:13,nome:"Leilão - Presencial"},{id:11,nome:"Pré-qualificação"},{id:10,nome:"Manifestação de Interesse"}]);
function originCheck(request,env){
 const o=env?.APP_ORIGIN;
 if(typeof o!=="string"||!/^https:\/\/[a-zA-Z0-9.-]+(?::[0-9]{2,5})?$/.test(o))throw new SecurityError("app_origin_not_configured",503);
 if(request.headers.get("origin")!==o||new URL(request.url).origin!==o)throw new SecurityError("invalid_origin",403);
}
async function body(request){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")||""))
  throw new DomainError("json_content_type_required",415);
 const raw=await request.text();
 if(new TextEncoder().encode(raw).byteLength>8192)throw new DomainError("payload_too_large",413);
 try{return JSON.parse(raw);}catch{throw new DomainError("invalid_json",400);}
}
const ownerWhere="id=? AND empresa_id=? AND usuario_id=? AND expira_em>?";
async function loadSession(db,id,company,user,now){
 const r=await db.prepare("SELECT id,parametros_json,resultados_json,estado_json,cobertura_json,total_resultados,expansoes,versao,"+
  "criado_em,expira_em FROM busca_sessoes WHERE "+ownerWhere).bind(id,company,user,new Date(now).toISOString()).first();
 if(!r)throw new DomainError("radar_session_not_found",404);
 return r;
}
function view(row,{resultados,cobertura,podeAmpliar}){
 return {sessaoId:row.id,versao:row.versao,expiraEm:row.expira_em,parametros:JSON.parse(row.parametros_json),
  resultados,total:resultados.length,cobertura,podeAmpliar,expansoes:row.expansoes,limites:{inicial:RADAR_LIMITS.initial,
  passo:RADAR_LIMITS.expansionStep,maximo:RADAR_LIMITS.max,ampliacoes:RADAR_LIMITS.maxExpansions}};
}
function sizeOk(s,max){return new TextEncoder().encode(s).byteLength<=max;}
/** Encolhe a continuidade (pendentes) até caber no limite da coluna, sem perder resultados. */
function packState(st){
 let s=JSON.stringify(st);
 while(!sizeOk(s,290_000)&&st.pendentes.length){st.pendentes=st.pendentes.slice(0,Math.floor(st.pendentes.length/2));st.truncado=true;s=JSON.stringify(st);}
 return s;
}
export function createRadarHandler({fetchKeys,pncpFetch,now=()=>Date.now()}={}){
 return async function handle(request,env){
  const url=new URL(request.url),m=PATH.exec(url.pathname);
  if(!m)return null;
  const method=request.method.toUpperCase();
  const [,company,resource,a,b,c]=m;
  try{
   if(!a2RuntimeMode(request,env,"F4"))throw new SecurityError("radar_not_enabled",503);
   if(url.search)throw new DomainError("invalid_page");
   const isPost=method==="POST";
   const route=resource==="modalidades"&&!a&&method==="GET"?"mods":
    resource==="buscas"&&!a&&isPost?"create":resource==="buscas"&&a&&!b&&method==="GET"?"get":
    resource==="buscas"&&a&&b==="ampliar"&&!c&&isPost?"expand":
    resource==="contratacoes"&&/^\d{14}$/.test(a||"")&&/^\d{4}$/.test(b||"")&&c&&method==="GET"?"contract":null;
   if(!route)return json({error:"method_not_allowed"},405,method);
   if(isPost)originCheck(request,env);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   const actor=await requireCompanyRole(env.DB,principal,company,"read");
   const client=createPncpClient({fetchFn:pncpFetch||fetch,cache:createD1PncpCache(env.DB,{now}),now,
    limits:{callBudget:RADAR_LIMITS.callsPerRequest,maxConcurrency:2}});
   const t=now();
   if(route==="mods"){
    try{const r=await client.getJson({...urlModalities(),ttlMs:24*3600_000});
     const list=(Array.isArray(r.json)?r.json:[]).filter(x=>Number.isInteger(x?.id)&&typeof x?.nome==="string")
      .map(x=>({id:x.id,nome:x.nome.trim()})).slice(0,40);
     if(list.length)return json({modalidades:list,fonte:"pncp"});
    }catch{/* catálogo indisponível: referência */}
    return json({modalidades:MODALIDADES_REFERENCIA,fonte:"referencia"});
   }
   if(route==="contract"){
    const env2=await fetchContract(client,{cnpj:a,ano:Number(b),sequencial:Number(c)});
    const k=env2.contratacao;
    return json({contratacao:{...k,prazoPropostas:classifyDeadline(k.prazos.encerramentoRecebimentoPropostas.bruto,t)},
     avisos:env2.avisos,cobertura:env2.cobertura,fonte:{consultadoEm:env2.fonte.consultadoEm,hash:env2.fonte.hashBrutoSha256,
     versaoNormalizador:env2.fonte.versaoNormalizador}});
   }
   if(route==="create"){
    const params=validateRadarParams(await body(request),{now:t});
    const st=initialRadarState(params,env);
    const step=await runRadarStep(client,params,st,{want:RADAR_LIMITS.initial,already:0,now});
    const id=crypto.randomUUID().replaceAll("-",""),created=new Date(t).toISOString(),exp=new Date(t+SESSION_TTL_MS).toISOString();
    const resultados=step.novos,res=JSON.stringify(resultados),cob=JSON.stringify(step.cobertura),stj=packState(st);
    const pj=JSON.stringify(params);
    if(!sizeOk(res,400_000)||!sizeOk(cob,20_000)||!sizeOk(pj,8000))throw new DomainError("radar_session_too_large",413);
    await env.DB.batch([
     env.DB.prepare("DELETE FROM busca_sessoes WHERE empresa_id=? AND usuario_id=? AND expira_em<=?").bind(company,actor.userId,created),
     env.DB.prepare("INSERT INTO busca_sessoes(id,empresa_id,usuario_id,parametros_hash,parametros_json,resultados_json,estado_json,"+
      "cobertura_json,total_resultados,expansoes,versao,criado_em,atualizado_em,expira_em) VALUES(?,?,?,?,?,?,?,?,?,0,1,?,?,?)")
      .bind(id,company,actor.userId,await radarParamsHash(params),pj,res,stj,cob,resultados.length,created,created,exp)]);
    return json(view({id,versao:1,expira_em:exp,parametros_json:pj,expansoes:0},
     {resultados,cobertura:step.cobertura,podeAmpliar:step.podeAmpliar}),201,method);
   }
   const row=await loadSession(env.DB,a,company,actor.userId,t);
   const prevResults=JSON.parse(row.resultados_json),prevCov=JSON.parse(row.cobertura_json);
   if(route==="get"){
    const st=JSON.parse(row.estado_json);
    const podeAmpliar=!prevCov.fonteEsgotada&&prevResults.length<RADAR_LIMITS.max&&st.expansoes<RADAR_LIMITS.maxExpansions;
    return json(view(row,{resultados:prevResults,cobertura:prevCov,podeAmpliar}));
   }
   // ampliar: CAS pela versão; resultados anteriores ficam na mesma ordem e só recebem novos ao fim.
   const input=await body(request);
   if(!input||Object.keys(input).some(k=>k!=="expectedVersion")||input.expectedVersion!==row.versao)
    throw new DomainError("version_conflict",409);
   const st=JSON.parse(row.estado_json),params=JSON.parse(row.parametros_json);
   if(prevCov.fonteEsgotada||prevResults.length>=RADAR_LIMITS.max||st.expansoes>=RADAR_LIMITS.maxExpansions)
    throw new DomainError("radar_expansion_not_allowed",409);
   st.expansoes++;
   const step=await runRadarStep(client,params,st,{want:RADAR_LIMITS.expansionStep,already:prevResults.length,now});
   const seen=new Set(prevResults.map(x=>x.controle));
   const resultados=[...prevResults,...step.novos.filter(x=>!seen.has(x.controle))].slice(0,RADAR_LIMITS.max);
   const res=JSON.stringify(resultados),cob=JSON.stringify(step.cobertura),stj=packState(st),upd=new Date(t).toISOString();
   const r=await env.DB.prepare("UPDATE busca_sessoes SET resultados_json=?,estado_json=?,cobertura_json=?,total_resultados=?,"+
    "expansoes=?,versao=versao+1,atualizado_em=? WHERE "+ownerWhere+" AND versao=?")
    .bind(res,stj,cob,resultados.length,st.expansoes,upd,a,company,actor.userId,upd,row.versao).run();
   if(r?.meta?.changes!==1)throw new DomainError("version_conflict",409);
   return json(view({...row,versao:row.versao+1,expansoes:st.expansoes},{resultados,cobertura:step.cobertura,podeAmpliar:step.podeAmpliar}),200,method);
  }catch(e){
   if(e instanceof PncpError&&e.campos)return json({error:"invalid_radar_params",campos:e.campos},400,method);
   if(e instanceof PncpError)return json({error:"pncp_"+e.codigo,classe:e.classe},e.codigo==="contratacao_nao_encontrada"?404:
    e.codigo==="payload_invalido"||e.codigo==="identidade_externa_ausente"?400:502,method);
   if(e instanceof DomainError||e instanceof SecurityError){
    const s=Number.isInteger(e.status)&&e.status>=400&&e.status<=503?e.status:400;
    return json({error:String(e.code||"request_rejected").slice(0,60)},s,method);
   }
   return json({error:"radar_unavailable"},503,method);
  }
 };
}
