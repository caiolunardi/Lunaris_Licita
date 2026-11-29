// R161 — radar de licitações sobre o núcleo PNCP (R160). Somente consulta: nada é cadastrado.
// Aprimora o piloto do Lunaris Órbita (lib/radar/pesquisa*.ts), corrigindo o que a auditoria
// encontrou: (1) identidade nunca é inventada (o piloto montava "-1-" quando faltava o número
// de controle); (2) itens lidos em todas as páginas (o piloto lia só os 10 primeiros); (3) o
// período usa início E fim do recebimento de propostas (o piloto ignorava a data inicial na
// listagem); (4) a listagem oficial é percorrida por páginas com continuidade, em vez de olhar
// só os 20 primeiros da 1ª página; (5) a sessão fica no servidor, por usuário e empresa.
// Regras mantidas: correspondência por expressão completa, negativos excluem, termos genéricos
// isolados, prazo de proposta nunca vira data da disputa, cobertura sempre declarada, resultados
// já mostrados nunca são reordenados por uma ampliação.
import {PncpError} from "./errors.mjs";
import {parseTerms,splitTerms,orderBySpecificity,evaluateMatch,relevanceMetrics,compareRelevance} from "./terms.mjs";
import {urlTextSearch,urlOpenProposals,parseControlNumber} from "./endpoints.mjs";
import {parseTextSearchEnvelope,parseOpenProposals,textSearchEnabled} from "./search.mjs";
import {fetchContract,fetchItems} from "./service.mjs";
import {decimalFromSource,decimalToCents} from "./normalize.mjs";
export const RADAR_LIMITS=Object.freeze({initial:20,expansionStep:10,max:50,maxExpansions:3,
 maxSpanDays:90,maxModalities:10,callsPerRequest:40,deadlineMs:20_000,listPages:20,textPages:3,
 pageSize:50,maxPending:300,itemsPreview:5,prazoProximoMs:48*3600_000});
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const UFS=new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
function todaySP(now){
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(now));
 return p.find(x=>x.type==="year").value+"-"+p.find(x=>x.type==="month").value+"-"+p.find(x=>x.type==="day").value;
}
const days=(a,b)=>Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000);
const validDay=d=>DAY.test(d)&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
/** Valida e canoniza a busca. Erros são mensagens para a operadora (campo + texto). */
export function validateRadarParams(input,{now=Date.now()}={}){
 const errors=[],b=input&&typeof input==="object"?input:{};
 const allowed=new Set(["termos","negativos","modalidades","uf","dataInicial","dataFinal","valorMinCent","valorMaxCent","ordem"]);
 for(const k of Object.keys(b))if(!allowed.has(k))errors.push({campo:k,mensagem:"Campo não reconhecido."});
 const pos=parseTerms(typeof b.termos==="string"?b.termos:""),neg=parseTerms(typeof b.negativos==="string"?b.negativos:"");
 for(const e of pos.errors)errors.push({campo:"termos",mensagem:e});
 for(const e of neg.errors)errors.push({campo:"negativos",mensagem:e});
 const {specific,generic}=splitTerms(pos.terms);
 if(pos.terms.length&&!specific.length)errors.push({campo:"termos",mensagem:"Use uma expressão mais específica, como “ar condicionado” ou “condicionador de ar”."});
 const mods=Array.isArray(b.modalidades)?b.modalidades:[];
 if(mods.length>RADAR_LIMITS.maxModalities||mods.some(m=>!Number.isInteger(m)||m<1||m>99))
  errors.push({campo:"modalidades",mensagem:"Modalidades inválidas."});
 const uf=b.uf==null||b.uf===""?null:String(b.uf).toUpperCase();
 if(uf!==null&&!UFS.has(uf))errors.push({campo:"uf",mensagem:"UF inválida."});
 const today=todaySP(now);
 const di=typeof b.dataInicial==="string"&&b.dataInicial?b.dataInicial:today;
 const df=typeof b.dataFinal==="string"&&b.dataFinal?b.dataFinal:null;
 if(!validDay(di))errors.push({campo:"dataInicial",mensagem:"Data inicial inválida."});
 if(!df||!validDay(df))errors.push({campo:"dataFinal",mensagem:"Informe a data final do período."});
 else if(validDay(di)){
  if(df<di)errors.push({campo:"dataFinal",mensagem:"A data final deve ser igual ou posterior à inicial."});
  else if(days(di,df)>RADAR_LIMITS.maxSpanDays)errors.push({campo:"dataFinal",mensagem:"O período máximo é de "+RADAR_LIMITS.maxSpanDays+" dias."});
  if(df<today)errors.push({campo:"dataFinal",mensagem:"O radar procura propostas ainda abertas: a data final não pode estar no passado."});
 }
 const money=(v,c)=>{if(v==null||v==="")return null;if(!Number.isSafeInteger(v)||v<0){errors.push({campo:c,mensagem:"Valor inválido."});return null;}return v;};
 const vmin=money(b.valorMinCent,"valorMinCent"),vmax=money(b.valorMaxCent,"valorMaxCent");
 if(vmin!=null&&vmax!=null&&vmax<vmin)errors.push({campo:"valorMaxCent",mensagem:"O valor máximo deve ser maior que o mínimo."});
 const ordem=b.ordem==="prazo"?"prazo":"relevancia";
 if(errors.length){const e=new PncpError({codigo:"payload_invalido",mensagemTecnica:"Parâmetros do radar inválidos"});e.campos=errors;throw e;}
 return {termos:pos.terms,termosEspecificos:orderBySpecificity(specific,10),termosGenericos:generic,negativos:neg.terms,
  modalidades:[...new Set(mods)].sort((a,b)=>a-b),uf,dataInicial:di,dataFinal:df,valorMinCent:vmin,valorMaxCent:vmax,ordem};
}
/** Hash canônico dos parâmetros (mesma busca = mesma chave). */
export async function radarParamsHash(p){
 const canon=JSON.stringify([p.termosEspecificos.map(t=>t.toLowerCase()),p.negativos.map(t=>t.toLowerCase()),p.modalidades,p.uf,
  p.dataInicial,p.dataFinal,p.valorMinCent,p.valorMaxCent,p.ordem]);
 const d=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canon)));
 return Array.from(d,x=>x.toString(16).padStart(2,"0")).join("");
}
/** Classificação visual do prazo de propostas (não altera o dado oficial). */
export function classifyDeadline(bruto,now){
 if(!bruto)return {bruto:null,iso:null,classificacao:"prazo_nao_informado"};
 const iso=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(bruto)?bruto+(bruto.length===16?":00":"")+"-03:00":bruto;
 const t=Date.parse(iso);
 if(Number.isNaN(t))return {bruto,iso:null,classificacao:"prazo_nao_informado"};
 const diff=t-now;
 return {bruto,iso,classificacao:diff<=0?"prazo_encerrado":diff<=RADAR_LIMITS.prazoProximoMs?"prazo_proximo":"propostas_abertas",msRestantes:diff};
}
const inPeriod=(bruto,p)=>{const d=typeof bruto==="string"?bruto.slice(0,10):"";return DAY.test(d)&&d>=p.dataInicial&&d<=p.dataFinal;};
/** Estado inicial da continuidade (guardado na sessão; sem payload bruto). */
export function initialRadarState(params,env){
 const text=textSearchEnabled(env)&&params.termosEspecificos.length>0;
 return {versao:1,modo:text?"texto":"listagem",
  texto:text?{termos:orderBySpecificity(params.termosEspecificos,5),pagina:{},abertos:orderBySpecificity(params.termosEspecificos,5),falhas:{}}:null,
  listagem:{fontes:(params.modalidades.length?params.modalidades:[null]).map(m=>({modalidade:m,proxima:1,totalPaginas:null,esgotada:false,falhas:0}))},
  pendentes:[],vistos:[],analisados:0,descartes:{periodo:0,negativo:0,valor:0,semCorrespondencia:0,confirmacaoFalhou:0,identidade:0},
  itensFalharam:0,expansoes:0,fallbackDe:null,chamadas:0};
}
function candidateFromListing(c){return {controle:c.numeroControlePncp,origem:"listagem",confirmado:true,objeto:c.descricao,
 orgao:c.orgaoNome,uf:c.uf,municipio:c.municipio,modalidade:c.modalidadeNome,situacao:c.situacaoNome,fim:c.fimRecebimentoProvisorio,
 valorCent:c.valorCent??null,unidade:c.unidade??null};}
function candidateFromText(c){return {controle:c.numeroControlePncp,origem:"texto",confirmado:false,objeto:c.descricao||c.titulo,
 orgao:c.orgaoNome,uf:c.uf,municipio:c.municipio,modalidade:c.modalidadeNome,situacao:c.situacaoNome,fim:c.fimRecebimentoProvisorio,valorCent:null};}
/** Uma rodada de descoberta: próxima página de cada fonte ainda aberta. */
async function discoverRound(client,params,st){
 let added=0;
 const push=c=>{if(st.vistos.includes(c.controle)||st.pendentes.length>=RADAR_LIMITS.maxPending)return;st.vistos.push(c.controle);st.pendentes.push(c);added++;};
 if(st.modo==="texto"){
  const t=st.texto,open=t.abertos.filter(x=>(t.pagina[x]||0)<RADAR_LIMITS.textPages);
  if(!open.length)return {added,exhausted:true};
  const res=await Promise.all(open.map(async term=>{
   const page=(t.pagina[term]||0)+1;
   try{const r=await client.getJson({...urlTextSearch({q:term,pagina:page,tamPagina:RADAR_LIMITS.pageSize,
     modalidades:params.modalidades.length?params.modalidades.join(","):null,ufs:params.uf}),search:true,ttlMs:10*60_000});
    return {term,page,ok:true,...parseTextSearchEnvelope(r.json)};}
   catch(e){return {term,page,ok:false,codigo:e?.codigo||"fonte_indisponivel"};}
  }));
  let anyOk=false;const batch=[];
  for(const r of res){
   if(!r.ok){t.falhas[r.term]=r.codigo;t.abertos=t.abertos.filter(x=>x!==r.term);continue;}
   anyOk=true;t.pagina[r.term]=r.page;st.descartes.identidade+=r.ignored;
   r.items.forEach((it,idx)=>batch.push({c:candidateFromText(it),m:relevanceMetrics([it.titulo,it.descricao].filter(Boolean).join("\n"),
    t.termos,{pagina:r.page,posicao:idx,controle:it.numeroControlePncp})}));
   if(!r.items.length||r.total<=r.page*RADAR_LIMITS.pageSize)t.abertos=t.abertos.filter(x=>x!==r.term);
  }
  batch.sort((a,b)=>compareRelevance(a.m,b.m)).forEach(x=>push(x.c));
  if(!anyOk&&!Object.keys(t.pagina).length){
   // Portal instável/bloqueado: muda para a listagem oficial, sem insistir (nunca contorna bloqueio).
   st.fallbackDe={modo:"texto",falhas:{...t.falhas}};st.modo="listagem";
   return {added,exhausted:false,switched:true};
  }
  return {added,exhausted:!t.abertos.length};
 }
 const open=st.listagem.fontes.filter(f=>!f.esgotada&&f.proxima<=RADAR_LIMITS.listPages);
 if(!open.length)return {added,exhausted:true};
 const res=await Promise.all(open.map(async f=>{
  try{const r=await client.getJson({...urlOpenProposals({dataFinal:params.dataFinal.replaceAll("-",""),
    codigoModalidadeContratacao:f.modalidade,uf:params.uf,pagina:f.proxima,tamanhoPagina:RADAR_LIMITS.pageSize}),ttlMs:10*60_000});
   if(r.json===null)return {f,ok:true,items:[],totalPaginas:f.proxima-1,ignored:0};
   const raw=Array.isArray(r.json?.data)?r.json.data:[];
   const page=parseOpenProposals(r.json);
   // Enriquecer com valor e unidade da própria listagem oficial (sem chamada extra).
   const byId=new Map(raw.map(x=>[x?.numeroControlePNCP,x]));
   for(const it of page.items){const x=byId.get(it.numeroControlePncp);
    it.valorCent=decimalToCents(decimalFromSource(x?.valorTotalEstimado).decimal);it.unidade=x?.unidadeOrgao?.nomeUnidade||null;}
   return {f,ok:true,...page};}
  catch(e){return {f,ok:false,codigo:e?.codigo||"fonte_indisponivel"};}
 }));
 for(const r of res){
  if(!r.ok){r.f.falhas++;if(r.f.falhas>=2)r.f.esgotada=true;r.f.ultimoErro=r.codigo;continue;}
  st.descartes.identidade+=r.ignored||0;r.f.totalPaginas=r.totalPaginas;
  for(const it of r.items)push(candidateFromListing(it));
  if(!r.items.length||!r.totalPaginas||r.f.proxima>=r.totalPaginas)r.f.esgotada=true;
  r.f.proxima++;
 }
 const exhausted=st.listagem.fontes.every(f=>f.esgotada||f.proxima>RADAR_LIMITS.listPages);
 return {added,exhausted};
}
function preview(items,matches){
 const nums=new Set(matches.filter(m=>m.onde==="item").map(m=>m.numeroItem));
 return items.filter(i=>nums.has(i.numeroItem)).slice(0,RADAR_LIMITS.itemsPreview);
}
/** Analisa UM candidato; devolve card, descarte ou null (sem orçamento para concluir). */
async function analyze(client,params,c,now){
 if(c.fim&&!inPeriod(c.fim,params))return {descarte:"periodo"};
 if(c.valorCent!=null&&((params.valorMinCent!=null&&c.valorCent<params.valorMinCent)||(params.valorMaxCent!=null&&c.valorCent>params.valorMaxCent)))
  return {descarte:"valor"};
 let id;try{id=parseControlNumber(c.controle);}catch{return {descarte:"identidade"};}
 let card={...c};let items=null,itensCobertura="nao_consultados";
 if(!c.confirmado){
  // Candidato textual: confirmado na API oficial (detalhe + itens) antes de aparecer.
  let env;try{env=await fetchContract(client,id,{includeFiles:false,checkCount:false});}catch(e){
   if(e?.codigo==="orcamento_esgotado")return null;return {descarte:"confirmacaoFalhou"};}
  const k=env.contratacao;
  card={...card,confirmado:true,objeto:k.objeto,orgao:k.orgao.razaoSocial,unidade:k.unidadeCompradora.nomeUnidade,
   uf:k.unidadeCompradora.ufSigla,municipio:k.unidadeCompradora.municipioNome,modalidade:k.modalidadeNome,situacao:k.situacaoNome,
   fim:k.prazos.encerramentoRecebimentoPropostas.bruto,valorCent:k.valorTotalEstimadoCent};
  items=k.itens.map(i=>({numeroItem:i.numeroItem,descricao:i.descricao}));itensCobertura=env.cobertura.itens;
  if(card.fim&&!inPeriod(card.fim,params))return {descarte:"periodo"};
  if(card.valorCent!=null&&((params.valorMinCent!=null&&card.valorCent<params.valorMinCent)||(params.valorMaxCent!=null&&card.valorCent>params.valorMaxCent)))
   return {descarte:"valor"};
 }
 const positivos=params.termosEspecificos;
 const objMatch=evaluateMatch({objeto:card.objeto,itens:[],positivos,negativos:params.negativos});
 if(!objMatch.manter&&objMatch.motivoExclusao?.startsWith("Excluído"))return {descarte:"negativo"};
 const needItems=items===null&&(params.negativos.length>0||(positivos.length>0&&!objMatch.matches.length));
 if(needItems){
  try{const r=await fetchItems(client,id);items=r.itens;itensCobertura=r.cobertura;}
  catch(e){if(e?.codigo==="orcamento_esgotado")return null;items=[];itensCobertura="falhou";}
 }
 const ev=evaluateMatch({objeto:card.objeto,itens:items||[],positivos,negativos:params.negativos});
 if(!ev.manter)return {descarte:ev.motivoExclusao?.startsWith("Excluído")?"negativo":"semCorrespondencia",itensFalhou:itensCobertura==="falhou"};
 const m=relevanceMetrics(card.objeto||"",positivos);
 return {card:{controle:card.controle,origem:card.origem,confirmadoOficial:card.confirmado,objeto:card.objeto,orgao:card.orgao,
  unidade:card.unidade||null,uf:card.uf,municipio:card.municipio,modalidade:card.modalidade,situacao:card.situacao,
  valorEstimadoCent:card.valorCent,prazo:classifyDeadline(card.fim,now),explicacoes:ev.explicacoes,
  itensCorrespondentes:items?preview(items,ev.matches):[],quantidadeItens:items?items.length:null,itensCobertura,
  relevancia:{objeto:m.temMatch,tokens:m.melhorTokens,comprimento:m.melhorComprimento,variantes:m.variantes}},
  itensFalhou:itensCobertura==="falhou"||itensCobertura==="parcial"};
}
function sortBatch(cards,ordem){
 const urg=c=>c.prazo.classificacao==="prazo_nao_informado"?Infinity:c.prazo.classificacao==="prazo_encerrado"?1e15:c.prazo.msRestantes;
 return cards.sort((a,b)=>{
  if(ordem==="prazo")return urg(a)-urg(b)||(a.controle<b.controle?-1:1);
  const ra=a.relevancia,rb=b.relevancia;
  return (ra.objeto===rb.objeto?0:ra.objeto?-1:1)||rb.tokens-ra.tokens||rb.comprimento-ra.comprimento||rb.variantes-ra.variantes||
   urg(a)-urg(b)||(a.controle<b.controle?-1:1);
 });
}
/**
 * Executa uma etapa do radar (busca inicial ou ampliação). `state` vem da sessão e é atualizado.
 * Para ao atingir `want` novos resultados, o orçamento de chamadas, o prazo ou o fim da fonte.
 */
export async function runRadarStep(client,params,state,{want=RADAR_LIMITS.initial,already=0,now=()=>Date.now(),
 deadlineMs=RADAR_LIMITS.deadlineMs}={}){
 const start=now(),st=state,novos=[];let motivo=null,exhausted=false;
 const room=Math.min(want,RADAR_LIMITS.max-already);
 const timeLeft=()=>now()-start<deadlineMs;
 const callsLeft=()=>client.calls<RADAR_LIMITS.callsPerRequest-2;
 outer:while(novos.length<room){
  if(!st.pendentes.length){
   if(exhausted){motivo="fonte_esgotada";break;}
   if(!timeLeft()){motivo="tempo";break;}
   if(!callsLeft()){motivo="orcamento";break;}
   let r;
   try{r=await discoverRound(client,params,st);}catch(e){if(e?.codigo==="orcamento_esgotado"){motivo="orcamento";break;}throw e;}
   if(r.exhausted&&!st.pendentes.length){exhausted=true;motivo="fonte_esgotada";break;}
   if(r.exhausted)exhausted=true;
   continue;
  }
  while(st.pendentes.length&&novos.length<room){
   if(!timeLeft()){motivo="tempo";break outer;}
   if(!callsLeft()&&st.pendentes[0].confirmado===false){motivo="orcamento";break outer;}
   const c=st.pendentes[0];
   const r=await analyze(client,params,c,now());
   if(r===null){motivo="orcamento";break outer;}
   st.pendentes.shift();st.analisados++;
   if(r.itensFalhou)st.itensFalharam++;
   if(r.descarte){st.descartes[r.descarte]=(st.descartes[r.descarte]||0)+1;continue;}
   novos.push(r.card);
  }
 }
 if(!motivo)motivo=already+novos.length>=RADAR_LIMITS.max?"limite_sessao":"alvo_atingido";
 st.chamadas+=client.calls;
 const fontesFalharam=st.modo==="listagem"?st.listagem.fontes.filter(f=>f.ultimoErro).length:Object.keys(st.texto?.falhas||{}).length;
 const sourceDone=exhausted&&!st.pendentes.length;
 const estado=sourceDone&&!fontesFalharam&&!st.itensFalharam?"completa_no_recorte":
  (!already&&!novos.length&&fontesFalharam&&!st.analisados)?"fonte_indisponivel":
  fontesFalharam||st.itensFalharam?"parcial":"limite_atingido";
 const total=already+novos.length;
 return {novos:sortBatch(novos,params.ordem),cobertura:{modo:st.modo,estado,motivoParada:motivo,fonteEsgotada:sourceDone,
  candidatosVistos:st.vistos.length,candidatosAnalisados:st.analisados,pendentes:st.pendentes.length,descartes:st.descartes,
  itensFalharam:st.itensFalharam,fontesComFalha:fontesFalharam,buscaTextual:st.fallbackDe?"falhou_usou_listagem":st.modo==="texto"?"usada":"desligada",
  termosGenericosIgnorados:params.termosGenericos,chamadasPncp:st.chamadas,
  paginasListagem:st.listagem.fontes.map(f=>({modalidade:f.modalidade,consultadas:f.proxima-1,totalPaginas:f.totalPaginas}))},
  podeAmpliar:!sourceDone&&total<RADAR_LIMITS.max&&st.expansoes<RADAR_LIMITS.maxExpansions};
}
