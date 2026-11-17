// Worker Lunaris Licita: módulos operam sob gates de D1/Access e Drive opcional por empresa.
// Nenhuma migration, importação ou ativação de secrets ocorre automaticamente no deploy.
import {createF1Handler} from "./f1-identity.mjs";
import {createF2Handler} from "./f2-cadastros.mjs";
import {createF3Handler} from "./f3-finance.mjs";
import {createF4Handler} from "./f4-tenders.mjs";
import {createF5Handler} from "./f5-commercial.mjs";
import {createF6Handler} from "./f6-fulfillment.mjs";
import {createF7Handler} from "./f7-cashflow.mjs";
import {createF8Handler} from "./f8-files.mjs";
import {createDriveStorageHandler} from "./f8-drive-storage.mjs";
import {createF9Handler} from "./f9-tools.mjs";
import {createF10Handler} from "./f10-gabi.mjs";
import {requestEnvironment} from "./f8-drive-hml-env.mjs";
import {createF11InvitationHandler} from "./f11-invitations.mjs";
import {runScheduledCompanyEmails} from "./f9-email-scheduler.mjs";
const invitations=createF11InvitationHandler();
const driveStorage=createDriveStorageHandler();
const f10=createF10Handler();
const f1=createF1Handler(),f2=createF2Handler(),f3=createF3Handler(),f4=createF4Handler(),f5=createF5Handler(),f6=createF6Handler(),f7=createF7Handler(),f8=createF8Handler(),f9=createF9Handler();
export default {
 async scheduled(controller,env){
  if(controller.cron!=="*/5 * * * *")return;
  await runScheduledCompanyEmails(env,{now:controller.scheduledTime});
 },
 async fetch(request,env){
  const runtimeEnv=requestEnvironment(request,env);
  return (await invitations(request,runtimeEnv)) ?? (await driveStorage(request,runtimeEnv)) ?? (await f10(request,runtimeEnv)) ?? (await f9(request,runtimeEnv)) ?? (await f8(request,runtimeEnv)) ?? (await f7(request,runtimeEnv)) ?? (await f6(request,runtimeEnv)) ?? (await f5(request,runtimeEnv)) ?? (await f4(request,runtimeEnv)) ?? (await f3(request,runtimeEnv)) ?? (await f2(request,runtimeEnv)) ?? f1(request,runtimeEnv);
 }
};
