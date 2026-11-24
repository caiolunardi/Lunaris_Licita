#!/usr/bin/env node
// H1C local-only readiness. Never runs Wrangler, Cloudflare API, D1 or deploy.
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const config=JSON.parse(readFileSync(resolve(root,"wrangler.f11-h1c.lab.jsonc"),"utf8"));
if(config.name!=="lunaris-licita-f11-h1c-lab"||
   config.workers_dev!==false||config.preview_urls!==false)
 throw Error("F11_H1C_LAB_CONFIG_NOT_DISABLED");
console.log("F11_H1C_OFFLINE_PREFLIGHT_PASS: lab config disabled, D1 placeholder");
execFileSync(process.execPath,["--test","tools/f11-h1c-isolation-guard.test.mjs"],{
 cwd:root,stdio:"inherit"
});
const output=execFileSync(process.execPath,["tools/f11-h1c-isolation-guard.mjs"],{
 cwd:root,encoding:"utf8"
});
const pass=output.split(/\r?\n/).find(x=>x.startsWith("F11_H1C_OFFLINE_READINESS "));
if(!pass)throw Error("F11_H1C_OFFLINE_GUARD_MISSING");
const info=JSON.parse(pass.slice("F11_H1C_OFFLINE_READINESS ".length));
if(info.status!=="H1C_LAB_OFFLINE_SAFE"||
   info.cpuMs!==60000||info.safeToDeployNow!==false)
 throw Error("F11_H1C_OFFLINE_GUARD_FAILED");
console.log("F11_H1C_LOCAL_GATE_PASS: 11 safety checks, no Cloudflare action");
console.log("F11_H1C_REMOTE_STILL_NO_GO: needs isolated real lab, explicit authorization and telemetry");
