// Laboratório F0–F2, sem binding/flags remotas. GET não auth e HML continuam bloqueados.
import {createF1Handler} from "./f1-identity.mjs";
import {createF2Handler} from "./f2-cadastros.mjs";
const identity=createF1Handler(),records=createF2Handler();
export default {
 async fetch(request,env){
   return (await records(request,env)) ?? identity(request,env);
 }
};
