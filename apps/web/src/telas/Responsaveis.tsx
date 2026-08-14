import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { ResponsavelResumo } from "@ctdi/shared";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Termos } from "./Termos";
import "../conta.css";

export function Responsaveis() {
  const { token, sair } = useSessao();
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
    <>
      <header className="topo">
        <div className="marca"><span>CTDI</span>INV ATIVOS</div>
        <div className="espaco" />
        <Link className="botao discreto" to="/">Painel</Link>
        <button className="botao discreto" onClick={sair}>Sair</button>
      </header>

      <main className="conta">
        <section className="secao-conta">
          <h3>Cadastro</h3>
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

          {erro && <div className="erro">{erro}</div>}
          {recado && <div className="aviso-bom">{recado}</div>}

          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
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

          <p style={{ fontSize: 13, color: "var(--fraco)", marginTop: 10 }}>
            A importação cria o cadastro a partir dos nomes que já foram digitados
            nos equipamentos. Depois é só completar os e-mails.
          </p>
        </section>

        <section className="secao-conta">
          <h3>Responsáveis</h3>
          {semEmail > 0 && (
            <div className="erro" style={{ marginBottom: 12 }}>
              {semEmail} {semEmail === 1 ? "pessoa está" : "pessoas estão"} sem e-mail.
              O termo não pode ser enviado para {semEmail === 1 ? "ela" : "elas"}.
            </div>
          )}

          {lista.isPending && <p className="aviso">Carregando…</p>}

          {(lista.data ?? []).map((r) => (
            <div className={"usuario-linha" + (r.ativo ? "" : " inativo")} key={r.id}>
              <div className="dados">
                <b>{r.nome}</b>
                {editando === r.id ? (
                  <input
                    className="campo"
                    style={{ marginTop: 6 }}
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
                  />
                ) : (
                  <span>{r.email ?? "sem e-mail"}</span>
                )}
              </div>

              <span className="selo-papel">
                {r.equipamentos} {r.equipamentos === 1 ? "item" : "itens"}
              </span>

              {editando === r.id ? (
                <>
                  <button
                    className="botao sm"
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
          ))}
        </section>

        <Termos />
      </main>
    </>
  );
}
