function doGet() {
  autorizar_();
  return HtmlService.createTemplateFromFile('Index').evaluate().setTitle('Lunaris')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function include_(nome) { return HtmlService.createHtmlOutputFromFile(nome).getContent(); }
