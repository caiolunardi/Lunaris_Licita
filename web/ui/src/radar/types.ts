// R161 — tipos e textos do radar (somente apresentação; o servidor decide tudo).
export const UFS=["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
export type Deadline={bruto:string|null;iso:string|null;classificacao:"propostas_abertas"|"prazo_proximo"|"prazo_encerrado"|"prazo_nao_informado";msRestantes?:number};
export type RadarResult={controle:string;origem:string;confirmadoOficial:boolean;objeto:string|null;orgao:string|null;unidade:string|null;
 uf:string|null;municipio:string|null;modalidade:string|null;situacao:string|null;valorEstimadoCent:number|null;prazo:Deadline;
 explicacoes:string[];itensCorrespondentes:{numeroItem:string;descricao:string|null}[];quantidadeItens:number|null;itensCobertura:string};
export type RadarCoverage={modo:"listagem"|"texto";estado:"completa_no_recorte"|"limite_atingido"|"parcial"|"fonte_indisponivel";
 motivoParada:string;fonteEsgotada:boolean;candidatosVistos:number;candidatosAnalisados:number;pendentes:number;
 descartes:Record<string,number>;itensFalharam:number;fontesComFalha:number;buscaTextual:string;termosGenericosIgnorados:string[]};
export type RadarSession={sessaoId:string;versao:number;expiraEm:string;resultados:RadarResult[];total:number;cobertura:RadarCoverage;
 podeAmpliar:boolean;expansoes:number;limites:{inicial:number;passo:number;maximo:number;ampliacoes:number}};
export type RadarContract={contratacao:{objeto:string|null;modalidadeNome:string|null;linkSistemaOrigem:string|null;
 orgao:{razaoSocial:string|null};unidadeCompradora:{nomeUnidade:string|null;municipioNome:string|null;ufSigla:string|null};
 valorTotalEstimadoCent:number|null;regraParticipacao:string;prazoPropostas:Deadline;
 itens:{numeroItem:string;descricao:string|null;quantidade:{decimal:string|null};unidadeMedida:string|null;orcamentoSigiloso:boolean;valorUnitarioEstimadoCent:number|null}[];
 documentos:{idExterno:string;titulo:string|null;tipo:string|null;urlOficial:string|null}[]};
 cobertura:{itens:string;arquivos:string}};
function spDay(d:Date){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);}
export function defaultPeriod(now=new Date()){return {inicio:spDay(now),fim:spDay(new Date(now.getTime()+30*86400000))};}
export function deadlineLabel(p:Deadline):string{
 if(p.classificacao==="prazo_nao_informado"||!p.iso)return "Prazo não informado";
 const when=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"}).format(new Date(p.iso));
 if(p.classificacao==="prazo_encerrado")return "Encerrado em "+when;
 const ms=p.msRestantes??0,d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000);
 return "Propostas até "+when+" ("+(d>0?"faltam "+d+"d "+h+"h":"faltam "+h+"h")+")";
}
export const deadlineTone=(c:Deadline["classificacao"]):"success"|"warning"|"danger"|"neutral"=>
 c==="prazo_proximo"?"warning":c==="propostas_abertas"?"success":c==="prazo_encerrado"?"danger":"neutral";
export function coverageText(s:RadarSession):string{
 const c=s.cobertura,parts:string[]=[];
 if(c.estado==="completa_no_recorte")parts.push("Busca completa: todas as licitações com esses filtros foram analisadas.");
 else if(c.estado==="fonte_indisponivel")parts.push("O PNCP não respondeu. Nenhum resultado não significa ausência de licitações; tente novamente em instantes.");
 else if(c.estado==="parcial")parts.push("Busca parcial: parte das consultas ao PNCP falhou ("+(c.itensFalharam?c.itensFalharam+" lista(s) de itens":"fonte")+"). Pode haver mais licitações.");
 else parts.push("Mostrando as primeiras licitações encontradas; "+(c.pendentes||!c.fonteEsgotada?"ainda há o que analisar.":"a fonte foi percorrida."));
 if(c.buscaTextual==="falhou_usou_listagem")parts.push("A busca por palavra do portal não respondeu; usamos a listagem oficial do PNCP.");
 if(c.termosGenericosIgnorados?.length)parts.push("Termos muito genéricos ignorados: "+c.termosGenericosIgnorados.join(", ")+".");
 parts.push(c.candidatosAnalisados+" licitação(ões) analisada(s).");
 return parts.join(" ");
}
export function errorText(status:number,code?:string):string{
 if(code==="radar_session_not_found")return "Esta busca expirou. Faça uma nova busca.";
 if(code==="version_conflict")return "A busca foi atualizada em outra aba. Recarregue a página.";
 if(code==="radar_expansion_not_allowed")return "Não é possível ampliar mais esta busca.";
 if(code==="pncp_contratacao_nao_encontrada")return "O PNCP não encontrou esta licitação.";
 if(code?.startsWith("pncp_"))return "O PNCP não respondeu agora. Tente novamente em instantes.";
 if(status===401)return "Sua sessão expirou. Entre novamente.";
 if(status===403)return "Você não tem acesso a esta empresa.";
 if(status===503)return "O radar não está disponível neste ambiente.";
 return "Não foi possível concluir a busca agora.";
}
