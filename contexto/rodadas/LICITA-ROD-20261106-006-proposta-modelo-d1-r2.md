# LICITA-ROD-20261106-006 — Proposta de modelo D1/R2

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261106-006`
- **Corte/fuso:** 2026-11-06, America/Sao_Paulo
- **Estado da rodada:** `PREPARADA` (desenho proposto, sem aprovação do conteúdo)
- **Origem/mandato humano:** pedido em conversa para ler código do legado e iniciar modelagem D1/SQLite e R2, **sem criar banco** e com política de 24 meses para Drive.
- **Base técnica:** `caiolunardi/Lunaris_Licita`, `main@32754a7f071d2e5da81febf05b27f24b2b27b866`, histórico `historico/apps-script-v0.7.0/`.
- **Executor:** assistente com leitura GitHub e referência à documentação pública D1/R2; sem acesso a planilha/Drive real.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261106-006`
- **Verificação independente:** `NAO_VERIFICADO`
- **Aceite humano do modelo:** `NAO_VERIFICADO`

## Objetivo e limite

Produzir [proposta D1/R2](../../docs/architecture/PROPOSTA_MODELO_D1_R2_V0_1.md) com entidades, relações, regras, documentos, migração e decisões abertas. Não editar aplicativo, dados, Cloudflare, Google nem gerar migration de produção.

## Fontes inspecionadas

Código-fonte e contrato do esquema em `historico/apps-script-v0.7.0/appsscript/`: `Esquema.gs`, `CatalogoOperacional.gs`, `ValidacaoFluxo.gs`, `FluxoOperacional.gs`, `Boletos.gs`, `Recorrencias.gs`, `Financeiro.gs`, `Precificacao.gs`, `PrecificacaoMotor.gs`, `Operacoes.gs`, `DocumentosEVinculos.gs`, `Notificacoes.gs`, `Inicializacao.gs`, `Utilitarios.gs`; documentos `MODELO_DE_DADOS.md`, `ESCOPO_E_SETE_ETAPAS.md`, `CONTAS_RECORRENTES_0_7_0.md` e suíte de testes principais. A leitura do conteúdo histórico não comprova instalações e registros reais.

Referências de compatibilidade: Cloudflare D1 SQLite e FKs, D1 batches transacionais, R2 API de objetos; documentação técnica do provedor deve ser verificada novamente antes do DDL final.

## Provas e limites

Modelo escrito como **proposta**; nenhuma migration, D1 ou R2. Tabelas com novas abstrações (usuários, versões de documentos, regras de arquivamento) dependem de aprovação e ensaios. Política de 24 meses depende de encerramento real e ausência de pendências; contas desvinculadas têm regra pendente. Nenhum teste de produto no Cloudflare foi executado por este evento documental.

## Próxima ação

Revisar cardinalidades, confirmar os pontos D1-M01 a D1-M08 e confrontar fontes com o banco real antes de derivar SQL local. Não tratar PR/CI do modelo como aprovação de migração.
