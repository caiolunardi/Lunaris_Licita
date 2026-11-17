import test from "node:test";
import assert from "node:assert/strict";
import {normalizedInviteEmail,f11Enabled,createF11InvitationHandler}
 from "../ui/worker/f11-invitations.mjs";
const request=(path="/api/v1/invitations/accept")=>new Request(
 "https://licita.lunaris.dev.br"+path,{method:"POST",
 headers:{"origin":"https://licita.lunaris.dev.br","content-type":"application/json"},
 body:JSON.stringify({inviteCode:"x".repeat(43)})});
test("normalize invite email with strict address, no unsanitized claims",()=>{
 assert.equal(normalizedInviteEmail("Lunaris.Licitacoes@GMAIL.COM"),"lunaris.licitacoes@gmail.com");
 for(const bad of [" x@y.com","x@y.com ","x@@y.com","x@-y.com","x..y@y.com",
  "not-an-email",null,"a@evil\n.com"])assert.equal(normalizedInviteEmail(bad),null);
});
test("invitation gate fail closed even with production host and DB",()=>{
 const r=request(),env={APP_ORIGIN:"https://licita.lunaris.dev.br",
 DB:{prepare(){},batch(){}},LICITA_PROD_F11_INVITES_ENABLED:"f11_invites_live"};
 assert.equal(f11Enabled(r,env),false);
 assert.equal(f11Enabled(new Request("https://licita-hml.lunaris.dev.br/api/v1/invitations/accept"),env),false);
});
test("without activation, no email or membership is written",async()=>{
 let calls=0;
 const h=createF11InvitationHandler();
 const r=await h(request(),{DB:{prepare(){calls++;throw Error("DB must not be used")},
 batch(){calls++;}}});
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:"invitation_disabled"});
 assert.equal(calls,0);
});
