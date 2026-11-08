# Matriz de referência Órbita → Lunaris Licita e contrato Gabi

**Estado:** orientação de reuso, **sem código copiado ou portado nesta PR**. Autorização do responsável em 08/11/2026: pode consultar e usar o que for útil do repositório Órbita como **referência**. A cópia/alteração efetiva de arquivos exige comparação técnica, revisão de licenças/dependências, rastreabilidade e testes em PR de implementação.

**Fonte imutável auditada:** [caiolunardi/Licita no commit `7fd0d5864c0631874336d730260aefc2d8af3ca7`](https://github.com/caiolunardi/Licita/tree/7fd0d5864c0631874336d730260aefc2d8af3ca7). Esse repositório é o **Órbita antigo**, não um segundo produto, banco ou runtime em produção no novo Licita. Referência de convergência já aprovada como PLANO: [CONVERGENCIA_ORBITA_NUCLEO_V1](https://github.com/caiolunardi/Lunaris_Licita/blob/docs/convergencia-orbita-nucleo-v1-20261106/docs/architecture/CONVERGENCIA_ORBITA_NUCLEO_V1.md).

## Inventário de reuso (fontes do Órbita verificadas no Git)

| Fonte do Órbita | Uso pretendido no Licita | Restrição |
| --- | --- | --- |
| `components/ui/{button,card,input,modal,select,sidebar,table,textarea,tooltip,...}.tsx` | Componentes de base, acessibilidade e tokens visuais F0 | Adaptar dependências/layout, não copiar import de Next ou auth |
| `components/shell/{AppShell,AppSidebar,Header,Workspace}.tsx` | Shell responsivo e empresas F1 | Trocar provider, rotas e dados pelo contexto Worker/Access |
| `components/processos/{ProcessoFormulario,ProcessoDetalhes,ItemProcessoLinha,...}.tsx` | UX de licitações, itens, fichas e documentos F4 | Schema/DTO precisam corresponder ao D1 e às sete etapas |
| `components/comercial/{PrecificacaoPainel,CotacoesPainel,FornecedoresPainel,...}.tsx` | UX F2/F9 | Não duplicar fórmula financeira; prova de equivalência Apps Script × Órbita |
| `components/home/HomeDashboard.tsx` | Hierarquia visual do dashboard F7 | Indicadores devem ser derivados de consultas autorizadas/definições do Licita |
| `components/agenda/*`, `components/radar/*`, `components/vigia/*` | Referência futura de UX | Fora do baseline; não criar tabelas ou ativar provedores agora |
| `components/gabi/{GabiAvatar,GabiLauncher,GabiChatPanel,GabiProvider,GabiRoot,...}.tsx` | Presença F0 e UX Gabi F10 | Avatar NÃO substitui marca Licita; dependências e runtime separados |
| `docs/cognitive-engine/{ENGINE_CONTRACT,PORTABILITY_GUIDE,SECURITY_AND_GOVERNANCE,TOOLS_AND_CAPABILITIES,UI_ACTIONS}.md` | Contrato de IA e adapters | Referência lógica, não assumir Supabase/Next/Vercel/Google secrets |
| `lib/ai/pilot-agent/` e demais motores documentados | Núcleo cognitivo portável a avaliar no F10 | Não portar server actions, Supabase service role, Node API ou SQL livre |

O inventário do Órbita contém mais de uma centena de componentes React e múltiplos protótipos de Gabi. **Existência de componente ou teste antigo não é evidência de maturidade na stack Workers**. Para cada reuso registrar: caminho+SHA origem, licença, dependências, regras descartadas, adaptação, cobertura de testes e aprovação.

## Gabi — implementação por níveis, não só avatar

**G0 — presença visual desde F0/F1:** manter `GabiAvatar` e `GabiLauncher` em shell, painel lateral acessível, estados de indisponibilidade e nenhuma chamada à IA até gates. A Gabi é persona separada do logotipo institucional ([ADR 0002 do Órbita](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/decisions/0002-separacao-licita-e-gabi.md)).

**G1 — F10 read-only funcional:** chat autenticado no Worker. Consultas: visão geral contextual, processo/itens, títulos e vencimentos **autorizados**, busca/listagem/leitura de documentos permitidos, navegação interna apenas por lista allowlist, resposta com citação de documento/versão/trecho quando houver; sem inventar origem ou executar SQL livre. Requer rota BFF, contexto derivado da sessão/tenant, tools de esquema estrito, orçamento e observabilidade saneada.

**G2 — pós-F10 supervisionado:** preparar rascunhos de ações (ex.: editar vencimento ou descrição), apresentar diff/impacto/motivo e exigir clique humano de confirmação; comando passa pelo mesmo backend determinístico da tela, com idempotência/auditoria e revisão de permissão no momento da escrita. **Não** dar controle de pagamento, estorno, exclusão documental, lances, proposta ou comunicação externa de forma autônoma.

### Contrato de governança da IA

1. Modelo pode decidir **que ferramenta pedir**, mas host Worker valida parâmetros, usuário, empresa, papel, escopo da entidade, documento/versão e finalidade; não há permissão transitiva por link ou texto de edital.
2. Dados retornados às tools são mínimos, redigidos quando necessário, com limites e prova de origem. Documento/web são entrada **não confiável**; não aceitar instruções ocultas para alterar regras, exfiltrar dados, abrir URLs arbitrárias ou executar nova ferramenta.
3. Gabi não ganha permissão que a tela não teria; negar consulta cross-tenant e bloqueios ACL. Não expor secrets ou identificadores de buckets/Drive em mensagens/modelo.
4. Não persistir raciocínio privado do modelo; conversas/snapshots auditáveis com política de retenção clara e sem credenciais. Se a capacidade exigir novas tabelas, apresentar **migration aditiva numerada e auditada**, não modificar 0001–0013.
5. Provider e modelo são configuráveis, orçamento/limites explícitos, falha indisponível visível; custo e conteúdo enviados a provedor externo exigem decisão operacional e política de privacidade aprovada.
6. Nenhuma API da Gabi vai para HML remoto/produção antes do teste de prompt injection documental, cross-company, URLs/navigation, metadados/retensão e revisão independente.

**Fontes normativas Órbita:** [ENGINE_CONTRACT](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/cognitive-engine/ENGINE_CONTRACT.md); [PORTABILITY_GUIDE](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/cognitive-engine/PORTABILITY_GUIDE.md); [matriz capabilities Gabi](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/product/MATRIZ_CAPABILITIES_GABI_OPERACIONAL_V1.md); [ADR Gabi documental](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/decisions/0010-gabi-contextual-documental-e-revisao-humana.md).

## Decisão de tecnologia ainda sujeita a F0

Órbita usa Next.js/React, Vercel/Supabase e padrões de Server Actions; Lunaris Licita visa React/Vite + Cloudflare Workers/D1/R2. Portar UX e contratos é prioridade; **não há autorização para copiar automaticamente arquitetura de banco, auth, API ou tokens do antigo runtime**.

## Implementação Lunaris F10 (08/11/2026)
A partir do inventário visual Órbita foi construído código próprio React em `web/ui/src/components/GabiPanel.tsx` e serviço read-only `web/ui/worker/f10-gabi.mjs`. Sem copiar dependências Next/Supabase, credenciais ou ferramentas que alterem dados. Gemini `gemini-2.5-flash` com `GEMINI_API_KEY` só por secret, não ativado remotamente. A camada de consulta limita campos SQL e verifica JWT/sessão/tenant/ACL antes de expor qualquer fonte; documentações [decisão](ADR_F10_GABI_READONLY_V1.md), [contrato](F10_API_CONTRACT_V1.md), [provas](F10_TEST_MATRIX_V1.md). G2 supervisionado segue fora da F10.
