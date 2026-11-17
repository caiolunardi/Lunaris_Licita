import test from "node:test";
import assert from "node:assert/strict";
import {mailServiceReady,sendCompanyEmail} from "../ui/worker/f9-email-sender.mjs";
const email="avisos@company.example";
test("email provider stays disabled until verified binding and production gate",async()=>{
 let count=0;const env={LICITA_EMAIL_FROM:email,EMAIL:{send:async()=>{count++;return {messageId:"x"}}}};
 assert.equal(mailServiceReady(env),false);
 await assert.rejects(()=>sendCompanyEmail(env,{to:"a@example.com",subject:"A",text:"Message hello world"}),
  e=>e.code==="email_adapter_unavailable");
 assert.equal(count,0);
});
test("never spoof Gmail sender, validate recipient before delivery",async()=>{
 let count=0;const env={LICITA_PROD_EMAIL_ENABLED:"email_notifications_v1",
 LICITA_EMAIL_FROM:"lunaris.licitacoes@gmail.com",
 EMAIL:{send:async()=>{count++;return {messageId:"x"}}}};
 assert.equal(mailServiceReady(env),false);
 env.LICITA_EMAIL_FROM=email;
 assert.equal(mailServiceReady(env),true);
 await assert.rejects(()=>sendCompanyEmail(env,{to:"not-email",subject:"A",text:"Message hello world"}),
  e=>e.code==="email_message_invalid");
 assert.equal(count,0);
 const result=await sendCompanyEmail(env,{to:"a@example.com",subject:"Aviso",text:"Mensagem de teste para notificação."});
 assert.equal(result.messageId,"x");assert.equal(count,1);
});
test("unknown acceptance from Email Service is uncertain, never claim delivered",async()=>{
 const env={LICITA_PROD_EMAIL_ENABLED:"email_notifications_v1",LICITA_EMAIL_FROM:email,
 EMAIL:{send:async()=>({})}};
 await assert.rejects(()=>sendCompanyEmail(env,{to:"a@example.com",subject:"Aviso",text:"Mensagem de teste para notificação."}),
  e=>e.code==="email_delivery_uncertain");
});
