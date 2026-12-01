import { Component, type ReactNode } from "react";

/**
 * Segura a falha ao carregar uma tela.
 *
 * Com as telas baixadas sob demanda, quem está com o painel aberto
 * durante uma publicação nova pode pedir um arquivo que já não existe
 * no servidor. Sem isto, a página inteira ficaria em branco; com isto,
 * aparece um aviso e um botão para recarregar.
 */
export class LimiteDeErro extends Component<
  { children: ReactNode },
  { falhou: boolean }
> {
  state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  render() {
    if (!this.state.falhou) return this.props.children;
    return (
      <div className="estado-vazio" role="alert">
        <b>Não foi possível abrir esta tela</b>
        <p>
          Pode ser a conexão ou uma versão nova do sistema que acabou de ser
          publicada. Recarregar resolve na maioria das vezes.
        </p>
        <button
          className="botao principal"
          style={{ marginTop: 10 }}
          onClick={() => window.location.reload()}
        >
          Recarregar
        </button>
      </div>
    );
  }
}
