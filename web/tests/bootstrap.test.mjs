import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import app from "../src/index.js";

const env = { ASSETS: { fetch: async () => new Response("página", { headers: { "content-type": "text/plain" } }) } };
const call = (path, method = "GET", bindings = env) => app.fetch(new Request("https://licita.lunaris.dev.br" + path, { method }), bindings);
test("health não declara banco conectado", async () => {
  const r = await call("/health");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { status: "ok", phase: "bootstrap", data: "not_connected" });
});
test("nenhuma API de negócio fica operacional", async () => {
  for (const p of ["/api", "/api/boletos", "/api/licitacoes"]) assert.equal((await call(p)).status, 404);
  assert.equal((await call("/", "POST")).status, 405);
});
test("assets recebem proteção e ausência de binding falha de modo fechado", async () => {
  const r = await call("/");
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.match(r.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal((await call("/", "GET", {})).status, 503);
});
test("deploy mantém Workers protegido e DB exclusivo de produção", () => {
  const cfg = JSON.parse(readFileSync(new URL("../../wrangler.jsonc", import.meta.url), "utf8"));
  assert.equal(cfg.name, "lunaris-licita");
  assert.equal(cfg.workers_dev, false);
  assert.equal(cfg.preview_urls, false);
  assert.deepEqual(cfg.assets.run_worker_first, ["/api","/api/*","/health"]);
  assert.equal(cfg.main,"./web/ui/worker/index.mjs");
  assert.equal(cfg.assets.directory,"./web/ui/dist/client");
  assert.equal(cfg.keep_vars,true);
  assert.equal(cfg.vars.APP_ORIGIN,"https://licita.lunaris.dev.br");
  assert.equal(cfg.vars.LICITA_PROD_F1F2_ENABLED,"f1_f2_live");
  assert.equal(cfg.vars.LICITA_PROD_F3F7_ENABLED,"f3_f7_live");
  assert.equal(cfg.d1_databases.length,1);
  assert.equal(cfg.d1_databases[0].binding,"DB");
  assert.equal(cfg.d1_databases[0].database_name,"lunaris-licita-prod");
  assert.equal(cfg.d1_databases[0].database_id,"8f844480-af15-4917-9d48-1a0b40e9f7ec");
  assert.equal(cfg.r2_buckets,undefined);
});
