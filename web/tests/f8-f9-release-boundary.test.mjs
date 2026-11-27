import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("Release F8/F9: F11 e Gabi fora do roteador ativo",async()=>{
 const worker=read("../ui/worker/index.mjs");
 const settings=read("../ui/src/tools/SettingsTool.tsx");
 // Gabi e acesso single-operator continuam fora do roteador.
 assert.doesNotMatch(worker,/f11-single-operator|f10-gabi/);
 // A F11 foi integrada ao roteador na rodada F11 (da093cb) e, desde a R148, so pode existir
 // atras da trava de codigo: o gate e o PRIMEIRO passo do fetch, antes do ambiente e de
 // qualquer handler, e a constante de bloqueio permanece true no codigo versionado.
 const fetchBody=worker.slice(worker.indexOf("async fetch(request,env){"));
 assert.ok(fetchBody.length<worker.length,"fetch do Worker ausente");
 const gate=fetchBody.indexOf("const f11Locked=f11ProdReleaseGate(request);");
 const ret=fetchBody.indexOf("if(f11Locked)return f11Locked;");
 assert.ok(gate>0&&ret>gate,"trava F11 deve ser avaliada e retornada no inicio do fetch");
 for(const later of ["requestEnvironment(","f11Attachments(","batchImporter(","importer("])
  assert.ok(fetchBody.indexOf(later)>ret,later+" nao pode preceder a trava F11");
 // R155: allowlist explicita rota+metodo para a migracao; RELEASE segue travado em codigo.
 assert.match(read("../ui/worker/f11-prod-release-gate.mjs"),/const F11_GATE_MODE="(?:R156_VERIFICACAO|R156_RELEASE|ENCERRADO)";/);
 // O painel F11 (F11B) e exibido nas Configuracoes, mas so fala com rotas legacy-* que a
 // trava responde com 503 antes de qualquer handler.
 assert.match(settings,/<LegacyMigrationPanel\b/);
 const panel=read("../ui/src/tools/LegacyMigrationPanel.tsx");
 const routes=[...panel.matchAll(/"\/(legacy-[a-z-]+)"/g)].map(m=>m[1]);
 assert.ok(routes.length>0,"rotas do painel F11 nao encontradas");
 const {f11ProdReleaseGate}=await import("../ui/worker/f11-prod-release-gate.mjs");
 for(const route of new Set(routes))for(const sub of ["apply","commit","abort","begin","next","upload"]){
  const res=f11ProdReleaseGate(new Request("https://licita.lunaris.dev.br/api/v1/companies/empresa-x/"+route+"/"+sub,{method:"POST"}));
  assert.equal(res?.status,503,route+"/"+sub+" deve ficar travada");
 }
 assert.match(worker,/runScheduledCompanyEmails/);
 assert.match(settings,/NotificationsTool/);
});
test("Release F8/F9: sem ativacao acidental de e-mail ou OAuth Drive",()=>{
 const cfg=JSON.parse(read("../../wrangler.jsonc"));
 assert.equal(cfg.vars.LICITA_PROD_F9_ENABLED,"f9_tools_live");
 for(const k of ["LICITA_PROD_F8_DRIVE_ENABLED","LICITA_DRIVE_CONNECT_ENABLED",
   "LICITA_PROD_F11_IMPORT_APPLY_ENABLED","LICITA_SINGLE_OPERATOR_ACCESS_ENABLED"])
   assert.equal(cfg.vars[k],undefined,k+" deve exigir ativacao separada");
 // R158: e-mail ativado após homologação e autorização do gestor, SOMENTE no formato exato
 // da política de deploy (cron de 5 min, binding EMAIL com remetente restrito, flags fixas).
 const pol=JSON.parse(read("../../tools/deploy/prod-deploy-policy.json")).emailNotificacoes;
 assert.deepEqual(cfg.triggers,pol.triggers);
 assert.deepEqual(cfg.send_email,pol.sendEmail);
 for(const [k,v] of Object.entries(pol.valores))assert.equal(cfg.vars[k],v,k);
 assert.ok(!cfg.vars.LICITA_EMAIL_FROM.endsWith("@gmail.com"));
});
