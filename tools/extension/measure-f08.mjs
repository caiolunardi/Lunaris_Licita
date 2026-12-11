// Run with node --expose-gc. Synthetic inputs only. Sample live ArrayBuffers
// while a stream is open and after hashing, not RSS or total isolate memory.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readSelectedPdf} from "../../web/src/extension/document-preflight.mjs";

const entry = {
 identity: "pncp:11222333000144:2026:1",
 sequencial: 1,
 url: "https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/1"
};
const memory = () => process.memoryUsage().arrayBuffers;
async function probe(size, declared) {
 const chunk = new Uint8Array(Math.min(size, 65536));
 chunk.set(new TextEncoder().encode("%PDF-"));
 const hash = createHash("sha256");
 let remaining = size, streaming = 0;
 const headers = {"content-type":"application/pdf"};
 if (declared) headers["content-length"] = String(size);
 const response = new Response(new ReadableStream({
  pull(controller) {
   streaming = Math.max(streaming, memory() - start);
   if (!remaining) return controller.close();
   const part = chunk.subarray(0, Math.min(remaining, chunk.length));
   hash.update(part);
   controller.enqueue(part);
   remaining -= part.length;
  }
 }, {highWaterMark:0}), {headers});
 global.gc();
 const start = memory();
 const file = await readSelectedPdf(entry, {fetchFn:async () => response});
 const after = memory() - start;
 assert.equal(file.size, size);
 assert.equal(file.sha256, hash.digest("hex"));
 return {size, declared, streaming, after, backing:file.bytes.buffer.byteLength};
}
assert.equal(typeof global.gc, "function", "Use node --expose-gc");
await probe(1024, true);
for (const size of [4096, 8*1024*1024]) {
 for (const declared of [true, false]) console.log(JSON.stringify(await probe(size, declared)));
}
