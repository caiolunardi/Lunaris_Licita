# Matriz de testes F6 — validar CI no HEAD final

Fontes: web/integration/f6-miniflare.test.mjs, web/ui/src/fulfillment/types.test.ts, web/ui/tests/e2e/f6.spec.ts, .github/workflows/f6-fulfillment.yml, e regressões F0–F5 / CI raiz / verificador context/v1.

| Invariante | Prova |
| --- | --- |
| Fail-closed | 503 sem D1/flags e no host público ainda que haja flags sintéticas |
| JWT/tenant/papel | 401 inválido/expirado; 403 outro tenant; CONSULTA sem escrita; ADMIN retificação |
| Empenho/compra | Remessas derivadas de COMPRA_ITEM, origem empreendida correta; saldo e múltiplos envios |
| Quantidade | Excedente negado sem resíduos, recusa com motivo, aceite acumulado por item e CAS |
| Nota de venda | NF emitida antes de envio, itens e parcelas em centavos fechando 100%; sem recebimentos automáticos |
| Selo | Conciliação imutável, edição posterior de identificação rejeitada |
| Retificação | Apenas ADMIN; preserva NF original e substitui via registros novos; bloqueia se crédito |
| Idempotência | Replay idêntico não duplica; alteração de conteúdo usa conflito 409 |
| ACL | Pai/filho/contas bloqueadas impedem detalhe; filtro da lista por tenant; sem parciais |
| Entrada HTTP | Origin, JSON/MIME, tamanho, campos privilegiados e cursor protegido |
| React | 390/768/1280, criação e leitura, accept/recusa, nota, selo, troca de empresa, nenhuma persistência comercial |
| Regressão | Todos F0–F5, bundle gzip JS 122880 / CSS 32768, CI geral e contexto 0 erros |

E5 funcional remota e E6 auditoria independente continuam em aberto. Pendente obter evidências de execução no SHA final, revisão de segurança/a11y externa, EXPLAIN volume e testes de concorrência entre Workers reais.

## Evidências locais
SHA funcional c86d32a2a52697c98ddcab4792b754f153403955: [F6 Workerd 18/18](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104343), [UI Chromium 28/28, TypeScript e orçamento](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104394), [CI raiz/contexto](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104327), regressões F1–F5, todos SUCCESS. JS inicial 120939/122880 bytes gzip (margem pequena para F7), CSS 7718/32768. Validar também o HEAD documental final.
