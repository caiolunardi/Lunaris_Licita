# LICITA-ROD-20261117-103 — Preparação de promoção seletiva F8/F9
**Escopo:** integrar código F8 da PR #50 e funcionalidades F9 de comunicação da PR #51, sem promover F11, importador, migração 0015 nem bootstrap de operadora.
**Origem:** F8 #50 (head 86082a5); F9 #51 (head 3105575); base main 38e0795.
**F8:** integração de Google Drive por empresa é código candidato. OAuth/Picker, migration 0014, credenciais e testes reais permanecem gates separados. Nenhuma conexão Drive ativada por este código.
**F9:** ferramentas e configurações com gate PROD f9_tools_live, interface de preferências e agendador candidato. Email Service, binding EMAIL, remetente, flag LICITA_PROD_EMAIL_ENABLED e cron NÃO configurados. Nenhum envio automático por mero deploy.
**F10:** interface e roteamento da Gabi continuam congelados, sem chamadas ao Gemini.
**F11:** NÃO integra módulos do importador, painel de migração, migration 0015, identidade single-operator ou dados privados. PR #51 original preservada para futura continuação.
**Homologação:** a branch de F8 teve testes anteriores a alterações posteriores; testes completos da última F8 e da F9 nova não estão comprovados. Testes locais + build e smoke autenticado obrigatórios para declarar aceite funcional. O merge NÃO é deploy no Cloudflare. Proibido afirmar envio real, OAuth real ou importação.
