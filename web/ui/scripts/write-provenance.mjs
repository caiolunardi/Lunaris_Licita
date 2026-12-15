// R159C / Gate G: grava web/ui/dist/build-provenance.json ao fim do build (ver
// tools/deploy/build-provenance.mjs). Executado a partir de web/ui (npm run build).
import {execFileSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {resolve,join} from "node:path";
import {createProvenance} from "../../../tools/deploy/build-provenance.mjs";
import {verifyGitIntegrity,treeOf} from "../../../tools/deploy/git-integrity.mjs";
const repo=resolve(process.cwd(),"..","..");
const git=(...a)=>execFileSync("git",["-C",repo,...a],{encoding:"utf8",maxBuffer:64*1024*1024}).trim();
let commit="desconhecido",dirty=true,tree=null,integridade=null;
try{
 commit=git("rev-parse","HEAD");tree=treeOf(git,commit);
 // C1A-R3: além do status, o índice sem skip-worktree/assume-unchanged e os bytes = árvore do commit.
 integridade=verifyGitIntegrity({repo,git,commit});
 dirty=git("status","--porcelain","--untracked-files=no")!==""||integridade!==null;
}catch(e){console.error("build-provenance: git indisponível ("+String(e?.message||e).split("\n")[0]+"); build marcado como sujo");}
// versão do npm vem do próprio npm (sem abrir outro processo)
const npmVersion=(/npm\/([0-9.]+)/.exec(process.env.npm_config_user_agent||"")||[])[1]||null;
const p=createProvenance({repo,commit,dirty,tree,
 environment:{plataforma:process.platform,arquitetura:process.arch,docker:process.env.LICITA_DOCKER_HML==="1"},
 tools:{node:process.version,npm:npmVersion}});
writeFileSync(join(repo,"web","ui","dist","build-provenance.json"),JSON.stringify(p,null,1)+"\n");
console.log("build-provenance: commit "+commit.slice(0,12)+(dirty?" (árvore com alterações"+(integridade?" "+integridade.codigo:"")+": deploy recusará)":"")+
 ", "+Object.keys(p.assets).length+" arquivos");
