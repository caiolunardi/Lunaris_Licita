// 0.9.0: formatos de anexo aceitos pelo piloto. A leitura padrão (sem attachments) segue só PDF.
import test from "node:test";
import assert from "node:assert/strict";
import {readSelectedPdf,attachmentName,refusedTitle,ATTACHMENT_MIME} from "../src/extension/document-preflight.mjs";
const entry=title=>({identity:"pncp:04071106000137:2026:73",sequencial:4,title,
 url:"https://pncp.gov.br/pncp-api/v1/orgaos/04071106000137/compras/2026/73/arquivos/4"});
const read=(hex,title,{type="application/octet-stream",length=true,...opts}={})=>{
 const bytes=Buffer.concat([Buffer.from(hex,"hex"),Buffer.from(" conteúdo do órgão")]);
 return readSelectedPdf(entry(title),{attachments:true,sleep:async()=>{},...opts,
  fetchFn:async()=>new Response(bytes,{headers:{"content-type":type,...(length?{"content-length":String(bytes.length)}:{})}})});
};
const zip="504b0304",ole="d0cf11e0a1b11ae1",pdf="255044462d";
test("anexos · a assinatura decide o formato; o título só escolhe dentro da família",async()=>{
 for(const [hex,title,format] of [[pdf,"Edital.pdf","pdf"],[zip,"Edital.zip","zip"],[zip,"Planilha.xlsx","xlsx"],[zip,"Minuta.DOCX","docx"],
  [zip,"Edital.pdf","zip"],[zip,"Sem extensão","zip"],[ole,"Termo.doc","doc"],[ole,"Custos.xls","xls"],["526172211a0700","Projeto.rar","rar"],
  ["377abcaf271c","Projeto.7z","7z"],["7b5c727466","Minuta.rtf","rtf"],["ffd8ffe0","Foto.jpeg","jpg"],["89504e470d0a1a0a","Croqui","png"]]){
  const f=await read(hex,title);
  assert.equal(f.mime,ATTACHMENT_MIME[format],title);assert.ok(f.name.startsWith("04 - ")&&f.name.endsWith("."+format),f.name);
 }
});
test("anexos · executável, página HTML, OLE sem tipo e texto são recusados em definitivo",async()=>{
 for(const [hex,title,opts] of [["4d5a9000","setup.pdf"],[ole,"arquivo"],["3c68746d6c3e","Edital.pdf",{type:"text/html"}],["3c68746d6c3e","Edital.pdf"],[zip,"dados.zip",{type:"application/json"}]])
  await assert.rejects(read(hex,title,opts),{code:"document_format_not_supported",status:415},title);
 assert.equal(refusedTitle("Programa.EXE"),true);assert.equal(refusedTitle("Edital v2.0"),false);assert.equal(refusedTitle(null),false);
});
test("anexos · PDF sem marcador final vale quando o tamanho declarado foi conferido",async()=>{
 assert.equal((await read(pdf,"Assinado.pdf",{type:"application/pdf"})).mime,"application/pdf");
 await assert.rejects(read(pdf,"Cortado.pdf",{type:"application/pdf",length:false}),{code:"document_integrity_unconfirmed"});
 await assert.rejects(read(pdf,"Laboratório.pdf",{type:"application/pdf",attachments:false}),{code:"document_integrity_unconfirmed"});
 await assert.rejects(read(zip,"Edital.zip",{attachments:false}),{code:"document_format_not_supported"});
});
test("anexos · nome do arquivo sem caminho, controle, inversão de texto ou extensão enganosa",()=>{
 assert.equal(attachmentName("../../Edital\u202Efdp.exe\u0000",2,"zip"),"02 - ..-..-Edital-fdp.exe-.zip");
 assert.equal(attachmentName("Edital 10/2026: final.PDF",1,"pdf"),"01 - Edital 10-2026- final.pdf");
 assert.equal(attachmentName("   ",12,"pdf"),"12 - Anexo.pdf");
 assert.ok(attachmentName("x".repeat(500),3,"docx").length<130);
});
