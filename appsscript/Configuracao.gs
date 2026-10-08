/** Configuração do aplicativo. Para homologar, troque PLANILHA_ID por uma cópia. */
const CONFIG = Object.freeze({
  APP_VERSAO: '0.2.1',
  ESQUEMA_VERSAO: '1',
  PLANILHA_ID: '1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk',
  PASTA_BOLETOS_ID: '1ZLkl8g9P-tIO4lAgJeRshUnw8_kkR72D',
  TIMEZONE: 'America/Sao_Paulo',
  LOTE_MIGRACAO: 200,
  LOCK_MS: 20000,
  TAMANHO_MAX_ARQUIVO: 10 * 1024 * 1024,
  TIPOS_PERMITIDOS: Object.freeze({
    'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png',
    'image/webp': '.webp', 'image/gif': '.gif', 'image/heic': '.heic', 'image/heif': '.heif'
  })
});
