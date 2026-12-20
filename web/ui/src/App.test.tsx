import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

describe("Laboratório F0", () => {
  beforeEach(() => { window.history.replaceState(null,"","/"); });
  it("rotula explicitamente todos os dados como fictícios e não consulta API", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("proibido")));
    render(<App />);
    expect(screen.getByText(/Todos os números e processos abaixo são fictícios/)).toBeTruthy();
    expect(screen.getByText("Materiais para laboratório")).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("filtra exemplos sem requisição de rede", async () => {
    render(<App />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar processos fictícios" }), { target: { value: "informática" } });
    await waitFor(() => expect(screen.getByText("Equipamentos de informática")).toBeTruthy());
    await waitFor(() => expect(screen.queryByText("Materiais para laboratório")).toBeNull());
  });
  it("navega com History API sem carregar a página inteira", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button",{name:/Desenvolvimento/}));
    fireEvent.click(screen.getByRole("link", { name: "Componentes" }));
    expect(window.location.pathname).toBe("/componentes");
    expect(screen.getByText("Consistência em cada detalhe.")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Desempenho" }));
    expect(screen.getByText("Rápida por arquitetura.")).toBeTruthy();
  });
  it("mostra as sete etapas do Apps Script sem perder nenhum link ou duplicar destinos", () => {
    const {container}=render(<App />);
    expect(screen.getByRole("link",{name:"Visão geral"}).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link",{name:"Central de ajuda"}).getAttribute("href")).toBe("/ajuda");
    const allLinks=Array.from(container.querySelectorAll(".sidebar-nav a[href]"))
      .map(a=>a.getAttribute("href"));
    expect(allLinks).toHaveLength(24); // UX-01: mesmas 24 rotas; só a organização do menu mudou
    expect(new Set(allLinks).size).toBe(allLinks.length);
    const steps=within(screen.getByRole("group",{name:"ETAPAS DO PROCESSO"})).getAllByRole("link")
      .map(a=>[a.textContent,a.getAttribute("href")]);
    expect(steps).toEqual([
      ["1. Licitações","/licitacoes"],["2. Empenhos","/empenhos"],["3. Compras","/compras"],
      ["4. Envios","/envios"],["5. Notas fiscais","/notas-fiscais"],
      ["6. Boletos e contas","/contas-pagar"],["7. Recebimentos na conta","/contas-receber"]]);

    fireEvent.click(screen.getByRole("button",{name:/Comercial/}));
    expect(screen.getByRole("link",{name:"Radar de licitações"}).getAttribute("href")).toBe("/radar");
    expect(screen.getByRole("link",{name:"Oportunidades"}).getAttribute("href")).toBe("/oportunidades");
    expect(screen.getByRole("link",{name:"Calculadora e cotações"}).getAttribute("href")).toBe("/cotacoes");

    fireEvent.click(screen.getByRole("button",{name:/Cadastros e documentos/}));
    expect(screen.getByRole("button",{name:/Comercial/}).getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("link",{name:"Órgãos"}).getAttribute("href")).toBe("/orgaos");
    expect(screen.getByRole("link",{name:"Fornecedores"})).toBeTruthy();
    expect(screen.getByRole("link",{name:"Documentos"}).getAttribute("href")).toBe("/documentos");

    fireEvent.click(screen.getByRole("button",{name:/Financeiro/}));
    expect(screen.getByRole("link",{name:"Fluxo mensal"}).getAttribute("href")).toBe("/financeiro");
    expect(screen.getByRole("link",{name:"Recorrências"}).getAttribute("href")).toBe("/recorrencias");
    expect(screen.getByRole("button",{name:/Cadastros e documentos/}).getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(screen.getByRole("button",{name:/Administração/}));
    expect(screen.getByRole("link",{name:"Avisos"}).getAttribute("href")).toBe("/notificacoes");
    expect(screen.getByRole("link",{name:"Equipe e acessos"}).getAttribute("href")).toBe("/equipe");
    expect(screen.getByRole("button",{name:/Financeiro/}).getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(screen.getByRole("button",{name:/Administração/}));
    expect(screen.getByRole("button",{name:/Administração/}).getAttribute("aria-expanded")).toBe("false");
  });
  it("marca a etapa da rota acessada diretamente e atualiza em voltar/avançar",async()=>{
    window.history.replaceState(null,"","/compras");
    const fetchSpy=vi.spyOn(globalThis,"fetch").mockImplementation(()=>
      Promise.reject(new Error("teste sem API")));
    render(<App/>);
    expect(screen.getByRole("link",{name:"3. Compras"}).getAttribute("aria-current")).toBe("page");
    for(const group of [/Comercial/,/Cadastros e documentos/,/Financeiro/,/Administração/])
      expect(screen.getByRole("button",{name:group}).getAttribute("aria-expanded")).toBe("false");
    window.history.pushState(null,"","/cotacoes");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(()=>
      expect(screen.getByRole("button",{name:/Comercial/}).getAttribute("aria-expanded")).toBe("true"));
    expect(screen.getByRole("link",{name:"Calculadora e cotações"}).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link",{name:"3. Compras"}).getAttribute("aria-current")).toBeNull();
    window.history.pushState(null,"","/contas-pagar");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(()=>
      expect(screen.getByRole("link",{name:"6. Boletos e contas"}).getAttribute("aria-current")).toBe("page"));
    expect(screen.getByRole("button",{name:/Comercial/}).getAttribute("aria-expanded")).toBe("false");
    fetchSpy.mockRestore();
  });
  it("reconhece o endereço de cada ficha e mantém os endereços antigos",async()=>{
    const fetchSpy=vi.spyOn(globalThis,"fetch").mockImplementation(()=>
      Promise.reject(new Error("teste sem API")));
    window.history.replaceState(null,"","/empenhos/ep-123");
    render(<App/>);
    expect(screen.getByRole("link",{name:"2. Empenhos"}).getAttribute("aria-current")).toBe("page");
    expect(document.title).toBe("2. Empenhos · Lunaris Licita");
    window.history.pushState(null,"","/licitacoes/t_9");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(()=>
      expect(screen.getByRole("link",{name:"1. Licitações"}).getAttribute("aria-current")).toBe("page"));
    for(const [path,link] of [["/envios/sh-1","4. Envios"],["/notas-fiscais/nf_1","5. Notas fiscais"],
      ["/contas-receber/p-1","7. Recebimentos na conta"]]){
      window.history.pushState(null,"",path);
      window.dispatchEvent(new PopStateEvent("popstate"));
      await waitFor(()=>
        expect(screen.getByRole("link",{name:link}).getAttribute("aria-current")).toBe("page"));
    }
    window.history.pushState(null,"","/oportunidades");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(()=>
      expect(screen.getByRole("link",{name:"Oportunidades"}).getAttribute("aria-current")).toBe("page"));
    window.history.pushState(null,"","/licitacoes/a/b");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(()=>
      expect(screen.getByRole("link",{name:"Visão geral"}).getAttribute("aria-current")).toBe("page"));
    fetchSpy.mockRestore();
  });
  it("altera preferência visual sem armazenar dados comerciais", async () => {
    render(<App />);
    fireEvent.change(screen.getByRole("combobox", { name: "Aparência" }), { target: { value: "dark" } });
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
    expect(localStorage.getItem("licita-f0-theme")).toBe("dark");
  });
  it("mantém Gabi congelada, sem botão ou diálogo na interface", () => {
    render(<App />);
    expect(screen.queryByRole("button", { name: "Abrir apresentação da Gabi" })).toBeNull();
    expect(screen.queryByRole("dialog", { name: "Gabi" })).toBeNull();
    expect(screen.queryByText("Gabi: consulta em preparação")).toBeNull();
  });
});
