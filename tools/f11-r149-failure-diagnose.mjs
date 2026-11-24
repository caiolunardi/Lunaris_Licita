#!/usr/bin/env node
// R149 diagnostics v2: ONLY local private logs, NEVER external/network calls.
// Emits exclusively allowlisted stage names, boolean markers, numeric counters
// and error classifications. Raw tests/stacktraces/SQL/paths are NEVER echoed.
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

const PREFIX="F11_R149_DIAG ";
const MARKERS=[
 "F11D_HTTP_LOCAL_PREFLIGHT_PASS",
 "F11D_HTTP_WORKERD_LOCAL_PASS",
 "F11D_COMMIT_REGRESSION_RECHECK",
 "F11D_LOCAL_PREFLIGHT_PASS",
 "F11D_LOCAL_SCOPED_GATES_PASS",
 "F11D_HTTP_AND_LOCAL_SCOPED_GATES_PASS",
 "F11_CONTEXT_CANONICAL_FULL_PASS",
 "F11_CONTEXT_DELTA_PASS"
];
const STEPS=[
 ["DOCUMENT_AND_DRIVE_TESTS",/^>>> F11D Node: authorization, PDF and reconciliation mocks\s*$/m],
 ["D1_BATCH_INTEGRATION",/^>>> F11D D1 M018 \+ F11B BEGIN \/ FINISH \/ RELEASE \+ owners\s*$/m],
 ["TYPESCRIPT",/^>>> F11D TypeScript\s*$/m],
 ["FRONTEND_BUILD",/^>>> F11D frontend build \+ bundle\s*$/m],
 ["CONTEXT_DIFFERENTIAL",/^>>> F11D Context differential\s*$/m]
];
const ERRORS=[
 ["ASSERTION_FAILED",/\b(?:AssertionError|ERR_ASSERTION)\b|^\s*not ok \d+/m],
 ["NODE_MODULE_ERROR",/\b(?:ERR_MODULE_NOT_FOUND|ERR_PACKAGE_PATH_NOT_EXPORTED)\b|Cannot find module/i],
 ["SYNTAX_ERROR",/(?:^|\s)SyntaxError:/m],
 ["SQLITE_FAILURE",/\b(?:SQLITE_ERROR|SQLITE_CONSTRAINT|SQLITE_AUTH)\b|\bD1_ERROR\b/i],
 ["TYPESCRIPT_DIAGNOSTIC",/\berror TS\d{4}\b/i],
 ["CONTEXT_REGRESSION",/^\s*F11_CONTEXT_REGRESSION\s/m],
 ["CONTEXT_TOOL_ERROR",/^\s*F11_CONTEXT_DELTA_ERROR\s/m],
 ["PROCESS_EXIT_FAILURE",/^\s*Error:\s*Command failed:/m],
 ["TEST_RUN_FAILURE",/^(\s*#\s*fail\s+[1-9]\d*|\s*ℹ\s*fail\s+[1-9]\d*)\s*$/m],
 ["OUT_OF_MEMORY",/heap out of memory|JavaScript heap out of memory/i],
 ["TIMEOUT",/\btimed out\b|\bETIMEDOUT\b/i]
];
const numberFrom=x=>Number.isSafeInteger(x)&&x>=0&&x<1_000_000?x:null;

export function inspectR149Log(content){
 if(typeof content!=="string"||content.length>12*1024*1024)
  return {status:"INVALID_LOG_CONTENT"};
 const section=content.split("### F11D_INTEGRATION").at(-1).split(/\r?\n### /)[0];
 if(section===content||!content.includes("### F11D_INTEGRATION"))
  return {status:"F11D_SECTION_NOT_FOUND"};
 const reached=MARKERS.filter(m=>section.includes(m));
 let step="NO_NESTED_STEP_MARKER";
 let beginning=0;
 for(const [label,re] of STEPS){
  const match=re.exec(section);
  if(match&&match.index>=beginning){
   beginning=match.index;step=label;
  }
 }
 const lastSection=section.slice(beginning);
 const errorCategories=ERRORS.filter(([,re])=>re.test(lastSection)).map(([name])=>name);
 const reportMatch=[...lastSection.matchAll(/(?:^|\r?\n)\s*F11_CONTEXT_SNAPSHOT\s+(\{[^\r\n]{0,2500}\})/g)].at(-1);
 let context=null;
 if(reportMatch){
  try{
   const r=JSON.parse(reportMatch[1]);
   context={
    baselineErrors:numberFrom(r.baselineErrors),
    currentErrors:numberFrom(r.currentErrors),
    newErrors:numberFrom(r.newErrors)
   };
  }catch{/* Ignore malformed private payload. */}
 }
 // TAP counts are scoped ONLY to the LAST subprocess, not accumulated.
 // Keep only allowlisted keys; no failure names, free text, paths, or JWT.
 const taps={};
 for(const m of lastSection.matchAll(/(?:^|\r?\n)\s*(?:#|ℹ)\s*(tests|pass|fail)\s+(\d+)\s*(?:\r?\n|$)/g)){
  const n=Number(m[2]);if(numberFrom(n)!==null)taps[m[1]]=n;
 }
 const exited=section.includes("F11D_LOCAL_SCOPED_GATES_PASS");
 const diagnostic=exited?"NESTED_SUITE_PASS":
  step==="NO_NESTED_STEP_MARKER"?"NESTED_SUITE_START_FAILED":
  errorCategories.length?"LAST_STEP_HAS_ERRORS":"LAST_STEP_NO_EXPLICIT_ERROR";
 return {
  status:"PRIVATE_LOG_SCANNED",
  phase:"F11D_INTEGRATION",
  lastNestedStep:step,
  reached,diagnostic,
  errorCategories,
  lastStepTapCounts:taps,
  context,
  rawLogExposed:false,
  remoteActions:false
 };
}

function main(){
 const base=process.env.LOCALAPPDATA;
 if(!base)return {status:"LOCALAPPDATA_MISSING"};
 const dir=join(base,"LunarisLicita","R149");
 if(!existsSync(dir))return {status:"LOG_DIRECTORY_MISSING"};
 const logs=readdirSync(dir).filter(x=>/^predeploy-\d{8}T\d{6}Z-[a-f0-9]{8}\.log$/.test(x))
  .map(name=>({name,path:join(dir,name)}))
  .filter(x=>statSync(x.path).isFile()).sort((a,b)=>b.name.localeCompare(a.name));
 if(!logs.length)return {status:"LOG_NOT_FOUND"};
 const size=statSync(logs[0].path).size;
 if(size===0||size>12*1024*1024)return {status:"LOG_SIZE_UNEXPECTED"};
 return inspectR149Log(readFileSync(logs[0].path,"utf8"));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let report;
 try{report=main();}
 catch{report={status:"SCANNER_ERROR",rawLogExposed:false};}
 console.log(PREFIX+JSON.stringify(report));
 console.log("F11_R149_DIAG_READ_ONLY: log local inspecionado, testes e Cloudflare não executados");
 if(report.status!=="PRIVATE_LOG_SCANNED")process.exitCode=2;
}
