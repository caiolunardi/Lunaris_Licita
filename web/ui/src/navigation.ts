// UX-01: endereço próprio para cada ficha e passagem de uma etapa para a seguinte,
// como no Apps Script (a ficha oferece o próximo documento com a origem já escolhida).
export type RecordPage="tenders"|"opportunities"|"commitments"|"purchases"|"shipments"|"invoices"|"receivables";
/** Abre o formulário de outra etapa com a origem fixa (sem escolher de novo numa lista). */
export type StartFrom={page:RecordPage;companyId:string;parentId:string;label:string};
export type RecordNavigation={
 /** Ficha indicada no endereço (/licitacoes/<id> etc.). */
 recordId?:string|null;
 /** A página abriu ou fechou uma ficha: atualiza só o endereço. */
 onRecord?:(id:string|null)=>void;
 /** Abre a ficha de outra etapa. */
 onOpenRecord?:(page:RecordPage,id:string)=>void;
 /** Abre o formulário de outra etapa com a origem já escolhida. */
 onStartFrom?:(from:Omit<StartFrom,"companyId">)=>void;
 /** Pedido de formulário com origem fixa recebido de outra etapa. */
 startFrom?:StartFrom|null;
 /** Abre 6. Boletos e contas já buscando pelo nome do fornecedor. */
 onOpenPayables?:(search:string)=>void;
};
/** Situação gravada (ex.: CONFIRMADO) em texto de leitura (Confirmado). */
export function statusText(value:string|null|undefined):string{
 if(!value)return "Não informada";
 const known:Record<string,string>={CONFIRMADO:"Confirmado",CONFIRMADA:"Confirmada",CANCELADO:"Cancelado",
  CANCELADA:"Cancelada",EMITIDA:"Emitida",APRESENTADA:"Apresentada",DESPACHADO:"Despachado",
  ENTREGUE:"Entregue",PENDENTE:"Pendente",RASCUNHO:"Rascunho",ESTORNADA:"Estornada",RETIFICADA:"Retificada"};
 return known[value]??value.charAt(0)+value.slice(1).toLowerCase().replaceAll("_"," ");
}
/** Papel gravado (ADMIN, OPERADOR, CONSULTA) em texto de leitura. */
export function roleText(value:string|null|undefined):string{
 return ({ADMIN:"Administrador",OPERADOR:"Operador",CONSULTA:"Consulta"} as Record<string,string>)[value||""]??"Perfil não informado";
}
