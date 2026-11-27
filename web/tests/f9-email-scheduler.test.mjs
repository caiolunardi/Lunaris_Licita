import test from "node:test";
import assert from "node:assert/strict";
import {scheduledMailEnabled,mailClock,dueSlot,runScheduledCompanyEmails}
 from "../ui/worker/f9-email-scheduler.mjs";
test("mail scheduler requires explicit production and provider flags",async()=>{
 let calls=0;
 const env={APP_ORIGIN:"https://licita.lunaris.dev.br",DB:{prepare(){calls++;return {} }},
  LICITA_PROD_F1F2_ENABLED:"f1_f2_live",LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
  LICITA_PROD_F9_ENABLED:"f9_tools_live",LICITA_EMAIL_FROM:"avisos@example.com",
  EMAIL:{send:async()=>({messageId:"test"})}};
 assert.equal(scheduledMailEnabled(env),false);
 assert.deepEqual(await runScheduledCompanyEmails(env),{enabled:false,sent:0});
 assert.equal(calls,0);
 env.LICITA_PROD_EMAIL_ENABLED="email_notifications_v1";
 env.LICITA_PROD_EMAIL_CRON_ENABLED="email_cron_v1";
 assert.equal(scheduledMailEnabled(env),true);
 assert.equal(scheduledMailEnabled({...env,APP_ORIGIN:"https://licita-hml.lunaris.dev.br"}),false);
});
test("São Paulo day, slot matching 5 min, no unsolicited hourly sending",()=>{
 const now=Date.parse("2026-11-17T11:05:00Z");
 const clock=mailClock(now);
 assert.deepEqual(clock,{date:"2026-11-17",day:2,hm:"08:05",minutes:485});
 assert.equal(dueSlot({dias_semana_json:"[2]",horarios_json:'["08:02"]'},clock),"08:02");
 // R158: janela de atraso de 20 min (era 5); 07:44 fica fora, 07:59 dentro.
 assert.equal(dueSlot({dias_semana_json:"[2]",horarios_json:'["07:44"]'},clock),null);
 assert.equal(dueSlot({dias_semana_json:"[2]",horarios_json:'["07:59"]'},clock),"07:59");
 assert.equal(dueSlot({dias_semana_json:"[1]",horarios_json:'["08:05"]'},clock),null);
 assert.equal(dueSlot({dias_semana_json:"INVALID",horarios_json:'["08:05"]'},clock),null);
});
