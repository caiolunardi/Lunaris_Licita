# LICITA-ROD-20261111-080 — Órgãos F2 persistidos após F5; próximo teste de licitação F4

- Data: 2026-11-11 (America/Sao_Paulo).
- Ambiente: `https://licita.lunaris.dev.br`, empresa `Lunaris DEV`, D1 produção.
- Estado: **PERSISTÊNCIA BÁSICA DE ÓRGÃOS F2 E INTEGRAÇÃO COM SELETOR F4 CONFIRMADAS PELO RESPONSÁVEL; CRIAÇÃO DE LICITAÇÃO PENDENTE**.

## Evidência

Na rodada 079, o responsável informou ter cadastrado dois órgãos e mostrou opções no seletor `Órgão` de `Nova licitação`:
- Instituto de Matemática e Estatística da USP;
- Instituto de Psicologia da USP.

Neste turno, o responsável declarou expressamente: `dei f5 e os orgaos estao la, vou cadastrar uma licitaçao`. Portanto, os órgãos permanecem disponíveis após recarregar a página, comprovando **persistência operacional de leitura do cadastro interligado F2→F4 neste cenário**. Não foi realizada conferência SQL independente nem teste de isolamento com segundo usuário/empresa.

## Próximo passo instruído ao responsável

Cadastrar **uma licitação legítima**, selecionando um órgão ativo e preenchendo número, ano e demais dados corretos do processo. Valores, prazos e decisões devem refletir o edital e o estado real; é permitido manter `PENDENTE` e `Em análise` quando apropriado. Não inventar vitória, empenho, faturamento ou receitas em produção. Depois de salvar: F5, consultar a listagem e abrir ficha para confirmar persistência e começar provas de itens.

## Limites

- **F2 Órgãos:** cadastro relatado, seleção e persistência pós-F5 confirmadas.
- **F4 Licitações:** formulário, seletor e listagem visualmente disponíveis; **ainda não há licitação cadastrada confirmada neste turno**, nem itens, decisões, ciclos ou resultados.
- Sem alterações de código, Workers, banco ou configurações nesta rodada; a documentação é o único artefato alterado. R7 E5/E6 e migração do legado seguem pendentes.
