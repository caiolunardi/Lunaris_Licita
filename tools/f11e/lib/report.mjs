// F11E — relatorio HTML autocontido (sem JS, sem recursos externos).
// Recebe somente o JSON sanitizado: contagens, codigos, abas, linhas, hashes.
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl=c=>c==null?"—":(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const badge=s=>{
 const k=String(s||"");
 const cls=/^(PASS|APROVADO|CONFERE|ARQUIVADO_CONFERE|ENCONTRADA|OK)/.test(k)?"ok":
  /^(PENDENTE|ALERTA|BLOQUEADA_POR_FONTE|INFORMATIVO|NAO_EXECUTADO)/.test(k)?"warn":"bad";
 return `<span class="b ${cls}">${esc(k)}</span>`;
};
const table=(head,rows)=>`<table><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${
 rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")||`<tr><td colspan="${head.length}">—</td></tr>`}</tbody></table>`;
const j=v=>v==null?"—":esc(typeof v==="object"?JSON.stringify(v):v);

export function renderHtml(r){
 const a=r.auditoria||{},fin=a.financeiro||{},res=r.resultado;
 const tabs=Object.entries(a.porAba||{});
 const checks=(a.checks||[]);
 const suites=r.suites||[];
 const tests=[...(r.resiliencia||[]),...(r.importacaoReal?.reexecucao||[]),...(r.ensaio||[])];
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>F11E — Relatório de migração ${esc(r.id)}</title>
<style>
body{font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;margin:0;background:#f6f7f9;color:#1d2330}
header{background:#14213d;color:#fff;padding:20px 28px}header h1{margin:0 0 4px;font-size:22px}
main{padding:20px 28px;max-width:1280px}section{background:#fff;border:1px solid #dde1e7;border-radius:8px;padding:16px 20px;margin:0 0 18px}
h2{font-size:17px;margin:0 0 10px}table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border-bottom:1px solid #eceff3;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f1f3f6}
.b{display:inline-block;padding:1px 8px;border-radius:10px;font-weight:600;font-size:12px}
.ok{background:#dcf5e3;color:#11632b}.warn{background:#fff1cc;color:#7a5600}.bad{background:#fde0e0;color:#8f1a1a}
.big{font-size:26px;font-weight:700}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
.card{border:1px solid #e3e6eb;border-radius:8px;padding:10px 12px}code{font-size:12px;word-break:break-all}
.muted{color:#5b6475}ul{margin:4px 0 0 18px;padding:0}
</style></head><body>
<header><h1>Lunaris Licita — Migração F11E (local, Docker)</h1>
<div>Execução <code>${esc(r.id)}</code> · ${esc(r.geradoEm)} · modo ${esc(r.modo)} · commit <code>${esc(r.codigo?.commit)}</code>${r.codigo?.workingTreeDirty?" (árvore com alterações locais)":""}</div></header>
<main>
<section><h2>Resultado</h2>
<p class="muted">Cinco pareceres independentes: nenhum deles herda o resultado do outro.</p>
<div class="grid">
<div class="card"><div class="muted">1. DADOS estruturados (importação local + auditoria independente)</div><div class="big">${badge(res.dados)}</div></div>
<div class="card"><div class="muted">2. DOCUMENTOS (PDFs reais, estrutura e SHA-256)</div><div class="big">${badge(res.documentos)}</div>
 ${r.documentos?.resumo?`<div class="muted">${esc((r.documentos.resumo.porEstadoRecuperacao.ARQUIVO_LOCAL_VALIDADO||0)+"/"+r.documentos.resumo.referencias)} validados · mapa ${esc(r.documentos.resumo.mapaGerado)}</div>`:""}</div>
<div class="card"><div class="muted">3. TESTES (todas as suítes)</div><div class="big">${badge(res.infraestrutura)}</div>
 <div class="muted">Legados (unit + legacy-d1): ${badge(res.testesLegados||"NAO_EXECUTADO")}</div></div>
<div class="card"><div class="muted">4. ENSAIO local de promoção (D1 descartável, até RELEASE)</div><div class="big">${badge(res.ensaioLocal||"NAO_EXECUTADO")}</div></div>
<div class="card"><div class="muted">5. PRONTIDÃO para produção</div><div class="big">${badge(res.prontidaoProducao||res.promocao)}</div></div>
</div>
<div class="grid" style="margin-top:10px">
<div class="card"><div class="muted">Resultado local consolidado</div>${badge(res.geral)}</div>
<div class="card"><div class="muted">Fonte real</div>${badge(res.fonte)}</div>
<div class="card"><div class="muted">Migração real (local)</div>${badge(res.migracaoReal)}</div>
</div>
${(res.bloqueiosProducao||[]).length?`<p><b>O que falta para produção:</b></p><ul>${res.bloqueiosProducao.map(m=>`<li>${esc(m)}</li>`).join("")}</ul>`:""}
${res.motivos?.length?`<p><b>Motivos do bloqueio / pendências:</b></p><ul>${res.motivos.map(m=>`<li>${esc(m)}</li>`).join("")}</ul>`:""}
<p class="muted">Fingerprint do pacote de migração: <code>${esc(r.pacoteFingerprint||"—")}</code><br>
Fingerprint da importação F11 (PREVIEW): <code>${esc(r.fonte?.planFingerprint||"—")}</code></p>
</section>
<section><h2>Dados de origem identificados</h2>
${r.fonte?.status==="ENCONTRADA"?table(["Item","Valor"],[
 ["Título / tipo",esc(r.fonte.manifesto?.titulo)+" · "+esc(r.fonte.manifesto?.tipo)],
 ["rows.json SHA-256 (conferido com manifesto)",`<code>${esc(r.fonte.rowsSha256)}</code> ${badge(r.fonte.rowsShaConfere?"PASS":"FAIL")}`],
 ["XLSX original SHA-256",`<code>${esc(r.fonte.xlsxSha256)}</code> ${badge(r.fonte.xlsxShaConfere?"PASS":"FAIL")}`],
 ["Abas / campos / registros",`${esc(r.fonte.abas)} / ${esc(r.fonte.campos)} / ${esc(r.fonte.registros)}`],
 ["Quarentena (inspectLegacyWorkbook)",esc(r.fonte.quarentena)],
 ["Statements SQL do plano / NEXT",`${esc(r.fonte.statements)} / ${esc(r.fonte.nextEstimados)}`],
 ["Cópia privada no volume",`<code>${esc(r.fonte.copiaPrivada)}</code>`]
]):`<p>${badge(r.fonte?.status||"BLOQUEADA_POR_FONTE")} ${esc(r.fonte?.motivo||"")}</p>`}
</section>
<section><h2>Conferência por aba (esperado × importado)</h2>
${table(["Aba","Fonte","legado_linhas","Tabela destino","Linhas no destino","Situação"],
 tabs.map(([t,v])=>[esc(t),esc(v.fonte),esc(v.legado_linhas),esc(v.tabela||"(arquivada)"),esc(v.destino??"—"),badge(v.situacao)]))}
</section>
<section><h2>Valores financeiros conciliados</h2>
${table(["Indicador","Fonte","Destino"],[
 ["Títulos (Boletos)",esc(fin.titulos),esc(fin.titulos)],
 ["Valor nominal total",brl(fin.nominalFonteCent),brl(fin.nominalDestinoCent)],
 ["Baixas reconhecidas (quantidade)",esc(fin.baixasReconhecidasFonte),esc(fin.baixasDestino)],
 ["Baixas reconhecidas (valor)",brl(fin.baixasFonteCent),brl(fin.baixasDestinoCent)],
 ["Pagos sem valor/data completos",esc(fin.pagosSemDadosCompletos),"—"],
 ["Cancelados",esc(fin.cancelados),"—"],
 ["Recorrências (soma do valor atual)",brl(fin.recorrenciasCent),"conferido linha a linha"],
 ["Notificações históricas (soma TotalCentavos)",brl(fin.notificacoesTotalCentavos),"conferido linha a linha"],
 ["Divergências de valor / data",esc(fin.divergenciasValor)+" / "+esc(fin.divergenciasData),""]])}
</section>
<section><h2>Auditoria independente (Python, sem código do importador)</h2>
${table(["ID","Grupo","Verificação","Status","Observado","Esperado"],
 checks.map(c=>[esc(c.id),esc(c.grupo),esc(c.titulo)+(c.nota?`<div class="muted">${esc(c.nota)}</div>`:""),badge(c.status),j(c.observado),j(c.esperado)]))}
</section>
<section><h2>Registros com divergências</h2>
${table(["Verificação","Aba","Linha","Campo","Código"],(a.divergencias||[]).slice(0,300).map(d=>[esc(d.check),esc(d.aba),esc(d.linha),esc(d.campo),esc(d.codigo)]))}
${(r.fonte?.divergenciasPlano||[]).length?`<p><b>Avisos/erros do plano F11:</b></p>`+table(["Aba","Linha","Código"],r.fonte.divergenciasPlano.map(d=>[esc(d.tab),esc(d.line),esc(d.code)])):""}
</section>
<section><h2>Documentos encontrados e pendentes</h2>
${table(["Aba","Linha","Campo","Localizador","Suportado F11D","Situação","Arquivo local"],
 (a.anexos||[]).map(x=>[esc(x.aba),esc(x.linha),esc(x.campo),esc(x.tipoLocalizador)+" · <code>"+esc(x.localizadorSha256_12)+"</code>",
  badge(x.suportadoF11D?"PASS":"PENDENTE"),badge(x.situacao),x.arquivoLocal?`<code>${esc(x.arquivoLocal.sha256.slice(0,16))}</code> ${esc(x.arquivoLocal.bytes)} B`:"—"]))}
<p class="muted">Uma URL histórica não equivale a arquivo recuperado. ${esc(r.anexosEntrada?.nota||"")}</p>
${r.documentos?.resumo?`<h3>Inventário documental privado (resumo, sem IDs)</h3>
${table(["Item","Valor"],[
 ["Referências",esc(r.documentos.resumo.referencias)],
 ["Por estado de recuperação",j(r.documentos.resumo.porEstadoRecuperacao)],
 ["Por tipo de localizador",j(r.documentos.resumo.porTipoLocalizador)],
 ["Por aba.campo",j(r.documentos.resumo.porAbaCampo)],
 ["Arquivos / PDFs na entrada",esc(r.documentos.resumo.arquivosNaEntrada+" / "+r.documentos.resumo.pdfsNaEntrada)],
 ["Entradas no mapa gerado",esc(r.documentos.resumo.mapaGerado)],
 ["Fontes locais verificadas",j((r.documentos.resumo.fontesVerificadas||[]).map(f=>f.nome+": "+f.arquivos+" arquivo(s), "+f.pdfs+" PDF(s)"))]])}
${r.documentos.dependencia?`<p><b>Para recuperar os ${esc(r.documentos.dependencia.faltam)} PDF(s):</b> conta: ${esc(r.documentos.dependencia.contaNecessaria)}; escopo: ${esc(r.documentos.dependencia.escopoMinimo)}; entrega: ${esc(r.documentos.dependencia.comoEntregar)}.</p>`:""}
<p class="muted">Inventário completo (com localizadores) somente no volume e em F11E_SAIDA_DIR/documentos — privado, fora do Git.</p>`:""}
</section>
<section><h2>Testes</h2>
<h3>Suítes existentes e novas (dentro do contêiner)</h3>
${table(["Suíte","Status","Resumo","Duração"],suites.map(s=>[esc(s.nome),badge(s.status),esc(s.resumo)+((s.falhas||[]).length?"<ul class=\"muted\">"+s.falhas.map(f=>"<li>"+esc(f)+"</li>").join("")+"</ul>":""),esc(Math.round(s.ms/1000)+" s")]))}
<h3>Retomada, falhas, reexecução e ensaio de promoção</h3>
${table(["ID","Teste","Status","Detalhe"],tests.map(t=>[esc(t.id),esc(t.nome),badge(t.status),j(t.detalhe)]))}
</section>
<section><h2>Integridade do banco local</h2>
${table(["Item","Valor"],[
 ["Banco persistente",`<code>${esc(r.importacaoReal?.sqlite)}</code>`],
 ["Migrations aplicadas (total)",esc(r.importacaoReal?.migrations?.total)],
 ["Job F11",j(r.importacaoReal?.job&&{estado:r.importacaoReal.job.estado,cursor:r.importacaoReal.job.cursor,total:r.importacaoReal.job.totalStatements})],
 ["Empresa local ativa?",esc(r.importacaoReal?.companyActive)],
 ["Digest do conteúdo antes/depois da reexecução",`<code>${esc(r.importacaoReal?.digestAntes)}</code><br><code>${esc(r.importacaoReal?.digestDepois)}</code>`],
 ["Tabelas / linhas",esc(a.conteudo?.tabelas)+" / "+esc(a.conteudo?.linhas)]])}
</section>
<section><h2>Ambiente</h2>${table(["Item","Valor"],Object.entries(r.ambiente||{}).map(([k,v])=>[esc(k),j(v)]))}</section>
<p class="muted">Relatório sem dados pessoais: somente contagens, códigos, abas, linhas, nomes de campos e hashes. Logs completos ficam no volume privado <code>lunaris-licita-f11e-dados</code>.</p>
</main></body></html>`;
}
