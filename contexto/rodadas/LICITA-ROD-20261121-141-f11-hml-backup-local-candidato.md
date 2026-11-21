# LICITA-ROD-20261121-141 — Backup local HML sob autorização explícita, sem restauração

- **Data:** 21/11/2026
- **Estado:** `PREPARADO_NAO_EXECUTADO` — aguardando decisão do gestor e prova operacional no Windows
- **PR:** #71 draft, branch `feat/f11d-reconciliacao-anexos-20261120`
- **Escopo:** proteção dos dados existentes no D1 `lunaris-licita-hml`; **nenhuma** migração/DDL/DML/Worker/deploy/PROD, sem acesso a Drive.
- **Autorização:** backup local NÃO realizado neste checkpoint. O script exige o switch explícito `-ConfirmHmlExport` para fazer uma exportação remota somente-leitura para arquivo local privado. Sem flag, não chama a Cloudflare.

## Base comprovada

- F11D candidata: **37/37 gates locais**, Workerd HTTP/D1/Node; sem deploy e sem uso de planilhas reais.
- H0: D1 PROD encontrado por nome e UUID, D1 HML existente na mesma conta, com UUID diferente; 17/17 testes.
- R138: HML com **49 tabelas**, **255 triggers**, `0/4` tabelas F11; 8/8 testes.
- R139: HML não vazia, seis tabelas principais com dados; 8/8 testes.
- R140: **10/10 testes Windows PASS**, todas as 49 tabelas contadas, **6 tabelas não vazias, 10 linhas de aplicação no total**: `empresas=3`, `usuarios_empresas=3`, `usuarios=1`, `operacoes=1`, `fornecedores=1`, `eventos_auditoria=1`. Outras 43 vazias. `QUICK_CHECK_OK`, `FOREIGN_KEYS_OK` 0 violações, `F11_HML_FULL_READONLY_AUDIT_PASS` e `F11_HML_NO_REMOTE_WRITE`. A auditoria de contagem e os PRAGMAs não foram uma única transação/snapshot. Nenhum backup feito.
- **Não presumir** que os 10 registros sejam descartáveis ou que um `quick_check` OK prove toda a aplicação íntegra. Preservar HML.

## Fontes Cloudflare e precauções

- Documentação oficial: <https://developers.cloudflare.com/d1/wrangler-commands/>: `wrangler d1 export lunaris-licita-hml --remote --output=<arquivo>` exporta schema e dados; a opção `--skip-confirmation` é suportada para export.
- <https://developers.cloudflare.com/d1/best-practices/import-export-data/> confirma **export pode bloquear outros pedidos ao banco enquanto ocorre**; isso exige execução consciente fora de horário de uso da HML. Export não suporta tabelas virtuais e pode sofrer perda de precisão em inteiros gigantes — se falhar ou houver essa condição, **não considerar backup válido**. Sem importar/restaurar, um `.sql` com hash ainda **não comprova recuperabilidade**.
- <https://developers.cloudflare.com/d1/reference/time-travel/> descreve recuperação Time Travel até 30 dias no plano Paid **para bancos da infraestrutura compatível**. Não supor que HML use backend `version=production` sem conferir `wrangler d1 info` (somente leitura); não executar `time-travel restore`.
- Dados potencialmente pessoais podem existir no SQL; manter fora do repositório, não sincronizar com Drive, não compartilhar no chat ou GitHub; limitar acesso ao perfil local. Backup local **não é criptografado automaticamente**. Não anexar .sql nem hashes com dados pessoais ao PR. O hash SHA256 do arquivo é apenas prova de identidade/integridade do arquivo exportado, não prova de restauração.

## Artefatos sem execução

- `tools/f11-hml-export-local.ps1`: **sem flag => sem chamada remota**. Com `-ConfirmHmlExport`, revalida `d1 list --json` com HML/PROD UUID distintos via parser H0, exporta **apenas** `lunaris-licita-hml` (schema + dados) para `%LOCALAPPDATA%\LunarisLicita\HML-Backups`, nome único e extensão `.sql`, verifica arquivo e SHA256, grava manifesto local `.json` com `restoreTested=false` e `migrationApproved=false`. Não imprime conteúdo SQL ou dados pessoais, não usa D1 `execute`, `migrations`, `deploy` ou `restore`. Falha: descarta apenas arquivo parcial único criado pela própria execução.
- `tools/f11-hml-export-local.test.mjs`: **6 verificações estáticas** de opção explícita, banco allowlisted, isolamento antes do export, ausência de comandos de escrita, saída local separada e ausência de dump no log. A lógica dos invariantes foi avaliada no código remoto; **a suíte Node/PowerShell ainda não foi executada no Windows**. Não alegar backup já realizado.
- `wrangler.jsonc` PROD e `wrangler.hml.jsonc` HML OFFLINE/503 permanecem intocados.

## Procedimento manual — requer autorização expressa do operador

Apenas inspecionar o script, sem conexão Cloudflare (não faz backup):

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
node --test tools/f11-hml-export-local.test.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-hml-export-local.ps1
```

Para **autorizar e efetuar exclusivamente export local HML**, após compreender o impacto temporário sobre requests de HML:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-hml-export-local.ps1 -ConfirmHmlExport
```

A execução dessa segunda linha constitui confirmação explícita de exportação SOMENTE da HML. **Não há autorização implícita** para restaurar, criar D1, escrever em HML/PROD, rodar M016–M018, BEGIN, flags, merge, deploy ou mover os 486 registros/17 PDFs reais.

## Critérios para próximo gate

1. Export HML feito em perfil local privado e hash SHA256 registrado apenas como identificador do arquivo, `restoreTested=false`.
2. Planejar restauração verificável para **outro D1 isolado descartável**, com nome distinto de `lunaris-licita-hml` e de `lunaris-licita-prod`; qualquer criação/importe depende de autorização separada. Se não houver ambiente descartável, **NO-GO** migrações na HML existente.
3. Verificar configuração do CPU Workers Paid efetiva no deployment (60 segundos são alvo, `wrangler.jsonc` ainda não declara `limits.cpu_ms`), Access/Drive e H1/H2 carga sintética.
4. Só depois de gates HML aprovados planejar corte PROD, backup PROD e migração do legado.
