// R158 — modelo de e-mail (HTML + texto), segurança e adaptador do provedor.
import test from "node:test";
import assert from "node:assert/strict";
import {buildSummary} from "../ui/worker/f9-notification-engine.mjs";
import {renderSummaryEmail,escapeHtml,money} from "../ui/worker/f9-email-template.mjs";
import {sendCompanyEmail,classifyProviderError,mailServiceReady} from "../ui/worker/f9-email-sender.mjs";

const REF="2026-11-26";
const it=(o)=>({id:o.id,beneficiario:o.b||"Fornecedor Sintético",descricao:o.d||null,categoria:"Fornecedor",
 vencimento:o.v,nominalCent:o.c,pendenteCent:o.p??o.c,parcial:!!o.p,origem:o.o||"NATIVO",prevista:false});
const S=(items,q=5)=>buildSummary({refDate:REF,quantity:q,items});
test("três grupos, subtotais, total exibido, recorte de futuros e rodapé",()=>{
 const s=S([it({id:"a",v:"2026-11-20",c:10000}),it({id:"b",v:REF,c:2550}),
  ...Array.from({length:7},(_,i)=>it({id:"f"+i,v:"2027-0"+(i+1)+"-01",c:100}))],5);
 const r=renderSummaryEmail(s,{companyName:"Empresa Aurora",slot:"08:00"});
 assert.equal(r.tooLarge,false);
 for(const k of ["Vencidos","Vencem hoje","Próximos vencimentos"]){
  assert.ok(r.html.includes(k));assert.ok(r.text.toUpperCase().includes(k.toUpperCase()));}
 assert.ok(r.text.includes("Mostrando 5 de 7"));
 assert.ok(r.text.includes("Total dos títulos exibidos: "+money(10000+2550+500)));
 assert.ok(r.text.includes("6 dias de atraso"));
 assert.ok(r.text.includes("Confira os registros no Lunaris Licita antes de efetuar"));
 assert.ok(r.html.includes('href="https://licita.lunaris.dev.br/"'));
 assert.match(r.subject,/^\[Lunaris Licita\] Boletos — 26\/11\/2026 — 08:00 — Empresa Aurora$/);
});
test("resumo vazio: mensagem informativa exata, sem tabelas nem total zerado",()=>{
 const r=renderSummaryEmail(S([]),{slot:"13:00"});
 assert.ok(r.text.includes("Não há boletos em aberto cadastrados no sistema."));
 assert.ok(!r.html.includes("Vencem hoje"));assert.ok(!r.text.includes("Total dos títulos"));
});
test("resumo bloqueado nunca é renderizado para envio",()=>{
 const s=buildSummary({refDate:REF,quantity:5,items:[],blockers:[{code:"titulo_inconsistente"}]});
 assert.throws(()=>renderSummaryEmail(s),/summary_not_sendable/);
});
test("injeção HTML escapada; sem script/img/pixel/anexo; texto sem quebra de cabeçalho",()=>{
 const evil='<script>alert(1)</script><img src=x onerror=y>"\'`';
 const s=S([it({id:"x",v:REF,c:100,b:evil,d:"<a href=javascript:1>x</a>"})]);
 const r=renderSummaryEmail(s,{companyName:"A\r\nBcc: x@evil.test",slot:"08:00"});
 assert.ok(!/<script|<img|<iframe|\son[a-z]+\s*=|href\s*=\s*["']?javascript:/i.test(r.html));
 assert.ok(r.html.includes(escapeHtml(evil)));
 assert.ok(!/[\r\n]/.test(r.subject));
 assert.ok(!/https?:\/\/(?!licita\.lunaris\.dev\.br\/)/.test(r.html.replace(/<!DOCTYPE[^>]*>/,"")),"só o link da plataforma");
});
test("pagamento parcial e legado aparecem marcados",()=>{
 const r=renderSummaryEmail(S([it({id:"p",v:REF,c:50000,p:30000,o:"LEGADO"})]),{slot:"08:00"});
 assert.ok(r.text.includes(money(30000)));assert.ok(r.text.includes("pagamento parcial: nominal "+money(50000)));
 assert.ok(r.text.includes("migrado do sistema anterior"));
});
test("tamanho excedido retorna tooLarge (bloqueio explícito, sem corte)",()=>{
 const many=Array.from({length:900},(_,i)=>it({id:"v"+i,v:"2026-01-01",c:100,b:"Nome ".repeat(20)}));
 const r=renderSummaryEmail(S(many),{slot:"08:00"});
 assert.equal(r.tooLarge,true);assert.ok(r.size>180000);
});
const okEnv=(send)=>({LICITA_PROD_EMAIL_ENABLED:"email_notifications_v1",
 LICITA_EMAIL_FROM:"avisos@lunaris.dev.br",EMAIL:{send}});
test("adaptador: html+texto, messageId obrigatório, Gmail nunca remetente",async()=>{
 const calls=[];const env=okEnv(async m=>{calls.push(m);return {messageId:"m-1"};});
 const r=await sendCompanyEmail(env,{to:"dest@example.com",subject:"S",text:"Texto suficiente aqui",html:"<p>ok</p>"});
 assert.equal(r.messageId,"m-1");assert.equal(calls[0].html,"<p>ok</p>");
 assert.equal(calls[0].from,"avisos@lunaris.dev.br");
 assert.equal(mailServiceReady({...env,LICITA_EMAIL_FROM:"lunaris.licitacoes@gmail.com"}),false);
 await assert.rejects(()=>sendCompanyEmail(env,{to:"dest@example.com",subject:"S",
  text:"Texto suficiente aqui",html:"<img src=https://track/>"}),e=>e.code==="email_message_invalid");
 await assert.rejects(()=>sendCompanyEmail(env,{to:"dest@example.com",subject:"A\nBcc: x",
  text:"Texto suficiente aqui"}),e=>e.code==="email_message_invalid");
 await assert.rejects(()=>sendCompanyEmail(env,{to:"dest@example.com",subject:"S",
  text:"Texto suficiente aqui",html:'<a href="javascript:alert(1)">x</a>'}),e=>e.outcome==="FALHA");
 assert.equal(calls.length,1);
 // O HTML do modelo, mesmo com conteúdo hostil, passa pela política do adaptador.
 const s=S([it({id:"x",v:REF,c:100,b:'<img src=x onerror=y>',d:"javascript:alert(1)"})]);
 const r2=renderSummaryEmail(s,{slot:"08:00"});
 await sendCompanyEmail(env,{to:"dest@example.com",subject:r2.subject,text:r2.text,html:r2.html});
 assert.equal(calls.length,2);
});
test("classificação de erros do provedor: rejeição, cota, incerto",async()=>{
 const err=c=>Object.assign(new Error("x"),c?{code:c}:{});
 assert.equal(classifyProviderError(err("E_RECIPIENT_SUPPRESSED")).outcome,"FALHA");
 assert.equal(classifyProviderError(err("E_SENDER_NOT_VERIFIED")).outcome,"FALHA");
 assert.equal(classifyProviderError(err("E_HEADER_INVALID")).outcome,"FALHA");
 assert.equal(classifyProviderError(err("E_DAILY_LIMIT_EXCEEDED")).outcome,"SEM_COTA");
 for(const c of ["E_DELIVERY_FAILED","E_INTERNAL_SERVER_ERROR",null,"E_NOVO_DESCONHECIDO"])
  assert.equal(classifyProviderError(err(c)).outcome,"INCERTO");
 const env=okEnv(async()=>{throw err("E_RATE_LIMIT_EXCEEDED");});
 await assert.rejects(()=>sendCompanyEmail(env,{to:"d@example.com",subject:"S",text:"Texto suficiente"}),
  e=>e.outcome==="SEM_COTA"&&e.providerCode==="E_RATE_LIMIT_EXCEEDED");
 const env2=okEnv(async()=>({}));
 await assert.rejects(()=>sendCompanyEmail(env2,{to:"d@example.com",subject:"S",text:"Texto suficiente"}),
  e=>e.outcome==="INCERTO");
});
