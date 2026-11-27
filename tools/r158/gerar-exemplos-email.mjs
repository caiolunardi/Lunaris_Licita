#!/usr/bin/env node
// R158 / Gate D — gera exemplos SINTÉTICOS do e-mail de resumo (HTML + texto) e da
// prévia com diagnóstico de bloqueio. Nenhum dado empresarial real.
// Uso: node tools/r158/gerar-exemplos-email.mjs <diretorio-saida>
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {buildSummary,classifyTitle,BLOCKER_TEXT} from "../../web/ui/worker/f9-notification-engine.mjs";
import {renderSummaryEmail,escapeHtml} from "../../web/ui/worker/f9-email-template.mjs";
const out=process.argv[2]||"docs/operations/r158-exemplos-email";
mkdirSync(out,{recursive:true});
const REF="2026-11-26";
let n=0;
const t=(o)=>classifyTitle({id:"sint-"+String(++n).padStart(3,"0"),tipo:o.f?"FORNECEDOR":"DIVERSO",
 beneficiario:o.b,fornecedor_nome_original:o.f||null,categoria_despesa:o.cat||"Despesas gerais",
 descricao_boleto:o.d||null,valor_nominal_cent:o.v,vencimento:o.due,cancelado:0,
 pago_legado_status:o.leg?"NAO":null,valor_pago_legado_cent:o.pago??null,
 origem_dado:o.leg?"LEGADO":"NATIVO",conferencia:o.leg?"PENDENTE":"VALIDADO",
 quitacoes_ativas:0,quitacoes_ativas_nativas:0}).item;
const base=()=>[t({f:"Distribuidora Exemplo Ltda.",d:"NF 1001 · Pedido 77",v:184590,due:"2026-11-18"}),
 t({b:"Condomínio Sala Fictícia",cat:"Aluguel",v:95000,due:"2026-11-24"}),
 t({b:"Energia Sintética S.A.",cat:"Energia",v:23417,due:REF}),
 t({f:"Papelaria Modelo ME",d:"Material de escritório",v:8790,due:REF,leg:true}),
 t({b:"Internet Exemplo",cat:"Serviços",v:12990,due:"2026-12-05"}),
 t({f:"Transportadora Demonstração",v:45000,due:"2026-12-12"}),
 t({b:"Contador Fictício",cat:"Honorários",v:60000,due:"2027-01-10"})];
const write=(name,summary,opts={})=>{
 const r=renderSummaryEmail(summary,{companyName:"Empresa Exemplo Sintética",slot:"08:00",...opts});
 writeFileSync(join(out,name+".html"),r.html);writeFileSync(join(out,name+".txt"),r.text);
 return r;
};
write("1-tres-grupos",buildSummary({refDate:REF,quantity:5,items:base()}));
write("2-sem-vencidos",buildSummary({refDate:REF,quantity:5,items:base().filter(x=>x.vencimento>=REF)}));
write("3-resumo-vazio",buildSummary({refDate:REF,quantity:5,items:[]}));
write("4-pagamento-parcial",buildSummary({refDate:REF,quantity:5,items:[...base().slice(2,4),
 t({b:"Fornecedor Parcial Sintético",f:"Fornecedor Parcial Sintético",v:150000,pago:60000,due:"2026-11-28",leg:true})]}));
const many=[...base()];for(let i=1;i<=18;i++)many.push(t({b:"Parcela futura "+i,cat:"Financiamento fictício",
 v:10000+i*100,due:new Date(Date.UTC(2027,i,15)).toISOString().slice(0,10)}));
write("5-futuros-alem-do-limite",buildSummary({refDate:REF,quantity:5,items:many}));
// 6 — diagnóstico na interface de prévia (o e-mail NÃO é gerado quando bloqueado).
const blocked=buildSummary({refDate:REF,quantity:5,items:[],blockers:[{code:"titulo_inconsistente",id:"x1"},
 {code:"situacao_legada_desconhecida",id:"x2"},{code:"situacao_legada_desconhecida",id:"x3"}]});
const li=blocked.blockers.map(b=>"<li>"+escapeHtml(b.message)+" ("+b.affected+" registro(s))</li>").join("");
writeFileSync(join(out,"6-diagnostico-bloqueio-previa.html"),'<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'+
 '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Prévia bloqueada (sintética)</title></head>'+
 '<body style="font-family:Arial,sans-serif;max-width:720px;margin:24px auto;padding:0 12px;color:#101828">'+
 '<p style="font-size:12px;color:#475467;text-transform:uppercase;letter-spacing:.08em">Lunaris Licita · Notificações · 3. Conferência</p>'+
 '<h1 style="font-size:20px">Referência 26/11/2026 — Resumo bloqueado</h1>'+
 '<div role="alert" style="border:1px solid #fda29b;background:#fef3f2;color:#912018;border-radius:8px;padding:12px 14px">'+
 '<strong>O resumo não pode ser enviado.</strong><ul>'+li+'</ul>Corrija os registros no financeiro. O agendador registra '+
 'BLOQUEADO_DADOS e não envia resumo incompleto. Nada foi enviado.</div>'+
 '<p style="font-size:13px;color:#475467">Estado do resumo: '+blocked.state+' · nenhuma mensagem gerada (email = null).</p></body></html>');
writeFileSync(join(out,"LEIAME.md"),"# Exemplos sintéticos do e-mail de notificações (R158)\n\n"+
 "Gerados por `node tools/r158/gerar-exemplos-email.mjs`, com o mesmo motor e modelo do agendador.\n"+
 "Todos os nomes, valores e datas são fictícios (referência 26/11/2026, horário 08:00).\n\n"+
 "1. `1-tres-grupos` — vencidos, vencem hoje e próximos.\n2. `2-sem-vencidos`.\n3. `3-resumo-vazio`.\n"+
 "4. `4-pagamento-parcial` — saldo pendente de pagamento parcial registrado no legado.\n"+
 "5. `5-futuros-alem-do-limite` — 5 exibidos de 21 futuros; total só dos exibidos.\n"+
 "6. `6-diagnostico-bloqueio-previa.html` — diagnóstico da prévia (nenhum e-mail é gerado).\n\n"+
 "Cada exemplo 1–5 tem versão `.html` e `.txt` (texto simples).\n");
console.log("R158_EXEMPLOS_GERADOS "+out);
void BLOCKER_TEXT;
