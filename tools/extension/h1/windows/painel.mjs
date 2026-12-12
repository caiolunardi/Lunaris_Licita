import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
import {existsSync,readFileSync} from "node:fs";

const folder=dirname(fileURLToPath(import.meta.url));
const terminal=join(process.env.SystemRoot||"C:\\Windows","System32","WindowsPowerShell","v1.0","powershell.exe");
// Only static UI code runs in PowerShell. The panel never interpolates paths,
// environment values, network responses or the local profile into a command.
const form=String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()
$f=New-Object Windows.Forms.Form
$f.Text='Lunaris Licita  |  Homologação'
$f.StartPosition='CenterScreen'
$f.FormBorderStyle='FixedDialog'
$f.MaximizeBox=$false
$f.ClientSize=New-Object Drawing.Size(562,415)
$f.BackColor=[Drawing.Color]::FromArgb(245,248,251)
$f.Font=New-Object Drawing.Font('Segoe UI',10)
function Add-Text($s,$y,$size,$bold) {
 $t=New-Object Windows.Forms.Label
 $t.Text=$s
 $t.SetBounds(22,$y,520,38)
 $t.ForeColor=[Drawing.Color]::FromArgb(23,53,78)
 $t.Font=New-Object Drawing.Font('Segoe UI',$size,$bold)
 $f.Controls.Add($t)
}
Add-Text 'Extensão do Chrome' 15 17 ([Drawing.FontStyle]::Bold)
Add-Text 'H1   /   Homologação A   ·   Somente consulta   ·   Sem Drive' 55 10 ([Drawing.FontStyle]::Regular)
function Add-Action($s,$x,$y,$mode) {
 $b=New-Object Windows.Forms.Button
 $b.SetBounds($x,$y,252,57)
 $b.Text=$s
 $b.Tag=$mode
 $b.FlatStyle='Flat'
 $b.BackColor=[Drawing.Color]::White
 $b.ForeColor=[Drawing.Color]::FromArgb(23,53,78)
 $b.FlatAppearance.BorderColor=[Drawing.Color]::FromArgb(190,205,220)
 if($mode -eq 'verificar'){
  $b.BackColor=[Drawing.Color]::FromArgb(13,92,127)
  $b.ForeColor=[Drawing.Color]::White
 }
 $b.Add_Click({
  if($this.Tag -eq 'continuar'){
   $answer=[Windows.Forms.MessageBox]::Show($f,'Criar o vínculo de consulta e ativar a API da extensão em homologação? O aplicativo de autorização será preservado.','Confirmar H1','YesNo','Question','Button2')
   if($answer -ne 'Yes'){return}
  }
  if($this.Tag -eq 'login'){
   $answer=[Windows.Forms.MessageBox]::Show($f,'Renovar a sessão padrão do Wrangler neste computador? No navegador, escolha a conta da Lunaris.','Login na Cloudflare','YesNo','Question','Button2')
   if($answer -ne 'Yes'){return}
  }
  $f.Tag=$this.Tag
  $f.Close()
 })
 $f.Controls.Add($b)
}
Add-Action 'Testar sem internet' 22 94 'local'
Add-Action 'Entrar na Cloudflare' 287 94 'login'
Add-Action '1   Verificar ambiente' 22 163 'verificar'
Add-Action '2   Ativar em homologação' 287 163 'continuar'
Add-Action '3   Abrir pasta da extensão' 22 232 'pasta'
Add-Action '4   Conferir resultado' 287 232 'resultado'
Add-Text 'Use o login somente se a sessão do Wrangler precisar ser renovada.' 307 9 ([Drawing.FontStyle]::Regular)
Add-Text 'Acompanhe cada operação no terminal. Se houver interrupção, guarde o resumo e pare antes de repetir.' 346 10 ([Drawing.FontStyle]::Regular)
if($env:LICITA_PANEL_TEST -eq '1'){
 if($f.Controls.Count -ne 10){throw 'Layout'}
 $f.Add_Shown({$f.BeginInvoke([Action]{$f.Tag='testado';$f.Close()}) | Out-Null})
}
[void]$f.ShowDialog()
[Console]::Write([string]$f.Tag)
$f.Dispose()
`;
if(process.platform!=="win32")throw Error("O painel requer Windows.");
const test=process.argv[2]==="--testar-painel";
const shell=(s,env={})=>execFileSync(terminal,["-NoProfile","-STA","-Command",s],{
 cwd:folder,encoding:"utf8",env:{...process.env,...env}
}).trim();
const run=(cmd,args)=>execFileSync(cmd,args,{cwd:folder,stdio:"inherit"});
let verified=false;
for(;;){
 const action=shell(form,{LICITA_PANEL_TEST:test?"1":"0"});
 if(test){
  if(action!=="testado")throw Error("Painel não validado");
  console.log("H1_PAINEL_OK");break;
 }
 if(!action)break;
 let msg="";
 try{
  if(action==="pasta"){
   run(join(process.env.SystemRoot,"explorer.exe"),[join(folder,"extensao")]);
   continue;
  }
  if(action==="login"){
   verified=false;
   run(process.env.ComSpec,["/d","/c","npx.cmd","--yes","wrangler@4.135.0","login"]);
   msg="Sessão renovada. Agora clique em Verificar ambiente.";
  }else{
   if(!["local","verificar","continuar","resultado"].includes(action))break;
   if(action==="continuar"&&!verified){
    msg="Use Verificar ambiente com sucesso nesta janela antes de ativar.";
   }else{
    if(action!=="local")verified=false;
    run(process.execPath,["iniciar.mjs",action]);
    if(action==="verificar")verified=true;
    msg={local:"Os 16 testes locais passaram. Nenhuma publicação.",verificar:"Ambiente conferido. O próximo passo é Ativar em homologação.",
     continuar:"API de teste ativa. Aguarde 65 segundos e abra a pasta da extensão. Siga o guia para o Chrome.",
     resultado:"Consulte o resumo no terminal. A conferência não aprova a etapa automaticamente."}[action];
   }
  }
 }catch{
  verified=false;
  if(action==="pasta"&&existsSync(join(folder,"extensao","manifest.json")))continue;
  msg="Operação interrompida. Confira o terminal. Se a sessão expirou, use Entrar na Cloudflare. Se houve gravação, não repita.";
 }
 if(action==="resultado"&&existsSync(join(folder,"ultimo-resultado.json"))){
  const state=JSON.parse(readFileSync(join(folder,"ultimo-resultado.json"),"utf8")).estado;
  const lines=new Map([["EMISSAO_E_REVOGACAO_CONFIRMADAS","Emissão e revogação registradas no servidor. A homologação ainda requer revisão."],
   ["SEM_CONSENTIMENTO","Ainda não houve autorização registrada."],["TROCA_PENDENTE","Há uma autorização sem troca por credencial."],
   ["DESCONECTAR","Há uma credencial dentro do prazo. Desconecte a extensão e confira novamente."],
   ["EXPIRADA_SEM_REVOGACAO","Há uma credencial expirada sem registro de revogação."]]);
  if(msg.startsWith("Consulte")&&lines.has(state))msg=lines.get(state);
 }
 // Messages are fixed local strings.
 shell("Add-Type -AssemblyName System.Windows.Forms; [void][Windows.Forms.MessageBox]::Show('"+msg+"','Lunaris Licita · H1')");
}
