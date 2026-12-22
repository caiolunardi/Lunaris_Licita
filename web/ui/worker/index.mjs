// Worker Lunaris Licita: módulos operam sob gates de D1/Access e Drive opcional por empresa.
// Nenhuma migration, importação ou ativação de secrets ocorre automaticamente no deploy.
import {createF1Handler} from "./f1-identity.mjs";
import {createAccountManagementHandler} from "./f1-account-management.mjs";
import {createF2Handler} from "./f2-cadastros.mjs";
import {createF3Handler} from "./f3-finance.mjs";
import {createF4Handler} from "./f4-tenders.mjs";
import {createF5Handler} from "./f5-commercial.mjs";
import {createF6Handler} from "./f6-fulfillment.mjs";
import {createF7Handler} from "./f7-cashflow.mjs";
import {createIndependentIncomeHandler} from "./f7-independent-income.mjs";
import {createFinanceEvidenceHandler} from "./f7-finance-evidence.mjs";
import {createF8Handler} from "./f8-files.mjs";
import {createDriveStorageHandler} from "./f8-drive-storage.mjs";
import {createF9Handler} from "./f9-tools.mjs";
import {createExtensionHandler} from "./r163b-extension.mjs";
import {createRadarHandler} from "./r161-radar.mjs";
import {requestEnvironment} from "./f8-drive-hml-env.mjs";
import {runScheduledCompanyEmails} from "./f9-email-scheduler.mjs";
import {f11ProdReleaseGate} from "./f11-prod-release-gate.mjs";
import {createF11ImportHandler} from "./f11-legacy-import.mjs";
import {createF11BatchHandler} from "./f11-batched-import.mjs";
import {createF11AttachmentHandler} from "./f11-document-reconciliation.mjs";
import {createPilot} from "./pilot.mjs";
const pilot=createPilot();
const extension=createExtensionHandler();
const importer=createF11ImportHandler(),batchImporter=createF11BatchHandler(),
 f11Attachments=createF11AttachmentHandler();
const driveStorage=createDriveStorageHandler(),accountManagement=createAccountManagementHandler(),
 independentIncome=createIndependentIncomeHandler(),financeEvidence=createFinanceEvidenceHandler();
const f1=createF1Handler(),f2=createF2Handler(),f3=createF3Handler(),f4=createF4Handler(),f5=createF5Handler(),f6=createF6Handler(),f7=createF7Handler(),f8=createF8Handler(),f9=createF9Handler(),radar=createRadarHandler();
export default {
 async scheduled(controller,env){
  if(controller.cron!=="*/5 * * * *")return;
  await runScheduledCompanyEmails(env,{now:controller.scheduledTime});
 },
 async fetch(request,env,ctx){
  // R148: first production code release may NOT activate F11, even if
  // keep_vars preserves unexpected historic Cloudflare variables.
  const f11Locked=f11ProdReleaseGate(request);
  if(f11Locked)return f11Locked;
  const runtimeEnv=requestEnvironment(request,env);
  return (await pilot(request,runtimeEnv,ctx)) ?? (await extension(request,runtimeEnv)) ?? (await f11Attachments(request,runtimeEnv)) ?? (await batchImporter(request,runtimeEnv)) ?? (await importer(request,runtimeEnv)) ?? (await independentIncome(request,runtimeEnv)) ?? (await financeEvidence(request,runtimeEnv)) ?? (await accountManagement(request,runtimeEnv)) ?? (await driveStorage(request,runtimeEnv)) ?? (await radar(request,runtimeEnv)) ?? (await f9(request,runtimeEnv)) ?? (await f8(request,runtimeEnv)) ?? (await f7(request,runtimeEnv)) ?? (await f6(request,runtimeEnv)) ?? (await f5(request,runtimeEnv)) ?? (await f4(request,runtimeEnv)) ?? (await f3(request,runtimeEnv)) ?? (await f2(request,runtimeEnv)) ?? f1(request,runtimeEnv);
 }
};
