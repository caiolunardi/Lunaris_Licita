import {fail} from "./protocol.mjs";
export async function documentAction(){throw fail("forbidden");}

// H2 only. The Worker independently enforces the same allowlist.
export const publicCases=Object.freeze([
 Object.freeze({label:"MAPA · 90001/2026",pncp:"00396895000125-1-000049/2026",compras:"13000705900012026"}),
 Object.freeze({label:"PF-RN · 90005/2025",pncp:"00394494000136-1-001468/2025",compras:"20039405900052025"})
]);
export function showScope(status,kind,id){
 if(publicCases.some(item=>item[kind]===id))return true;
 status.textContent="Este edital está fora da homologação. A consulta e os anexos estão disponíveis apenas para os dois pregões abaixo. Nenhum vínculo será criado.";
 const list=document.createElement("ul");
 for(const item of publicCases){
  const [cnpj,,rest]=item.pncp.split("-"),[seq,year]=rest.split("/");
  const a=document.createElement("a"),li=document.createElement("li");
  a.textContent=item.label;
  a.target="_blank";a.rel="noopener noreferrer";
  a.href=kind==="compras"?"https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/compras/acompanhamento-compra?compra="+item.compras:
   "https://pncp.gov.br/app/editais/"+cnpj+"/"+year+"/"+Number(seq);
  li.append(a);list.append(li);
 }
 status.after(list);
 return false;
}
const messages=new Map([
 ["unauthorized","Conecte a extensão à empresa de teste e tente novamente."],
 ["forbidden","A consulta não foi autorizada para esta conta ou edital."],
 ["rate_limited","Limite de consultas atingido. Aguarde um minuto e tente novamente."],
 ["busy","Ainda há uma consulta em andamento. Aguarde a conclusão."],
 ["timeout","A consulta levou mais de 15 segundos. Tente novamente em instantes."],
 ["not_found","O serviço não encontrou a contratação solicitada."],
 ["invalid_response","A resposta não pôde ser validada. Confira o identificador do edital."],
 ["source_unavailable","O serviço de consulta está temporariamente indisponível. Tente novamente mais tarde."]
]);
export function explain(code){
 return messages.get(code)||"Não foi possível concluir a consulta. Reabra a página e tente novamente.";
}
