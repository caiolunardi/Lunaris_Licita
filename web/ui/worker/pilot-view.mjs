import {html,escape as esc} from "../../src/extension/http.mjs";
import {randomSecret} from "../../src/extension/crypto.mjs";
export function page({principal,dest,pncpId,preview,current,link,documents,box,issue}){
 const known=!!(current||link),c=preview.contratacao,nonce=randomSecret();
 const missing=preview.cobertura.arquivos!=="completa";
 const warning=issue==="site_item_limit"?"A ficha do Licita comporta até 500 itens. Este edital ultrapassa esse limite.":
  issue?"O PNCP não confirmou a lista completa de itens. Recarregue a prévia antes de importar.":"";
 const r=html(`<meta name="viewport" content="width=device-width, initial-scale=1">
 <style nonce="${nonce}">
 body{background:#f1f5f9;color:#102947;font:16px/1.5 system-ui;margin:0}
 main{max-width:760px;margin:3vh auto;background:white;border:1px solid #dce5ec;border-radius:16px;padding:clamp(16px,4vw,42px);overflow-wrap:anywhere}
 b,a{color:#115e62}h1{font-size:1.7rem;margin-bottom:.2rem}h2{font-size:1.15rem}
 small{color:#476079}aside{background:#edf8f5;padding:16px;border-radius:10px}
 label{display:block;padding:10px 0;border-bottom:1px solid #dce5ec}input{accent-color:#115e62;width:18px;height:18px;vertical-align:middle}
 button{background:#173b68;color:white;font:600 1rem system-ui;padding:12px 18px;border:none;border-radius:9px;cursor:pointer}
 button:disabled{opacity:.5}footer{margin-top:1.5rem}a{margin-right:1em}#log{white-space:pre-wrap}
 </style>
 <b>Lunaris Licita · Piloto</b>
 <h1>${esc(c.modalidadeNome||"Edital")} ${esc(c.identidade.numeroCompra)}/${esc(c.identidade.anoCompra||pncpId.split("/")[1])}</h1>
 <strong>${esc(c.orgao.razaoSocial)}</strong><br><small>PNCP ${esc(pncpId)} · ${c.itens.length} itens · ${esc(c.situacaoNome||"Confira a situação no portal")}</small>
 <p>${esc(c.objeto||"")}</p>
 <aside><strong>${esc(dest.nome)}</strong><br>${esc(principal.email)}<br>Drive · <a rel="noreferrer" target="_blank" href="https://drive.google.com/drive/folders/${encodeURIComponent(dest.root)}">${esc(dest.folder)}</a></aside>
 <p>${link?"O Licita já tem a ficha “"+esc(link)+"”. A importação será vinculada a ela, sem alterar os dados.":current?"Esta licitação já existe. A seleção será vinculada à ficha atual.":"A confirmação cria uma licitação real em análise, com os itens do PNCP."} Os arquivos serão organizados na subpasta da licitação. Arquivos alterados podem gerar novas versões.</p>
 ${warning?'<p role="alert">'+warning+'</p>':""}
 <h2>Arquivos do PNCP${missing?"":" ("+documents.length+")"}</h2>
 ${missing?'<p role="alert">Não foi possível confirmar a lista de anexos no PNCP. Recarregue a página para consultar os arquivos.</p>':""}
 <small>Até 20 arquivos por vez, de até 8 MB cada (PDF, Word, Excel, ZIP e imagens). O formato é verificado durante o envio.</small>
 <label><input type="checkbox" id="all"> Selecionar todos os disponíveis</label>
 ${documents.map(d=>'<label><input type="checkbox" '+(d.enabled?'class="doc"':'disabled')+' value="'+esc(d.n)+'"> '+esc(d.title)+(d.enabled?'':d.reason==="format"?' · formato não aceito':' · indisponível')+'</label>').join("")}
 <footer><p id="count"></p><button id="start">${known?"Vincular à ficha existente":"Importar no Licita"} e enviar seleção</button>
 <p id="log" role="status"></p><a id="folder" target="_blank" hidden rel="noreferrer">Abrir pasta da licitação</a><a href="/">Abrir Licita</a></footer>
 <script nonce="${nonce}">
 const box=${JSON.stringify(box)},known=${known},get=id=>document.getElementById(id);
 const docs=Array.from(document.querySelectorAll(".doc")),selected=()=>docs.filter(d=>d.checked).map(d=>Number(d.value));
 const log=line=>get("log").textContent+=line+"\\n";
 function update(){
  const n=selected().length;
  get("all").disabled=!docs.length||docs.length>20;
  get("all").checked=n>0&&n===docs.length;
  get("all").indeterminate=n>0&&n<docs.length;
  get("count").textContent=n+" selecionado(s)";
  get("start").disabled=${!!issue}||n>20||(known&&!n);
  if(!known)get("start").textContent=n?"Importar e enviar ao Drive":"Importar sem anexos";
 }
 get("all").onchange=()=>{for(const d of docs)d.checked=get("all").checked;update();};
 docs.forEach(d=>d.onchange=update);update();
 async function post(data){
  const r=await fetch(location.href,{method:"POST",redirect:"error",credentials:"same-origin",headers:{"content-type":"application/json","x-licita-action":"confirm"},body:JSON.stringify(data)});
  const reply=await r.json();
  if(!r.ok)throw Object.assign(new Error(),{code:reply.error,status:r.status});
  return reply;
 }
 get("start").onclick=async()=>{
  const selection=selected();
  for(const el of document.querySelectorAll("input,button"))el.disabled=true;
  let grant;
  try{
   log("Conferindo a contratação e o destino…");
   const record=await post({action:"confirm",box,selection});
   grant=record.box;
   log(record.estado==="CADASTRADA"?"Licitação cadastrada.":"Ficha existente localizada.");
   for(const n of selection){
    const name=docs.find(d=>Number(d.value)===n).parentElement.textContent.trim();
    try{
     let r;
     try{r=await post({action:"upload",box:grant,n});}
     catch(e){
      if(e.code!=="document_upload_uncertain")throw e;
      r=await post({action:"recover",box:grant,n});
     }
     const labels={IMPORTADO:"Verificado",JA_IMPORTADO:"Já vinculado",RECUPERADO:"Recuperado e verificado",NOVA_VERSAO:"Nova versão verificada",SEM_ENVIO_CONFIRMADO:"Sem envio confirmado"};
     log(name+" — "+(labels[r.estado]||"Confira no Licita"));
     if(r.folder){get("folder").href="https://drive.google.com/drive/folders/"+encodeURIComponent(r.folder);get("folder").hidden=false;}
    }catch(e){
     if(e.status===415||e.status===413){log(name+" — formato ou tamanho incompatível.");continue;}
     const single={document_source_unavailable:"o PNCP não entregou o arquivo",document_integrity_unconfirmed:"o PNCP entregou o arquivo incompleto",
      document_source_unconfirmed:"o PNCP não confirmou o endereço",document_selection_stale:"o arquivo mudou ou foi retirado do PNCP"}[e.code];
     if(single){log(name+" — "+single+".");continue;}
     if(["preview_changed","site_document_limit"].includes(e.code))throw e;
     log(name+" — envio sem confirmação. Os demais foram interrompidos.");throw e;
    }
   }
  }catch(e){
   const messages={
    drive_root_unavailable:"O Drive não confirmou a conta e a pasta com permissão de escrita. Confira a conexão no Licita.",
    preview_changed:"O edital ou a lista de arquivos mudou. Recarregue a prévia e confira sua seleção.",
    expired:"A sessão ou a pasta mudou. Abra novamente a prévia.",
    incomplete_items:"O PNCP não confirmou a lista completa de itens. Tente mais tarde.",
    site_item_limit:"O Licita comporta até 500 itens nesta ficha.",
    site_document_limit:"A seleção ultrapassa o limite de 100 documentos ativos da ficha. Confira os vínculos no Licita."
   };
   log(messages[e.code]||"Confira a ficha no Licita e recarregue a prévia antes de continuar.");
  }finally{
   if(grant)try{await post({action:"finish",box:grant});}catch{log("Não foi possível confirmar o encerramento da autorização temporária.");}
  }
 };
 </script>`);
 r.headers.set("content-security-policy","default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'");
 r.headers.set("referrer-policy","strict-origin");
 return r;
}
