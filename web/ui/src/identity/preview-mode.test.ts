import {describe,expect,it} from "vitest";
import {isIdentityDemoHost} from "./preview-mode";

describe("F1: demonstração apenas no laboratório",()=>{
  it("permite fixtures nos três endereços locais",()=>{
    for(const host of ["localhost","127.0.0.1","licita.local.test"])
      expect(isIdentityDemoHost(host)).toBe(true);
  });
  it("não apresenta identidade fictícia no domínio produtivo ou HML",()=>{
    for(const host of ["licita.lunaris.dev.br","licita-hml.lunaris.dev.br",
      "acervo.lunaris.dev.br","evil.example",""]) {
      expect(isIdentityDemoHost(host)).toBe(false);
    }
  });
});
