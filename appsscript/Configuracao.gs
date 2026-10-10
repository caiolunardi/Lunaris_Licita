/** Configuração do aplicativo. Para homologar, troque PLANILHA_ID por uma cópia. */
const CONFIG = Object.freeze({
  // Auditoria: Versão das funcionalidades entregues; independente do esquema/versão das linhas.
  APP_VERSAO: '0.4.0',
  // Auditoria: Esquema 2 acrescenta CotacoesPrecos: 19 abas/320 campos, preservando as 18 tabelas anteriores.
  ESQUEMA_VERSAO: '2',
  // Auditoria: Única base de dados; em homologação, apontar para uma cópia.
  PLANILHA_ID: '1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk',
  // Auditoria: Pasta existente de fallback; nenhum upload altera compartilhamento.
  PASTA_BOLETOS_ID: '1ZLkl8g9P-tIO4lAgJeRshUnw8_kkR72D',
  // Auditoria: Fuso de referência de hoje; datas da base são lidas no fuso da própria planilha.
  TIMEZONE: 'America/Sao_Paulo',
  // Auditoria: Limita trabalho de preparação por chamada para permitir retomada.
  LOTE_MIGRACAO: 200,
  // Auditoria: Tempo máximo para adquirir trava deste projeto, não uma trava de edições manuais.
  LOCK_MS: 20000,
  // Auditoria: Limite aplicado aos bytes, além da conferência do tamanho em base64.
  TAMANHO_MAX_ARQUIVO: 10 * 1024 * 1024,
  // Auditoria: Lista explícita de MIME/extensão para uploads PDF/imagem.
  TIPOS_PERMITIDOS: Object.freeze({
    'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png',
    'image/webp': '.webp', 'image/gif': '.gif', 'image/heic': '.heic', 'image/heif': '.heif'
  })
});

