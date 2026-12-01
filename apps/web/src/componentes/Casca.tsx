import { Suspense, useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ROTULO_PAPEL } from "@ctdi/shared/web";
import { useSessao } from "../auth/sessao";
import { preCarregarTelas } from "../telas/carregar";
import { Avatar } from "./Avatar";
import { Icone, type NomeIcone } from "./Icone";
import { LimiteDeErro } from "./LimiteDeErro";

type Item = { para: string; rotulo: string; curto: string; icone: NomeIcone; fim?: boolean };

/**
 * Moldura comum a todas as telas logadas.
 *
 * Uma navegação só, no mesmo lugar em todas as telas: no computador fica
 * no topo; no celular desce para a base, onde o polegar alcança.
 */
export function Casca() {
  const { usuario, sair } = useSessao();
  const { pathname } = useLocation();
  const ehAdmin = usuario?.papel === "ADMIN";

  const itens: Item[] = [
    { para: "/", rotulo: "Painel", curto: "Painel", icone: "painel", fim: true },
    { para: "/bipar", rotulo: "Bipar", curto: "Bipar", icone: "bipar" },
    { para: "/conferencia", rotulo: "Conferência", curto: "Conferir", icone: "conferencia" },
    { para: "/responsaveis", rotulo: "Responsáveis", curto: "Pessoas", icone: "responsaveis" },
    {
      para: "/conta",
      rotulo: ehAdmin ? "Usuários" : "Minha conta",
      curto: "Conta",
      icone: "conta",
    },
  ];

  // Com a primeira tela já na mão, baixa as outras quando o navegador
  // estiver ocioso: trocar de aba passa a ser imediato.
  useEffect(() => {
    const ocioso = (window as any).requestIdleCallback as
      | ((f: () => void, o?: { timeout: number }) => number)
      | undefined;
    if (ocioso) {
      const id = ocioso(preCarregarTelas, { timeout: 4000 });
      return () => (window as any).cancelIdleCallback(id);
    }
    const id = window.setTimeout(preCarregarTelas, 1500);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="casca">
      <header className="topo">
        <Link to="/" className="marca" aria-label="CTDI Inv Ativos, ir para o painel">
          <span>CTDI</span>INV ATIVOS
        </Link>

        <nav className="nav-topo" aria-label="Principal">
          {itens.map((i) => (
            <NavLink key={i.para} to={i.para} end={i.fim}>
              <Icone nome={i.icone} tamanho={17} />
              {i.rotulo}
            </NavLink>
          ))}
        </nav>

        <div className="espaco" />

        {usuario && (
          <div className="quem">
            <div className="quem-texto">
              <b>{usuario.nome}</b>
              {ROTULO_PAPEL[usuario.papel]}
            </div>
            <Avatar nome={usuario.nome} />
          </div>
        )}
        <button className="botao-icone" onClick={sair} title="Sair" aria-label="Sair">
          <Icone nome="sair" tamanho={17} />
        </button>
      </header>

      <main className="conteudo">
        {/* A chave zera o aviso de erro ao trocar de tela. */}
        <LimiteDeErro key={pathname}>
          <Suspense
            fallback={
              <div className="carregando-tela" aria-label="Carregando">
                <span className="girando" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </LimiteDeErro>
      </main>

      <nav className="nav-inferior" aria-label="Principal">
        {itens.map((i) => (
          <NavLink key={i.para} to={i.para} end={i.fim}>
            <span className="pilula">
              <Icone nome={i.icone} tamanho={20} />
            </span>
            {i.curto}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
