// F11E — impressao digital de CONTEUDO por tabela, identica no D1 remoto (consulta
// SELECT somente leitura) e no SQLite restaurado (backup_check.py, mesma definicao):
//   linha  = quote(c1)||char(31)||quote(c2)||...   (colunas na ordem de pragma_table_info)
//   digest = SHA-256 de cada linha em bytes UTF-8, ordenadas por bytes, com prefixo de tamanho.
// Detecta alteracoes que nao mudam a contagem (UPDATE de valor, troca de linhas).
import {createHash} from "node:crypto";
export const IDENT=/^[A-Za-z_][A-Za-z0-9_]*$/;
// Tabelas internas do provedor/SQLite, inacessiveis ou nao pertencentes a aplicacao.
export const EXCLUDED=Object.freeze([
 {padrao:"_cf_*",motivo:"interna da Cloudflare (ex.: _cf_KV/_cf_METADATA); bloqueada para consultas e nao exportada"},
 {padrao:"sqlite_*",motivo:"catalogo interno do SQLite (sqlite_master/sqlite_sequence/sqlite_stat*), recriado pela restauracao"}
]);
export const isAppTable=n=>!/^_cf_/i.test(n)&&!/^sqlite_/i.test(n);
const qi=n=>{if(!IDENT.test(n))throw Error("F11E_IDENTIFICADOR_INVALIDO");return '"'+n+'"';};
export function rowExpr(cols){
 if(!cols.length)throw Error("F11E_TABELA_SEM_COLUNAS");
 return cols.map(c=>"quote("+qi(c)+")").join("||char(31)||");
}
export function rowsSQL(table,cols){return "SELECT "+rowExpr(cols)+" AS r FROM "+qi(table);}
export function fingerprintRows(rows){
 const bufs=rows.map(r=>Buffer.from(String(r),"utf8")).sort(Buffer.compare);
 const h=createHash("sha256");
 for(const b of bufs){h.update(String(b.length)+":");h.update(b);}
 return {linhas:bufs.length,fingerprint:h.digest("hex")};
}
