import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("Release F8/F9: F11 e Gabi fora do roteador ativo",()=>{
 const worker=read("../ui/worker/index.mjs");
 const settings=read("../ui/src/tools/SettingsTool.tsx");
 assert.doesNotMatch(worker,/f11-legacy-import|createF11ImportHandler|f11-single-operator|f10-gabi/);
 assert.doesNotMatch(settings,/LegacyMigrationPanel/);
 assert.match(worker,/runScheduledCompanyEmails/);
 assert.match(settings,/NotificationsTool/);
});
test("Release F8/F9: sem ativacao acidental de e-mail ou OAuth Drive",()=>{
 const cfg=JSON.parse(read("../../wrangler.jsonc"));
 assert.equal(cfg.vars.LICITA_PROD_F9_ENABLED,"f9_tools_live");
 for(const k of ["LICITA_PROD_EMAIL_ENABLED","LICITA_PROD_EMAIL_CRON_ENABLED",
   "LICITA_PROD_F8_DRIVE_ENABLED","LICITA_DRIVE_CONNECT_ENABLED",
   "LICITA_PROD_F11_IMPORT_APPLY_ENABLED","LICITA_SINGLE_OPERATOR_ACCESS_ENABLED"])
   assert.equal(cfg.vars[k],undefined,k+" deve exigir ativacao separada");
 assert.equal(cfg.triggers,undefined,"cron de e-mail deve ser ativado somente depois da homologacao");
});
