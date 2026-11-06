#!/usr/bin/env node
// Portable structural verifier of project-local context; no central-library dependency.
// Checks navigation, IDs, paths, and indexes. It CANNOT verify semantic truth, human approval,
// CI, runtime status, or external links. Never treat exit 0 as release approval.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Portable verifier candidate contract (local copy remains independent of the central library).
export const PORTABLE_CHECKER_VERSION = "1.0.0";
export const SUPPORTED_PROTOCOLS = Object.freeze(["context/v1", "lunaris-context/v1"]);
// These references prove only that a syntactically meaningful citation was supplied.
// No automatic attestation of reviewer independence, human identity, authority, or scope.
const REVIEW_REFERENCE = /^AUDIT:[A-Z][A-Z0-9_-]*-AUD-[0-9]{8}-[0-9]{3}@[a-f0-9]{40}$/;
const HUMAN_REFERENCE = /^MANDATE:[A-Z][A-Z0-9_-]*-M-[0-9]{3}@[a-f0-9]{40}$/;

export const verifyContextSnapshot = function(config, files) {
  const errors=[],checked={applications:0,rounds:0,files:0};
  const isObject=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  const isSafePath=p=>typeof p==="string"&&p.length>0&&p!==".."&&!p.startsWith("/")&&!p.includes("\\")&&!p.split("/").some(s=>s===".."||s===""||s===".")&& !p.includes("\0");
  const join=(root,rel)=>root==="."?rel:root+"/"+rel;
  const has=(p)=>Object.prototype.hasOwnProperty.call(files,p);
  const read=(p)=>{
    if(!has(p)){errors.push("Missing file: "+p);return "";}
    checked.files++;return files[p];
  };
  const value=(doc,key)=>{
    const prefix="- **"+key+":**";
    const lines=doc.split(/\r?\n/).filter(line=>line.trimStart().startsWith(prefix));
    if(lines.length>1)errors.push("duplicate field: "+key);
    const matched=lines[0]?.trimStart().slice(prefix.length).match(/^\s*`([^`]+)`/);
    return matched?.[1]?.trim()||"";
  };
  const badTemplate=(s,p)=>{
    // All-uppercase bracket tokens are reserved for unapplied placeholders, including Markdown link labels.
    // A literal uppercase bracket marker must be rewritten/escaped at installation.
    const uppercaseBracket=/\[([A-ZÀ-ÖØ-Ý0-9][A-ZÀ-ÖØ-Ý0-9 _./-]{1,63})\]/gu;
    const placeholders=[...s.matchAll(uppercaseBracket)];
    const isRealRecordId=token=>/^[A-Z][A-Z0-9_-]*-(?:ROD|AUD|ERRATA|EVD)-[0-9]{8}-[0-9]{3}$/.test(token);
    const labels=new Set(["STATUS","AGENTS","RODADAS","CONTINUIDADE","START_HERE"]);
    const isOrdinaryLink=match=>labels.has(match[1])&&s.slice(match.index+match[0].length).startsWith("(");
    if(s.includes("TEMPLATE_ONLY")||placeholders.some(match=>!isRealRecordId(match[1])&&!isOrdinaryLink(match)))errors.push(p+": uninstantiated template");
    for(const line of s.split(/\r?\n/)){if(/(?:lunaris-dev\/v1|caiolunardi\/Context\/(?:tree|blob)|docs\/standards\/context\/v1|\bLunaris DEV\b)/i.test(line)&&!/^\s*(?:- )?Fonte histórica externa \(somente prova, não operação\):/.test(line))errors.push(p+": dependency on methodology library");}
  };
  if(!isObject(config)){return {errors:["Invalid context configuration"],checked}}
  if(!isObject(files)){return {errors:["Invalid context files snapshot"],checked}}
  if(config.schemaVersion!=="1")errors.push("Unsupported config schemaVersion");
  if(!SUPPORTED_PROTOCOLS.includes(config.protocol))errors.push("Unsupported protocol");
  if(!Array.isArray(config.applications)||!config.applications.length)errors.push("Missing applications");
  for(const path of ["AGENTS.md","START_HERE.md"]) {
    const content=read(path);badTemplate(content,path);
  }
  const appIds=new Set(), roots=new Set(), prefixes=new Set();
  for(const app of (Array.isArray(config.applications)?config.applications:[])) {
    if(!isObject(app)){errors.push("Invalid application");continue}
    const id=app.id, root=app.root;
    if(typeof id!=="string"||!/^[a-z][a-z0-9-]*$/.test(id)||appIds.has(id)){errors.push("Invalid or duplicate application id");continue}
    appIds.add(id);
    if(!(root==="."||isSafePath(root))||roots.has(root)){errors.push(id+": invalid or duplicate application root");continue}
    roots.add(root);
    const required=["agents","status","continuity","contextSystem","roundsIndex","roundsDirectory"];
    if(required.some(k=>!isSafePath(app[k]))){errors.push(id+": invalid application paths");continue}
    const prefix=app.recordPrefix||id.toUpperCase().replace(/-/g,"_");
    if(!/^[A-Z][A-Z0-9_-]*$/.test(prefix)){errors.push(id+": invalid recordPrefix");continue}
    if(prefixes.has(prefix)){errors.push(id+": duplicate recordPrefix");continue}
    prefixes.add(prefix);
    const protocol=app.protocol||config.protocol;
    if(!SUPPORTED_PROTOCOLS.includes(protocol)){errors.push(id+": unsupported application protocol");continue}
    const requiredFiles=["agents","status","continuity","contextSystem","roundsIndex"];
    const docs={};
    for(const key of requiredFiles) {
      const p=join(root,app[key]);docs[key]=read(p);badTemplate(docs[key],p);
    }
    if(app.backlog){
      if(!isSafePath(app.backlog))errors.push(id+": invalid backlog path");
      else{const p=join(root,app.backlog);badTemplate(read(p),p)}
    }
    const statusPath=join(root,app.status),status=docs.status;
    if(value(status,"Sistema")!==id)errors.push(statusPath+": invalid Sistema");
    if(value(status,"Protocolo")!==protocol)errors.push(statusPath+": protocol mismatch");
    const sha=value(status,"Código-base referenciado");
    if(sha&&!/^[a-f0-9]{40}$/.test(sha))errors.push(statusPath+": invalid SHA shape");
    const editorial=value(status,"Estado editorial");
    if(editorial&&!["SNAPSHOT_VERIFICADO","PARCIAL","NAO_VERIFICADO"].includes(editorial))errors.push(statusPath+": invalid editorial state");
    const production=value(status,"Estado de produção");
    if(production&&!["VERIFICADO","NAO_VERIFICADO","BLOQUEADO"].includes(production))errors.push(statusPath+": invalid production state");
    const corte=value(status,"Corte");
    const validCorte=/^\d{4}-\d{2}-\d{2}$/.test(corte)&&!Number.isNaN(Date.parse(corte))&&new Date(corte+"T12:00:00Z").toISOString().slice(0,10)===corte;
    if(!validCorte)errors.push(statusPath+": missing or invalid Corte");
    const latest=value(status,"Última rodada reconhecida");
    if(!latest)errors.push(statusPath+": missing latest round");
    const agentPath=join(root,app.agents);
    if(!docs.agents.includes(app.status)||!docs.agents.includes(app.continuity))errors.push(agentPath+": missing links to status/continuity");
    const systemPath=join(root,app.contextSystem);
    if(!docs.contextSystem.includes("## Onde ficam as fontes de verdade")||!docs.contextSystem.includes("## Como é alimentada"))errors.push(systemPath+": missing source/maintenance sections");
    const indexPath=join(root,app.roundsIndex),index=docs.roundsIndex;
    const linkRe=/\[([A-Z0-9_-]+)\]\(([^)#?]+\.md)(?:#[^)]*)?\)/g;
    const referenced=new Map();let found;
    const resolve=(from,to)=>{
      const arr=(from.slice(0,from.lastIndexOf("/")+1)+to).split("/"),stack=[];
      for(const part of arr){if(!part||part===".")continue;if(part===".."){if(!stack.length)return "";stack.pop()}else stack.push(part)}
      return stack.join("/");
    };
    while((found=linkRe.exec(index))) {
      const [_,roundId,rel]=found;
      if(!roundId.startsWith(prefix+"-ROD-"))continue;
      const target=resolve(indexPath,rel);
      if(!target||!target.startsWith(join(root,app.roundsDirectory)+"/")){
        errors.push(indexPath+": unsafe or foreign round link "+rel);continue
      }
      if(referenced.has(roundId))errors.push(indexPath+": duplicate indexed round "+roundId);
      referenced.set(roundId,target);
      if(!has(target)){errors.push(indexPath+": missing indexed round "+target);continue}
      const doc=read(target);badTemplate(doc,target);checked.rounds++;
      if(value(doc,"ID")!==roundId)errors.push(target+": indexed ID mismatch");
      if(value(doc,"Sistema")!==id)errors.push(target+": round Sistema mismatch");
      if(value(doc,"Protocolo")!==protocol)errors.push(target+": round protocol mismatch");
      const state=value(doc,"Estado da rodada");
      if(!["PLANEJADA","PREPARADA","ENVIADA","EM_EXECUCAO","RELATORIO_RECEBIDO","VERIFICADA","ACEITA_NO_ESCOPO","ENCERRADA","BLOQUEADA","REJEITADA","SUBSTITUIDA"].includes(state))errors.push(target+": invalid round state");
      if(["VERIFICADA","ACEITA_NO_ESCOPO"].includes(state)&&!REVIEW_REFERENCE.test(value(doc,"Verificação independente")))errors.push(target+": missing independent review evidence (AUDIT:<record-ID>@<SHA40>)");
      if(state==="ACEITA_NO_ESCOPO"&&!HUMAN_REFERENCE.test(value(doc,"Aceite humano")))errors.push(target+": missing human acceptance evidence (MANDATE:<record-ID>@<SHA40>)");
    }
    const dir=join(root,app.roundsDirectory)+"/";
    const allRounds=Object.keys(files).filter(p=>p.startsWith(dir)&&p.endsWith(".md"));
    for(const p of allRounds) {
      if(![...referenced.values()].includes(p))errors.push(p+": unindexed round");
    }
    const ordered=[...referenced.keys()];
    if(latest==="NENHUMA"&&ordered.length)errors.push(statusPath+": NENHUMA with indexed rounds");
    else if(latest!=="NENHUMA"&&!referenced.has(latest))errors.push(statusPath+": latest round not indexed");
    else if(ordered.length&&latest!==ordered[ordered.length-1])errors.push(statusPath+": latest round is not last indexed");
    if(app.findingsIndex){
      if(!isSafePath(app.findingsIndex))errors.push(id+": invalid findingsIndex");
      else{
        const fp=join(root,app.findingsIndex), fdoc=read(fp);badTemplate(fdoc,fp);
        for(const line of fdoc.split(/\r?\n/)){
          if(!/^\|/.test(line)||/^\|\s*(?:---|ID|Achado|Finding)/i.test(line))continue;
          const columns=line.split("|").map(x=>x.trim()).filter(Boolean);
          if(columns.length<2)continue;
          const token=columns[columns.length-1].replaceAll("**","").split(/\s|—/)[0];
          if(!["TRATADO","PARCIAL","PENDENTE","DIFERIDO","NAO_APLICAVEL"].includes(token))errors.push(fp+": invalid finding state "+token);
        }
      }
    }
    checked.applications++;
  }
  return {errors,checked};
};

export function loadSnapshot(rootPath, configName = "context.config.json") {
  const root=fs.realpathSync(path.resolve(rootPath));
  const safe=(rel)=>{
    if(typeof rel!=="string"||!rel||path.isAbsolute(rel)||rel.includes("\\")||rel.split("/").some(p=>p==="."||p===".."||p===""))throw Error("Unsafe path: "+rel);
    const absolute=path.resolve(root,rel);
    if(!absolute.startsWith(root+path.sep))throw Error("Path outside project: "+rel);
    const real=fs.realpathSync(absolute);
    if(!real.startsWith(root+path.sep))throw Error("Symlink escapes project: "+rel);
    return real;
  };
  const read=(p)=>{
    const real=safe(p);
    if(!fs.statSync(real).isFile())throw Error("Not a file: "+p);
    return fs.readFileSync(real,"utf8");
  };
  const config=JSON.parse(read(configName)),files={};
  function add(p){files[p]=read(p)}
  for(const p of ["AGENTS.md","START_HERE.md"])add(p);
  for(const app of config.applications||[]) {
    const prefix=app.root==="."?"":app.root+"/";
    for(const key of ["agents","status","continuity","contextSystem","roundsIndex","backlog"]){
      if(app[key])add(prefix+app[key]);
    }
    if(app.findingsIndex)add(prefix+app.findingsIndex);
    if(app.roundsDirectory){
      const folder=prefix+app.roundsDirectory;
      const real=safe(folder);
      if(!fs.statSync(real).isDirectory())throw Error("Not a directory: "+folder);
      for(const entry of fs.readdirSync(real,{withFileTypes:true})){
        if(entry.isDirectory())throw Error("Nested rounds are not supported: "+folder+"/"+entry.name);
        if(entry.name.endsWith(".md"))add(folder+"/"+entry.name);
      }
    }
  }
  return {config,files};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try {
    const root=process.argv[2]||process.cwd();
    const configName=process.argv[3]||"context.config.json";
    const {config,files}=loadSnapshot(root,configName);
    const result=verifyContextSnapshot(config,files);
    for(const error of result.errors)process.stderr.write("ERROR "+error+"\n");
    process.stdout.write(JSON.stringify({ok:result.errors.length===0,checked:result.checked,errors:result.errors.length})+"\n");
    if(result.errors.length)process.exitCode=1;
  }catch(error){process.stderr.write("ERROR "+String(error)+"\n");process.exitCode=2}
}
