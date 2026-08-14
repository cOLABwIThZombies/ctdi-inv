import { Link, Route, Routes } from "react-router-dom";
import { ROTULO_PAPEL } from "@ctdi/shared";
import { useSessao } from "./auth/sessao";
import { Entrar } from "./telas/Entrar";
import { Ativos } from "./telas/Ativos";
import { Bipar } from "./telas/Bipar";
import { Conferencia } from "./telas/Conferencia";
import { Conta } from "./telas/Conta";
import { Responsaveis } from "./telas/Responsaveis";
import { Assinar } from "./telas/Assinar";

function Painel() {
  const { usuario, sair } = useSessao();
  return (
    <>
      <header className="topo">
        <div className="marca">
          <span>CTDI</span>INV ATIVOS
        </div>
        <div className="espaco" />
        <Link className="botao discreto" to="/bipar">Bipar</Link>
        <Link className="botao discreto" to="/conferencia">Conferência</Link>
        <Link className="botao discreto" to="/responsaveis">Responsáveis</Link>
        <Link className="botao discreto" to="/conta">
          {usuario?.papel === "ADMIN" ? "Usuários" : "Minha conta"}
        </Link>
        <div className="quem esconde-mobile">
          {usuario?.nome}
          <br />
          {usuario ? ROTULO_PAPEL[usuario.papel] : ""}
        </div>
        <button className="botao discreto" onClick={sair}>Sair</button>
      </header>
      <main className="pagina">
        <Ativos />
      </main>
    </>
  );
}

function Privado({ children }: { children: JSX.Element }) {
  const { usuario, carregando } = useSessao();
  if (carregando) {
    return <div className="aviso" style={{ paddingTop: 80 }}>Abrindo…</div>;
  }
  if (!usuario) return <Entrar />;
  return children;
}

export function App() {
  return (
    <Routes>
      {/*
        Assinatura do termo fica FORA do login: quem recebe o link é a
        pessoa que assina, e ela não tem conta no sistema.
      */}
      <Route path="/assinar/:token" element={<Assinar />} />

      <Route path="/" element={<Privado><Painel /></Privado>} />
      <Route path="/bipar" element={<Privado><Bipar /></Privado>} />
      <Route path="/conferencia" element={<Privado><Conferencia /></Privado>} />
      <Route path="/responsaveis" element={<Privado><Responsaveis /></Privado>} />
      <Route path="/conta" element={<Privado><Conta /></Privado>} />
      <Route path="*" element={<Privado><Painel /></Privado>} />
    </Routes>
  );
}
