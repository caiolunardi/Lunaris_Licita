// Pure shared production policy checks. No CLI or deployment dependencies.
// Saneia uma versao do Worker: nomes/tipos sempre; valor so de flags publicas da politica.
export function sanitizeBindings(bindings,policy){
 const pub=new Set([...Object.keys(policy.valoresPublicosEsperados),...Object.keys(policy.flagsDeDeploy)]);
 return (bindings||[]).map(b=>({name:b.name,type:b.type,...(b.type==="plain_text"&&pub.has(b.name)?{valor:b.text}:{}),
  ...(b.type==="d1"?{d1Uuid:b.id||b.database_id||null}:{})})).sort((x,y)=>x.name.localeCompare(y.name));
}
export function checkBindings(bindings,policy,{exigirFlagsDeDeploy}){
 const byName=new Map((bindings||[]).map(b=>[b.name,b]));
 const erros=[];
 if((bindings||[]).length!==byName.size)erros.push("bindings_duplicados");
 for(const [n,t] of Object.entries(policy.bindingsObrigatorios)){
  const b=byName.get(n);if(!b)erros.push("ausente:"+n);else if(b.type!==t)erros.push("tipo:"+n);
 }
 for(const [n,v] of Object.entries(policy.valoresPublicosEsperados))
  if(byName.get(n)?.text!==v)erros.push("valor:"+n);
 for(const [n,v] of Object.entries(policy.flagsDeDeploy)){
  const b=byName.get(n);
  if(exigirFlagsDeDeploy){if(!b||b.type!=="plain_text"||b.text!==v)erros.push("flag_deploy:"+n);}
  else if(b&&(b.type!=="plain_text"||b.text!==v))erros.push("flag_deploy_divergente:"+n);
 }
 // R158: bindings de e-mail introduzidos — opcionais antes (versão ativa antiga), obrigatórios após o
 // deploy e, se presentes, sempre com tipo/valor exatos da política.
 const em=policy.emailNotificacoes;
 if(em)for(const [n,t] of Object.entries(em.bindingsIntroduzidos||{})){
  const b=byName.get(n);
  if(!b){if(exigirFlagsDeDeploy)erros.push("ausente:"+n);continue;}
  if(b.type!==t)erros.push("tipo:"+n);
  else if(t==="plain_text"&&b.text!==em.valores?.[n])erros.push("valor:"+n);
 }
 for(const b of bindings||[]){
  if(policy.bindingsProibidos.includes(b.name))erros.push("proibido:"+b.name);
  if(policy.prefixosProibidos.some(p=>b.name.startsWith(p)))erros.push("proibido:"+b.name);
  if(policy.tiposProibidos.includes(b.type))erros.push("tipo_proibido:"+b.name);
 }
 const db=byName.get(policy.d1.binding);
 if(db&&(db.id||db.database_id)&&(db.id||db.database_id)!==policy.d1.uuid)erros.push("d1_binding_divergente");
 return erros;
}
export function checkConfig(cfg,policy){
 const e=[];
 if(cfg.name!==policy.worker)e.push("nome_worker");
 if(cfg.main!=="./web/ui/worker/index.mjs")e.push("main");
 if(cfg.workers_dev!==false)e.push("workers_dev");
 if(cfg.preview_urls!==false)e.push("preview_urls");
 if(cfg.keep_vars!==true)e.push("keep_vars");
 if(cfg.limits?.cpu_ms!==policy.cpuMs)e.push("cpu_ms");
 if(cfg.assets?.binding!=="ASSETS")e.push("assets");
 const d=cfg.d1_databases||[];
 if(d.length!==1||d[0].binding!==policy.d1.binding||d[0].database_name!==policy.d1.nome||d[0].database_id!==policy.d1.uuid)e.push("d1");
 if(cfg.vars?.APP_ORIGIN!==policy.dominio)e.push("app_origin");
 const em=policy.emailNotificacoes,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const k of ["env","triggers","routes","route","r2_buckets","services","queues","durable_objects","send_email","kv_namespaces"]){
  if(cfg[k]===undefined)continue;
  // R158: somente o cron e o binding de e-mail EXATOS da política são aceitos.
  if(k==="triggers"&&em&&same(cfg.triggers,em.triggers))continue;
  if(k==="send_email"&&em&&same(cfg.send_email,em.sendEmail))continue;
  e.push("chave_nao_permitida:"+k);
 }
 for(const [k,v] of Object.entries(em?.valores||{}))
  if(cfg.vars?.[k]!==undefined&&cfg.vars[k]!==v)e.push("var_email_divergente:"+k);
 if(cfg.account_id!==undefined&&cfg.account_id!==policy.contaCloudflare)e.push("account_id");
 for(const k of Object.keys(cfg.vars||{})){
  if(policy.bindingsProibidos.includes(k)||policy.prefixosProibidos.some(p=>k.startsWith(p)))e.push("var_proibida:"+k);
 }
 return e;
}
