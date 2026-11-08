# F9 — roteiro de teste com pessoas sem experiência financeira ou técnica

**Objetivo:** as funções devem explicar antes de executar, especialmente quando o usuário confunde dinheiro no banco, previsão, margem e markup. Não induzir a resposta durante os testes.

1. **Preço e resultado:** entregar dados fictícios de compra a R$ 80 e venda a R$ 100. Solicitar cálculo e perguntar diferença entre lucro R$ 20, margem 20% e markup 25%; perguntar se dinheiro já foi recebido (não).
2. **Despesas escondidas:** informar posteriormente frete e comissão e perguntar por que o preço mínimo aumentou. Exigir que não seja exibido "margem atendida" caso a taxa arredondada a centavos derrube a meta.
3. **Guardar proposta:** solicitar salvar uma cotação com nome e recuperar histórico; procurar documento/comprovante de crédito e verificar que cotação não se torna venda nem recebimento.
4. **Avisos:** pedir horários e destinatário de e-mail. Verificar se entende que **nenhum aviso é enviado** e que resumo vazio não deve virar e-mail.
5. **Permissões:** usar conta CONSULTA para calcular e tentar salvar, e outra com ADMIN para conferir equipe. Verificar diferença entre permissão de leitura, operação e administração.
6. **Revogação:** mostrar uma pessoa e pedir retirar acesso. Confirmar que entende irreversibilidade operacional, necessidade de motivo, confirmação explícita e preservação de histórico.
7. **Auditoria:** pedir "quem registrou o documento?" e localizar ação e data sem exibir JWT, chave R2 ou conteúdo de arquivo.
8. **Ajuda:** buscar "recebimento", "documento", "margem", "acesso" e navegar para a tela pretendida. Linguagem não deve exigir SQL, D1, Outbox, CAS ou R2.
9. **Acessibilidade:** teclado, foco, zoom 200%, 390/768/1280, leitor de tela, contrastes, mensagens de validação antes de save, ações destrutivas não confundíveis.
10. **Registro:** avaliar ao menos três pessoas iniciantes sem pistas; anotar erros graves, tempo, conclusão e entendimento. Corrigir e testar novamente. Os testes automatizados em Chromium não substituem essa pesquisa.

**Estado:** avaliação humana e operações externas não executadas. Registros CI locais não significam UX validada em produção.

[decisão](ADR_F9_FERRAMENTAS_ADMIN_V1.md) · [matriz](F9_TEST_MATRIX_V1.md).
