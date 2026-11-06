/** A preparação faz um lote por chamada; repetir completa o restante sem regenerar IDs. */
/** Auditoria: Endpoint autenticado: executa um lote de preparação com trava; repetir preserva IDs e colunas antigas. */
function prepararBase() {
  autorizar_();
  return comTrava_(() => prepararBase_(abrirBase_()));
}
/** Auditoria: Endpoint autenticado somente de leitura da estrutura/preparação; não inicia migração. */
function diagnosticarBase() {
  autorizar_();
  return comTrava_(() => diagnostico_(abrirBase_()));
}
/** Auditoria: Detecta títulos conflitantes, fórmulas novas e IDs/versões inválidos antes de preparar dados. */
function inspecionarEstrutura_(ss) {
  const conflitos = [];
  ESQUEMA.forEach(d => {
    const aba = ss.getSheetByName(d.nome);
    if (!aba) return;
    const largura = Math.min(d.campos.length, aba.getMaxColumns());
    const altura = Math.max(1, aba.getLastRow());
    const valores = aba.getRange(1, 1, altura, largura).getValues();
    const formulas = aba.getRange(1, 1, altura, largura).getFormulas();
    d.campos.forEach((c, j) => {
      if (j >= largura) return;
      const titulo = String(valores[0][j] || '');
      if (titulo && titulo !== c) conflitos.push(d.nome + ': coluna ' + (j + 1) + ' contém "' + titulo + '", esperado "' + c + '".');
      if (!titulo && valores.some((l, i) => i > 0 && (l[j] !== '' || formulas[i][j]))) {
        conflitos.push(d.nome + ': coluna ' + (j + 1) + ' sem título já contém dados.');
      }
      if (formulas.some(l => l[j]) && j >= d.legadas) conflitos.push(d.nome + '.' + c + ': fórmula em coluna controlada pelo app.');
    });
    // Auditoria: classificações já preenchidas devem ser coerentes antes de efeitos estruturais.
    if (d.nome === 'Boletos' && String(valores[0][d.campos.indexOf('TipoBoleto')] || '') === 'TipoBoleto') {
      valores.slice(1).forEach((linha, indice) => {
        const r = {}; d.campos.forEach((c, j) => { r[c] = linha[j] == null ? '' : linha[j]; });
        if (!registroBoleto_(r)) return;
        try { conferirClassificacaoBoleto_(r); } catch (e) { conflitos.push('Boletos: linha ' + (indice + 2) + ': ' + mensagem_(e)); }
      });
    }
    const chave = d.nome === 'Fornecedores' ? 'FornecedorID' : d.campos[0] === 'Fornecedor' ? 'BoletoID' : d.campos[0];
    const j = d.campos.indexOf(chave), vistos = new Set();
    if (j < largura) valores.slice(1).forEach(l => {
      const id = String(l[j] || '');
      if (!id) return;
      if (vistos.has(id)) conflitos.push(d.nome + ': chave duplicada ' + id + '.');
      vistos.add(id);
    });
    // Metadados incompletos são retomáveis; versões preenchidas inválidas não são corrigidas silenciosamente.
    const vi = d.campos.indexOf('Versao');
    if (vi >= 0 && vi < largura) valores.slice(1).forEach(l => {
      if (l[vi] !== '' && (!Number.isInteger(Number(l[vi])) || Number(l[vi]) < 1)) conflitos.push(d.nome + ': versão de registro inválida.');
    });
  });
  return conflitos;
}
/** Auditoria: Cria cabeçalhos/abas faltantes, migra extensões em lotes e só libera escrita após conferência completa. */
function prepararBase_(ss) {
  const conflitos = inspecionarEstrutura_(ss);
  if (conflitos.length) return { pronta: false, estado: 'PRECISA_REVISAO', conflitos: conflitos, appVersao: CONFIG.APP_VERSAO };
  const legadoAntes = assinaturaLegado_(ss);
  const existente = ss.getSheetByName('Configuracoes');
  if (existente && existente.getLastRow() > 1 && existente.getRange(1, 1).getValue() === 'Chave') {
    const versao = configLer_(tabela_(ss, 'Configuracoes'), 'VersaoEsquema');
    if (!versaoPreparavel_(versao)) return { pronta: false, estado: 'PRECISA_REVISAO', conflitos: ['Versão do esquema diferente. Não executar uma versão antiga sobre uma base mais nova.'] };
    // Migração altera os hashes comerciais: concluir pedidos antigos antes de qualquer efeito estrutural.
    if (versao && versao !== CONFIG.ESQUEMA_VERSAO && ss.getSheetByName('Operacoes') && linhas_(tabela_(ss, 'Operacoes')).some(o => o.OperacaoID && !['CONCLUIDA','RECUSADA'].includes(o.Estado))) {
      return {pronta: false, estado: 'PRECISA_REVISAO', conflitos: ['Há pedido pendente. Conclua a recuperação na versão anterior antes de atualizar a base.']};
    }
  }
  // Não alterar nem assumir fuso/localidade dos dados existentes.
  const criadas = [];
  ESQUEMA.forEach(d => {
    let aba = ss.getSheetByName(d.nome);
    if (!aba) { aba = ss.insertSheet(d.nome); criadas.push(d.nome); }
    if (aba.getMaxColumns() < d.campos.length) aba.insertColumnsAfter(aba.getMaxColumns(), d.campos.length - aba.getMaxColumns());
    const titulos = aba.getRange(1, 1, 1, d.campos.length).getValues()[0];
    // Escrever somente cabeçalhos ausentes, em grupos contíguos; nunca regravar títulos legados existentes.
    let inicio = -1;
    for (let i = 0; i <= d.campos.length; i++) {
      if (i < d.campos.length && titulos[i] === '') { if (inicio < 0) inicio = i; }
      else if (inicio >= 0) {
        aba.getRange(1, inicio + 1, 1, i - inicio).setValues([d.campos.slice(inicio, i)]);
        inicio = -1;
      }
    }
  });
  const cfg = tabela_(ss, 'Configuracoes');
  const estadoAnterior = configLer_(cfg, 'EstadoInicializacao');
  if (!versaoPreparavel_(configLer_(cfg, 'VersaoEsquema'))) {
    return { pronta: false, estado: 'PRECISA_REVISAO', conflitos: ['Versão do esquema diferente. Não executar uma versão antiga sobre uma base mais nova.'] };
  }
  configDefinirSeAusente_(cfg, 'PlanilhaID', CONFIG.PLANILHA_ID);
  configDefinirSeAusente_(cfg, 'PastaBoletosID', CONFIG.PASTA_BOLETOS_ID);
  configDefinirSeAusente_(cfg, 'PastaDocumentosID', '');
  configDefinirSeAusente_(cfg, 'TimeZone', ss.getSpreadsheetTimeZone());
  configDefinirSeAusente_(cfg, 'Localidade', ss.getSpreadsheetLocale());
  ['RazaoSocialEmpresa', 'CNPJEmpresa', 'SaldoBancarioInformado', 'SaldoInformadoEm'].forEach(k => configDefinirSeAusente_(cfg, k, ''));
  // Valores de configuração preparados; nenhum alerta/acionador é instalado na etapa 1.
  configDefinirSeAusente_(cfg, 'AntecedenciaEntregaDias', '5');
  configDefinirSeAusente_(cfg, 'AntecedenciaFinanceiroDias', '5');
  configDefinirSeAusente_(cfg, 'InicializacaoIniciadaEm', new Date().toISOString());
  configDefinir_(cfg, 'MigracaoAtual', 'BASE_' + CONFIG.ESQUEMA_VERSAO);
  configDefinir_(cfg, 'EstadoInicializacao', 'EM_ANDAMENTO');
  try {
    let restantes = CONFIG.LOTE_MIGRACAO;
    const fs = tabela_(ss, 'Fornecedores');
    for (const r of linhas_(fs)) {
      if (!String(r.FORNECEDORES || '').trim()) continue;
      const campos = {};
      if (!r.FornecedorID) campos.FornecedorID = uuid_();
      if (!r.MigradoEm && !r.CriadoEm) campos.MigradoEm = new Date();
      if (!r.Versao) campos.Versao = 1;
      if (!r.Ativo) campos.Ativo = 'SIM';
      if (!Object.keys(campos).length) continue;
      if (restantes-- <= 0) break;
      migrarExtensao_(fs, r, campos, 1);
    }
    configDefinir_(cfg, 'UltimaEtapaConcluida', 'LOTE_FORNECEDORES');
    const nomes = {};
    linhas_(fs).forEach(r => {
      const k = normalizar_(r.FORNECEDORES);
      if (k) (nomes[k] = nomes[k] || []).push(r);
    });
    const bs = tabela_(ss, 'Boletos');
    for (const r of linhas_(bs)) {
      if (!registroBoleto_(r)) continue;
      const campos = {};
      if (!r.BoletoID) campos.BoletoID = uuid_();
      if (!r.MigradoEm && !r.CriadoEm) campos.MigradoEm = new Date();
      if (!r.Versao) campos.Versao = 1;
      if (!r.Cancelado) campos.Cancelado = 'NÃO';
      if (!r.TipoBoleto) campos.TipoBoleto = 'FORNECEDOR';
      const matches = nomes[normalizar_(r.Fornecedor)] || [];
      if (tipoBoleto_(r) === 'FORNECEDOR' && !r.FornecedorID && matches.length === 1 && matches[0].FornecedorID) campos.FornecedorID = matches[0].FornecedorID;
      if (!Object.keys(campos).length) continue;
      if (restantes-- <= 0) break;
      migrarExtensao_(bs, r, campos, 6);
    }
    SpreadsheetApp.flush();
    if (assinaturaLegado_(ss) !== legadoAntes) throw new Error('Os dados das colunas legadas mudaram durante a preparação. Preserve a base e revise antes de continuar.');
    configDefinir_(cfg, 'UltimaEtapaConcluida', 'LOTE_IDS');
    const faltantes = contarPendentes_(ss);
    if (faltantes) return { pronta: false, estado: 'EM_ANDAMENTO', pendentes: faltantes, criadas: criadas };
    const apos = inspecionarEstrutura_(ss);
    if (apos.length) throw new Error(apos.join('\n'));
    const ativa = ss.getActiveSheet();
    ESQUEMA.forEach((d, i) => { ss.setActiveSheet(ss.getSheetByName(d.nome)); ss.moveActiveSheet(i + 1); });
    if (ativa) ss.setActiveSheet(ativa);
    // Formatar somente tabelas novas e extensões; A:F/A legadas não são tocadas.
    ESQUEMA.forEach(d => formatarTabela_(ss, d));
    configDefinir_(cfg, 'UltimaEtapaConcluida', 'CONFERENCIA_ORDEM_FORMATOS');
    configDefinir_(cfg, 'VersaoEsquema', CONFIG.ESQUEMA_VERSAO);
    configDefinir_(cfg, 'EstadoInicializacao', 'CONCLUIDA');
    if (estadoAnterior !== 'CONCLUIDA') configDefinir_(cfg, 'InicializacaoConcluidaEm', new Date().toISOString());
    configDefinir_(cfg, 'UltimoErroInicializacao', '');
    // Área técnica independente: não muda o esquema/revisões financeiras nem ativa envios.
    prepararNotificacoes_(ss);
    return diagnostico_(ss);
  } catch (e) {
    configDefinir_(cfg, 'UltimoErroInicializacao', mensagem_(e));
    return { pronta: false, estado: 'EM_ANDAMENTO', erro: mensagem_(e), criadas: criadas };
  }
}
/** Auditoria: Digest dos valores e fórmulas A:F de Boletos/A de Fornecedores para verificar preservação. */
function assinaturaLegado_(ss) {
  return sha256_(JSON.stringify(['Boletos', 'Fornecedores'].map(nome => {
    const a = ss.getSheetByName(nome), n = nome === 'Boletos' ? 6 : 1;
    if (!a || a.getLastRow() < 2) return [];
    const r = a.getRange(2, 1, a.getLastRow() - 1, Math.min(n, a.getMaxColumns()));
    return [r.getValues(), r.getFormulas()];
  })));
}
/** Auditoria: Escreve uma linha apenas à direita do bloco legado, preservando células históricas. */
function migrarExtensao_(t, r, novos, legadas) {
  // Uma escrita por linha no bloco novo, sem qualquer célula das colunas históricas.
  const campos = t.campos.slice(legadas);
  const valores = campos.map(c => textoCelula_(Object.prototype.hasOwnProperty.call(novos, c) ? novos[c] : r[c]));
  t.aba.getRange(r._linha, legadas + 1, 1, campos.length).setValues([valores]);
}
/** Auditoria: Distingue linha vazia de registro legado usando as seis colunas originais. */
function registroBoleto_(r) { return ['Fornecedor', 'Valor', 'Vencimento', 'Pago', 'Arquivo', 'Pago em'].some(c => r[c] !== ''); }
/** Auditoria: Conta metadados ainda ausentes para orientar retomada dos lotes. */
function contarPendentes_(ss) {
  return linhas_(tabela_(ss, 'Fornecedores')).filter(r => r.FORNECEDORES && (!r.FornecedorID || !r.Versao || !r.Ativo || (!r.MigradoEm && !r.CriadoEm))).length +
    linhas_(tabela_(ss, 'Boletos')).filter(r => registroBoleto_(r) && (!r.BoletoID || !r.Versao || !r.Cancelado || !r.TipoBoleto || (!r.MigradoEm && !r.CriadoEm))).length;
}
/** Auditoria: Formata tabelas novas/extensões pelos tipos do esquema; não reformata as colunas legadas. */
function formatarTabela_(ss, d) {
  const aba = ss.getSheetByName(d.nome);
  const linhas = Math.max(1, aba.getMaxRows() - 1);
  if (!d.legadas) { aba.setFrozenRows(1); aba.getRange(1, 1, 1, d.campos.length).setFontWeight('bold'); }
  d.campos.forEach((c, i) => {
    if (i < d.legadas) return;
    const tipo = d.tipos[c];
    const formato = tipo === 'moeda' ? '#,##0.00' : tipo === 'quantidade' ? '#,##0.###' : tipo === 'percentual' ? '0.0000' : tipo === 'inteiro' ? '0' : tipo === 'data' ? 'dd/mm/yyyy' : tipo === 'instante' ? 'dd/mm/yyyy hh:mm:ss' : '@';
    aba.getRange(2, i + 1, linhas, 1).setNumberFormat(formato);
  });
}
/** Auditoria: Lê configuração por chave única; ausente retorna vazio e duplicata é conflito. */
function configLer_(t, chave) { const r = localizar_(t, 'Chave', chave); return r ? String(r.Valor) : ''; }
/** Auditoria: Atualiza configuração e seu instante apenas quando o valor muda; não guarda segredos. */
function configDefinir_(t, chave, valor) {
  const r = localizar_(t, 'Chave', chave);
  if (r && String(r.Valor) === String(valor)) return;
  const campos = { Valor: String(valor), Tipo: 'texto', AtualizadoEm: new Date() };
  if (r) atualizarCampos_(t, r._linha, campos);
  else inserir_(t, Object.assign({ Chave: chave, Descricao: 'Configuração da preparação, esquema ' + CONFIG.ESQUEMA_VERSAO }, campos));
}
/** Auditoria: Autoriza instalação inicial e migrações aditivas 1/2/3 → 4; versões futuras são recusadas. */
function versaoPreparavel_(versao) {
  return !versao || versao === CONFIG.ESQUEMA_VERSAO || (CONFIG.ESQUEMA_VERSAO === '4' && ['1','2','3'].includes(versao));
}
/** Auditoria: Instala padrão somente se a chave não existe, conservando escolhas administrativas anteriores. */
function configDefinirSeAusente_(t, chave, valor) { if (!localizar_(t, 'Chave', chave)) configDefinir_(t, chave, valor); }
/** Auditoria: Consolida conflitos, abas ausentes e avisos históricos; não inventa dados faltantes. */
function diagnostico_(ss) {
  const conflitos = inspecionarEstrutura_(ss);
  const ausentes = ESQUEMA.filter(d => !ss.getSheetByName(d.nome)).map(d => d.nome);
  const cfg = ss.getSheetByName('Configuracoes') && !conflitos.length ? tabela_(ss, 'Configuracoes') : null;
  const pronta = !ausentes.length && !conflitos.length && cfg && configLer_(cfg, 'EstadoInicializacao') === 'CONCLUIDA' && configLer_(cfg, 'VersaoEsquema') === CONFIG.ESQUEMA_VERSAO;
  const avisos = [];
  if (pronta) {
    const fs = linhas_(tabela_(ss, 'Fornecedores')), nomes = {};
    fs.forEach(r => { const k = normalizar_(r.FORNECEDORES); if (k) nomes[k] = (nomes[k] || 0) + 1; });
    const duplicados = Object.keys(nomes).filter(k => nomes[k] > 1).length;
    if (duplicados) avisos.push(duplicados + ' nomes de fornecedor têm correspondências ambíguas. Os registros foram preservados.');
    const bs = linhas_(tabela_(ss, 'Boletos')).filter(registroBoleto_);
    const semFornecedor = bs.filter(r => tipoBoleto_(r) === 'FORNECEDOR' && !r.FornecedorID).length;
    if (semFornecedor) avisos.push(semFornecedor + ' boletos históricos sem vínculo inequívoco de fornecedor.');
    const semData = bs.filter(r => normalizar_(r.Pago) === 'SIM' && !paraDataIso_(r['Pago em'], ss.getSpreadsheetTimeZone())).length;
    if (semData) avisos.push(semData + ' boletos pagos sem data histórica conhecida.');
  }
  if (ss.getSpreadsheetTimeZone() !== CONFIG.TIMEZONE) avisos.push('O fuso da base difere de America/Sao_Paulo; as datas legadas são lidas no fuso da planilha.');
  return { pronta: !!pronta, estado: pronta ? 'CONCLUIDA' : 'NAO_PREPARADA', conflitos: conflitos, ausentes: ausentes, avisos: avisos,
    appVersao: CONFIG.APP_VERSAO, esquemaVersao: cfg ? configLer_(cfg, 'VersaoEsquema') : '', abas: ss.getSheets().map(a => a.getName()) };
}
/** Auditoria: Porta de entrada das operações: cabeçalhos e versão devem estar preparados antes de gravar. */
function exigirBasePronta_(ss) {
  // Caminho normal leve: cabeçalhos, versão e existência. Migração completa só na preparação.
  ESQUEMA.forEach(d => tabela_(ss, d.nome));
  const cfg = tabela_(ss, 'Configuracoes');
  if (configLer_(cfg, 'EstadoInicializacao') !== 'CONCLUIDA' || configLer_(cfg, 'VersaoEsquema') !== CONFIG.ESQUEMA_VERSAO) throw new Error('Preparação incompleta. Conclua a preparação antes de gravar.');
}

