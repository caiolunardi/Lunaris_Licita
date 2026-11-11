// R7 E5 HML: fail-closed OFFLINE. O config HML versionado NUNCA e publicavel.
// Mantem UUID impossivel e bucket nao provisionado. Nenhum deploy em CI.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const HML_DUMMY_D1_ID = "00000000-0000-4000-8000-000000000000";
export const HML_DUMMY_R2_NAME = "lunaris-licita-hml-r2-not-provisioned";

export function inspectHmlIsolation({ productionConfig, hmlConfig, hmlCode, ci, gitignore }) {
  const issues = [];
  let prod, hml;
  try {
    prod = JSON.parse(productionConfig);
    hml = JSON.parse(hmlConfig);
  } catch {
    return { ok: false, issues: ["invalid_json_config"] };
  }
  // Produção já possui D1 real (etapa 047). O isolamento HML exige
  // NÃO COMPARTILHAR o banco, não manter produção artificialmente sem D1.
  const prodDb=prod?.d1_databases?.[0];
  const prodDatabaseValid=Array.isArray(prod?.d1_databases) &&
    prod.d1_databases.length===1 &&
    prodDb?.binding==="DB" &&
    prodDb?.database_name==="lunaris-licita-prod" &&
    prodDb?.database_id==="8f844480-af15-4917-9d48-1a0b40e9f7ec" &&
    prodDb?.migrations_dir==="migrations";
  const productionVarsValid=prod?.vars?.APP_ORIGIN==="https://licita.lunaris.dev.br" &&
    prod.vars.LICITA_PROD_F1F2_ENABLED==="f1_f2_live" &&
    prod.vars.LICITA_PROD_F3F7_ENABLED==="f3_f7_live" &&
    !["A1_HML_ENABLED","A1_HML_STAGE","A1_HML_ORIGIN",
       "A2_HML_ENABLED","A2_HML_STAGE","A2_HML_SCOPE","ACCESS_JWKS_PIN"].some(
      key=>Object.hasOwn(prod.vars,key));
  const prodBuckets=prod?.r2_buckets??[];
  if (prod?.name!=="lunaris-licita" ||
      prod?.main!=="./web/ui/worker/index.mjs" ||
      prod?.workers_dev!==false || prod?.preview_urls!==false ||
      prod?.keep_vars!==true || !prodDatabaseValid ||
      !productionVarsValid || !Array.isArray(prodBuckets) ||
      prodBuckets.some(b=>typeof b?.bucket_name!=="string"||
        b.bucket_name.includes("-hml")||b.binding==="DB") ||
      prod?.assets?.binding!=="ASSETS" ||
      prod?.assets?.directory!=="./web/ui/dist/client" ||
      !Array.isArray(prod?.assets?.run_worker_first) ||
      prod.assets.run_worker_first.join(",")!=="/api,/api/*,/health") {
    issues.push("production_binding_or_isolation_invalid");
  }
  if (hml?.name !== "lunaris-licita-hml" ||
      hml?.name === prod?.name ||
      hml?.main !== "./web/src/hml/index.mjs" ||
      hml?.workers_dev !== false || hml?.preview_urls !== false ||
      hml?.compatibility_date !== prod?.compatibility_date) {
    issues.push("hml_identity_or_endpoint_invalid");
  }
  for (const field of ["routes","route","triggers","assets","services","queues",
                        "vars","env","secrets","unsafe","durable_objects"]) {
    if (Object.hasOwn(hml ?? {}, field)) issues.push("hml_forbidden_" + field);
  }
  if (hml?.d1_databases?.length !== 1 ||
      hml.d1_databases[0]?.binding !== "DB" ||
      hml.d1_databases[0]?.database_name !== "lunaris-licita-hml" ||
      hml.d1_databases[0]?.database_id !== HML_DUMMY_D1_ID) {
    issues.push("hml_d1_not_placeholder");
  }
  if (hml?.r2_buckets?.length !== 1 ||
      hml.r2_buckets[0]?.binding !== "R2" ||
      hml.r2_buckets[0]?.bucket_name !== HML_DUMMY_R2_NAME) {
    issues.push("hml_r2_not_placeholder");
  }
  if (typeof hmlCode !== "string" ||
      !hmlCode.includes('"hml_not_ready"') ||
      !/status:\s*503/.test(hmlCode) ||
      /createR7Handler|from\s*["'][^"']*\/r7\/|\.DB\b|\.R2\b|env\./.test(hmlCode)) {
    issues.push("hml_runtime_not_disabled");
  }
  if (!gitignore.split(/\r?\n/).includes(".wrangler/") ||
      !gitignore.split(/\r?\n/).includes(".env") ||
      !gitignore.split(/\r?\n/).includes(".dev.vars")) {
    issues.push("hml_local_secrets_not_ignored");
  }
  if (!ci.includes("node tools/check-hml-isolation.mjs") ||
      !ci.includes("wrangler deploy --dry-run --config wrangler.hml.jsonc") ||
      /wrangler deploy --config wrangler\.hml\.jsonc/.test(ci)) {
    issues.push("hml_ci_guard_missing_or_unsafe");
  }
  return { ok: issues.length === 0, issues };
}

const mainPath = process.argv[1] ? fileURLToPath(import.meta.url) : "";
if (mainPath && process.argv[1] === mainPath) {
  const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const result = inspectHmlIsolation({
    productionConfig: read("wrangler.jsonc"),
    hmlConfig: read("wrangler.hml.jsonc"),
    hmlCode: read("web/src/hml/index.mjs"),
    ci: read(".github/workflows/quality.yml"),
    gitignore: read(".gitignore")
  });
  process.stdout.write(JSON.stringify(result) + "\n");
  if (!result.ok) process.exitCode = 1;
}
