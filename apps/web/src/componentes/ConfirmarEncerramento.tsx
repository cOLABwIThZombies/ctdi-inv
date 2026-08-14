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
      <div className="caixa-confirmacao" role="dialog" aria-label="Confirmar encerramento">
        <h3 style={{ margin: "0 0 6px" }}>Encerrar a conferência</h3>
        <p style={{ margin: "0 0 16px", color: "var(--fraco)", fontSize: 14 }}>
          O resultado será congelado para toda a equipe. Confirme sua identidade.
        </p>

        {erro && <div className="recado falha">{erro}</div>}

        {modo === "escolha" && (
          <>
            <button
              className="botao principal"
              style={{ width: "100%", marginBottom: 10 }}
              disabled={ocupado || enviando}
              onClick={usarBiometria}
            >
              {ocupado ? "Aguardando…" : "Confirmar com biometria"}
            </button>
            <button
              className="botao discreto"
              style={{ width: "100%" }}
              disabled={ocupado || enviando}
              onClick={() => { setModo("senha"); setErro(null); }}
            >
              Usar minha senha
            </button>
          </>
        )}

        {modo === "cadastrando" && (
          <>
            <p style={{ fontSize: 14 }}>
              Este aparelho ainda não tem biometria cadastrada para você.
              O cadastro é feito uma vez por aparelho — a digital fica nele,
              não no sistema.
            </p>
            <button
              className="botao principal"
              style={{ width: "100%", marginBottom: 10 }}
              disabled={ocupado}
              onClick={cadastrarBiometria}
            >
              {ocupado ? "Aguardando…" : "Cadastrar biometria agora"}
            </button>
            <button
              className="botao discreto"
              style={{ width: "100%" }}
              onClick={() => { setModo("senha"); setErro(null); }}
            >
              Usar minha senha em vez disso
            </button>
          </>
        )}

        {modo === "senha" && (
          <>
            <label className="rotulo" htmlFor="c-senha">Sua senha</label>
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
            <button
              className="botao principal"
              style={{ width: "100%", margin: "14px 0 10px" }}
              disabled={!senha || enviando}
              onClick={() => aoConfirmar({ tipo: "SENHA", senha })}
            >
              {enviando ? "Encerrando…" : "Confirmar e encerrar"}
            </button>
            <button
              className="botao discreto"
              style={{ width: "100%" }}
              onClick={() => { setModo("escolha"); setErro(null); }}
            >
              Voltar
            </button>
          </>
        )}

        <button
          className="botao discreto"
          style={{ width: "100%", marginTop: 16 }}
          onClick={aoCancelar}
        >
          Cancelar
        </button>
      </div>
    </>
  );
}
