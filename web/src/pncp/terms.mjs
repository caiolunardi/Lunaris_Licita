// R160 — termos e relevância determinística (reaproveitados do Lunaris Órbita, Fases 3.4–3.4.6).
// Correspondência por palavras/expressões completas: sem substring, sem fuzzy, sem IA e sem
// regex montada a partir da entrada do usuário.
export const MAX_TERMS=10,MAX_TERM_CHARS=60,MAX_DISCOVERY_TERMS=5;
export function normalizeForMatch(text){
 return String(text??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
  .replace(/[\p{P}\p{S}]+/gu," ").replace(/\s+/g," ").trim();
}
export function tokens(text){const n=normalizeForMatch(text);return n?n.split(" "):[];}
/** Termo de baixa especificidade: um único token com até 2 caracteres (ex.: "ar", "ti"). */
export function isLowSpecificity(term){
 const t=tokens(term);if(t.length!==1)return false;
 const a=t[0].replace(/[^a-z0-9]/g,"");return a.length>0&&a.length<=2;
}
export function splitTerms(terms){
 const specific=[],generic=[];
 for(const t of terms)(isLowSpecificity(t)?generic:specific).push(t);
 return {specific,generic};
}
/** Sequência contígua completa de tokens do termo dentro do texto. */
export function matchesTerm(text,term){
 const hay=tokens(text),needle=tokens(term);
 if(!needle.length||!hay.length||needle.length>hay.length)return false;
 outer:for(let i=0;i<=hay.length-needle.length;i++){
  for(let j=0;j<needle.length;j++)if(hay[i+j]!==needle[j])continue outer;
  return true;
 }
 return false;
}
/** Termos separados por vírgula, ponto e vírgula ou linha; limites, deduplicação normalizada. */
export function parseTerms(input){
 const errors=[],out=[],seen=new Set();
 const parts=String(input??"").split(/[\n,;]+/).map(p=>p.replace(/\s+/g," ").trim()).filter(Boolean);
 for(const p of parts){
  if(p.length>MAX_TERM_CHARS){errors.push("Cada termo pode ter no máximo "+MAX_TERM_CHARS+" caracteres.");continue;}
  const k=normalizeForMatch(p);if(!k||seen.has(k))continue;seen.add(k);
  if(out.length>=MAX_TERMS){errors.push("Use no máximo "+MAX_TERMS+" termos.");break;}
  out.push(p);
 }
 return {terms:out,errors};
}
/** Termos mais específicos primeiro (mais tokens, depois maior comprimento), no máximo 5. */
export function orderBySpecificity(terms,max=MAX_DISCOVERY_TERMS){
 const seen=new Set(),uniq=[];
 for(const t of terms){const k=normalizeForMatch(t);if(!k||seen.has(k))continue;seen.add(k);uniq.push(t.trim());}
 return uniq.sort((a,b)=>tokens(b).length-tokens(a).length||
  normalizeForMatch(b).length-normalizeForMatch(a).length||a.localeCompare(b,"pt-BR")).slice(0,max);
}
/** Avaliação explicável no objeto e nos itens; termo negativo exclui (objeto ou item). */
export function evaluateMatch({objeto,itens=[],positivos=[],negativos=[]}){
 const obj=objeto??"";
 for(const t of negativos){
  if(matchesTerm(obj,t))return {manter:false,matches:[],motivoExclusao:"Excluído pelo termo negativo no objeto: "+t,explicacoes:[]};
  for(const it of itens)if(matchesTerm(it.descricao??"",t))
   return {manter:false,matches:[],motivoExclusao:"Excluído pelo termo negativo no item "+it.numeroItem+": "+t,explicacoes:[]};
 }
 if(!positivos.length)return {manter:true,matches:[],motivoExclusao:null,explicacoes:["Sem termos positivos."]};
 const matches=[];
 for(const t of positivos){
  if(matchesTerm(obj,t))matches.push({termo:t,onde:"objeto",numeroItem:null});
  for(const it of itens)if(matchesTerm(it.descricao??"",t))matches.push({termo:t,onde:"item",numeroItem:it.numeroItem});
 }
 if(!matches.length)return {manter:false,matches:[],motivoExclusao:"Nenhum termo positivo no objeto ou nos itens",explicacoes:[]};
 const exp=[],seen=new Set(),variants=new Set(),its=new Set();
 for(const m of matches){
  const k=normalizeForMatch(m.termo),key=m.onde==="objeto"?"o:"+k:"i:"+m.numeroItem+":"+k;
  if(seen.has(key))continue;seen.add(key);variants.add(k);
  if(m.onde==="objeto")exp.push("Expressão encontrada no objeto: "+m.termo);
  else{exp.push("Expressão encontrada no item "+m.numeroItem+": "+m.termo);its.add(m.numeroItem);}
 }
 if(variants.size>1)exp.push(variants.size+" variantes da busca correspondem a esta licitação");
 else if(its.size>1)exp.push(its.size+" itens correspondem à busca");
 return {manter:true,matches,motivoExclusao:null,explicacoes:exp};
}
/** Métricas de prioridade de um candidato textual (antes da confirmação oficial). */
export function relevanceMetrics(text,specificTerms,{pagina=1,posicao=0,controle=""}={}){
 let bestTokens=0,bestLen=0,variants=0;
 for(const t of specificTerms){
  if(!text||!matchesTerm(text,t))continue;variants++;
  const tk=tokens(t).length,ln=normalizeForMatch(t).length;
  if(tk>bestTokens||(tk===bestTokens&&ln>bestLen)){bestTokens=tk;bestLen=ln;}
 }
 return {temMatch:variants>0,melhorTokens:bestTokens,melhorComprimento:bestLen,variantes:variants,pagina,posicao,controle};
}
/** Ordem estável: match → tokens → comprimento → variantes → página → posição → identidade. */
export function compareRelevance(a,b){
 if(a.temMatch!==b.temMatch)return a.temMatch?-1:1;
 return b.melhorTokens-a.melhorTokens||b.melhorComprimento-a.melhorComprimento||b.variantes-a.variantes||
  a.pagina-b.pagina||a.posicao-b.posicao||(a.controle<b.controle?-1:a.controle>b.controle?1:0);
}
