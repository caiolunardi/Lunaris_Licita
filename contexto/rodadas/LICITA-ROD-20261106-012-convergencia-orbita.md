# LICITA-ROD-20261106-012 — Convergência seletiva do Órbita e conclusão do núcleo

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261106-012`
- **Corte/fuso:** 2026-11-06, America/Sao_Paulo
- **Estado da rodada:** `PREPARADA` — documentação de escopo/gates; sem alteração operacional.
- **Mandato humano:** aproveitar o que for útil do antigo Órbita, mas **concluir primeiro o núcleo**, considerando desde já as integrações futuras.
- **Fonte de origem (somente leitura):** `caiolunardi/Licita`, `main` @ `7fd0d5864c0631874336d730260aefc2d8af3ca7`.
- **Fonte de destino (sem alterá-la nesta rodada):** PR #9 `fix/ddl-v1-auditoria-regras-boletos-20261106`.
- **Branch documental:** `docs/convergencia-orbita-nucleo-v1-20261106` (PR empilhada sobre #9).
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261106-012`.
- **Estado da revisão independente da DDL:** `NAO_VERIFICADO`.
- **D1 remoto, R2, Google Drive, Worker produção, Apps Script reais:** `NAO_ALTERADOS`.

## Evidências/decisões

1. [Matriz de convergência Órbita→núcleo](../../docs/architecture/CONVERGENCIA_ORBITA_NUCLEO_V1.md): identificados adaptadores PNCP/Radar, motor V2 de precificação, Agenda, Gabi, central documental, extensão e Vigia; mapeamento para serviços Worker/D1/R2 e decisão explícita de **não copiar** Supabase, Next server actions ou migrações SQL PostgreSQL.
2. [Plano de execução](../../docs/roadmap/EXECUCAO_NUCLEO_V1.md): etapas N0 a N6, critérios de aceitação e ordem de implementação; reauditoria da DDL permanece gate N0.
3. **Nenhuma migration foi modificada**; não aumentar as 39 tabelas com Agenda/Gabi/Vigia/Radar até comprovação de necessidade. Evolução aditiva futura e compatibilidade do App Script são obrigatórias.
4. **Boleto avulso sem compra** e **conta diversa recorrente sem PDF** continuam válidos; arquivos novos no R2, Drive como arquivo histórico depois de 24 meses do encerramento válido mais 30 dias de sobreposição e verificações.
5. Origem histórica real a migrar no corte final permanece **Apps Script/Sheets/Drive**. Órbita é apenas **fonte de código/contratos e testes**, não base de dados a importar ou manter sincronizada.

## Pendências honestas

- PR #9 não recebeu uma segunda auditoria independente. 101 testes SQLite locais e smoke Wrangler não comprovam API, concorrência, arquivos reais e 58 cenários funcionais.
- Estado remoto do Órbita não foi verificado; há documentos históricos em desacordo entre si. Nem todos os módulos do Órbita estavam implementados.
- Nenhum código executável foi portado ainda; não há backend D1 financeiro nem R2 ligado ao Worker.
- A decisão de convergência **não autoriza** deploy em produção, D1 de HML remoto ou importação de dados antigos.

**Próximo passo:** reauditoria independente de PR #9 com SHA congelado; só após gate iniciar o serviço Worker seguro em D1 local, com interface para módulos posteriores e testes de contrato.
