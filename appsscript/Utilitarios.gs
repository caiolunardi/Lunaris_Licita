/** Todas as entradas remotas conferem identidade antes de acessar a base. */
/** Auditoria: Confere usuário ativo/efetivo antes de acesso remoto; retorna identidade e usa permissões Google do operador. */
function autorizar_() {
  const ativo = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  const efetivo = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (!ativo || ativo !== efetivo) {
    throw new Error('Acesso não autorizado. Use sua conta Google e a implantação que executa como o usuário que acessa.');
  }
  // O Google aplica as permissões do próprio operador a Sheets e Drive.
  // O manifesto limita a primeira versão ao implantador (MYSELF).
  return ativo;
}
/** Auditoria: Serializa gravações no mesmo projeto e sempre libera a trava adquirida, inclusive quando a função falha. */
function comTrava_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(CONFIG.LOCK_MS);
  try { return fn(); } finally { lock.releaseLock(); }
}
/** Auditoria: Abre a única planilha configurada; não cria uma base paralela. */
function abrirBase_() { return SpreadsheetApp.openById(CONFIG.PLANILHA_ID); }
/** Auditoria: Obtém o contrato de uma tabela do esquema; recusa nomes arbitrários enviados pelo cliente. */
function definicao_(nome) {
  const d = ESQUEMA.find(e => e.nome === nome);
  if (!d) throw new Error('Tabela desconhecida: ' + nome);
  return d;
}
/** Auditoria: Confere cabeçalhos únicos e devolve mapa de colunas por nome, sem depender da posição de uma linha. */
function tabela_(ss, nome) {
  const d = definicao_(nome), aba = ss.getSheetByName(nome);
  if (!aba) throw new Error('Aba ausente: ' + nome + '. Prepare a base.');
  const titulos = aba.getRange(1, 1, 1, d.campos.length).getValues()[0];
  const cols = {};
  d.campos.forEach(c => {
    const indices = titulos.map((v, i) => String(v) === c ? i : -1).filter(i => i >= 0);
    if (indices.length !== 1) throw new Error('Cabeçalho incompatível: ' + nome + '.' + c);
    cols[c] = indices[0] + 1;
  });
  return { aba: aba, campos: d.campos, cols: cols };
}
/** Auditoria: Lê valores das linhas com sua posição atual; posição é transitória e nunca identidade comercial. */
function linhas_(t) {
  if (t.aba.getLastRow() < 2) return [];
  return t.aba.getRange(2, 1, t.aba.getLastRow() - 1, t.campos.length).getValues().map((v, i) => {
    const o = { _linha: i + 2 };
    t.campos.forEach(c => { o[c] = v[t.cols[c] - 1]; });
    return o;
  });
}
/** Auditoria: Busca ID único; ausência retorna null e duplicidade é erro, sem escolher a primeira linha. */
function localizar_(t, campo, id) {
  const encontrados = linhas_(t).filter(r => String(r[campo]) === String(id));
  if (encontrados.length > 1) throw new Error('ID duplicado em ' + t.aba.getName() + ': ' + id);
  return encontrados[0] || null;
}
/** Auditoria: Escapa prefixos que Sheets poderia interpretar como fórmula; preserva texto de usuário como texto. */
function textoCelula_(v) {
  // setValues interpreta '=' como fórmula, mesmo em colunas formatadas como texto.
  return typeof v === 'string' && /^[=+@\-']/.test(v) ? "'" + v : v;
}
/** Auditoria: Escreve uma linha completa mapeada por cabeçalhos e confirma os efeitos com flush. */
function inserir_(t, objeto) {
  const linha = Math.max(2, t.aba.getLastRow() + 1);
  if (linha > t.aba.getMaxRows()) t.aba.insertRowsAfter(t.aba.getMaxRows(), 100);
  const valores = new Array(t.campos.length).fill('');
  t.campos.forEach(c => { valores[t.cols[c] - 1] = textoCelula_(objeto[c] == null ? '' : objeto[c]); });
  t.aba.getRange(linha, 1, 1, valores.length).setValues([valores]);
  SpreadsheetApp.flush();
  return linha;
}
/** Auditoria: Altera somente os campos explicitamente permitidos pelo chamador; pode haver efeitos parciais entre células. */
function atualizarCampos_(t, linha, valores) {
  Object.keys(valores).forEach(c => {
    if (!t.cols[c]) throw new Error('Campo desconhecido: ' + c);
    t.aba.getRange(linha, t.cols[c]).setValue(textoCelula_(valores[c]));
  });
  SpreadsheetApp.flush();
}
/** Auditoria: Normaliza comparação de nomes sem alterar o texto original persistido. */
function normalizar_(v) {
  return String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').trim().toUpperCase();
}
/** Auditoria: Lê valores do legado em formato brasileiro; desconhecido retorna null, nunca zero presumido. */
function paraNumero_(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v == null ? '' : v).replace(/[R$\s]/g, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  return Number.isFinite(Number(s)) ? Number(s) : null;
}
/** Auditoria: Valida data civil por componentes, recusando dias inexistentes e anos fora do domínio. */
function dataIsoValida_(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const p = iso.split('-').map(Number);
  if (p[0] < 1900 || p[0] > 9999) return false;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}
/** Auditoria: Converte Date/legado para YYYY-MM-DD no fuso indicado; inválido retorna vazio para revisão. */
function paraDataIso_(v, tz) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, tz || CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  if (dataIsoValida_(s)) return s;
  const m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  const iso = m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
  return dataIsoValida_(iso) ? iso : '';
}
/** Auditoria: Constrói data no meio-dia do fuso da planilha para preservar o dia civil. */
function dataCivil_(iso, ss) {
  if (!dataIsoValida_(iso)) throw new Error('Data inválida.');
  // parseDate respeita o fuso da planilha, inclusive em execução local/UTC.
  return Utilities.parseDate(iso + ' 12:00:00', ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm:ss');
}
/** Auditoria: Fornece data de referência no fuso configurado; não usa o relógio do navegador. */
function hoje_() { return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd'); }
/** Auditoria: Gera identidade estável uma vez no planejamento, reutilizada na retomada. */
function uuid_() { return Utilities.getUuid(); }
/** Auditoria: Valida o identificador da intenção de escrita, independente do ID do documento. */
function idPedido_(v) {
  const id = String(v || '');
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(id)) throw new Error('Identificador da operação ausente ou inválido.');
  return id;
}
/** Auditoria: Calcula digest de bytes/texto para conferir arquivos, pedidos e revisões sem armazenar base64 no diário. */
function sha256_(conteudo) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, conteudo)
    .map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}
/** Auditoria: Limita conteúdo técnico antes de persistir; plano grande é recusado antes de efeitos comerciais. */
function jsonSeguro_(v) {
  const s = JSON.stringify(v);
  if (s.length > 45000) throw new Error('Registro técnico muito grande.');
  return s;
}
/** Auditoria: Aceita somente links HTTPS sem delimitadores perigosos; não baixa ou executa o conteúdo do endereço. */
function urlSegura_(url) {
  const s = String(url || '').trim();
  if (s && !/^https:\/\/[^\s<>]+$/i.test(s)) throw new Error('Use um endereço HTTPS válido.');
  return s;
}
/** Auditoria: Extrai e limita mensagem para diário/resposta sem serializar objetos de serviço. */
function mensagem_(e) { return String(e && e.message || e).slice(0, 1000); }
