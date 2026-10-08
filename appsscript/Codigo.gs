/** Auditoria: Entrada do Web App: autoriza operador e avalia o template; viewport permite adaptação às telas menores. */
function doGet() {
  autorizar_();
  return HtmlService.createTemplateFromFile('Index').evaluate().setTitle('Lunaris')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
/** Auditoria: Inclui arquivos internos conhecidos pelo template do projeto; não interpreta caminhos do usuário. */
function include_(nome) { return HtmlService.createHtmlOutputFromFile(nome).getContent(); }
