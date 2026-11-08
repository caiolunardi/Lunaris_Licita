# LICITA-ROD-20261108-021 — Plano do front-end F0–F10 e referências Órbita/Gabi

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261108-021`.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `PREPARADA` — documentação proposta, sem código ou interface implementados.
- **Mandato:** responsável autorizou expressamente usar Órbita como referência e solicitou verificar se o plano F0–F10 estava bem documentado. Autorizações para referência/documentação NÃO equivalem a merge, deploy, migração, conexão de serviços reais ou habilitar API R7.
- **Base:** PR #19 (R7, draft), commit `f1ee52fe684a8f38cf79105c4690e48467881e68`.
- **Referência imutável Órbita:** `caiolunardi/Licita@7fd0d5864c0631874336d730260aefc2d8af3ca7`.
- **Protocolo de branch:** documentação separada `docs/plano-frontend-f0-f10-20261108`, base R7; sem alterar o código.

## Entrega desta rodada
- [Plano F0–F10](../../docs/frontend/PLANO_FRONTEND_F0_F10_V1.md): arquitetura candidata, 11 etapas/22 semanas relativas, dependências, testes e escopos.
- [Matriz telas/componentes/API](../../docs/frontend/MATRIZ_TELAS_COMPONENTES_API_V1.md): 36 vistas e 68 componentes estimados, lacunas de GET/CRUD no roteador atual e links com 49 tabelas.
- [Reuso Órbita e Gabi](../../docs/frontend/REUSO_ORBITA_GABI_V1.md): fontes rastreáveis, o que adaptar, o que rejeitar, presença G0, assistente G1 read-only, sugestões G2 futuras.
- [Gates de aceite](../../docs/frontend/CRITERIOS_ACEITE_FRONTEND_V1.md): estados visuais versus backend local versus HML remota, Definition of Done, riscos e riscos de migração.
- Nenhuma migration nova, nenhum arquivo do Órbita copiado, zero código de front-end novo, zero deploy, nenhuma alteração de dados ou credenciais.

## Restrições
D1 HML 0013/49 e transações sintéticas + R2 sintético foram homologados no escopo; rollback 503 comprovado. **R7 E5 funcional, 58 E2E remotos, Drive, backup independente e E6 ainda abertos**. Roteador R7 possui 38 rotas privadas (35 POST/3 GET), permanece `test_local_only`. Reaproveitamento Órbita não dá permissão de expor API remota.

## Próxima ação
Submeter plano à revisão/decisão; abrir PR de implementação **F0 separada**, concluir spike React/Vite+Cloudflare, definir ADR visual, CI, contratos de leitura e permissões, sem mudar `main`/produção. Depois desenvolver por fatias verticais com evidência independente e backend seguro por tela. Registrar SHA final e CI deste checkpoint documental.
