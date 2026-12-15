// TEST ONLY. Carregado com `node --import <este arquivo>?legit=<porta>&log=<arquivo>` ANTES do Wrangler
// real (via argumento de linha de comando, não por variável de ambiente: o ambiente passado ao Wrangler
// é exatamente o montado pelo lançador). Isola a rede:
//  - api.cloudflare.com é encaminhado ao servidor falso "legítimo" em 127.0.0.1:<legit>;
//  - 127.0.0.1/localhost seguem para a própria porta (onde o servidor "malicioso" escuta);
//  - qualquer outro destino é recusado e registrado. Nenhum tráfego sai da máquina.
import net from "node:net";
import tls from "node:tls";
import fs from "node:fs";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
const q=new URL(import.meta.url).searchParams,legit=Number(q.get("legit")),logFile=q.get("log");
const repo=fileURLToPath(new URL("../../../../",import.meta.url));
const log=entry=>fs.appendFileSync(logFile,JSON.stringify(entry)+"\n");
const loopback=h=>h==="127.0.0.1"||h==="localhost"||h==="::1";
const {Agent,setGlobalDispatcher}=createRequire(repo+"web/ui/package.json")("undici");
setGlobalDispatcher(new Agent({connect:(opts,cb)=>{
 const h=opts.hostname;
 if(h==="api.cloudflare.com"){log({redirecionado:h});const s=net.connect({host:"127.0.0.1",port:legit},()=>cb(null,s));s.on("error",e=>cb(e));return;}
 if(loopback(h)){const s=net.connect({host:"127.0.0.1",port:Number(opts.port)},()=>cb(null,s));s.on("error",e=>cb(e));return;}
 log({bloqueado:h});cb(Object.assign(new Error("rede externa bloqueada no teste: "+h),{code:"ECONNREFUSED"}));
}}));
// Defesa adicional para clientes fora do undici.
const guard=(orig,name)=>function(...a){
 const o=typeof a[0]==="object"&&a[0]!==null?a[0]:{host:typeof a[1]==="string"?a[1]:"localhost",port:a[0]};
 const h=o.host||o.hostname||"localhost";
 if(!loopback(h)&&!o.path){log({bloqueado:h,via:name});throw Object.assign(new Error("rede externa bloqueada no teste: "+h),{code:"ECONNREFUSED"});}
 return orig.apply(this,a);
};
net.connect=guard(net.connect,"net.connect");net.createConnection=guard(net.createConnection,"net.createConnection");tls.connect=guard(tls.connect,"tls.connect");
