import { ROTULO_PAPEL } from "@ctdi/shared";
import { useSessao } from "./auth/sessao";
import { Entrar } from "./telas/Entrar";
import { Ativos } from "./telas/Ativos";

export function App() {
  const { usuario, carregando, sair } = useSessao();

  if (carregando) {
    return <div className="aviso" style={{ paddingTop: 80 }}>Abrindo…</div>;
  }

  if (!usuario) return <Entrar />;

  return (
    <>
      <header className="topo">
        <div className="marca">
          <span>CTDI</span>INV ATIVOS
        </div>
        <div className="espaco" />
        <div className="quem">
          {usuario.nome}
          <br />
          {ROTULO_PAPEL[usuario.papel]}
        </div>
        <button className="botao discreto" onClick={sair}>Sair</button>
      </header>
      <main className="pagina">
        <Ativos />
      </main>
    </>
  );
}
