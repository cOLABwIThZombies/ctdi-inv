import { useState } from "react";
import { requisicao } from "../api/cliente";

type Modo = "escolha" | "senha" | "cadastrando";

/**
 * Pede confirmação de identidade antes de encerrar a conferência.
 *
 * A biometria é a opção principal; a senha existe porque nem todo
 * aparelho tem leitor, e porque dedo sujo de galpão falha.
 */
export function ConfirmarEncerramento({
  token,
  aoConfirmar,
  aoCancelar,
  enviando,
}: {
  token: string | null;
  aoConfirmar: (c: any) => void;
  aoCancelar: () => void;
  enviando: boolean;
}) {
  const [modo, setModo] = useState<Modo>("escolha");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function usarBiometria() {
    setErro(null);
    setOcupado(true);
    try {
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const opcoes = await requisicao<any>("/biometria/autenticar/opcoes", {
        metodo: "POST",
        token,
      });
      const resposta = await startAuthentication({ optionsJSON: opcoes });
      aoConfirmar({ tipo: "BIOMETRIA", resposta });
    } catch (e: any) {
      if (e?.corpo?.precisaCadastrar) {
        setModo("cadastrando");
        setErro(null);
      } else if (e?.name === "NotAllowedError") {
        setErro("Confirmação cancelada ou não reconhecida. Tente de novo.");
      } else {
        setErro(e.message ?? "Não consegui usar a biometria neste aparelho.");
      }
    } finally {
      setOcupado(false);
    }
  }

  async function cadastrarBiometria() {
    setErro(null);
    setOcupado(true);
    try {
      const { startRegistration } = await import("@simplewebauthn/browser");
      const opcoes = await requisicao<any>("/biometria/registrar/opcoes", {
        metodo: "POST",
        token,
      });
      const resposta = await startRegistration({ optionsJSON: opcoes });
      await requisicao("/biometria/registrar/confirmar", {
        metodo: "POST",
        token,
        corpo: { resposta, apelido: navigator.platform || "este aparelho" },
      });
      setModo("escolha");
      await usarBiometria();
    } catch (e: any) {
      setErro(
        e?.name === "NotAllowedError"
          ? "Cadastro cancelado."
          : (e.message ?? "Este aparelho não permitiu cadastrar biometria.")
      );
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <div className="fundo-escuro" onClick={aoCancelar} />
      <div
        className="caixa-confirmacao"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-encerrar"
      >
        <h3 id="titulo-encerrar">Encerrar a conferência</h3>
        <p className="explica">
          O resultado será congelado para toda a equipe. Confirme sua identidade.
        </p>

        {erro && <div className="recado falha" role="alert">{erro}</div>}

        {modo === "escolha" && (
          <div className="pilha">
            <button
              className="botao principal grande largo"
              disabled={ocupado || enviando}
              onClick={usarBiometria}
            >
              {ocupado ? <><span className="girando" /> Aguardando…</> : "Confirmar com biometria"}
            </button>
            <button
              className="botao discreto grande largo"
              disabled={ocupado || enviando}
              onClick={() => { setModo("senha"); setErro(null); }}
            >
              Usar minha senha
            </button>
          </div>
        )}

        {modo === "cadastrando" && (
          <div className="pilha">
            <p style={{ fontSize: 14, margin: "0 0 4px" }}>
              Este aparelho ainda não tem biometria cadastrada para você.
              O cadastro é feito uma vez por aparelho — a digital fica nele,
              não no sistema.
            </p>
            <button
              className="botao principal grande largo"
              disabled={ocupado}
              onClick={cadastrarBiometria}
            >
              {ocupado ? <><span className="girando" /> Aguardando…</> : "Cadastrar biometria agora"}
            </button>
            <button
              className="botao discreto grande largo"
              onClick={() => { setModo("senha"); setErro(null); }}
            >
              Usar minha senha em vez disso
            </button>
          </div>
        )}

        {modo === "senha" && (
          <>
            <label className="rotulo" htmlFor="c-senha" style={{ marginTop: 0 }}>Sua senha</label>
            <input
              id="c-senha"
              className="campo"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && senha) aoConfirmar({ tipo: "SENHA", senha });
              }}
              autoFocus
            />
            <div className="pilha" style={{ marginTop: 14 }}>
              <button
                className="botao principal grande largo"
                disabled={!senha || enviando}
                onClick={() => aoConfirmar({ tipo: "SENHA", senha })}
              >
                {enviando ? "Encerrando…" : "Confirmar e encerrar"}
              </button>
              <button
                className="botao discreto grande largo"
                onClick={() => { setModo("escolha"); setErro(null); }}
              >
                Voltar
              </button>
            </div>
          </>
        )}

        <button
          className="botao discreto largo"
          style={{ marginTop: 16, border: 0 }}
          onClick={aoCancelar}
        >
          Cancelar
        </button>
      </div>
    </>
  );
}
