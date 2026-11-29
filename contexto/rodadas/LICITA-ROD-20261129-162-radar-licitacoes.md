# R161 — Radar de licitações

- **ID:** `LICITA-ROD-20261129-162`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `R161_READY_FOR_AUTHORIZED_PUBLICATION`. Esta é a homologação técnica do próprio implementador. Produção inalterada.
- **Observação de numeração:** o registro sequencial 162 corresponde à etapa de produto R161 do plano.
- **Branch:** `feat/r161-radar-20261127` (a partir de `main` `6e90f7b`)

## Mandato

Pedido do gestor em 27/11/2026 ("sim, pode fazer… audite com atenção o código que já existe no repositório do Órbita… aí você aprimora o código"). Este registro cobre a busca interna somente de consulta, sobre o núcleo PNCP da R160.

## Resultado

Auditoria do piloto: 5 problemas corrigidos e as regras boas mantidas. Entregues o serviço, as rotas, as sessões (M020) e a tela. Docker sem rede: 380 unitários, 31/31 integrações e UI 125. Detalhes no [relatório do radar](../../docs/operations/R161_RADAR_LICITACOES.md).

## Pendências

1. Autorização do gestor para backup, migrations M019/M020 em produção, merge e deploy.
2. Teste humano em produção.
3. Revisão independente.

## Produção

Gestor autorizou ("Pode publicar", 29/11/2026). backup D1 verificado (export restaurável, 61 tabelas, contagens conferidas, guardado fora do Git), M019/M020 aplicadas (ledger 0001–0020), `main` = `e80e82a`, deploy protegido `a2ab022b` → `61d0726d-50f6-4a4d-bddf-35ea33af5b49` (G1–G12, G5b, G5c). Pós-deploy (leitura): títulos 40, avisos 316, documentos 17, cache e sessões vazios; domínio e /radar 302 para Access, /privacidade 200. Rollback do Worker: `wrangler rollback a2ab022b-c731-48a3-9f9e-c135edeff739 --name lunaris-licita` (as tabelas novas podem ficar; não alteram dados existentes). Pendente: teste humano de busca real.
