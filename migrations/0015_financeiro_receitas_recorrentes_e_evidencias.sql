-- M015: receitas independentes (salario, aluguel etc.) e comprovantes financeiros em Drive.
-- Aditiva, nao migra/converte contas_receber, titulos_pagar ou dados historicos.
-- Rodar com backup e preflight antes de ativar endpoints. STRICT e FKs por empresa.

CREATE TABLE fluxo_receita_regras (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 descricao TEXT NOT NULL CHECK(length(descricao) BETWEEN 3 AND 180),
 fonte TEXT NOT NULL CHECK(length(fonte) BETWEEN 2 AND 140),
 categoria TEXT NOT NULL CHECK(length(categoria) BETWEEN 2 AND 80),
 valor_cent INTEGER NOT NULL CHECK(valor_cent BETWEEN 1 AND 9007199254740991),
 dia_credito INTEGER NOT NULL CHECK(dia_credito BETWEEN 1 AND 31),
 primeira_competencia TEXT NOT NULL CHECK(primeira_competencia GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
 ultima_competencia TEXT CHECK(ultima_competencia IS NULL OR ultima_competencia GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
 ativa INTEGER NOT NULL DEFAULT 1 CHECK(ativa IN (0,1)),
 versao INTEGER NOT NULL DEFAULT 1 CHECK(versao>=1),
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 atualizado_em TEXT,
 operacao_id TEXT NOT NULL,
 UNIQUE(id,empresa_id),
 CHECK(ultima_competencia IS NULL OR ultima_competencia>=primeira_competencia)
) STRICT;
CREATE INDEX idx_fluxo_receita_regras_empresa
 ON fluxo_receita_regras(empresa_id,ativa,primeira_competencia);

CREATE TABLE fluxo_receita_lancamentos (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 regra_id TEXT,
 competencia TEXT NOT NULL CHECK(competencia GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
 descricao TEXT NOT NULL CHECK(length(descricao) BETWEEN 3 AND 180),
 fonte TEXT NOT NULL CHECK(length(fonte) BETWEEN 2 AND 140),
 categoria TEXT NOT NULL CHECK(length(categoria) BETWEEN 2 AND 80),
 valor_cent INTEGER NOT NULL CHECK(valor_cent BETWEEN 1 AND 9007199254740991),
 prevista_em TEXT NOT NULL CHECK(prevista_em GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
 estado TEXT NOT NULL DEFAULT 'PENDENTE' CHECK(estado IN ('PENDENTE','RECEBIDO','CANCELADO')),
 recebido_em TEXT CHECK(recebido_em IS NULL OR recebido_em GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
 motivo_cancelamento TEXT,
 versao INTEGER NOT NULL DEFAULT 1 CHECK(versao>=1),
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 atualizado_em TEXT,
 operacao_id TEXT NOT NULL,
 UNIQUE(id,empresa_id),
 UNIQUE(regra_id,competencia),
 FOREIGN KEY(regra_id,empresa_id) REFERENCES fluxo_receita_regras(id,empresa_id) ON DELETE RESTRICT,
 CHECK((estado='RECEBIDO' AND recebido_em IS NOT NULL) OR (estado<>'RECEBIDO' AND recebido_em IS NULL)),
 CHECK(estado<>'CANCELADO' OR length(trim(coalesce(motivo_cancelamento,'')))>=6),
 CHECK(regra_id IS NULL OR substr(prevista_em,1,7)=competencia)
) STRICT;
CREATE INDEX idx_fluxo_receita_lancamentos_empresa_data
 ON fluxo_receita_lancamentos(empresa_id,prevista_em,estado);
CREATE INDEX idx_fluxo_receita_lancamentos_regra
 ON fluxo_receita_lancamentos(empresa_id,regra_id,competencia);

CREATE TABLE fluxo_receita_eventos (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 lancamento_id TEXT NOT NULL,
 tipo TEXT NOT NULL CHECK(tipo IN ('RECEBER','ESTORNAR')),
 data_credito TEXT,
 valor_cent INTEGER NOT NULL CHECK(valor_cent BETWEEN 1 AND 9007199254740991),
 motivo TEXT,
 ator_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 operacao_id TEXT NOT NULL,
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(lancamento_id,empresa_id) REFERENCES fluxo_receita_lancamentos(id,empresa_id) ON DELETE RESTRICT,
 CHECK(tipo<>'RECEBER' OR data_credito IS NOT NULL),
 CHECK(tipo<>'ESTORNAR' OR length(trim(coalesce(motivo,'')))>=6),
 UNIQUE(id,empresa_id)
) STRICT;
CREATE INDEX idx_fluxo_receita_eventos_lancamento
 ON fluxo_receita_eventos(empresa_id,lancamento_id,criado_em);
CREATE TRIGGER trg_fluxo_receita_eventos_no_update BEFORE UPDATE ON fluxo_receita_eventos
 BEGIN SELECT RAISE(ABORT,'fluxo_receita_eventos: append-only'); END;
CREATE TRIGGER trg_fluxo_receita_eventos_no_delete BEFORE DELETE ON fluxo_receita_eventos
 BEGIN SELECT RAISE(ABORT,'fluxo_receita_eventos: append-only'); END;

-- Um arquivo pode provar conta a pagar, baixa, regra de despesa, parcela comercial,
-- credito comercial, regra de receita, lancamento de receita ou credito pessoal.
-- Exatamente UMA FK de owner por comprovante, sempre no mesmo tenant.
CREATE TABLE financeiro_anexos (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 titulo_pagar_id TEXT,
 titulo_baixa_id TEXT,
 recorrencia_id TEXT,
 conta_receber_id TEXT,
 recebimento_id TEXT,
 receita_regra_id TEXT,
 receita_lancamento_id TEXT,
 receita_evento_id TEXT,
 nome_original TEXT NOT NULL CHECK(length(nome_original) BETWEEN 1 AND 180),
 mime_type TEXT NOT NULL CHECK(mime_type IN
  ('application/pdf','image/png','image/jpeg','text/plain','application/xml')),
 tamanho_bytes INTEGER NOT NULL CHECK(tamanho_bytes BETWEEN 1 AND 8388608),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 drive_file_id TEXT NOT NULL UNIQUE,
 verificado INTEGER NOT NULL DEFAULT 1 CHECK(verificado=1),
 enviado_por TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 operacao_id TEXT NOT NULL UNIQUE,
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(titulo_pagar_id,empresa_id) REFERENCES titulos_pagar(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(titulo_baixa_id,empresa_id) REFERENCES titulo_baixas(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(recorrencia_id,empresa_id) REFERENCES recorrencias(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(conta_receber_id,empresa_id) REFERENCES contas_receber(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(recebimento_id,empresa_id) REFERENCES recebimentos(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(receita_regra_id,empresa_id) REFERENCES fluxo_receita_regras(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(receita_lancamento_id,empresa_id) REFERENCES fluxo_receita_lancamentos(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(receita_evento_id,empresa_id) REFERENCES fluxo_receita_eventos(id,empresa_id) ON DELETE RESTRICT,
 CHECK((titulo_pagar_id IS NOT NULL)+(titulo_baixa_id IS NOT NULL)+
       (recorrencia_id IS NOT NULL)+(conta_receber_id IS NOT NULL)+
       (recebimento_id IS NOT NULL)+(receita_regra_id IS NOT NULL)+
       (receita_lancamento_id IS NOT NULL)+(receita_evento_id IS NOT NULL)=1),
 UNIQUE(id,empresa_id)
) STRICT;
CREATE INDEX idx_financeiro_anexos_empresa ON financeiro_anexos(empresa_id,criado_em);
CREATE INDEX idx_financeiro_anexos_titulo ON financeiro_anexos(empresa_id,titulo_pagar_id);
CREATE INDEX idx_financeiro_anexos_regra ON financeiro_anexos(empresa_id,recorrencia_id);
CREATE INDEX idx_financeiro_anexos_receita ON financeiro_anexos(empresa_id,receita_lancamento_id);
CREATE TRIGGER trg_financeiro_anexos_no_update BEFORE UPDATE ON financeiro_anexos
 BEGIN SELECT RAISE(ABORT,'financeiro_anexos: append-only'); END;
CREATE TRIGGER trg_financeiro_anexos_no_delete BEFORE DELETE ON financeiro_anexos
 BEGIN SELECT RAISE(ABORT,'financeiro_anexos: append-only'); END;
