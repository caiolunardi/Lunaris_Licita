import { X, Sparkles, ShieldCheck } from "lucide-react";
import { IconButton, Badge } from "./UI";

export default function GabiPanel({ onClose }: { onClose: () => void }) {
  return <div className="gabi-panel" role="dialog" aria-modal="false" aria-labelledby="gabi-title">
    <header className="gabi-panel__header"><div className="gabi-orb" aria-hidden="true">G</div><div><strong id="gabi-title">Gabi</strong><p>Assistente Lunaris</p></div><IconButton label="Fechar Gabi" onClick={onClose}><X size={19}/></IconButton></header>
    <div className="gabi-panel__body"><Badge tone="warning">Modo apresentação</Badge><Sparkles size={26} aria-hidden="true"/><h2>Uma nova forma de trabalhar.</h2><p>A Gabi terá acesso apenas ao que você estiver autorizado a consultar. Na F0, esta é somente uma demonstração visual.</p><div className="gabi-safety"><ShieldCheck size={16} aria-hidden="true"/> Sem IA conectada, sem coleta de dados e sem operações.</div></div>
  </div>;
}
