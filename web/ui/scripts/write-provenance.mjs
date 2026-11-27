// R159C / Gate G: grava web/ui/dist/build-provenance.json ao fim do build (ver
// tools/deploy/build-provenance.mjs). Executado a partir de web/ui (npm run build).
import {execFileSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {resolve,join} from "node:path";
import {createProvenance} from "../../../tools/deploy/build-provenance.mjs";
const repo=resolve(process.cwd(),"..","..");
const git=(...a)=>execFileSync("git",["-C",repo,...a],{encoding:"utf8"}).trim();
let commit="desconhecido",dirty=true;
try{commit=git("rev-parse","HEAD");dirty=git("status","--porcelain","--untracked-files=no")!=="";}catch{/* sem git */}
// versão do npm vem do próprio npm (sem abrir outro processo)
const npmVersion=(/npm\/([0-9.]+)/.exec(process.env.npm_config_user_agent||"")||[])[1]||null;
const p=createProvenance({repo,commit,dirty,
 environment:{plataforma:process.platform,arquitetura:process.arch,docker:process.env.LICITA_DOCKER_HML==="1"},
 tools:{node:process.version,npm:npmVersion}});
writeFileSync(join(repo,"web","ui","dist","build-provenance.json"),JSON.stringify(p,null,1)+"\n");
console.log("build-provenance: commit "+commit.slice(0,12)+(dirty?" (árvore com alterações: deploy recusará)":"")+
 ", "+Object.keys(p.assets).length+" arquivos");
