import { useState, type FormEvent } from "react";
import { useSessao } from "../auth/sessao";
import "../entrar.css";

export function Entrar() {
  const { entrar } = useSessao();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await entrar(email, senha);
    } catch (falha: any) {
      setErro(falha.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="entrada">
      <aside className="entrada-marca" aria-hidden="true">
        <div className="marca"><span>CTDI</span>INV ATIVOS</div>
        <div>
          <h2>Cada equipamento, no lugar certo e com o responsável certo.</h2>
          <p>
            Bipe etiquetas, confira setores em equipe e emita termos de
            responsabilidade com assinatura.
          </p>
        </div>
        <div className="barras-marca" />
      </aside>

      <main className="entrada-form">
        <form className="cartao" onSubmit={aoEnviar}>
          <div className="barras" aria-hidden="true" />
          <div className="marca"><span>CTDI</span>INV ATIVOS</div>
          <h1>Entrar</h1>
          <p className="explica">Use o e-mail e a senha cadastrados pelo administrador.</p>

          <label className="rotulo" htmlFor="email">E-mail</label>
          <input
            id="email"
            className="campo"
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />

          <label className="rotulo" htmlFor="senha">Senha</label>
          <input
            id="senha"
            className="campo"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />

          {erro && <p className="erro" role="alert">{erro}</p>}

          <button className="botao principal grande largo" style={{ marginTop: 22 }} disabled={enviando}>
            {enviando ? <><span className="girando" /> Entrando…</> : "Entrar"}
          </button>
        </form>
      </main>
    </div>
  );
}
