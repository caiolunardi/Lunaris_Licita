/** Auditoria: Gera a cópia do motor para navegador a partir da única fonte GS; --check impede divergências. */
const fs = require('node:fs'), path = require('node:path');
const base = path.join(__dirname, '../appsscript');
const source = fs.readFileSync(path.join(base, 'PrecificacaoMotor.gs'), 'utf8').trimEnd();
const output = '<script>\n/** Gerado de PrecificacaoMotor.gs. Não editar esta cópia manualmente. */\n(function () {\n\'use strict\';\n' + source + '\nwindow.LunarisPrecificacaoMotor = Object.freeze({calcular: calcularCotacaoPreco_});\n})();\n</script>\n';
const target = path.join(base, 'PrecificacaoMotorCliente.html');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output) throw new Error('Motor cliente desatualizado. Execute npm run generate.');
} else fs.writeFileSync(target, output);
