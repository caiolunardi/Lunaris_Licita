# LICITA-ROD-20261110-041 — A2 React F3–F7 + Worker em HML candidato

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261110-041`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** 2026-11-10, America/Sao_Paulo

## Decisão e autorização

O responsável concluiu verificações visuais de identidade, fornecedor persistente e separação Azul/Verde no A1 HML e pediu explicitamente a **próxima etapa de implementação**, não repetição de testes manuais. Avançar para A2, sem confundir sucesso visual de A1 com auditoria independente de ACL/CRUD ou homologação R7 E5/E6.

## Fonte e provas

- Fonte canônica privada: `caiolunardi/Lunaris_Licita`.
- Base preservada: branch `feat/a1-ui-hml-20261110`, PR privado #39 draft; sem merge em `main`.
- Candidato público sanitizado: `caiolunardi/Lunaris_Licita_Public`, PR #13, branch `feat/a2-react-api-synthetic-20261110`, SHA `263f5a5b88111f136a2686d114502ea5dd67f36a`.
- CI no SHA público: push run `42943712385` SUCCESS e pull_request run `42943716066` SUCCESS; suite Node/Workerd/SQLite, UI TypeScript/Vitest/build, secret scan, lab safety e dry-runs verdes. Não é prova de Cloudflare HML remoto.
- Promoção seletiva para branch privada `feat/a2-ui-hml-20261110`: somente código de cliente, helper, Worker A2 UI e testes; `web/ui/src/App.tsx` reconciliado com a A1 privada. Nenhum Context/STATUS/workflow/manifesto público sobrescreveu o privado.

## Entrega de código

1. `web/src/hml/a2-ui-entry.mjs`: F1/F2 e F3–F7 (React e API no mesmo host HML); F8–F10 e rotas desconhecidas negadas (503); estáticos nativos via `run_worker_first:["/*","!/assets/*"]` na futura configuração HML.
2. `web/ui/src/hml/a2-synthetic.ts`: cliente gera intenções `a2-test-...` e envia `X-Lunaris-Synthetic-Only: confirmed` apenas no hostname HML HTTPS. Backend A2 continua autoridade para JWT, empresa, ACL, origem, restrições TESTE, idempotência/CAS e D1.
3. Cinco páginas React F3/F4/F5/F6/F7 utilizam o envelope A2; `web/ui/src/App.tsx` libera a navegação financeira no **candidato A2**, mantendo demais módulos indisponíveis.
4. Manifesto local e preflight exclusivos A2 (`tools/a2-hml-ui-manifest.mjs`, `tools/a2-hml-ui-preflight.mjs`), proibindo R2, acesso público, vars versionadas e destino produtivo; `tools/a2-hml-predeploy-check.mjs` não possui opção de deploy.
5. Regressões Node e UI para rotas, bindings, papel de HML e mutação sintética.

## Estado real e limites

- `A2_CODIGO_CANDIDATO=IMPLEMENTADO_EM_BRANCH_PRIVADA`.
- `A2_CI_PUBLICA=PASS` apenas no SHA público acima; scripts privados de manifest e preflight precisam execução local separada.
- `A2_HML_REMOTE=NAO_PUBLICADO` nesta rodada; A1 atual permanece publicado e intocado.
- `A2_D1_SQL=NAO_EXECUTADO`; não repetir migrations/bootstrap da A1; origem de dados legados intocada.
- `A2_GATES_PRODUCAO=FECHADOS`; sem PR merge, produção, Gemini, R2/Drive, notas/documentos reais.
- A2 requer 3 flags HML dedicadas em variáveis do Worker (sem valores no Git) e configuração *sem R2*; a versão atual HML A1 contém R2, portanto troca de binding é mudança operacional para aceite explícito.
- Nome/descrição/motivo sintético fora de `TESTE - ` será rejeitado pelo backend A2: não alegar que todos os fluxos de formulário remoto já foram aprovados.
- JWKS pin temporária HML registrada com validade até 16/11/2026; correção permanente obrigatória antes de produção.

## Próxima sequência

Revisar mudanças privadas contra SHA público, executar `node tools/a2-hml-predeploy-check.mjs` no checkout correto apenas como prova local (sem deploy). Com gates verdes, revisão operacional separada dos três flags A2, alteração de bindings HML e plano de rollback antes de publicar; nenhuma dessas ações pode atingir `main` ou `lunaris-licita`. Em seguida conferir A2 sintético com evidências backend e fechar E5/E6 em etapa específica. Migração real permanece final.
