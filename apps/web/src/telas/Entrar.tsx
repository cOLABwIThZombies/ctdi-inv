import { useState, type FormEvent } from "react";
import { useSessao } from "../auth/sessao";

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
      <form className="cartao" onSubmit={aoEnviar}>
        <div className="barras" aria-hidden="true" />
        <div className="marca">
          <span>CTDI</span>INV ATIVOS
        </div>

        <label className="rotulo" htmlFor="email">E-mail</label>
        <input
          id="email"
          className="campo"
          type="email"
          autoComplete="username"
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

        {erro && <p className="erro">{erro}</p>}

        <button
          className="botao principal"
          style={{ width: "100%", marginTop: 18 }}
          disabled={enviando}
        >
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
