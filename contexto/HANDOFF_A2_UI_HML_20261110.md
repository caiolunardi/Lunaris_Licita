# Handoff — A2 UI + API F3–F7 em branch privada

**Rodada:** LICITA-ROD-20261110-041. **Candidato:** `feat/a2-ui-hml-20261110`, baseado em `feat/a1-ui-hml-20261110`, sem merge, sem deploy.

## Leia primeiro

- `STATUS.md`, `contexto/CONTINUIDADE.md`, `contexto/PENDENCIAS.md`, `contexto/rodadas/LICITA-ROD-20261110-041-a2-ui-financeiro-hml.md`.
- `web/src/hml/a2-candidate.mjs` reúne endpoints existentes F3–F7; `web/src/hml/a2-ui-entry.mjs` entrega SPA mais handler.
- `web/ui/src/hml/a2-synthetic.ts` injeta contrato test-only, sem inventar dados ou liberar autenticação.
- PR #13 no laboratório público, SHA `5fb38f2567ba20b0d3494443857c8dd9e18fb204`, CI push/PR aprovada (runs `42942488734` e `42942519698`).
- Não reprovar A2 por ausência de testes manuais repetidos da A1; reconhecer resultados de UI F1 e isolamento visual já recebidos.

## Invariantes operacionais

A1 no domínio HML já funciona e não deve ser substituída pelo candidato A2 sem uma operação separada, segura e expressamente autorizada. Não tocar em `main`, produção, SQL remoto, dados verdadeiros, R2 ou Drive real nesta integração. O arquivo de configuração local ignorado `web/ui/.wrangler/a2-hml.jsonc` deve ser criado de manifesto verificado a partir do UUID D1 HML local, nunca copiado para Git. `tools/a2-hml-predeploy-check.mjs` realiza testes/build/preflight/dry-run **sem deploy**.

O runtime A2 intencionalmente rejeita R2, e o manifesto A2 não inclui binding R2. Não eliminar a vinculação de R2 do Worker HML existente implicitamente: isso requer revisão de drift e GO operacional exclusivo HML. Aplicar as 3 flags A2 no painel HML sem divulgar valores nem desconfigurar Access/observability/keep_vars. A pin JWKS atual é temporária e não solução produtiva.

## Pendências técnicas concretas

1. Rodar o gate local privado e verificar compatibilidade do plugin Vite com a saída A2; public CI atestou alterações portadas, mas não os novos scripts privados de manifest/preflight.
2. Finalizar validação UX das entradas TESTE: A2 exige prefixo nos campos textuais e bloqueia dados pessoais, URLs, documentos, contas e valores acima do teto sintético. Formulários visuais legados podem receber respostas 403 se submetidos com texto fora do contrato; não mascarar esse comportamento.
3. Atestar A2 completa F3–F7 no HML real (papéis, empresa, leitura, comandos CAS/idempotentes, dinheiro em centavos, reversões, auditoria); esta etapa **ainda não foi feita**.
4. Não promover E5/E6 completos nem migração real até A2/A3 e auditoria independente.

**Próxima etapa de desenvolvimento:** corrigir eventuais falhas da prova local A2 e completar a integração sem abrir novas sessões de testes repetitivos de A1.
