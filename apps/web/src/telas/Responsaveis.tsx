import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ResponsavelResumo } from "@ctdi/shared/web";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Avatar } from "../componentes/Avatar";
import { Termos } from "./Termos";
import "../conta.css";

export function Responsaveis() {
  const { token } = useSessao();
  const fila = useQueryClient();

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [emailEditado, setEmailEditado] = useState("");

  const lista = useQuery({
    queryKey: ["responsaveis"],
    queryFn: () => requisicao<ResponsavelResumo[]>("/responsaveis", { token }),
  });

  function atualizar() {
    fila.invalidateQueries({ queryKey: ["responsaveis"] });
    fila.invalidateQueries({ queryKey: ["ativos"] });
  }

  const criar = useMutation({
    mutationFn: () =>
      requisicao("/responsaveis", {
        metodo: "POST",
        token,
        corpo: { nome, email: email || undefined },
      }),
    onSuccess: () => {
      setErro(null);
      setRecado(null);
      setNome("");
      setEmail("");
      atualizar();
    },
    onError: (e: any) => setErro(e.message),
  });

  const importar = useMutation({
    mutationFn: () => requisicao<any>("/responsaveis/importar", { metodo: "POST", token }),
    onSuccess: (r) => {
      setErro(null);
      setRecado(
        r.criados + " cadastrados e " + r.vinculados + " equipamentos vinculados."
      );
      atualizar();
    },
    onError: (e: any) => setErro(e.message),
  });

  const salvarEmail = useMutation({
    mutationFn: ({ id, valor }: { id: string; valor: string }) =>
      requisicao("/responsaveis/" + id, {
        metodo: "PATCH",
        token,
        corpo: { email: valor },
      }),
    onSuccess: () => {
      setErro(null);
      setEditando(null);
      atualizar();
    },
    onError: (e: any) => setErro(e.message),
  });

  const semEmail = (lista.data ?? []).filter((r) => !r.email && r.ativo).length;

  return (
    <div className="pagina media">
      <div className="cabecalho-pagina">
        <div>
          <h1>Responsáveis e termos</h1>
          <p>Quem responde por cada equipamento, e os termos que essas pessoas assinam.</p>
        </div>
      </div>

      <section className="cartao secao-conta">
        <span className="sobretitulo">Cadastro</span>
        <h2>Novo responsável</h2>

        <div className="linha-campos">
          <div>
            <label className="rotulo" htmlFor="r-nome">Nome</label>
            <input
              id="r-nome"
              className="campo"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          <div>
            <label className="rotulo" htmlFor="r-email">E-mail</label>
            <input
              id="r-email"
              className="campo"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pessoa@ctdi.com"
            />
          </div>
        </div>

        {erro && <div className="erro" role="alert">{erro}</div>}
        {recado && <div className="aviso-bom" role="status">{recado}</div>}

        <div className="acoes-secao">
          <button
            className="botao principal"
            disabled={nome.trim().length < 2 || criar.isPending}
            onClick={() => criar.mutate()}
          >
            {criar.isPending ? "Salvando…" : "Cadastrar"}
          </button>
          <button
            className="botao discreto"
            disabled={importar.isPending}
            onClick={() => importar.mutate()}
          >
            {importar.isPending ? "Importando…" : "Importar dos equipamentos"}
          </button>
        </div>

        <p className="dica-campo" style={{ marginTop: 12 }}>
          A importação cria o cadastro a partir dos nomes que já foram digitados
          nos equipamentos. Depois é só completar os e-mails.
        </p>
      </section>

      <section className="cartao secao-conta">
        <span className="sobretitulo">Responsáveis</span>
        <h2>
          {lista.data
            ? lista.data.length + (lista.data.length === 1 ? " pessoa" : " pessoas")
            : "Pessoas"}
        </h2>

        {semEmail > 0 && (
          <div className="recado alerta" style={{ margin: "14px 0 4px" }}>
            {semEmail} {semEmail === 1 ? "pessoa está" : "pessoas estão"} sem e-mail.
            O termo não pode ser enviado para {semEmail === 1 ? "ela" : "elas"}.
          </div>
        )}

        {lista.isPending && (
          <div className="pilha" style={{ marginTop: 14 }}>
            <span className="esqueleto" style={{ height: 40 }} />
            <span className="esqueleto" style={{ height: 40 }} />
            <span className="esqueleto" style={{ height: 40 }} />
          </div>
        )}

        <div className="lista-pessoas">
          {(lista.data ?? []).map((r) => (
            <div className={"usuario-linha" + (r.ativo ? "" : " inativo")} key={r.id}>
              <Avatar nome={r.nome} claro />
              <div className="dados">
                <b>{r.nome}</b>
                {editando === r.id ? (
                  <input
                    className="campo"
                    type="email"
                    autoFocus
                    value={emailEditado}
                    onChange={(e) => setEmailEditado(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        salvarEmail.mutate({ id: r.id, valor: emailEditado });
                      }
                      if (e.key === "Escape") setEditando(null);
                    }}
                    aria-label={"E-mail de " + r.nome}
                  />
                ) : r.email ? (
                  <span>{r.email}</span>
                ) : (
                  <span className="sem-email">sem e-mail</span>
                )}
              </div>

              <span className="selo sem-ponto">
                {r.equipamentos} {r.equipamentos === 1 ? "item" : "itens"}
              </span>

              <div className="acoes-linha">
                {editando === r.id ? (
                  <>
                    <button
                      className="botao principal sm"
                      disabled={salvarEmail.isPending}
                      onClick={() => salvarEmail.mutate({ id: r.id, valor: emailEditado })}
                    >
                      Salvar
                    </button>
                    <button className="botao discreto sm" onClick={() => setEditando(null)}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    className="botao discreto sm"
                    onClick={() => {
                      setEditando(r.id);
                      setEmailEditado(r.email ?? "");
                    }}
                  >
                    {r.email ? "Trocar e-mail" : "Informar e-mail"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Termos />
    </div>
  );
}
