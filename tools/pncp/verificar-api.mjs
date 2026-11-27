#!/usr/bin/env node
// R160 — verificação CONTROLADA e SOMENTE LEITURA da compatibilidade atual da API pública do
// PNCP com o núcleo (fixtures históricas não provam disponibilidade atual). No máximo 10 chamadas
// GET, sequenciais, com o mesmo cliente do núcleo (allowlist, timeout, limite de bytes, sem
// redirect). Não grava nada no banco; imprime só um resumo de compatibilidade (sem payload).
// Uso: node tools/pncp/verificar-api.mjs [numeroControlePNCP]
import {createPncpClient,fetchContract,urlContractItemCount,listOpenProposals,discoverByText,PNCP_LIMITS} from "../../web/src/pncp/index.mjs";
const controle=process.argv[2]||"27174101000135-1-000064/2025";
const client=createPncpClient({limits:{callBudget:10,maxConcurrency:1}});
const out={verificadoEm:new Date().toISOString(),orcamentoChamadas:10,limites:PNCP_LIMITS,checks:[]};
const check=async(id,fn)=>{
 try{const r=await fn();out.checks.push({id,ok:true,...r});}
 catch(e){out.checks.push({id,ok:false,codigo:e?.codigo||"erro",mensagem:String(e?.message||e).slice(0,200),httpStatus:e?.httpStatus??null});}
};
await check("contratacao_detalhe_itens_arquivos",async()=>{
 const e=await fetchContract(client,{numeroControlePncp:controle});
 return {identidade:e.contratacao.identidade.numeroControlePncp,itens:e.contratacao.itens.length,documentos:e.contratacao.documentos.length,
  cobertura:e.cobertura,objetoPresente:!!e.contratacao.objeto,avisos:[...new Set(e.avisos.map(a=>a.codigo))],
  documentosComUrlOficial:e.contratacao.documentos.filter(d=>d.urlOficial).length,hash:e.fonte.hashBrutoSha256.slice(0,16)};
});
await check("itens_quantidade",async()=>{
 const [cnpj,rest]=controle.split(/-(?=\d+-)/);void cnpj;
 const m=/^(\d{14})-\d+-(\d+)\/(\d{4})$/.exec(controle);
 const r=await client.getJson(urlContractItemCount({cnpj:m[1],ano:Number(m[3]),sequencial:Number(m[2])}));
 return {tipo:typeof r.json,valor:typeof r.json==="number"?r.json:null};
});
const hoje=new Date(Date.now()-3*3600_000).toISOString().slice(0,10).replaceAll("-","");
await check("listagem_oficial_proposta",async()=>{
 const r=await listOpenProposals(client,{dataFinal:hoje,codigoModalidadeContratacao:6,maxPages:1});
 return {candidatos:r.candidatos.length,cobertura:r.cobertura,amostraValida:r.candidatos.slice(0,3).every(c=>/^\d{14}-/.test(c.numeroControlePncp))};
});
await check("busca_textual_portal",async()=>{
 const r=await discoverByText(client,{terms:["ar condicionado"],limits:{maxPagesPerTerm:1,pageSize:10}});
 if(r.cobertura.estado==="fonte_indisponivel")throw Object.assign(Error("busca textual indisponível"),{codigo:Object.values(r.cobertura.errosPorTermo)[0]?.codigo,httpStatus:Object.values(r.cobertura.errosPorTermo)[0]?.httpStatus});
 return {candidatos:r.candidatos.length,estado:r.cobertura.estado,ignorados:r.cobertura.candidatosIgnorados};
});
out.chamadasFeitas=client.calls;
out.resultado=out.checks.every(c=>c.ok)?"COMPATIVEL":"COMPATIBILIDADE_PARCIAL";
console.log(JSON.stringify(out,null,1));
