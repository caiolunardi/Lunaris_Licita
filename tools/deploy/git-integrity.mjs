// C1A-R3 / C1AR2-04 — integridade Git do checkout que será publicado, sem depender de `git status`.
//
// `git status` confia no índice: bits skip-worktree / assume-unchanged e configurações locais de
// comparação por stat (core.checkStat, core.trustctime) escondem arquivos alterados. Aqui:
//  1. `git ls-files -v`: qualquer marcação diferente de "H" é recusada (S = skip-worktree,
//     minúscula = assume-unchanged / fsmonitor, M = conflito, etc.);
//  2. o conjunto de caminhos do índice tem de ser exatamente o da árvore do SHA aprovado;
//  3. cada arquivo da árvore do SHA aprovado é lido do disco e o ID do blob é recalculado aqui
//     (SHA-1 "blob <n>\0" + bytes), comparado ao objeto da árvore. Única tolerância: a mesma
//     normalização de fim de linha do Git (CRLF do checkout volta a LF, como em core.autocrlf);
//  4. nenhum arquivo não versionado (inclusive ignorado) nos diretórios de onde o Worker é
//     empacotado (o Worker só importa caminhos relativos destes diretórios; sem pacotes npm).
// Módulo puro: recebe a função `git` do chamador; não importa o lançador nem o piloto (N01).
import {lstatSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";

export const WORKER_SOURCE_DIRS=["web/ui/worker","web/src"];
export const blobId=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
const entries=out=>String(out).split("\0").filter(Boolean);
const sample=list=>list.slice(0,5);

/** Lê `git ls-files -v -z` e devolve os caminhos cujo marcador não é "H". */
export function indexFlags(out){
 const flagged={skip:[],assume:[],other:[]},paths=[];
 for(const e of entries(out)){
  const tag=e[0],path=e.slice(2);
  if(e[1]!==" "||!path)throw new Error("GIT_INDICE_ILEGIVEL");
  paths.push(path);
  if(tag==="H")continue;
  if(tag==="S")flagged.skip.push(path);
  else if(tag>="a"&&tag<="z")flagged.assume.push(path);
  else flagged.other.push(path);
 }
 return {paths,flagged};
}
/** Lê `git ls-tree -r -z --full-tree <sha>`. */
export function treeEntries(out){
 return entries(out).map(e=>{
  const tab=e.indexOf("\t"),[mode,type,id]=e.slice(0,tab).split(" ");
  if(tab<0||!mode||!type||!/^[0-9a-f]{40}$/.test(id||""))throw new Error("GIT_ARVORE_ILEGIVEL");
  return {mode,type,id,path:e.slice(tab+1)};
 });
}
/** O conteúdo em disco corresponde ao blob? (bytes exatos ou LF da árvore gravado como CRLF) */
export function sameBlob(bytes,id){
 if(blobId(bytes)===id)return true;
 // Mesma normalização do filtro "clean" do Git com core.autocrlf/text: CRLF -> LF (o checkout
 // pode deixar arquivos mistos). Só pares CRLF; nenhum outro byte é ignorado.
 const text=bytes.toString("latin1");
 if(!text.includes("\r\n"))return false;
 return blobId(Buffer.from(text.replaceAll("\r\n","\n"),"latin1"))===id;
}
/**
 * Confere o checkout em `repo` contra a árvore de `commit`. Devolve null (íntegro) ou
 * {codigo, detalhe}. `git(...args)` executa `git -C repo ...` e devolve stdout (pode vir com trim).
 */
export function verifyGitIntegrity({repo,git,commit,sourceDirs=WORKER_SOURCE_DIRS}){
 if(!/^[0-9a-f]{40}$/.test(String(commit||"")))return {codigo:"GIT_COMMIT_INVALIDO",detalhe:null};
 const {paths,flagged}=indexFlags(git("ls-files","-v","-z"));
 if(flagged.skip.length)return {codigo:"GIT_SKIP_WORKTREE",detalhe:sample(flagged.skip)};
 if(flagged.assume.length)return {codigo:"GIT_ASSUME_UNCHANGED",detalhe:sample(flagged.assume)};
 if(flagged.other.length)return {codigo:"GIT_INDICE_INESPERADO",detalhe:sample(flagged.other)};
 const tree=treeEntries(git("ls-tree","-r","-z","--full-tree",commit));
 const unsupported=tree.filter(t=>t.type!=="blob"||!["100644","100755"].includes(t.mode)).map(t=>t.path);
 if(unsupported.length)return {codigo:"GIT_MODO_NAO_SUPORTADO",detalhe:sample(unsupported)};
 const inTree=new Set(tree.map(t=>t.path)),inIndex=new Set(paths);
 const extra=paths.filter(p=>!inTree.has(p)),missing=tree.map(t=>t.path).filter(p=>!inIndex.has(p));
 if(extra.length||missing.length)return {codigo:"GIT_INDICE_DIVERGENTE",detalhe:sample([...extra,...missing])};
 const absent=[],irregular=[],changed=[];
 for(const t of tree){
  const file=join(repo,...t.path.split("/"));
  let st;
  try{st=lstatSync(file);}
  catch(e){if(e?.code==="ENOENT"||e?.code==="ENOTDIR"){absent.push(t.path);continue;}throw e;}
  if(!st.isFile()||st.isSymbolicLink()){irregular.push(t.path);continue;}
  if(!sameBlob(readFileSync(file),t.id))changed.push(t.path);
 }
 if(absent.length)return {codigo:"GIT_ARQUIVO_AUSENTE",detalhe:sample(absent)};
 if(irregular.length)return {codigo:"GIT_ARQUIVO_NAO_REGULAR",detalhe:sample(irregular)};
 if(changed.length)return {codigo:"GIT_ARQUIVO_DIVERGENTE",detalhe:sample(changed)};
 // Sem --exclude-standard: arquivos ignorados também contam (ex.: .env dentro do código do Worker).
 const loose=entries(git("ls-files","-o","-z","--",...sourceDirs));
 if(loose.length)return {codigo:"GIT_FONTE_NAO_VERSIONADA",detalhe:sample(loose)};
 return null;
}
/** Identificador da árvore do commit (registrado na proveniência do build). */
export const treeOf=(git,commit)=>git("rev-parse",commit+"^{tree}").trim();
