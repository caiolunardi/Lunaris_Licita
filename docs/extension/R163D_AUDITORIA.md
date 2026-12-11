# R163D — Revisão estática e remediação candidata
Baseline 9c4813f2f190ca9944848814cba095e154860110; CI 48687948381: 4/4 jobs, 12/12 extensão, 380 unitários, 448 integrações anteriores, 138 UI por SO, 4 Chromium F9, M022 sintética e restore PASS. Total 1120 execuções. Revisão própria, não independente. Sem acesso ao Cloudflare, sem execução de scanner externo ou testes de ataque em produção.
 
## Achados
| ID | Gravidade pré-produção | Evidência e tratamento |
|---|---|---|
| D01 | Alta | Consentimento GET mostra papel, POST recalcula sem vínculo criptográfico ao consentimento exibido; mudança de conta/papel pode ampliar escopo. Exigir intenção de autorização vinculada à sessão, empresa, parâmetros e papel antes da emissão. |
| D02 | Alta | Ausência de rate limiting persistente para emissão/exchange/status/preview. Limite por request não impede abuso repetido; implementar e testar antes de ativação. |
| D03 | Alta | Status executa até 50 consultas de referência e 150 de IAM, potencialmente acima de orçamento Worker; consulta em lote com filtro de ACL, sem oráculo de existência, validar limites. |
| D04 | Média | Prévia agrega até 20 páginas de 2 MB; impor orçamento agregado de bytes e resposta, sem truncamento silencioso. |
| D05 | Média | Escopos derivados de papel, não persistidos explicitamente; allowlist removida não invalida credencial ativa. Fixar grants versionados e rever revogação antes de ativar. |
| D06 | Média | Emissão/revogação sem eventos de auditoria integrados, retenção não definida. Resolver antes de migration produtiva. |
| D07 | Média | Parser de navegação distinto de status/preview; unificar tipo de contratação. |
| D08 | Média | Falta teste de ACL real com referência vinculada, usuário/empresa distintos, expiração, sessão revogada e rollback concorrente. CI verde não cobre esses casos. |
| D09 | Bloqueador | Topologia Access, precedência, CORS/MV3 e cliente real não homologados; rotas permanecem exclusivamente locais. |
| D10 | Bloqueador funcional | R162 importador não localizado, escrita retorna 503. Não substituir por motor paralelo. |
| D11 | Média | Status de aplicativos conectados mostra emitida mesmo quando membership/sessão revogados; corrigir antes de UI final. |
| D12 | Média | Token Bearer opaco não vinculado criptograficamente à instalação; proteger armazenamento MV3, escopos, TTL e revogação. |
 
## Decisão
NÃO APTO para publicação ou ativação remota. Pode preparar cliente local exclusivamente leitura após remediação e CI. Nenhuma migration numerada ou deploy autorizado. Auditoria independente e homologação Access permanecem gates. Não afirmar fechamento da R163D somente pelo CI anterior. A extensão não deve importar nem abrir exceções no Access antes de autorização específica.

## Remediações candidatas — segunda rodada
D01: ticket HMAC de 5 min, vinculado a hash da sessão, usuário, empresa, papel, versão, parâmetros e grants; consumo único pela restrição UNIQUE. D02: contador D1 por minuto, emissão 12 por usuário/empresa, exchange 120 global local, status 60 e preview 12 por usuário/empresa. Limite global exchange pode causar indisponibilidade compartilhada; política de borda/IP e retenção/limpeza são pendentes antes de exposição. D03/D04/D07: lote 20, orçamento PNCP e parser comum. D05: grants persistidos e allowlist verificada no HTTP. D06: eventos locais imutáveis transacionais, sem segredos; integração à trilha central e política de retenção ainda pendentes. D11: estado considera sessão, papel, versão e allowlist. D08: novos testes de consentimento, concorrência de limite, revogação e mudança de papel; ACL de referência real, expiração e rollback ainda precisam de testes. D09/D10/D12 permanecem bloqueadores/gates. Segredo EXTENSION_CONSENT_SECRET apenas fixture local, nenhum secret remoto criado. Schema ainda fora de migrations. Resultado de CI pendente.

## R163D-FINAL — candidata de validação
CI anterior 48690450899, SHA 2e88dea81d058c713527b6da6936d2cc016e6df4: 4/4 jobs, extensão 19/19, sem falhas ou skips na suíte específica. Correção RETURNING preservou os critérios. Nesta rodada foram adicionados seis testes: expiração de consentimento/código/credencial, revogação de sessão de origem, rollback por falha injetada de emissão, orçamento agregado PNCP e vínculo R6 com negativa ACL e isolamento de empresa. Total previsto 25 testes específicos. Fixtures sintéticas; relógio simulado exclusivamente no processo de teste; não há acesso ao PNCP real, Cloudflare ou dados comerciais reais. Resultado ainda pendente. Auditoria independente não realizada nesta rodada: revisão e testes pelo mesmo agente. D09/D10/D12 e integração central/retencao de auditoria, rate limit de borda permanecem gates de publicação. Nenhuma autorização de deploy. Após CI verde, candidato pode servir à preparação local do cliente exclusivamente leitura, sem afirmar certificação independente ou disponibilidade de importação.

CI 48691551980: 23/25 específicos, demais três jobs PASS. Correção 2407a2f isolou contador sintético após simulação de relógio; nenhuma mudança na política de segurança ou nos critérios. Revalidação integral solicitada pelo gestor.

CI final 48692519682, SHA ec4a9e7148ed43c4ef575359447de102a9001592: 4/4 jobs, 25/25 específicos, 828 testes backend, 138 por SO, 4 Chromium F9; 1133 execuções aprovadas. Seis adversariais finais PASS. APTO somente para cliente MV3 local de leitura; nenhum aceite de produção. Auditoria independente não realizada.
