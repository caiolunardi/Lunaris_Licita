# LICITA-ROD-20261111-079 — F2 Órgãos integrados ao seletor F4 em PROD

- Evidência visual relatada pelo responsável: 2026-11-11 (America/Sao_Paulo).
- Aplicação: `https://licita.lunaris.dev.br`, empresa `Lunaris DEV`, D1 de produção.
- Estado: **INTEGRAÇÃO DE LEITURA F2 → F4 CONFIRMADA VISUALMENTE; PERSISTÊNCIA F5 E ESCRITA F4 AINDA PENDENTES**.

## Evidência

Após a inspeção do formulário Nova licitação (rodada 078), o responsável afirmou: `cadastrei dois orgaos e rolou`. A captura fornecida mostra o seletor de `Órgão *` aberto com duas opções reais de cadastro empresarial:
- `instituto de matematica e estatistica da usp` (grafia apresentada na captura)
- `Instituto de Psicologia da USP`.

O valor inicial `Escolha o órgão` permanece como placeholder; nenhum órgão está selecionado na captura. O formulário de nova licitação está visível, sem erro. Isso comprova que a interface F4 recebeu e está exibindo os dois registros, em consonância com o relato de cadastro concluído no módulo F2.

Conferência de código anterior: o frontend `web/ui/src/tenders/TenderPage.tsx` busca órgãos ativos da empresa via `GET /api/v1/companies/{companyId}/orgaos?state=active&limit=50`; o seletor lista `agencies.map`. O Worker F2 filtra e grava entidades por `empresa_id` sob identidade autorizada. Nenhuma escrita de licitação foi executada nesta prova.

## Limites

- O usuário **não informou** explicitamente recarga F5 após incluir os órgãos: a captura prova leitura a partir do seletor, mas não um teste deliberado de persistência após reload.
- Não foram conferidas por SQL remoto as duas linhas, a trilha de auditoria ou versões dos órgãos.
- Não considerar homologada a criação de licitação, itens, resultados, vínculos, ciclos ou a ACL negativa por esta evidência.

## Próximo passo

Confirmar uma única vez a permanência dos órgãos após F5 e reabrir `Nova licitação`. Se ambos permanecerem, considerar aprovada a prova operacional F2 cadastro/consulta com vinculação no F4 nesse cenário. A escrita F4 deve usar um processo legítimo e dados corretos em PROD; se não houver, usar homologação isolada com dados sintéticos. Evitar recriar instituições ou licitações falsas para testes e não repetir bootstrap, migrations ou deploy. R7 E5/E6 e migração legado seguem pendentes.
