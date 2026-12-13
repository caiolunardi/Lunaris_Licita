// Temporary H1-only deployment. No external targets or credential inputs.
// The installer injects the digest of a random challenge into its local copy.
import h1 from "./h1-api.mjs";
import {handleAuth} from "./auth.mjs";
import {callbacks,database,HML_API,HML_AUTH} from "./shared.mjs";
import {exchangeCode} from "../src/extension/auth.mjs";
import {sha256,challenge,randomSecret} from "../src/extension/crypto.mjs";
import {SecurityError} from "../src/r7/security.mjs";

function expect(ok){if(!ok)throw Error("H1_SELF_CHECK");}

// Shadow only the authorization table with ONE synthetic in-memory row.
// Run the real lookup and UPDATE predicates as SELECTs. No writes to D1,
// no real consent codes or tokens. Check the positive case as well so
// that a missing row, membership or broken query cannot pass as a denial.
export async function exercise(db){
 const code=randomSecret(),verifier=randomSecret(),redirect=callbacks[0];
 const digest=await sha256(code),proof=await challenge(verifier);
 let used=false,lookups=0,checks=0;
 const fixture=`WITH extensao_autorizacoes AS (
 SELECT 'synthetic' AS id, ? AS code_hash, ? AS redirect_uri, ? AS challenge, ? AS consumo_id,
 unixepoch()-10 AS emitido, unixepoch()+90 AS expira, unixepoch()+3600 AS session_expira,
 m.usuario_id,m.empresa_id,m.versao AS membership_version,m.papel,'synthetic' AS session_hash
 FROM usuarios_empresas m WHERE m.usuario_id='h1-leitor' AND m.empresa_id='h0-a'
 AND m.ativo=1 AND m.papel='CONSULTA') `;
 function read(q,values){
  expect(q.startsWith("SELECT ")&&!/[;]/.test(q));
  return db.prepare(fixture+q).bind(digest,redirect,proof,used?"used":null,...values).first();
 }
 const adapter={
  prepare(sql){
   return {bind(...args){return {sql,args,
    first(){
     expect(sql.startsWith("SELECT id FROM extensao_autorizacoes WHERE code_hash="));
     lookups++;
     return read(sql,args);
    },
    run(){
     expect(sql.startsWith("INSERT INTO extensao_limites("));
     return {meta:{changes:1}};
    }
   };}};
  },
  async batch(statements){
   const [{sql,args},second]=statements;
   expect(statements.length===2&&second.sql.startsWith("INSERT INTO extensao_credenciais("));
   const start="UPDATE extensao_autorizacoes AS a SET consumo_id=?,consumido=? WHERE ";
   const end=" RETURNING consumo_id";
   expect(sql.startsWith(start)&&sql.endsWith(end));
   const select="SELECT a.id FROM extensao_autorizacoes AS a WHERE "+sql.slice(start.length,-end.length);
   const values=args.slice(2);
   expect(values[2]!==proof);
   const control=values.slice();control[2]=proof;
   expect((await read(select,control))?.id==="synthetic");
   expect((await read(select,values))==null);
   checks++;
   return [{results:[]},{results:[]}];
  }
 };
 async function rejected(value){
  try{await exchangeCode(adapter,{code,code_verifier:value,redirect_uri:redirect},callbacks);}
  catch(e){
   expect(e instanceof SecurityError&&e.status===401&&e.code==="invalid_extension_credential");
   return;
  }
  throw Error("UNEXPECTED_GRANT");
 }
 await rejected(randomSecret());
 expect(lookups===1&&checks===1);
 used=true;
 await rejected(verifier);
 expect(lookups===2&&checks===1);
}

export async function selfCheck(env){
 // Call the actual auth handler in-process, never the Access login endpoint.
 const jwt=await handleAuth(new Request(HML_AUTH+"/extensao/conectados?companyId=h0-a",
  {headers:{"cf-access-jwt-assertion":"invalid-fixture"}}),
  {HML_STAGE:env.HML_STAGE,HML_DB:env.HML_DB,EXTENSION_CONSENT_SECRET:randomSecret(),
   ACCESS_TEAM_DOMAIN:"https://fixture-h1.cloudflareaccess.com",ACCESS_AUD:"fixture"},
  async()=>Response.json({keys:[]}));
 expect(jwt.status===401&&(await jwt.json()).error==="invalid_token");
 await exercise(await database(env));
}

export async function verify(request,env,pin){
 const normal=await h1.fetch(request,env);
 const key=request.headers.get("x-licita-check");
 if(normal.status!==401||request.method!=="GET"||request.url!==HML_API+"/api/v1/extension/me"||
    request.headers.has("authorization")||!/^[a-f0-9]{64}$/.test(key||"")||await sha256(key)!==pin)return normal;
 try{
  if((await normal.clone().json()).error!=="bearer_required")return normal;
  await selfCheck(env);
  normal.headers.set("x-licita-proof",await sha256("h1-ok:"+key));
 }catch{normal.headers.set("x-licita-proof","failed");}
 return normal;
}
export default {fetch(request,env){return verify(request,env,"__H1_CHECK_DIGEST__");}};
