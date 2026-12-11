import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compraFromUrl,comprasMessage} from "../../extension/chrome/protocol.mjs";
import {parseCompraId} from "../src/extension/compras.mjs";
const cases=JSON.parse(readFileSync("tests/fixtures/r164d2-public-cases.json","utf8"));
const base="https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/landing",id="a".repeat(32);
test("R164D.2: links institucionais reais e parâmetros em qualquer ordem",()=>{
 for(const c of cases){
  const a=base+"?destino=acompanhamento-compra&compra="+c.compraId,b=base+"?compra="+c.compraId+"&destino=acompanhamento-compra";
  assert.equal(compraFromUrl(a),c.compraId);assert.equal(compraFromUrl(b),c.compraId);
  const parsed=parseCompraId(c.compraId);assert.ok(parsed.numero>=90000);assert.equal(parsed.modalidade,5);
  assert.ok(comprasMessage({type:"compras-status",compraId:c.compraId},{id,frameId:0,tab:{id:1},url:a},id));
 }
});
test("R164D.2: landing só aceita destino explícito, parâmetros exatos e compra da rota",()=>{
 const c=cases[0],url=base+"?destino=acompanhamento-compra&compra="+c.compraId;
 for(const bad of [url+"&destino=acompanhamento-compra",url+"&compra="+c.compraId,url+"&x=1",url.replace("destino=acompanhamento-compra","destino=proposta"),url.replace("destino=acompanhamento-compra&",""),url.replace("/landing?","/landing-extra?"),url+"#fragment",url.replace("serpro.gov.br","serpro.gov.br.evil.invalid")]){
  assert.equal(compraFromUrl(bad),null);assert.equal(comprasMessage({type:"compras-open",compraId:c.compraId},{id,frameId:0,tab:{id:1},url:bad},id),false);
 }
 assert.equal(comprasMessage({type:"compras-documents",compraId:cases[1].compraId},{id,frameId:0,tab:{id:1},url},id),false);
});
