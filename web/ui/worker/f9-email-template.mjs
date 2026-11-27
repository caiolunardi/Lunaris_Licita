// R158 — modelo de e-mail do resumo de boletos (HTML + texto simples).
// Sem JavaScript, sem imagens remotas/pixels, sem anexos, sem links de documentos:
// apenas o link para o ambiente autenticado. Todo conteúdo do banco é escapado.
export const MAX_EMAIL_BYTES=180000; // ~ limite histórico do Apps Script; bem abaixo de 25 MiB.
const BRL=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
export function money(cents){return BRL.format(cents/100).replace(/ /g," ");}
export function escapeHtml(v){
 return String(v==null?"":v).replace(/[&<>"'`=]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",
  '"':"&quot;","'":"&#39;","`":"&#96;","=":"&#61;"}[c]));
}
// Texto simples: remove controles para não forjar cabeçalhos/linhas.
const plain=v=>String(v==null?"":v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g," ").trim();
export const brDate=iso=>iso.split("-").reverse().join("/");
function deadline(d){
 if(d<0)return (-d)+" dia"+(d===-1?"":"s")+" de atraso";
 if(d===0)return "vence hoje";
 return "vence em "+d+" dia"+(d===1?"":"s");
}
const GROUPS=[
 {key:"vencidos",title:"Vencidos",color:"#b42318",bg:"#fef3f2",border:"#fecdca"},
 {key:"hoje",title:"Vencem hoje",color:"#93370d",bg:"#fffaeb",border:"#fedf89"},
 {key:"proximos",title:"Próximos vencimentos",color:"#344054",bg:"#f9fafb",border:"#eaecf0"}
];
/**
 * @param summary resultado de buildSummary (estado COMPLETO ou VAZIO; BLOQUEADO nunca é enviado)
 * @param opts {companyName, slot:"HH:MM"|"prévia", appUrl}
 */
export function renderSummaryEmail(summary,{companyName=null,slot="prévia",appUrl="https://licita.lunaris.dev.br/"}={}){
 if(!summary||!["COMPLETO","VAZIO"].includes(summary.state))throw new TypeError("summary_not_sendable");
 if(!/^https:\/\/[a-z0-9.-]+(?::\d{2,5})?\/$/.test(appUrl))throw new TypeError("invalid_app_url");
 const date=brDate(summary.refDate),company=companyName?plain(companyName).slice(0,120):null;
 const subject=plain("[Lunaris Licita] Boletos — "+date+(slot&&slot!=="prévia"?" — "+slot:"")+
  (company?" — "+company:"")).slice(0,180);
 const t=["Lunaris Licita — resumo de boletos"];
 if(company)t.push("Empresa: "+company);
 t.push("Referência: "+date+(slot==="prévia"?" (prévia)":" · envio programado "+slot+" (horário de Brasília)"));
 let h='<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta name="color-scheme" content="light"><title>'+escapeHtml(subject)+'</title></head>'+
  '<body style="margin:0;padding:0;background:#f2f4f7;-webkit-text-size-adjust:100%">'+
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f7"><tr><td align="center" style="padding:16px 8px">'+
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border:1px solid #eaecf0;border-radius:8px;font-family:Arial,Helvetica,sans-serif;color:#101828">'+
  '<tr><td style="padding:20px 20px 8px 20px;border-bottom:3px solid #1d3a6e">'+
  '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#1d3a6e;font-weight:bold">Lunaris Licita</div>'+
  '<h1 style="margin:4px 0 4px 0;font-size:21px;line-height:1.3">Resumo de boletos</h1>'+
  '<p style="margin:0 0 8px 0;font-size:14px;color:#475467">'+(company?escapeHtml(company)+' · ':'')+
  'Referência '+escapeHtml(date)+(slot==="prévia"?' · prévia':' · envio das '+escapeHtml(slot)+' (Brasília)')+'</p></td></tr>';
 if(summary.state==="VAZIO"){
  t.push("","Não há boletos em aberto cadastrados no sistema.");
  h+='<tr><td style="padding:20px;font-size:15px">Não há boletos em aberto cadastrados no sistema.</td></tr>';
 }else{
  for(const g of GROUPS){
   const list=summary.groups[g.key],sub=summary.subtotals[g.key];
   t.push("",g.title.toUpperCase()+" — "+list.length+" título(s) — "+money(sub));
   h+='<tr><td style="padding:16px 20px 4px 20px">'+
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:'+g.bg+';border:1px solid '+g.border+';border-radius:6px">'+
    '<tr><td style="padding:10px 12px;font-size:16px;font-weight:bold;color:'+g.color+'">'+escapeHtml(g.title)+'</td>'+
    '<td align="right" style="padding:10px 12px;font-size:14px;color:'+g.color+';white-space:nowrap">'+list.length+' · <strong>'+escapeHtml(money(sub))+'</strong></td></tr></table>';
   if(g.key==="proximos"){
    const cut="Mostrando "+summary.futureShown+" de "+summary.futureTotal+" título(s) futuro(s) em aberto, sem limite de data. O subtotal considera apenas os exibidos.";
    t.push(cut);h+='<p style="margin:6px 2px 0 2px;font-size:12px;color:#475467">'+escapeHtml(cut)+'</p>';
   }
   if(!list.length){t.push("Nenhum título neste grupo.");
    h+='<p style="margin:8px 2px;font-size:14px;color:#475467">Nenhum título neste grupo.</p></td></tr>';continue;}
   h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin-top:4px">';
   for(const b of list){
    const marks=[b.categoria,b.prevista?"prevista pela regra mensal (ainda não gerada)":null,
     b.origem==="LEGADO"?"migrado do sistema anterior":null,
     b.parcial?"pagamento parcial: nominal "+money(b.nominalCent):null].filter(Boolean);
    t.push("- "+plain(b.beneficiario)+(b.descricao?" · "+plain(b.descricao):"")+" | "+brDate(b.vencimento)+
     " ("+deadline(b.dias)+") | "+money(b.pendenteCent)+" | "+marks.map(plain).join("; "));
    h+='<tr><td style="padding:9px 4px 9px 2px;border-bottom:1px solid #eaecf0;word-break:break-word">'+
     '<strong>'+escapeHtml(b.beneficiario)+'</strong>'+(b.descricao?'<br><span style="color:#475467">'+escapeHtml(b.descricao)+'</span>':'')+
     '<br><span style="font-size:12px;color:#667085">'+escapeHtml(marks.join(" · "))+'</span></td>'+
     '<td style="padding:9px 4px;border-bottom:1px solid #eaecf0;white-space:nowrap;vertical-align:top">'+escapeHtml(brDate(b.vencimento))+
     '<br><span style="font-size:12px;color:'+(b.dias<0?'#b42318':b.dias===0?'#93370d':'#667085')+'">'+escapeHtml(deadline(b.dias))+'</span></td>'+
     '<td align="right" style="padding:9px 2px 9px 4px;border-bottom:1px solid #eaecf0;white-space:nowrap;vertical-align:top;font-variant-numeric:tabular-nums">'+escapeHtml(money(b.pendenteCent))+'</td></tr>';
   }
   h+='</table></td></tr>';
  }
  const total="Total dos títulos exibidos: "+money(summary.totalShownCent);
  t.push("",total,"(Não representa o total de todas as obrigações futuras quando há títulos além do limite configurado.)");
  h+='<tr><td style="padding:14px 20px 4px 20px;font-size:16px"><strong>'+escapeHtml(total)+'</strong>'+
   '<div style="font-size:12px;color:#475467;margin-top:2px">Não representa o total de todas as obrigações futuras quando há títulos além do limite configurado.</div></td></tr>';
 }
 if(summary.notices?.length){
  t.push("","Observações:");
  h+='<tr><td style="padding:12px 20px 0 20px"><div style="background:#f5f8ff;border:1px solid #d1e0ff;border-radius:6px;padding:10px 12px;font-size:13px;color:#1d3a6e"><strong>Observações</strong><ul style="margin:6px 0 0 18px;padding:0">';
  for(const n of summary.notices){t.push("- "+plain(n.message));h+='<li>'+escapeHtml(n.message)+'</li>';}
  h+='</ul></div></td></tr>';
 }
 const guide="Confira os registros no Lunaris Licita antes de efetuar qualquer pagamento. Pagamentos feitos fora da plataforma precisam ser registrados nela.";
 t.push("",guide,"Acesse: "+appUrl,"","Mensagem automática do Lunaris Licita, enviada conforme os dias e horários configurados. Não responda a este e-mail.");
 h+='<tr><td style="padding:16px 20px"><p style="margin:0 0 12px 0;font-size:13px;color:#344054">'+escapeHtml(guide)+'</p>'+
  '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#1d3a6e;border-radius:6px">'+
  '<a href="'+escapeHtml(appUrl)+'" style="display:inline-block;padding:10px 16px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold">Abrir o Lunaris Licita</a></td></tr></table></td></tr>'+
  '<tr><td style="padding:12px 20px 18px 20px;border-top:1px solid #eaecf0;font-size:11px;color:#667085">Mensagem automática do Lunaris Licita, enviada conforme os dias e horários configurados. Não responda a este e-mail.</td></tr>'+
  '</table></td></tr></table></body></html>';
 const text=t.join("\n");
 const enc=new TextEncoder();
 const size=enc.encode(text).byteLength+enc.encode(h).byteLength;
 if(size>MAX_EMAIL_BYTES)return {tooLarge:true,size};
 return {subject,text,html:h,size,tooLarge:false};
}
