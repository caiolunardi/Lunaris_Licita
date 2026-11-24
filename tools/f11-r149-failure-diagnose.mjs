#!/usr/bin/env node
// R149: examine ONLY existing private test logs, never sends data externally.
// Report diagnostic markers and known failure categories; no raw log lines,
// emails, paths, JWTs, UUIDs, file payloads or secrets are printed.
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import {join} from "node:path";

const STATUS_PREFIX="F11_R149_DIAG ";
const categories=[
 ["NODE_ASSERTION",/\bAssertionError\b|\bERR_ASSERTION\b/i],
 ["TEST_FAILURE",/^\s*(?:not ok \d+|\u2716 |\u2717 )/m],
 ["MODULE_MISSING",/ERR_MODULE_NOT_FOUND|Cannot find module|ERR_PACKAGE_PATH_NOT_EXPORTED/i],
 ["SYNTAX_ERROR",/\bSyntaxError\b|\bUnexpected token\b/i],
 ["D1_SQL_ERROR",/SQLITE_ERROR|SQLITE_CONSTRAINT|D1_ERROR|D1_BATCH/i],
 ["MINIFLARE_ERROR",/\bMiniflareError\b|workerd.*(?:fail|error)|ERR_WORKER/i],
 ["OUT_OF_MEMORY",/heap out of memory|Allocation failed|JavaScript heap/i],
 ["PYTHON_MISSING",/No module named|python.*not found|spawn python.*ENOENT/i],
 ["TYPECHECK_ERROR",/error TS\d{4}\b|tsc --noEmit/i],
 ["CONTEXT_REGRESSION",/F11_CONTEXT_REGRESSION|F11_CONTEXT_DELTA_ERROR/i],
 ["EXIT_NONZERO",/Command failed|ERR_TEST_FAILURE|exit code [1-9]/i],
 ["TIMEOUT",/ERR_TEST_FAILURE.*timeout|timeout of \d+ms exceeded|timed out/i],
 ["AUTHENTICATION_TEST",/jwt (?:failed|invalid)|unauthorized|403 Forbidden/i]
];
const markers=[
 "F11D_HTTP_LOCAL_PREFLIGHT_PASS",
 "F11D_HTTP_WORKERD_LOCAL_PASS",
 "F11D_COMMIT_REGRESSION_RECHECK",
 "F11D_LOCAL_PREFLIGHT_PASS",
 "F11D_LOCAL_SCOPED_GATES_PASS",
 "F11D_HTTP_AND_LOCAL_SCOPED_GATES_PASS",
 "F11_CONTEXT_DELTA_PASS"
];
const scan=s=>{
 const phase=s.includes("### F11D_INTEGRATION")?"F11D_INTEGRATION":"UNKNOWN";
 const section=s.split("### F11D_INTEGRATION")[1]?.split(/\n### /)[0]||"";
 const found=markers.filter(x=>section.includes(x));
 const failLines=section.split(/\r?\n/).filter(l=>/^\s*(?:not ok \d+|[\u2716\u2717] )/.test(l));
 // Do not echo failure names: TAP output may contain arbitrary data.
 const names=failLines.map(l=>{
  const m=l.match(/^\s*(?:not ok \d+|[\u2716\u2717])\s*[-:]?\s*(.*)$/);
  const t=m?.[1]||"";
  if(/[\w.+-]+@[\w.-]+|[\\/]|[A-Za-z0-9+/]{70,}/.test(t))return "REDACTED";
  return t.replace(/[^\p{L}\p{N} _().,:;-]/gu,"?").slice(0,100);
 }).slice(0,8);
 const failed=categories.filter(([,pattern])=>pattern.test(section)).map(([name])=>name);
 const tapMatches=[...section.matchAll(/(?:ℹ|#)\s*(tests|pass|fail)\s+(\d+)/g)];
 const tap={};for(const [,k,v] of tapMatches)tap[k]=Number(v);
 const stage=section.includes("F11D_COMMIT_REGRESSION_RECHECK")?
  "F11D_NESTED_LOCAL_SUITE":
  section.includes("F11D_HTTP_WORKERD_LOCAL_PASS")?
  "F11D_AFTER_HTTP":
  section.includes("F11D_HTTP_LOCAL_PREFLIGHT_PASS")?
  "F11D_HTTP_WORKERD_TEST":"BEFORE_F11D_HTTP_PREFLIGHT";
 return {phase,stage,reached:found,failedNames:names,errorCategories:failed,
  tapCounts:tap,rawLogExposed:false,remoteActions:false};
};

function main(){
 const base=process.env.LOCALAPPDATA;
 if(!base){console.log(STATUS_PREFIX+JSON.stringify({status:"LOCALAPPDATA_MISSING"}));process.exitCode=2;return;}
 const dir=join(base,"LunarisLicita","R149");
 if(!existsSync(dir)){console.log(STATUS_PREFIX+JSON.stringify({status:"LOG_DIRECTORY_MISSING"}));process.exitCode=2;return;}
 const logs=readdirSync(dir).filter(x=>/^predeploy-\d{8}T\d{6}Z-[a-f0-9]{8}\.log$/.test(x))
  .map(name=>({name,path:join(dir,name)}))
  .filter(x=>statSync(x.path).isFile()).sort((a,b)=>b.name.localeCompare(a.name));
 if(!logs.length){console.log(STATUS_PREFIX+JSON.stringify({status:"LOG_NOT_FOUND"}));process.exitCode=2;return;}
 const log=logs[0];
 const size=statSync(log.path).size;
 if(size===0||size>12*1024*1024){
  console.log(STATUS_PREFIX+JSON.stringify({status:"LOG_SIZE_UNEXPECTED"}));process.exitCode=2;return;
 }
 const text=readFileSync(log.path,"utf8");
 const result=scan(text);
 console.log(STATUS_PREFIX+JSON.stringify({status:"PRIVATE_LOG_SCANNED",...result}));
 console.log("F11_R149_DIAG_READ_ONLY: nenhum teste reexecutado, sem escrita/remoto");
}
try{main()}catch{
 console.log(STATUS_PREFIX+JSON.stringify({status:"SCANNER_ERROR",rawLogExposed:false}));
 process.exitCode=2;
}
