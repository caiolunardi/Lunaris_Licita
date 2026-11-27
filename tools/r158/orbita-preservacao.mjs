#!/usr/bin/env node
// R158 / Gate G — preservação e inventário SOMENTE LEITURA do backend da Orbita-Extension.
// Lê um espelho Git privado (clone --mirror) do repositório antigo; nunca altera o
// original, nunca executa o código antigo, nunca imprime valores de credenciais.
// Uso: node tools/r158/orbita-preservacao.mjs <espelho.git> <commit> <saida-privada>
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdirSync,writeFileSync,existsSync,readFileSync} from "node:fs";
import {join} from "node:path";
const [mirror,commit,out]=process.argv.slice(2);
if(!mirror||!commit||!out||!existsSync(mirror))throw Error("uso: <espelho.git> <commit> <saida>");
const git=(...a)=>execFileSync("git",["--git-dir",mirror,...a],{encoding:"buffer",maxBuffer:512*1024*1024});
const sha=git("rev-parse",commit).toString().trim();
const PATHS=[/^docs\/extension\//,/^docs\/integrations\/(COMPRAS_GOV_API_DISCOVERY|PNCP_ADAPTER_CONTRACT)\.md$/,
 /^lib\/extensao\//,/^app\/api\/extensao\//,/^app\/actions\/extensao-auth\.ts$/,/^app\/\(public\)\/extensao\//,
 /^components\/extensao\//,/^lib\/integracoes\/pncp\//,/^lib\/integracoes\/pncp-busca\//,
 /^lib\/processos\/adicionar-contratacao-pncp/,/^lib\/processos\/documentos-drive\//,
 /^app\/actions\/processos-documentos-drive\.ts$/,/^components\/processos\/ProcessoDocumentosDrivePncp\.tsx$/,
 /^docs\/validation\/FASE_3_6A/,/^supabase\/migrations\/.*pncp/i,/^app\/api\/processos\/.*documentos-pncp/];
const files=git("ls-tree","-r","--name-only","-z",sha).toString().split("\0").filter(f=>f&&PATHS.some(p=>p.test(f))).sort();
// Padrões de credenciais: reporta SOMENTE arquivo, linha e tipo — nunca o valor.
const SECRET=[["chave_privada",/-----BEGIN [A-Z ]*PRIVATE KEY-----/],["google_api_key",/AIza[0-9A-Za-z_-]{35}/],
 ["jwt",/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
 ["supabase_service",/sb_secret_[A-Za-z0-9]{20,}|service_role["']?\s*[:=]\s*["'][A-Za-z0-9._-]{30,}/],
 ["github_token",/gh[pousr]_[A-Za-z0-9]{30,}/],["atribuicao_secreta",/(?:SECRET|PASSWORD|TOKEN)\s*[:=]\s*["'][^"'\s]{24,}["']/]];
const manifest=[],findings=[],domains=new Set(),apis=new Set();
for(const f of files){
 const buf=git("show",sha+":"+f);
 manifest.push({arquivo:f,bytes:buf.length,sha256:createHash("sha256").update(buf).digest("hex")});
 const text=buf.toString("utf8");
 text.split(/\r?\n/).forEach((line,i)=>{for(const [k,re] of SECRET)if(re.test(line))findings.push({arquivo:f,linha:i+1,tipo:k});});
 for(const m of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi))domains.add(m[1].toLowerCase());
 for(const m of text.matchAll(/\/api\/(?:extensao|pncp|consulta)[A-Za-z0-9/_{}.\-[\]]*/g))apis.add(m[0]);
}
mkdirSync(out,{recursive:true});
const total=createHash("sha256").update(manifest.map(x=>x.sha256+"  "+x.arquivo).join("\n")).digest("hex");
const report={formato:"lunaris-r158-orbita-preservacao-1",repositorio:"github.com/caiolunardi/Licita",
 commit:sha,geradoEm:new Date().toISOString(),arquivos:manifest.length,sha256Manifesto:total,
 dominios:[...domains].sort(),apis:[...apis].sort(),credenciaisSuspeitas:findings,manifesto:manifest};
writeFileSync(join(out,"orbita-backend-manifesto-"+sha.slice(0,7)+".json"),JSON.stringify(report,null,1));
writeFileSync(join(out,"orbita-backend-SHA256SUMS-"+sha.slice(0,7)+".txt"),manifest.map(x=>x.sha256+"  "+x.arquivo).join("\n")+"\n");
// Cópia de preservação integral (todas as branches) em bundle Git verificável.
const bundle=join(out,"Licita-espelho-"+sha.slice(0,7)+".bundle");
execFileSync("git",["--git-dir",mirror,"bundle","create",bundle,"--all"],{stdio:"ignore"});
execFileSync("git",["bundle","verify",bundle],{stdio:"ignore"});
const bsha=createHash("sha256").update(readFileSync(bundle)).digest("hex");
writeFileSync(join(out,"Licita-espelho-"+sha.slice(0,7)+".bundle.sha256"),bsha+"  "+"Licita-espelho-"+sha.slice(0,7)+".bundle"+String.fromCharCode(10));
console.log(JSON.stringify({commit:sha,arquivos:manifest.length,sha256Manifesto:total,
 credenciaisSuspeitas:findings.length,tiposSuspeitos:[...new Set(findings.map(x=>x.tipo))],
 dominios:report.dominios.length,bundleVerificado:true,bundleSha256:bsha}));
