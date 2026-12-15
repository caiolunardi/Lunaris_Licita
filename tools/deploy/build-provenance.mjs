// R159C / Gate G — manifesto de proveniência do build da interface (web/ui/dist).
// O build grava web/ui/dist/build-provenance.json (fora de dist/client, portanto NUNCA
// publicado) com: commit, árvore limpa, ambiente, versões de ferramentas, hash das
// dependências e da configuração de build, e o SHA-256 de cada arquivo de dist/client.
// O deploy protegido (G5c) recalcula tudo e só publica se o manifesto corresponder ao
// commit autorizado e aos bytes que vão ser enviados. Timestamps (G5b) continuam como
// proteção adicional; este manifesto não depende de relógio.
import {createHash} from "node:crypto";
import {existsSync,readFileSync,readdirSync,statSync} from "node:fs";
import {join,relative,sep} from "node:path";
export const PROVENANCE_FORMAT="lunaris-build-provenance-1";
export const PROVENANCE_RELATIVE="web/ui/dist/build-provenance.json";
const sha=buf=>createHash("sha256").update(buf).digest("hex");
const fileHash=p=>existsSync(p)?sha(readFileSync(p)):null;
function walk(dir){return readdirSync(dir).sort().flatMap(n=>{const p=join(dir,n);
 return statSync(p).isDirectory()?walk(p):[p];});}
/** SHA-256 de cada arquivo publicado (dist/client), chaves em ordem e com "/". */
export function assetHashes(repo){
 const client=join(repo,"web","ui","dist","client");
 if(!existsSync(client))return null;
 const out={};
 for(const f of walk(client))out[relative(client,f).split(sep).join("/")]=sha(readFileSync(f));
 return out;
}
export const manifestHash=assets=>sha(JSON.stringify(Object.entries(assets).sort(([a],[b])=>a<b?-1:a>b?1:0)));
/** Entradas de build que precisam ser idênticas no momento do deploy. */
export function buildInputs(repo){
 return {
  lockfileSha256:fileHash(join(repo,"web","ui","package-lock.json")),
  packageJsonSha256:fileHash(join(repo,"web","ui","package.json")),
  viteConfigSha256:fileHash(join(repo,"web","ui","vite.config.ts")),
  tsconfigSha256:fileHash(join(repo,"web","ui","tsconfig.json"))
 };
}
// C1A-R3: `tree` = objeto de árvore Git do commit (git rev-parse <sha>^{tree}); `dirty` deve vir da
// conferência de integridade (tools/deploy/git-integrity.mjs), não apenas de `git status`.
export function createProvenance({repo,commit,dirty,environment,tools,tree=null}){
 const assets=assetHashes(repo);
 if(!assets||!assets["index.html"])throw Error("PROVENIENCIA_SEM_ASSETS");
 return {formato:PROVENANCE_FORMAT,commit,...(tree?{arvoreGit:tree}:{}),arvoreLimpa:!dirty,ambiente:environment,ferramentas:tools,
  entradas:buildInputs(repo),assetsManifestSha256:manifestHash(assets),assets,
  geradoEm:new Date().toISOString()};
}
/**
 * Verificação usada pelo deploy protegido. Devolve null (ok) ou o código de recusa.
 * `arvore()` devolve a árvore Git do commit aprovado: se o manifesto registra `arvoreGit`, ela tem de
 * coincidir; com `exigirArvore` (perfil C1A) o registro é obrigatório.
 */
export function verifyProvenance(repo,head,{arvore=null,exigirArvore=false}={}){
 const path=join(repo,...PROVENANCE_RELATIVE.split("/"));
 if(!existsSync(path))return "PROVENIENCIA_AUSENTE";
 let p;try{p=JSON.parse(readFileSync(path,"utf8"));}catch{return "PROVENIENCIA_ILEGIVEL";}
 if(p?.formato!==PROVENANCE_FORMAT||typeof p.commit!=="string"||!p.assets)return "PROVENIENCIA_ILEGIVEL";
 if(p.commit!==head)return "PROVENIENCIA_COMMIT_DIVERGENTE";
 if(p.arvoreLimpa!==true)return "PROVENIENCIA_BUILD_SUJO";
 if(exigirArvore&&typeof p.arvoreGit!=="string")return "PROVENIENCIA_SEM_ARVORE";
 if(p.arvoreGit!==undefined&&(typeof arvore!=="function"||p.arvoreGit!==arvore()))return "PROVENIENCIA_ARVORE_DIVERGENTE";
 const now=buildInputs(repo);
 for(const k of Object.keys(now))if((p.entradas?.[k]??null)!==now[k])return "PROVENIENCIA_DEPENDENCIAS_DIVERGENTES";
 const assets=assetHashes(repo);
 if(!assets)return "PROVENIENCIA_SEM_ASSETS";
 if(manifestHash(assets)!==p.assetsManifestSha256||manifestHash(p.assets)!==p.assetsManifestSha256)
  return "PROVENIENCIA_ASSETS_DIVERGENTES";
 return null;
}
