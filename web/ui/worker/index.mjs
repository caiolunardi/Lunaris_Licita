// Worker de laboratório F0-F3. Financeiro F3 fechado sem gate D1/JWT local.
import {createF1Handler} from "./f1-identity.mjs";
import {createF2Handler} from "./f2-cadastros.mjs";
import {createF3Handler} from "./f3-finance.mjs";
const f1=createF1Handler(),f2=createF2Handler(),f3=createF3Handler();
export default {
 async fetch(request,env){
  return (await f3(request,env)) ?? (await f2(request,env)) ?? f1(request,env);
 }
};
