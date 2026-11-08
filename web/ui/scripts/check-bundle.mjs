// Gate de orçamento F0; inspeciona artefatos reais do build Cloudflare/Vite.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { gzipSync } from "node:zlib";

const cwd = process.cwd();
const dist = resolve(cwd, "dist");
const client = existsSync(join(dist, "client", "index.html")) ? join(dist, "client") : dist;
if (!existsSync(join(client, "index.html"))) {
  console.error("F0_BUDGET_FAIL: index.html não localizado no build");
  process.exit(1);
}
function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const target = join(dir, name);
    return statSync(target).isDirectory() ? walk(target) : [target];
  });
}
const assets = walk(client);
const js = assets.filter(f => f.endsWith(".js"));
const css = assets.filter(f => f.endsWith(".css"));
if (!js.length || !css.length) {
  console.error("F0_BUDGET_FAIL: falta JavaScript ou CSS compilado");
  process.exit(1);
}
const bytes = f => gzipSync(readFileSync(f), { level: 9 }).length;
const primary = js.filter(f => !/GabiPanel[-.]/i.test(f));
const primaryBytes = primary.reduce((sum,f) => sum + bytes(f),0);
const cssBytes = css.reduce((sum,f) => sum + bytes(f),0);
const jsBudget = 120 * 1024;
const cssBudget = 32 * 1024;
for (const file of assets.filter(f => /\.(js|css)$/.test(f))) {
  console.log(`F0_ASSET ${relative(client,file)} gzip=${bytes(file)} bytes`);
}
console.log(`F0_BUDGET first_js_gzip=${primaryBytes}/${jsBudget} total_css_gzip=${cssBytes}/${cssBudget}`);
if (primaryBytes > jsBudget || cssBytes > cssBudget) {
  console.error("F0_BUDGET_FAIL: limite ultrapassado; rever dependências e code splitting.");
  process.exit(1);
}
console.log("F0_BUDGET_PASS: orçamento de transferência do build.");
