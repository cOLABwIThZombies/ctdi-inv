import { Link, Route, Routes } from "react-router-dom";
import { ROTULO_PAPEL } from "@ctdi/shared";
import { useSessao } from "./auth/sessao";
import { Entrar } from "./telas/Entrar";
import { Ativos } from "./telas/Ativos";
import { Bipar } from "./telas/Bipar";
import { Conferencia } from "./telas/Conferencia";
import { Conta } from "./telas/Conta";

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

export function App() {
  const { usuario, carregando } = useSessao();

  if (carregando) {
    return <div className="aviso" style={{ paddingTop: 80 }}>Abrindo…</div>;
  }

  if (!usuario) return <Entrar />;

  return (
    <Routes>
      <Route path="/" element={<Painel />} />
      <Route path="/bipar" element={<Bipar />} />
      <Route path="/conferencia" element={<Conferencia />} />
      <Route path="/conta" element={<Conta />} />
      <Route path="*" element={<Painel />} />
    </Routes>
  );
}
