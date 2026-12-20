import type {QuotePrefill,PurchasePrefill} from "./tools/types";
import { lazy, Suspense, useDeferredValue, useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import {
  ArrowRight, BadgeDollarSign, Barcode, BarChart3, Bell, BookOpen, BriefcaseBusiness, Building2, CalendarDays, Check, ChevronDown,
  ClipboardCheck, ClipboardList, FileText, FolderOpen, Gauge, Gavel, LayoutDashboard, Layers3, Menu, PanelLeft, Calculator, UsersRound, History,
  Search, Settings2, ShieldCheck, ShoppingCart, Store, TrendingUp, Truck, UserRound, WalletCards, X
} from "lucide-react";
import { Badge, Button, Card, EmptyState, IconButton, Notice, ProgressPill, SearchInput, SectionHeading, Skeleton, StatCard } from "./components/UI";
import { exampleBars, exampleProcesses, phases } from "./fixtures";
import { useIdentity } from "./identity/session";
import {isIdentityDemoHost} from "./identity/preview-mode";
import type {RecordPage,StartFrom} from "./navigation";

const IdentityPage = lazy(() => import("./identity/IdentityPage"));
const CatalogPage = lazy(() => import("./catalog/CatalogPage"));
const FinancePage = lazy(() => import("./finance/FinancePage"));
const TenderPage = lazy(() => import("./tenders/TenderPage"));
const CommercialPage = lazy(() => import("./commercial/CommercialPage"));
const FulfillmentPage = lazy(() => import("./fulfillment/FulfillmentPage"));
const CashPage = lazy(() => import("./cash/CashPage"));
const DocumentsPage = lazy(() => import("./documents/DocumentsPage"));
const ToolsPage = lazy(() => import("./tools/ToolsPage"));
const RadarPage = lazy(() => import("./radar/RadarPage"));
const HomePage = lazy(() => import("./home/HomePage"));
type Page = "opportunities" | "overview" | "radar" | "identity" | "orgaos" | "fornecedores" | "tenders" | "commitments" | "purchases" | "shipments" | "invoices" | "receivables" | "documents" | "pricing" | "notifications" | "settings" | "team" | "audit" | "help" | "finance" | "titles" | "recurrences" | "components" | "performance";
type Theme = "system" | "light" | "dark";

// UX-01: as sete etapas do Apps Script voltam a ser a navegação principal.
// As rotas continuam as mesmas; muda somente o rótulo e a ordem do menu.
const nav = [
  { page: "overview" as const, label: "Início", icon: LayoutDashboard },
  { page: "tenders" as const, label: "1. Licitações", icon: Gavel },
  { page: "commitments" as const, label: "2. Empenhos", icon: ClipboardCheck },
  { page: "purchases" as const, label: "3. Compras", icon: ShoppingCart },
  { page: "shipments" as const, label: "4. Envios", icon: Truck },
  { page: "invoices" as const, label: "5. Notas fiscais", icon: FileText },
  { page: "titles" as const, label: "6. Boletos e contas", icon: Barcode },
  { page: "receivables" as const, label: "7. Recebimentos na conta", icon: BadgeDollarSign },
  { page: "identity" as const, label: "Identidade e acesso", icon: UserRound },
  { page: "orgaos" as const, label: "Órgãos", icon: Building2 },
  { page: "fornecedores" as const, label: "Fornecedores", icon: Store },
  { page: "radar" as const, label: "Radar de licitações", icon: Search },
  { page: "opportunities" as const, label: "Oportunidades", icon: ClipboardList },
  { page: "documents" as const, label: "Documentos", icon: FolderOpen },
  { page: "pricing" as const, label: "Calculadora e cotações", icon: Calculator },
  { page: "notifications" as const, label: "Avisos", icon: Bell },
  { page: "settings" as const, label: "Configurações", icon: Settings2 },
  { page: "team" as const, label: "Equipe e acessos", icon: UsersRound },
  { page: "audit" as const, label: "Auditoria", icon: History },
  { page: "help" as const, label: "Central de ajuda", icon: BookOpen },
  { page: "finance" as const, label: "Fluxo mensal", icon: BarChart3 },
  { page: "recurrences" as const, label: "Recorrências", icon: CalendarDays },
  { page: "components" as const, label: "Componentes", icon: Layers3 },
  { page: "performance" as const, label: "Desempenho", icon: Gauge }
];
const isA1Hml=window.location.origin==="https://licita-hml.lunaris.dev.br";
const isLocalDemo=isIdentityDemoHost(window.location.hostname);
const navigation=isA1Hml?nav.filter(item=>["overview","identity","orgaos","fornecedores",
  "finance","titles","recurrences","tenders","commitments","purchases",
  "shipments","invoices","receivables","documents","settings"].includes(item.page)):nav;
const STEPS:ReadonlyArray<Page>=["tenders","commitments","purchases","shipments","invoices","titles","receivables"];

type NavigationGroupId = "comercial" | "cadastros" | "financeiro" | "administracao" | "desenvolvimento";
const navigationSections: ReadonlyArray<{
  id:NavigationGroupId; label:string; icon:typeof BriefcaseBusiness; pages:ReadonlyArray<Page>;
}> = [
  {id:"comercial",label:"Comercial",icon:BriefcaseBusiness,
    pages:["radar","opportunities","pricing"]},
  {id:"cadastros",label:"Cadastros e documentos",icon:Building2,
    pages:["orgaos","fornecedores","documents"]},
  {id:"financeiro",label:"Financeiro",icon:WalletCards,
    pages:["finance","recurrences"]},
  {id:"administracao",label:"Administração",icon:Settings2,
    pages:["identity","team","notifications","settings","audit"]},
  {id:"desenvolvimento",label:"Desenvolvimento",icon:Layers3,
    pages:["components","performance"]}
];
// HML mantém seus itens autorizados e páginas de laboratório não aparecem no menu PROD.
const visibleNav = navigation.filter(item=>
  !["components","performance"].includes(item.page) || isLocalDemo);
const stepNav = STEPS.flatMap(page=>visibleNav.filter(item=>item.page===page));
const navigationGrouped = navigationSections
  .filter(section=>section.id!=="desenvolvimento"||isLocalDemo)
  .map(section=>({
    ...section,
    entries:section.pages.flatMap(page=>{
      const item=visibleNav.find(entry=>entry.page===page);
      return item?[item]:[];
    })
  })).filter(section=>section.entries.length>0);
const pageLabel=(page:Page)=>nav.find(item=>item.page===page)?.label??"Lunaris Licita";
function groupForPage(page:Page):NavigationGroupId|null{
  return navigationGrouped.find(section=>section.entries.some(item=>item.page===page))?.id??null;
}
const links: Record<Page, string> = { overview: "/", opportunities: "/oportunidades", radar: "/radar", identity: "/identidade", orgaos: "/orgaos", fornecedores: "/fornecedores", tenders: "/licitacoes", commitments: "/empenhos", purchases: "/compras", shipments: "/envios", invoices: "/notas-fiscais", receivables: "/contas-receber", documents: "/documentos", pricing: "/cotacoes", notifications: "/notificacoes", settings: "/configuracoes", team: "/equipe", audit: "/auditoria", help: "/ajuda", finance: "/financeiro", titles: "/contas-pagar", recurrences: "/recorrencias", components: "/componentes", performance: "/desempenho" };
function getPage(path: string): Page {
  if (path === "/identidade" || path === "/identidade/") return "identity";
  if (path === "/orgaos" || path === "/orgaos/") return "orgaos";
  if (path === "/fornecedores" || path === "/fornecedores/") return "fornecedores";
  if (path === "/radar" || path === "/radar/") return "radar";
  if (path === "/oportunidades" || path === "/oportunidades/") return "opportunities";
  if (path === "/licitacoes" || path === "/licitacoes/") return "tenders";
  if (path === "/empenhos" || path === "/empenhos/") return "commitments";
  if (path === "/compras" || path === "/compras/") return "purchases";
  if (path === "/envios" || path === "/envios/") return "shipments";
  if (path === "/notas-fiscais" || path === "/notas-fiscais/") return "invoices";
  if (path === "/contas-receber" || path === "/contas-receber/") return "receivables";
  if (path === "/documentos" || path === "/documentos/") return "documents";
  if (path === "/cotacoes" || path === "/cotacoes/") return "pricing";
  if (path === "/notificacoes" || path === "/notificacoes/") return "notifications";
  if (path === "/configuracoes" || path === "/configuracoes/") return "settings";
  if (path === "/equipe" || path === "/equipe/") return "team";
  if (path === "/auditoria" || path === "/auditoria/") return "audit";
  if (path === "/ajuda" || path === "/ajuda/") return "help";
  if (path === "/financeiro" || path === "/financeiro/") return "finance";
  if (path === "/contas-pagar" || path === "/contas-pagar/") return "titles";
  if (path === "/recorrencias" || path === "/recorrencias/") return "recurrences";
  if (path === "/componentes" || path === "/componentes/") return "components";
  if (path === "/desempenho" || path === "/desempenho/") return "performance";
  return "overview";
}
// UX-01: cada ficha tem endereço próprio; recarregar ou voltar reabre a mesma ficha.
const RECORD_SEGMENTS:Record<RecordPage,string>={tenders:"licitacoes",opportunities:"oportunidades",
  commitments:"empenhos",purchases:"compras",shipments:"envios",invoices:"notas-fiscais",receivables:"contas-receber"};
type Route={page:Page;record:string|null};
function getRoute(path:string):Route{
  const match=/^\/([a-z-]+)\/([^/]+)\/?$/.exec(path);
  if(match){
    const page=(Object.keys(RECORD_SEGMENTS) as RecordPage[]).find(key=>RECORD_SEGMENTS[key]===match[1]);
    let id=match[2];
    try{id=decodeURIComponent(id);}catch{/* endereço malformado cai na lista */}
    if(page&&/^[A-Za-z0-9_-]{1,128}$/.test(id))return {page,record:id};
  }
  return {page:getPage(path),record:null};
}
const routePath=(page:Page,record:string|null)=>
  record&&page in RECORD_SEGMENTS?links[page]+"/"+encodeURIComponent(record):links[page];
function getTheme(): Theme {
  try {
    const value = localStorage.getItem("licita-f0-theme");
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function Dashboard() {
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim().toLocaleLowerCase("pt-BR"));
  const filtered = exampleProcesses.filter((p) => [p.id, p.description, p.entity, p.status].some((value) => value.toLocaleLowerCase("pt-BR").includes(query)));
  return <>
    <div className="page-intro">
      <div><p className="eyebrow">Sua operação em perspectiva</p><h1>Uma visão mais clara de tudo.</h1><p>Organize processos, acompanhe prazos e tome decisões com confiança.</p></div>
      <span className="intro-decoration" aria-hidden="true"><BarChart3 size={36}/></span>
    </div>
    <Notice title="Ambiente de demonstração">Todos os números e processos abaixo são fictícios. Nenhuma API financeira, D1 ou R2 está conectada.</Notice>
    <div className="stats-grid" aria-label="Indicadores fictícios">
      <StatCard label="Licitações em andamento" value="14" detail="Exemplo de indicador operacional" icon={<BriefcaseBusiness size={20}/>}/>
      <StatCard label="Compromissos próximos" value="08" detail="Exemplo de vencimentos" icon={<WalletCards size={20}/>}/>
      <StatCard label="Documentos para conferir" value="05" detail="Exemplo de pendências" icon={<ClipboardList size={20}/>}/>
    </div>
    <div className="dashboard-grid">
      <Card className="chart-card">
        <SectionHeading eyebrow="Atividade" title="Evolução dos processos"><Badge>Exemplo</Badge></SectionHeading>
        <div className="chart-subtitle"><strong>+18,6%</strong><span>comparação ilustrativa com o período anterior</span></div>
        <div className="bar-chart" role="img" aria-label="Gráfico fictício de atividade: junho 42, julho 58, agosto 52, setembro 78, outubro 63 e novembro 89.">
          {exampleBars.map((bar, i) => <div className="bar-column" key={bar.label}>
            <span className={`bar ${i === exampleBars.length - 1 ? "bar--active" : ""}`} style={{ "--height": `${bar.value}%` } as CSSProperties} aria-hidden="true"/>
            <span className="bar-label">{bar.label}</span>
          </div>)}
        </div>
      </Card>
      <Card className="flow-card">
        <SectionHeading eyebrow="Fluxo comercial" title="Sete etapas"><Badge tone="info">Visão visual</Badge></SectionHeading>
        <p className="support-copy">Uma trilha única para entender o andamento sem perder o contexto.</p>
        <ol className="phase-list">{phases.map((phase, index) => <li key={phase}><span className="phase-index">{String(index + 1).padStart(2, "0")}</span><span>{phase}</span>{index < 3 && <Check size={15} className="phase-check" aria-label="Exemplo concluído"/>}</li>)}</ol>
      </Card>
    </div>
    <Card className="table-card">
      <SectionHeading eyebrow="Acompanhamento" title="Processos recentes"><Badge>Dados fictícios</Badge></SectionHeading>
      <div className="table-toolbar"><SearchInput label="Buscar processos fictícios" placeholder="Buscar por número, órgão ou descrição" value={search} onChange={e => setSearch(e.target.value)}/><span className="table-count">{filtered.length} resultados</span></div>
      {filtered.length ? <div className="table-scroll"><table><thead><tr><th>Número</th><th>Processo</th><th>Órgão</th><th>Situação</th><th>Prazo</th></tr></thead><tbody>{filtered.map(p => <tr key={p.id}><td className="mono">{p.id}</td><td className="strong-cell">{p.description}</td><td>{p.entity}</td><td><Badge tone={p.tone}>{p.status}</Badge></td><td>{p.date}</td></tr>)}</tbody></table></div> : <EmptyState title="Nenhum processo encontrado" message="Tente outro termo. Esta pesquisa atua somente sobre os exemplos locais."/>}
    </Card>
  </>;
}

function ComponentGallery() {
  return <><div className="page-intro"><div><p className="eyebrow">Sistema visual</p><h1>Consistência em cada detalhe.</h1><p>Componentes reutilizáveis, acessíveis e sem dependências visuais pesadas.</p></div></div>
    <Notice title="Laboratório F0">Estes elementos são protótipos locais, não formulários conectados ao servidor.</Notice>
    <div className="gallery-grid">
      <Card><SectionHeading eyebrow="Interação" title="Botões e ações"/><div className="showcase-row"><Button onClick={() => {}}>Ação primária <ArrowRight size={16}/></Button><Button variant="secondary">Secundária</Button><Button variant="ghost">Discreta</Button><Button disabled>Indisponível</Button></div></Card>
      <Card><SectionHeading eyebrow="Feedback" title="Estados e sinalizações"/><div className="showcase-row"><Badge tone="success">Concluído</Badge><Badge tone="warning">Atenção</Badge><Badge tone="info">Em andamento</Badge><Badge tone="danger">Bloqueado</Badge></div><ProgressPill label="Etapas concluídas (simulação)" value={57}/></Card>
      <Card><SectionHeading eyebrow="Formulários" title="Campos acessíveis"/><label className="form-field">Identificação de exemplo<input autoComplete="off" placeholder="Digite um identificador fictício"/></label><label className="form-field">Categoria de exemplo<select defaultValue="lic"><option value="lic">Licitação</option><option value="doc">Documento</option></select></label></Card>
      <Card><SectionHeading eyebrow="Resiliência" title="Estados de carregamento"/><Skeleton/><div className="gallery-gap"><EmptyState title="Sem informações" message="Mostramos estados vazios sem inventar dados ou ocultar erros."/></div></Card>
    </div>
  </>;
}
function Performance() {
  return <><div className="page-intro"><div><p className="eyebrow">Qualidade desde a origem</p><h1>Rápida por arquitetura.</h1><p>A interface tem limites mensuráveis de recursos e espaço para crescer sem travar.</p></div><span className="intro-decoration" aria-hidden="true"><Gauge size={36}/></span></div>
    <Notice title="Metas, não resultados de campo">As métricas de build são verificadas na CI. LCP, INP e experiência real precisam de medição em navegador e produção.</Notice>
    <div className="performance-grid">
      <Card><div className="perf-icon"><TrendingUp size={23}/></div><p className="eyebrow">Orçamento inicial</p><h2>120 KiB</h2><p>Limite gzip do JavaScript necessário na abertura, medido pelos assets gerados.</p><Badge tone="success">Guardado por CI</Badge></Card>
      <Card><div className="perf-icon"><PanelLeft size={23}/></div><p className="eyebrow">CSS</p><h2>32 KiB</h2><p>Orçamento gzip do estilo gerado, com tokens e media queries compartilhados.</p><Badge tone="success">Guardado por CI</Badge></Card>
      <Card><div className="perf-icon"><ShieldCheck size={23}/></div><p className="eyebrow">Conexões</p><h2>0</h2><p>Chamadas de dados comerciais durante a demonstração F0; apenas fixtures explícitas.</p><Badge tone="info">Sem backend comercial</Badge></Card>
    </div>
    <Card className="principles-card"><SectionHeading eyebrow="Decisões técnicas" title="Sem atalhos que custam caro depois"/><div className="principles-grid">
      <div><strong>Carregamento sob demanda</strong><p>Painéis secundários são carregados conforme a navegação e não entram no bundle inicial.</p></div>
      <div><strong>Gráficos sem biblioteca</strong><p>Gráficos simples com CSS, sem motor de visualização pesado.</p></div>
      <div><strong>Estados explícitos</strong><p>Carregando, vazio, erro e acesso negado serão diferenciados.</p></div>
      <div><strong>Acessibilidade e movimento</strong><p>Foco visível, navegação por teclado e preferência por movimento reduzido.</p></div>
    </div></Card>
  </>;
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => getRoute(window.location.pathname));
  const page=route.page, record=route.record;
  const [startFrom,setStartFrom]=useState<StartFrom|null>(null);
  const [payablesSearch,setPayablesSearch]=useState<string|null>(null);
  const [initialQuote,setInitialQuote]=useState<QuotePrefill|null>(null),[purchasePrefill,setPurchasePrefill]=useState<PurchasePrefill|null>(null);
  const [theme, setTheme] = useState<Theme>(getTheme);
  const [isMenuOpen, setMenuOpen] = useState(false);
  // Padrão GRADIP: somente um grupo aberto e a rota ativa sempre revelada.
  const [expandedGroup,setExpandedGroup] = useState<NavigationGroupId|null>(()=>groupForPage(getRoute(window.location.pathname).page));
  const identity = useIdentity();
  useEffect(() => {
    // UX-01: na produção o Início também carrega a empresa, como o Apps Script fazia ao abrir.
    if (([...(isLocalDemo?[]:["overview"]),"opportunities","orgaos","fornecedores","tenders","commitments","purchases","shipments","invoices","receivables","documents","pricing","notifications","settings","team","audit","finance","titles","recurrences"] as string[]).includes(page) && identity.state.stage === "idle") void identity.load();
  }, [page, identity.state.stage, identity.load]);
  useEffect(() => { const callback = () => {setInitialQuote(null);setPurchasePrefill(null);setStartFrom(null);setPayablesSearch(null);setRoute(getRoute(window.location.pathname));}; window.addEventListener("popstate", callback); return () => window.removeEventListener("popstate", callback); }, []);
  useEffect(()=>{setExpandedGroup(groupForPage(page));},[page]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("licita-f0-theme", theme); } catch { /* preferência opcional */ }
  }, [theme]);
  useEffect(() => { document.title = `${pageLabel(page)} · Lunaris Licita`; }, [page]);
  function goTo(destination: Page, recordId: string|null = null) {
    setInitialQuote(null);setPurchasePrefill(null);setStartFrom(null);setPayablesSearch(null);
    const path=routePath(destination,recordId);
    if (window.location.pathname !== path) window.history.pushState(null, "", path);
    setRoute({page:destination,record:recordId}); setMenuOpen(false);
    window.scrollTo(0, 0);
  }
  // A página abriu ou fechou uma ficha: muda só o endereço, sem recarregar a página.
  function setRecord(destination: Page, recordId: string|null) {
    const path=routePath(destination,recordId);
    if (window.location.pathname !== path) window.history.pushState(null, "", path);
    setRoute(current=>current.page===destination&&current.record===recordId?current:{page:destination,record:recordId});
    if(recordId)window.scrollTo(0, 0);
  }
  const recordNavigation=(current:Page)=>({
    recordId:record,
    onRecord:(id:string|null)=>setRecord(current,id),
    onOpenRecord:(target:RecordPage,id:string)=>goTo(target,id),
    onStartFrom:(from:Omit<StartFrom,"companyId">)=>{
      const companyId=identity.state.active?.id;
      goTo(from.page);
      if(companyId)setStartFrom({...from,companyId});
    },
    startFrom:startFrom?.page===current?startFrom:null,
    onOpenPayables:(search:string)=>{goTo("titles");setPayablesSearch(search.slice(0,80));}
  });
  function navigate(event: MouseEvent<HTMLAnchorElement>, destination: Page) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    goTo(destination);
  }
  return <div className="app-frame">
    {isMenuOpen && <button className="mobile-scrim" aria-label="Fechar navegação" onClick={() => setMenuOpen(false)}/>}
    <aside className={`sidebar ${isMenuOpen ? "sidebar--open" : ""}`} aria-label="Navegação principal">
      <div className="brand-line"><div className="brand-mark" aria-hidden="true"><span/></div><div><span className="brand-overline">LUNARIS</span><strong>Licita<span className="brand-dot">.</span></strong></div><IconButton label="Fechar menu" className="sidebar-close" onClick={() => setMenuOpen(false)}><X size={18}/></IconButton></div>
      <div className="workspace-select"><span className="workspace-symbol">L</span><div><small>Espaço de trabalho</small><strong>{identity.state.active?.name ?? (isA1Hml?"Homologação A2":"Lunaris Licita")}</strong></div><ChevronDown size={16} aria-hidden="true"/></div>
      <div className="sidebar-scroll">
        <nav className="sidebar-nav" aria-label="Navegação">
          {visibleNav.filter(item=>item.page==="overview").map(item=>
            <a key={item.page} href={links[item.page]} onClick={e=>navigate(e,item.page)}
              aria-current={page===item.page?"page":undefined}
              className={`nav-link ${page===item.page?"nav-link--active":""}`}>
              <item.icon size={19} aria-hidden="true"/>{item.label}
              {page===item.page&&<span className="nav-marker"/>}
            </a>)}
          <p className="nav-heading nav-heading--inline" id="nav-etapas">ETAPAS DO PROCESSO</p>
          <div className="nav-steps" role="group" aria-labelledby="nav-etapas">
            {stepNav.map(item=>
              <a key={item.page} href={links[item.page]} onClick={e=>navigate(e,item.page)}
                aria-current={page===item.page?"page":undefined}
                className={`nav-link nav-link--step ${page===item.page?"nav-link--active":""}`}>
                <item.icon size={18} aria-hidden="true"/><span>{item.label}</span>
                {page===item.page&&<span className="nav-marker"/>}
              </a>)}
          </div>
          <p className="nav-heading nav-heading--inline">APOIO</p>
          {navigationGrouped.map(section=>{
            const isOpen=expandedGroup===section.id;
            const isActive=section.entries.some(entry=>entry.page===page);
            return <details key={section.id} name="licita-sidebar-group"
              className={`nav-section ${isActive?"nav-section--active":""}`}
              open={isOpen}>
              <summary role="button" className="nav-section-trigger"
                aria-expanded={isOpen} aria-controls={`nav-section-${section.id}`}
                onClick={event=>{
                  event.preventDefault();
                  setExpandedGroup(current=>current===section.id?null:section.id);
                }}>
                <section.icon size={18} aria-hidden="true"/>
                <span className="nav-section-label">{section.label}</span>
                <span className="nav-section-count" aria-label={`${section.entries.length} módulos`}>
                  {section.entries.length}
                </span>
                <ChevronDown className="nav-section-chevron" size={16} aria-hidden="true"/>
              </summary>
              <div className="nav-section-items" id={`nav-section-${section.id}`}>
                {section.entries.map(item=>
                  <a key={item.page} href={links[item.page]} onClick={e=>navigate(e,item.page)}
                    aria-current={page===item.page?"page":undefined}
                    className={`nav-link ${page===item.page?"nav-link--active":""}`}>
                    <item.icon size={17} aria-hidden="true"/><span>{item.label}</span>
                    {page===item.page&&<span className="nav-marker"/>}
                  </a>)}
              </div>
            </details>;
          })}
          {visibleNav.filter(item=>item.page==="help").map(item=>
            <a key={item.page} href={links[item.page]} onClick={e=>navigate(e,item.page)}
              aria-current={page===item.page?"page":undefined}
              className={`nav-link nav-link--help ${page===item.page?"nav-link--active":""}`}>
              <item.icon size={19} aria-hidden="true"/>{item.label}
              {page===item.page&&<span className="nav-marker"/>}
            </a>)}
        </nav>
      </div>
      <div className="sidebar-bottom"><div className="sidebar-version"><span className="alive-dot"/> {isA1Hml?"Homologação A2":"Operação"}</div></div>
    </aside>
    <div className="main-column">
      <header className="topbar">
        <div className="topbar-start"><IconButton label="Abrir navegação" className="mobile-menu" onClick={() => setMenuOpen(true)}><Menu size={21}/></IconButton><span className="topbar-breadcrumb">Espaço de trabalho <span>/</span> <strong>{pageLabel(page)}</strong></span></div>
        <div className="topbar-actions">
          <span className="topbar-status"><span className="alive-dot"/> {identity.state.stage === "verified" ? (isA1Hml?"Sessão HML validada":"Sessão de produção validada") : (isA1Hml?"Homologação A2":"Lunaris Licita")}</span>
          <label className="theme-control"><span className="sr-only">Aparência</span><select aria-label="Aparência" value={theme} onChange={e => setTheme(e.target.value as Theme)}><option value="system">Sistema</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label>
          <IconButton label="Buscar (disponível nas próximas fases)" disabled><Search size={19}/></IconButton>
          <IconButton label="Notificações (disponíveis nas próximas fases)" disabled><Bell size={19}/></IconButton>
          <span className="user-avatar" aria-label={identity.state.stage === "verified" ? "Usuário autenticado no sistema" : "Perfil demonstrativo"}>{identity.state.profile?.name?.trim().slice(0,1).toUpperCase() || "L"}</span>
        </div>
      </header>
      <main className="main-content" id="conteudo"><div className="main-inner">
        {page === "overview" ? (identity.state.active?
  <Suspense fallback={<Skeleton lines={3}/>}>
    {/* UX-01 etapa 4: Início mostra primeiro o que fazer agora; o resumo do dinheiro vem logo abaixo. */}
    <HomePage key={"home:" + identity.state.active.id + ":" + identity.state.source}
      identity={identity.state} onIdentity={()=>goTo("identity")} onGoTo={goTo}
      onOpenRecord={(target,id)=>goTo(target,id)}
      onOpenPayables={search=>{goTo("titles");setPayablesSearch(search.slice(0,80));}}/>
    <CashPage key={"dashboard:" + identity.state.active.id + ":" + identity.state.source}
      mode="dashboard" identity={identity.state} onIdentity={()=>goTo("identity")}
      onNavigate={goTo} embedded/>
  </Suspense> : isA1Hml?<Card><SectionHeading title="Homologação A2 — F1–F7"/><Notice title="Banco HML sintético">Entre em Identidade e acesso para escolher uma empresa de teste antes de usar o financeiro.</Notice><Button onClick={()=>goTo("identity")}>Abrir identidade <ArrowRight size={16}/></Button></Card>:isLocalDemo?<Dashboard/>:<Card><SectionHeading title="Acesso ao espaço de trabalho"/><Notice title="Identidade e empresa necessárias">O painel será carregado com seus dados reais após a validação do usuário e a seleção de uma empresa autorizada. Nenhuma informação demonstrativa é apresentada neste ambiente.</Notice><Button onClick={()=>goTo("identity")}>Abrir identidade <ArrowRight size={16}/></Button></Card>) : page === "identity" ?
          <Suspense fallback={<Skeleton lines={3}/>}><IdentityPage state={identity.state} onLoad={identity.load} onPreview={identity.preview}
              onSelect={identity.selectCompany} onLogout={identity.logout}
              onRegister={identity.register} onCreateCompany={identity.createCompany}
              onRenameCompany={identity.renameCompany} onUpdateProfile={identity.updateProfile}/></Suspense> :
          page === "orgaos" || page === "fornecedores" ?
            <Suspense fallback={<Skeleton lines={3}/>}><CatalogPage key={page + ":" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
              kind={page} identity={identity.state} onIdentity={()=>goTo("identity")}/></Suspense> :
          page === "radar" ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <RadarPage key={page + ":" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
                identity={identity.state} onIdentity={()=>goTo("identity")}/>
            </Suspense> :
          page === "tenders" || page === "opportunities" ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <TenderPage opportunities={page==="opportunities"} key={page + ":" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
                {...recordNavigation(page)}
                identity={identity.state} onIdentity={()=>goTo("identity")} onNewQuote={source=>{goTo("pricing");setInitialQuote(source);}}
                onGoToTenders={()=>goTo("tenders")}/>
            </Suspense> :
          page === "commitments" || page === "purchases" ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <CommercialPage key={page + ":" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
                kind={page} identity={identity.state} onIdentity={()=>goTo("identity")}
                onNavigate={goTo} purchasePrefill={purchasePrefill} {...recordNavigation(page)}/>
            </Suspense> :
          ["pricing","notifications","settings","team","audit","help"].includes(page) ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <ToolsPage key={"tools:"+page+":"+(identity.state.active?.id??"none")+":"+identity.state.source}
                mode={page as "pricing"|"notifications"|"settings"|"team"|"audit"|"help"}
                identity={identity.state} onIdentity={()=>goTo("identity")} initialQuote={initialQuote}
                onGeneratePurchase={source=>{goTo("purchases");setPurchasePrefill(source);}}
                onBackToTender={tenderId=>goTo("tenders",tenderId)}/>
            </Suspense> :
          page === "documents" ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <DocumentsPage key={"documents:" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
                identity={identity.state} onIdentity={()=>goTo("identity")}/>
            </Suspense> :
          page === "receivables" ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <CashPage key={"receivables:" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
                mode="receivables" identity={identity.state} onIdentity={()=>goTo("identity")}
                onNavigate={goTo} {...recordNavigation(page)}/>
            </Suspense> :
          page === "shipments" || page === "invoices" ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <FulfillmentPage key={page + ":" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
                kind={page} identity={identity.state} onIdentity={()=>goTo("identity")} onNavigate={goTo}
                {...recordNavigation(page)}/>
            </Suspense> :
          page === "finance" || page === "titles" || page === "recurrences" ?
            <Suspense fallback={<Skeleton lines={3}/>}>
              <FinancePage key={page + ":" + (identity.state.active?.id ?? "none") + ":" + identity.state.source}
                mode={page === "finance" ? "overview" : page}
                identity={identity.state} onIdentity={()=>goTo("identity")}
                initialSearch={page === "titles" ? payablesSearch : null}
                onNavigate={mode=>goTo(mode === "overview" ? "finance" : mode)}/>
            </Suspense> :
          page === "components" ? <ComponentGallery/> : <Performance/>}
        <footer className="page-footer"><span>{isA1Hml?"Lunaris Licita · homologação A2":"Lunaris Licita"}</span><span>{isA1Hml?"D1 HML · somente dados sintéticos":identity.state.stage==="verified"?"Empresa e sessão verificadas":"Aguardando identificação"} <span className="footer-divider">·</span> <span>Identidade inspirada no Órbita</span></span></footer>
      </div></main>
    </div>
  </div>
}
