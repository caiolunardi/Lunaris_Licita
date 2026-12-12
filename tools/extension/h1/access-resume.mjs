import {check,hash,verify} from "../h0/plan.mjs";
import {checkEdge,checkAccess,membership} from "./plan.mjs";

// The proof and authorization Workers were deployed separately on 12/12.
// The hashes identify version UUIDs, not bundle contents.
const pins={
 edge:["e800d704","850e4ca47abc5f87c0fe9eee9d453ca8b811084b05caa1d783260c477b1aa55c"],
 auth:["ad67f14f","5b293ff129203c171d4f819b26337ae03f097d3e24869cf8355fda4209cc1710"]
};
export function pinnedVersion(kind,id){
 check(Object.hasOwn(pins,kind),"COMPONENTE_INVALIDO");
 const [prefix,digest]=pins[kind];
 check(typeof id==="string"&&id.startsWith(prefix+"-")&&hash(id)===digest,
  kind==="edge"?"BORDA_DIVERGENTE":"AUTH_DIVERGENTE");
 return id;
}

// Only the known pre-link state is admissible. No second insertion, no
// automatic recovery from an ambiguous or partially applied D1 write.
export async function resumeAccess({readOnly,p,ready,checkVersions,query,send,observe,link,activate,emit}){
 check(typeof readOnly==="boolean","MODO_INVALIDO");
 const hosts=async()=>{
  await observe("PROPAGACAO_DA_BORDA",()=>checkEdge(send));
  await observe("ACCESS",()=>checkAccess(send,p));
 };
 checkVersions();
 emit("H1_VERSOES_OK",{edge:pins.edge[0],auth:pins.auth[0]});
 await hosts();
 emit("H1_ACCESS_REDIRECT_OK");
 verify(query,ready);
 emit("H1_INVENTARIO_OK",{migracoes:23,tabelas:75});
 checkVersions();
 if(readOnly)return emit("H1_ACCESS_VERIFICADO");
 const {insert,confirm}=membership(p);
 await observe("ACCESS",()=>checkAccess(send,p));
 link(insert);
 verify(query,[[confirm,[{total:1}],"VINCULO"],["PRAGMA foreign_key_check",[],"FK"],ready.at(-1)]);
 emit("H1_CONSULTA_OK");
 await hosts();
 checkVersions();
 activate();
}
