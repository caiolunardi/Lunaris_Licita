import {describe,it,expect} from "vitest";
import {fileError,maxFileSize,safeFilename,sizeText,explainReason,
 validDetail,validPreview,validCapabilities,ownerInfo} from "./types";
describe("F8 classificação, segurança e palavras compreensíveis",()=>{
 it("recusa arquivo vazio, tipo ativo e arquivo superior a 8 MiB",()=>{
  expect(fileError(null)).toBeTruthy();
  expect(fileError(new File([""],"vazio.html",{type:"text/html"}))).toBeTruthy();
  expect(fileError(new File(["%PDF"],"ok.pdf",{type:"application/pdf"}))).toBeNull();
  expect(fileError(new File([new Uint8Array(maxFileSize+1)],"enorme.pdf",{type:"application/pdf"}))).toMatch(/8 MB/);
 });
 it("normaliza nome para header seguro sem diretório ou caracteres de controle",()=>{
  expect(safeFilename("Relatório de Crédito.pdf")).toBe("Relatorio de Credito.pdf");
  expect(safeFilename("../secreto/arquivo.txt")).toBe("_secreto_arquivo.txt");
 });
 it("explica riscos de guarda em linguagem clara",()=>{
  expect(explainReason("retention_24_months_not_elapsed")).toMatch(/24 meses/);
  expect(explainReason("independent_backup_not_restored")).toMatch(/backup independente/);
  expect(sizeText(1024)).toContain("KB");
 });
 it("rejeita flag de delete e versão ilegível no contrato",()=>{
  expect(validDetail({item:{id:"d"},versions:[],owners:[],r2DeletionAuthorized:true})).toBe(false);
  expect(validPreview({eligibleForHumanReview:true,deleteR2Authorized:true,
   externalEvidenceVerified:false,reasons:[]})).toBe(false);
 });
 it("exige contrato autenticado coerente antes de habilitar upload de arquivos",()=>{
  const readOnly={mode:"prod_read",writeEnabled:false,maxFileBytes:8388608,
   r2Private:true,driveEnabled:false,externalBackupVerified:false,
   archiveCopyEnabled:false,r2DeletionAuthorized:false};
  expect(validCapabilities(readOnly)).toBe(true);
  expect(validCapabilities({...readOnly,mode:"prod_write",writeEnabled:true})).toBe(true);
  const drive={...readOnly,mode:"prod_drive",r2Private:false,driveEnabled:true,
   folderConfigured:true,writeEnabled:true};
  expect(validCapabilities(drive)).toBe(true);
  expect(validCapabilities({...drive,mode:"hml_drive"})).toBe(true);
  expect(validCapabilities({...drive,folderConfigured:false,writeEnabled:true})).toBe(false);
  expect(validCapabilities({...drive,folderConfigured:false,writeEnabled:false})).toBe(true);
  expect(validCapabilities({...readOnly,writeEnabled:true})).toBe(false);
  expect(validCapabilities({...readOnly,externalBackupVerified:true})).toBe(false);
  expect(validCapabilities({...readOnly,r2DeletionAuthorized:true})).toBe(false);
  expect(validCapabilities({...readOnly,maxFileBytes:99999999})).toBe(false);
  expect(validCapabilities({})).toBe(false);
 });
 it("o comprovante de retenção só se associa à parcela a receber",()=>{
  expect(ownerInfo.conta_receber.roles.some(x=>x[0]==="COMPROVANTE_CREDITO")).toBe(true);
  expect(ownerInfo.licitacao.roles.some(x=>x[0]==="COMPROVANTE_CREDITO")).toBe(false);
 });
});
