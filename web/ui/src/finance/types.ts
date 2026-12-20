import type {IdentityState} from "../identity/session";
export type FinancePageMode="overview"|"titles"|"recurrences";
export type TitleStatus="ABERTO"|"PAGO"|"PAGO_LEGADO_SEM_BAIXA"|"PENDENTE_CONFERENCIA"|"CANCELADO"|"INCONSISTENTE";
export type Payable={
 id:string;tipo:"DIVERSO"|"FORNECEDOR";beneficiario:string|null;
 categoria_despesa:string|null;fornecedor_id:string|null;fornecedor_nome:string|null;
 descricao_boleto:string|null;valor_nominal_cent:number|null;vencimento:string|null;
 recorrencia_id:string|null;competencia:string|null;observacoes:string|null;
 cancelado:0|1;pago_legado_status:string|null;valor_pago_legado_cent?:number|null;origem_dado:"NATIVO"|"LEGADO";
 conferencia:string|null;versao:number;situacao:TitleStatus;
};
export type PaymentHistory={
 id:string;tipo:"QUITACAO"|"DESFAZIMENTO";baixa_original_id:string|null;
 data_pagamento:string|null;valor_pago_cent:number|null;comprovante_documento_id:string|null;
 motivo:string|null;origem_dado:string;conferencia:string|null;criado_em:string|null;
};
export type Recurrence={
 id:string;beneficiario:string;categoria_despesa:string;descricao_boleto:string|null;
 valor_atual_cent:number|null;dia_vencimento:number;primeiro_vencimento:string;
 ultima_competencia:string|null;estado:"ATIVA"|"ENCERRADA"|"LEGADO_PENDENTE";
 origem_dado:"NATIVO"|"LEGADO";conferencia:string|null;versao:number;
};
export type MonthlyLine={id:string;tipo:"TITULO"|"PREVISAO_RECORRENTE";
 valorCent:number;situacao:string;recorrenciaId:string|null};
export type MonthlySummary={competencia:string;totalConhecidoCent:number;
 completo:boolean;incompletos:string[];linhas:MonthlyLine[];regraDuplicadaNoTotal:false;
 migradosAConferir?:number};
export type FinanceProps={mode:FinancePageMode;identity:IdentityState;onIdentity:()=>void;
 onNavigate:(mode:FinancePageMode|"receivables")=>void;
 /** UX-01: aberta a partir de uma compra, já busca pelo nome do fornecedor. */
 initialSearch?:string|null};
export type EditingAction="pay"|"undo"|"revise"|"cancel"|"notes"|"confirm-legacy"|"confirm-legacy-rule"|"materialize"|"revise-value"|"end-after";
// R159C: LEGADO é procedência. Título migrado CONFERIDO opera pelos mesmos comandos auditados.
export const titleOperable=(t:Payable)=>t.cancelado===0&&
 (t.origem_dado==="NATIVO"||(t.origem_dado==="LEGADO"&&t.conferencia==="VALIDADO"));
// Valor/vencimento/cancelamento: só sem qualquer pagamento histórico (parcial ou total) do legado.
export const titleEconomicsEditable=(t:Payable)=>titleOperable(t)&&(t.origem_dado==="NATIVO"||
 (t.pago_legado_status==="NAO"&&!(typeof t.valor_pago_legado_cent==="number"&&t.valor_pago_legado_cent>0)));
// Mês já gerado de uma regra: ajuste individual só da competência corrente em diante.
export const titleRevisable=(t:Payable,now=monthLocal())=>titleEconomicsEditable(t)&&t.situacao==="ABERTO"&&
 (!t.recorrencia_id||(typeof t.competencia==="string"&&t.competencia>=now));
export const ruleAwaitingLegacyReview=(r:Recurrence)=>r.origem_dado==="LEGADO"&&r.conferencia==="PENDENTE"&&
 r.estado==="LEGADO_PENDENTE";
export const ruleOperable=(r:Recurrence)=>r.estado==="ATIVA"&&(r.origem_dado==="NATIVO"||r.conferencia==="VALIDADO");
/** Data civil de hoje em São Paulo (AAAA-MM-DD). */
export function todayLocal(d=new Date()):string{
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"})
  .formatToParts(d);
 return p.find(x=>x.type==="year")!.value+"-"+p.find(x=>x.type==="month")!.value+"-"+p.find(x=>x.type==="day")!.value;
}
/** Mensagem compreensível para a operadora a partir do código do servidor (sem jargão técnico). */
export function financeMessage(status:number,code?:string,detail?:string):string{
 const legacyDetail:Record<string,string>={
  situacao_legada_nao_aberta:"O sistema anterior não informou se este título foi pago. Ele precisa de correção antes da conferência.",
  titulo_com_baixa_legada:"O sistema anterior registra pagamento para este título; confira-o como pago.",
  valor_ou_vencimento_ausente:"Falta valor ou vencimento no registro migrado.",
  classificacao_diversa_incompleta:"Falta beneficiário ou categoria no registro migrado.",
  classificacao_fornecedor_mista:"O registro migrado mistura fornecedor e despesa avulsa.",
  fornecedor_nao_identificado:"O fornecedor do registro migrado não foi identificado.",
  compra_vinculada_nao_confirmada:"A compra vinculada a este título não está confirmada.",
  titulo_ja_conferido_ou_inconsistente:"Este título já foi conferido ou está marcado como inconsistente.",
  regra_ja_conferida_ou_inconsistente:"Esta regra já foi conferida ou está marcada como inconsistente.",
  titulos_depois_do_mes_final_legado:"Existem meses gerados depois do último mês informado pelo sistema anterior. A regra precisa de correção antes da conferência.",
  valor_ausente:"A regra migrada não tem valor.",classificacao_incompleta:"Falta beneficiário ou categoria na regra migrada.",
  mes_final_legado_invalido:"O último mês informado pelo sistema anterior é inválido.",
  mes_final_antes_do_inicio:"O último mês informado é anterior ao primeiro vencimento.",
  titulos_da_regra_inconsistentes:"Os meses já gerados desta regra têm dados inconsistentes."};
 if((code==="legacy_review_not_allowed"||code==="legacy_recurrence_review_not_allowed")&&detail&&legacyDetail[detail])
  return legacyDetail[detail];
 const byCode:Record<string,string>={
  payment_not_allowed:"Não foi possível registrar o pagamento. Este título pode já estar pago, cancelado, ainda não conferido ou ter sido alterado. Atualize a ficha.",
  payment_conflict:"Não foi possível registrar o pagamento. Atualize a ficha e tente novamente.",
  undo_not_allowed:"Este pagamento não pode ser desfeito aqui. Pagamentos vindos do sistema anterior ficam preservados como histórico.",
  undo_conflict:"Não foi possível desfazer o pagamento. Atualize a ficha e tente novamente.",
  title_revision_not_allowed:"Este compromisso não pode ser revisado: ele já tem pagamento, é de mês passado ou nada foi alterado.",
  title_revision_conflict:"Não foi possível revisar. O compromisso pode ter pagamento registrado ou ter sido alterado; atualize a ficha.",
  title_cancel_conflict:"Não foi possível cancelar. Compromissos com pagamento, inclusive pagamento histórico do sistema anterior, não são cancelados.",
  title_reason_required:"Escreva uma justificativa com pelo menos 5 caracteres.",
  revision_reason_required:"Escreva uma justificativa com pelo menos 5 caracteres.",
  reason_required:"Escreva o motivo.",
  invalid_payment:"Confira o valor pago e a data do pagamento.",
  version_conflict:"O registro foi atualizado. Confira os dados e tente novamente.",
  update_conflict:"O registro foi atualizado. Confira os dados e tente novamente.",
  idempotency_conflict:"Esta ação já foi enviada com outros dados. Feche a janela e comece de novo.",
  recurrence_not_active_or_stale:"Este mês não pode ser gerado: já existe, é anterior ao último mês gerado ou a regra foi alterada.",
  recurrence_conflict:"Não foi possível gerar o mês. Atualize a regra e tente novamente.",
  recurrence_revision_conflict:"Não foi possível reajustar: escolha um mês ainda não gerado e um valor diferente do atual.",
  recurrence_end_conflict:"Não foi possível definir o último mês: já existem meses gerados depois dele ou a regra já tem encerramento.",
  recurrence_revisions_require_reconciliation:"Há reajuste ou encerramento que impede gerar este mês.",
  past_competence_disabled:"Meses passados não podem ser gerados.",
  historical_competence_not_editable:"Escolha o mês atual ou um mês futuro.",
  legacy_review_conflict:"O título foi alterado enquanto você conferia. Atualize a ficha.",
  legacy_recurrence_review_conflict:"A regra foi alterada enquanto você conferia. Atualize a ficha.",
  legacy_review_not_allowed:"Este título migrado não pode ser conferido agora.",
  legacy_recurrence_review_not_allowed:"Esta regra migrada não pode ser conferida agora."};
 if(code&&byCode[code])return byCode[code];
 if(status===401)return "Sua sessão expirou. Entre novamente para continuar.";
 if(status===403)return "Você não tem permissão para esta ação.";
 if(status===404)return "Registro não disponível para o seu perfil.";
 if(status===409)return "O registro foi atualizado. Confira os dados e tente novamente.";
 if(status===400||status===413||status===415)return "Confira os dados informados.";
 return "Não foi possível concluir agora. Atualize a ficha antes de tentar de novo, para não repetir a ação.";
}
// R158: título migrado declarado em aberto pelo legado, aguardando conferência individual.
export function awaitingLegacyReview(t:Payable):boolean{
 return t.origem_dado==="LEGADO"&&t.conferencia==="PENDENTE"&&t.cancelado===0&&
  t.pago_legado_status==="NAO"&&t.situacao==="PENDENTE_CONFERENCIA";
}
// Pago no legado (com ou sem baixa completa), aguardando conferência individual.
export function awaitingPaidLegacyReview(t:Payable):boolean{
 return t.origem_dado==="LEGADO"&&t.conferencia==="PENDENTE"&&t.cancelado===0&&t.pago_legado_status==="SIM";
}
// Saldo devido: pagamento parcial só existe no legado (Pago=NAO com valor pago registrado).
export function pendingCents(t:Payable):number|null{
 const n=t.valor_nominal_cent,p=t.valor_pago_legado_cent;
 if(n===null)return null;
 return t.origem_dado==="LEGADO"&&t.pago_legado_status==="NAO"&&typeof p==="number"&&p>0&&p<n?n-p:n;
}
export type TitleForm={tipo:"DIVERSO"|"FORNECEDOR";beneficiario:string;categoriaDespesa:string;
 fornecedorNome:string;descricao:string;valor:string;vencimento:string;observacoes:string};
export type RecurrenceForm={beneficiario:string;categoriaDespesa:string;descricao:string;
 valor:string;dia:string;primeiroVencimento:string};
export function monthLocal(d=new Date()):string{
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",
  year:"numeric",month:"2-digit"}).formatToParts(d);
 return parts.find(p=>p.type==="year")!.value+"-"+parts.find(p=>p.type==="month")!.value;
}
export function dueForMonth(month:string,day:number):string{
 const [y,m]=month.split("-").map(Number);
 const last=new Date(Date.UTC(y,m,0)).getUTCDate();
 return month+"-"+String(Math.min(day,last)).padStart(2,"0");
}
export function parseMoneyBRL(raw:string):number|null{
 const cleaned=raw.trim();
 if(!/^\d{1,11}(?:\.\d{3})*(?:,\d{1,2})?$/.test(cleaned) &&
    !/^\d{1,14}(?:,\d{1,2})?$/.test(cleaned))return null;
 const pieces=cleaned.replace(/\./g,"").split(",");
 const integer=pieces[0],frac=(pieces[1]||"").padEnd(2,"0");
 const value=BigInt(integer)*100n+BigInt(frac);
 if(value<1n||value>BigInt(Number.MAX_SAFE_INTEGER))return null;
 return Number(value);
}
export function formatMoney(value:number|null|undefined):string{
 return value==null?"Valor não conferido":
  new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(value/100);
}
export function titleName(t:Payable):string{
 return t.tipo==="FORNECEDOR"?t.fornecedor_nome||"Fornecedor não informado":
  t.beneficiario||"Conta sem beneficiário";
}
export const emptyTitle=():TitleForm=>({
 tipo:"DIVERSO",beneficiario:"",categoriaDespesa:"",fornecedorNome:"",
 descricao:"",valor:"",vencimento:monthLocal()+"-15",observacoes:""
});
export const emptyRecurrence=():RecurrenceForm=>({
 beneficiario:"",categoriaDespesa:"",descricao:"",valor:"",
 dia:"15",primeiroVencimento:monthLocal()+"-15"
});
