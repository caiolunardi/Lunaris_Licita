// R160 — taxonomia de erros do núcleo PNCP (adaptada do Lunaris Órbita, contrato 1.0.0-3.3a).
// Códigos explícitos: nunca colapsar em "erro genérico". Mensagens técnicas curtas e sem dados
// sensíveis; a interface traduz o código para a operadora.
export const TAXONOMIA_ERROS_PNCP=Object.freeze({
 contratacao_nao_encontrada:{classe:"impede_importacao",resumo:"Contratação inexistente ou não retornada pela fonte"},
 http_nao_autorizado:{classe:"impede_importacao",resumo:"HTTP 401/403 na consulta pública"},
 rate_limit:{classe:"impede_importacao",resumo:"HTTP 429 / limitação de taxa da fonte"},
 timeout:{classe:"impede_importacao",resumo:"Tempo esgotado na consulta à fonte"},
 fonte_indisponivel:{classe:"impede_importacao",resumo:"HTTP 5xx, rede ou indisponibilidade da API oficial"},
 payload_invalido:{classe:"impede_importacao",resumo:"Entrada ou resposta inválida"},
 resposta_muito_grande:{classe:"impede_importacao",resumo:"Resposta excede o limite de bytes do núcleo"},
 schema_inesperado:{classe:"impede_importacao",resumo:"Estrutura divergente do envelope mínimo"},
 identidade_externa_ausente:{classe:"impede_importacao",resumo:"numeroControlePNCP (ou equivalente) ausente ou inválido"},
 ssrf_bloqueado:{classe:"impede_importacao",resumo:"URL, host, caminho ou redirect não oficial"},
 paginacao_inconsistente:{classe:"aviso_continua",resumo:"Metadados de página incoerentes"},
 resposta_parcial:{classe:"aviso_continua",resumo:"Parte dos recursos falhou; restante utilizável com aviso"},
 busca_textual_desativada:{classe:"aviso_continua",resumo:"Descoberta textual desligada por configuração"},
 orcamento_esgotado:{classe:"aviso_continua",resumo:"Limite de chamadas da execução atingido"},
 erro_interno_normalizacao:{classe:"impede_importacao",resumo:"Falha interna ao montar o contrato normalizado"}
});
export class PncpError extends Error{
 constructor({codigo,mensagemTecnica,httpStatus=null,caminhoFonte=null,retryAfterSec=null,cause}={}){
  super(String(mensagemTecnica||codigo).slice(0,240),cause?{cause}:undefined);
  if(!TAXONOMIA_ERROS_PNCP[codigo])throw new TypeError("codigo_pncp_desconhecido:"+codigo);
  this.name="PncpError";this.codigo=codigo;this.classe=TAXONOMIA_ERROS_PNCP[codigo].classe;
  this.httpStatus=httpStatus;this.caminhoFonte=caminhoFonte;this.retryAfterSec=retryAfterSec;
  this.retryable=isRetryable(codigo,httpStatus);
 }
 toJSON(){return {codigo:this.codigo,classe:this.classe,mensagemTecnica:this.message,
  httpStatus:this.httpStatus,caminhoFonte:this.caminhoFonte};}
}
export function isRetryable(codigo,httpStatus){
 if(codigo==="rate_limit"||codigo==="timeout"||codigo==="fonte_indisponivel")return true;
 return httpStatus===429||httpStatus===502||httpStatus===503||httpStatus===504;
}
export function codigoParaHttp(status){
 if(status===404)return "contratacao_nao_encontrada";
 if(status===401||status===403)return "http_nao_autorizado";
 if(status===429)return "rate_limit";
 if(status===408)return "timeout";
 if(status>=500)return "fonte_indisponivel";
 return "payload_invalido";
}
