// F11 - 21 abas, somente dados ficticios. Nunca importar planilha privada aqui.
import {LEGACY_FIELD_KEYS} from "../../src/r7/legacy-field-keys.mjs";
import {IMPORT_ORDER} from "../../src/r7/legacy-import-transform.mjs";
const tabs=Object.fromEntries(IMPORT_ORDER.map(t=>[t,{
 headers:LEGACY_FIELD_KEYS.filter(k=>k.startsWith(t+".")).map(x=>x.slice(t.length+1)),rows:[]
}]));
function fixture(){
 return structuredClone(tabs);
}
function add(book,tab,obj){
 book[tab].rows.push({line:book[tab].rows.length+2,
  values:book[tab].headers.map(k=>obj[k]??null)});
}
function completeBook(){
 const b=fixture();
 add(b,"Orgaos",{OrgaoID:"o1",Nome:"TESTE - órgão",Ativo:"SIM"});
 add(b,"Fornecedores",{FornecedorID:"f1",FORNECEDORES:"TESTE - fornecedor",Ativo:"SIM"});
 add(b,"Licitacoes",{LicitacaoID:"l1",OrgaoID:"o1",Numero:"1",Ano:2026,
  DecisaoParticipacao:"PENDENTE",SituacaoParticipacao:"EM_ANALISE"});
 add(b,"ItensLicitacao",{ItemLicitacaoID:"li1",LicitacaoID:"l1",
  NumeroItem:"1",QuantidadePrevista:5,Resultado:"GANHO"});
 add(b,"Empenhos",{EmpenhoID:"emp1",LicitacaoID:"l1",Numero:"NE-1",
  Ano:2026,ValorDocumento:100,Situacao:"CONFIRMADO"});
 add(b,"ItensEmpenho",{ItemEmpenhoID:"ei1",EmpenhoID:"emp1",
  ItemLicitacaoID:"li1",Quantidade:5,ValorUnitario:20});
 add(b,"Compras",{CompraID:"comp1",EmpenhoID:"emp1",
  FornecedorID:"f1",NumeroPedido:"P-1",Situacao:"CONFIRMADA"});
 add(b,"ItensCompra",{ItemCompraID:"ci1",CompraID:"comp1",
  ItemEmpenhoID:"ei1",Quantidade:5,ValorUnitario:20});
 add(b,"Envios",{EnvioID:"env1",EmpenhoID:"emp1",Situacao:"PLANEJADO"});
 add(b,"ItensEnvio",{ItemEnvioID:"evi1",EnvioID:"env1",ItemCompraID:"ci1",
  Quantidade:5,QuantidadeAceita:0,QuantidadeRecusada:0});
 add(b,"NotasFiscais",{NotaFiscalID:"nf1",EmpenhoID:"emp1",
  Numero:"NF-1",ValorDocumento:100,Situacao:"EMITIDA"});
 add(b,"ItensNotaFiscal",{ItemNotaFiscalID:"nfi1",NotaFiscalID:"nf1",
  ItemEmpenhoID:"ei1",Quantidade:5,ValorUnitario:20});
 add(b,"ContasRecorrentes",{RecorrenciaID:"rec1",Beneficiario:"TESTE - Rec",
  CategoriaDespesa:"INTERNET",Valor:100,DiaVencimento:15,PrimeiroVencimento:46306.5});
 add(b,"Boletos",{BoletoID:"bo1",Fornecedor:"TESTE - B",FornecedorID:"f1",
  Valor:100,Vencimento:46306.5,Pago:"SIM","Pago em":46307.5,
  ValorPago:100,Cancelado:"NÃO",TipoBoleto:"FORNECEDOR",
  Arquivo:"https://drive.google.com/file/d/legacy-example"});
 add(b,"ContasReceber",{ContaReceberID:"cr1",NotaFiscalID:"nf1",Parcela:1,
  ValorBruto:100,RetencaoPrevista:0,Cancelada:"NÃO"});
 add(b,"Recebimentos",{RecebimentoID:"reb1",ContaReceberID:"cr1",
  TipoMovimento:"RECEBIMENTO",DataCredito:46306.5,ValorRecebido:100,
  RetencaoConfirmada:0});
 add(b,"CotacoesPrecos",{CotacaoPrecoID:"cot1",Descricao:"TESTE - Cot",
  LicitacaoID:"l1",ItemLicitacaoID:"li1",Quantidade:5,CustoUnitario:10,
  LucroTotal:-3});
 add(b,"Operacoes",{OperacaoID:"op1",Tipo:"PAGAR_BOLETO",Estado:"CONCLUIDA"});
 add(b,"Historico",{EventoID:"h1",TipoEntidade:"Boleto",EntidadeID:"bo1",
  Acao:"PAGAR_BOLETO",LicitacaoID:"l1"});
 add(b,"Configuracoes",{Chave:"alerta_antigo",Valor:"sim",Tipo:"texto"});
 add(b,"NotificacoesEnvios",{EnvioID:"sent:1",DataReferencia:46311,Horario:0.4583333333333333,
  Destinatario:"recipient@example.com",Estado:"ENVIADO",QuantidadeBoletos:1,
  TotalCentavos:10000});
 return b;
}
export {fixture,add,completeBook};
