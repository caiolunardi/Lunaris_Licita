#!/usr/bin/env node
// F11 H1B: sanitize read-only Wrangler deployments status and versions view JSON.
// Accepts JSON on stdin, never prints raw Worker settings, bindings, vars, or secrets.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const validMs=x=>Number.isSafeInteger(x)&&x>=1&&x<=300000;

export function inspectDeployment(json){
 const o=plain(json)?json:null;
 // Wrangler JSON typically exposes "versions" at deployment root.
 const root=Array.isArray(o?.versions)?o:
  plain(o?.result)&&Array.isArray(o.result.versions)?o.result:
  plain(o?.deployment)&&Array.isArray(o.deployment.versions)?o.deployment:null;
 if(!root)return {status:"SHAPE_NOT_RECOGNIZED",versions:[]};
 const versions=root.versions;
 if(versions.length<1||versions.length>2)return {status:"UNEXPECTED_VERSION_COUNT",versions:[]};
 const mapped=versions.map(v=>({
  id:v?.version_id??v?.versionId,
  percentage:v?.percentage
 }));
 if(mapped.some(v=>!UUID.test(v.id||"")||
  typeof v.percentage!=="number"||!Number.isFinite(v.percentage)||
  v.percentage<0||v.percentage>100)||
  new Set(mapped.map(v=>v.id)).size!==mapped.length)
  return {status:"INVALID_DEPLOYMENT_VERSIONS",versions:[]};
 const sum=mapped.reduce((a,v)=>a+v.percentage,0);
 if(Math.abs(sum-100)>0.001)return {status:"TRAFFIC_NOT_100_PERCENT",versions:[]};
 return {status:"DEPLOYMENTS_IDENTIFIED",versions:mapped};
}

export function inspectVersion(json){
 const o=plain(json)?json:null;
 const roots=[o,o?.result].filter(plain);
 const extract=[];
 for(const r of roots){
  for(const item of [r?.limits?.cpu_ms,r?.settings?.limits?.cpu_ms,
   r?.metadata?.limits?.cpu_ms,r?.resources?.script?.limits?.cpu_ms]){
   if(item!==undefined&&item!==null)extract.push(item);
  }
 }
 if(!roots.length)return {status:"VERSION_SHAPE_NOT_RECOGNIZED",cpuMs:null};
 if(extract.length===0)return {status:"CPU_NOT_EXPOSED_IN_VERSION_VIEW",cpuMs:null};
 if(extract.some(x=>!validMs(x))||new Set(extract).size!==1)
  return {status:"CPU_VALUE_UNUSABLE",cpuMs:null};
 return {status:"CPU_DECLARED_IN_VERSION_METADATA",cpuMs:extract[0]};
}

function main(){
 const mode=process.argv[2];
 if(!["status","version"].includes(mode)){
  console.log("F11_H1B_PARSER_INVALID_MODE");process.exitCode=2;return;
 }
 let object;
 try{object=JSON.parse(readFileSync(0,"utf8"));}
 catch{console.log("F11_H1B_PARSE_INVALID_JSON");process.exitCode=3;return;}
 const result=mode==="status"?inspectDeployment(object):inspectVersion(object);
 console.log("F11_H1B_"+(mode==="status"?"DEPLOYMENT_JSON ":"VERSION_JSON ")+JSON.stringify(result));
 if(mode==="status"&&result.status!=="DEPLOYMENTS_IDENTIFIED")
  process.exitCode=4;
 if(mode==="version"&&["VERSION_SHAPE_NOT_RECOGNIZED","CPU_VALUE_UNUSABLE"].includes(result.status))
  process.exitCode=4;
}
const isMain=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain)main();
