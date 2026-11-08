// Fail-closed visual deployment gate. No AI keys, D1/R2 bindings or mutable APIs.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const root=JSON.parse(readFileSync("wrangler.jsonc","utf8"));
const ui=JSON.parse(readFileSync("web/ui/wrangler.jsonc","utf8"));
const pkg=JSON.parse(readFileSync("package.json","utf8"));
assert.equal(root.name,"lunaris-licita");
assert.equal(root.main,"./web/ui/worker/index.mjs");
assert.equal(root.assets.directory,"./web/ui/dist/client");
assert.equal(root.assets.binding,"ASSETS");
assert.deepEqual(root.assets.run_worker_first,["/api","/api/*","/health"]);
assert.equal(root.assets.not_found_handling,"single-page-application");
assert.equal(root.workers_dev,false);assert.equal(root.preview_urls,false);
assert.equal(ui.workers_dev,false);assert.equal(ui.preview_urls,false);
for(const cfg of [root,ui])
 for(const key of ["d1_databases","r2_buckets","vars","env","routes","route",
  "services","durable_objects","queues","triggers","unsafe"])
  assert.equal(cfg[key],undefined,"Unsafe binding: "+key);
for(const field of ["GEMINI_API_KEY","GOOGLE_API_KEY","ACCESS_TEAM_DOMAIN","F10_RUNTIME_ENABLED"])
 assert.equal(JSON.stringify(root).includes(field),false);
assert.match(pkg.scripts["build:visual"],/npm --prefix web\/ui run build/);
console.log("F10_VISUAL_RELEASE_ONLY_NO_REAL_DATA_PASS");
