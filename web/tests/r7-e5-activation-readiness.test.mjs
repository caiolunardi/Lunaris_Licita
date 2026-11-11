import test from "node:test";
import assert from "node:assert/strict";
import {inspectActivationSource} from "../../tools/audit-e5-runtime-readiness.mjs";
test("R7 E5 readiness distinguishes D1 configured from functional attestation",()=>{
 const r=inspectActivationSource(process.cwd());
 assert.equal(r.version,1);
 assert.equal(r.releaseMode,"prod_configured_unverified");
 assert.equal(r.visualIsolationVerified,false);
 assert.equal(r.allTenPhasesLocalOnly,false); // F1/F2 têm candidato A1 separado, não production
 assert.equal(r.allTenPhasesCannotRunOnProduction,false);
 assert.equal(r.a1HmlCandidateGuarded,true);
 assert.equal(r.a1HmlDeployed,false);
 assert.equal(r.a2HmlCandidateGuarded,true);
 assert.equal(r.a2HmlDeployed,false);
 assert.equal(r.hmlTemplateStillPlaceholder,true);
 assert.equal(r.syntheticDryRunOnly,true);
 assert.equal(r.operationalReady,false);
 assert.equal(r.externalCloudflareChecked,false);
 assert.equal(r.sourceDataCopied,false);
 for(const code of ["A1_HML_CANDIDATE_NOT_DEPLOYED",
  "A2_HML_CANDIDATE_NOT_DEPLOYED","BFF_F8_F10_HOST_LOCAL_ONLY",
  "PROD_D1_CONFIGURADO_SEM_PROVA_OPERACIONAL",
  "MIGRADOR_REAL_NAO_IMPLEMENTADO",
  "E5_E2E_REMOTO_NAO_ATTESTADO","E6_INDEPENDENTE_NAO_ATTESTADA"])
  assert.ok(r.blockerCodes.includes(code));
});
test("E5 report never leaks raw source IDs, URLs, secret values, or personal data",()=>{
 const r=inspectActivationSource(process.cwd());
 const serialized=JSON.stringify(r);
 assert.doesNotMatch(serialized,/drive\.google\.com|docs\.google\.com|oauth_token|GEMINI_API_KEY|CNPJ|@gmail\.com/);
 assert.ok(r.blockerCodes.every(x=>/^[A-Z0-9_]+$/.test(x)));
});
