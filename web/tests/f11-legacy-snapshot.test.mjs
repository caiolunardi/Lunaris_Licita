import test from "node:test";
import assert from "node:assert/strict";
import {LEGACY_HEADERS,LEGACY_TABS,inspectLegacyWorkbook}
 from "../src/r7/legacy-snapshot-core.mjs";
const emptyBook=()=>Object.fromEntries(LEGACY_TABS.map(t=>[t,{
 headers:[...LEGACY_HEADERS[t]],rows:[]
}]));
test("live Sheets schema 21 tabs 350 fields and stable IDs, including Boletos G",async()=>{
 const book=emptyBook();
 const headers=book.Boletos.headers,row=Array(headers.length).fill(null);
 row[headers.indexOf("BoletoID")]="boleto-valid-001";
 row[headers.indexOf("Valor")]=123.45;
 book.Boletos.rows.push(row);
 const report=await inspectLegacyWorkbook(book);
 assert.equal(report.schemaFields,350);assert.equal(report.tabs,21);
 assert.equal(report.rows,1);assert.equal(report.quarantined,0);
 assert.equal(report.stats.Boletos.valid,1);
 assert.equal(report.migrationExecuted,false);
 assert.equal(report.notificationHistoryWillNeverBeDispatched,true);
});
test("reject schema drift and duplicate stable IDs; no silent omission",async()=>{
 const book=emptyBook(),h=book.Fornecedores.headers;
 const row=Array(h.length).fill("");
 row[h.indexOf("FornecedorID")]="f01";
 book.Fornecedores.rows=[row,[...row]];
 const report=await inspectLegacyWorkbook(book);
 assert.equal(report.rows,1);assert.equal(report.quarantined,1);
 assert.equal(report.exceptions[0].reason,"duplicate_stable_id");
 book.Fornecedores.headers=["invalid"];
 await assert.rejects(()=>inspectLegacyWorkbook(book),/legacy_headers_mismatch/);
});
