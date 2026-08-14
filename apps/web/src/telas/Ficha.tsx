import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ROTULO_STATUS,
  type ResponsavelResumo,
  type StatusAtivo,
} from "@ctdi/shared";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import "../ficha.css";

type Ativo = {
  codigo: string;
  serial: string | null;
  nome: string;
  categoria: string | null;
  local: string | null;
  status: StatusAtivo;
  responsavel: string | null;
  responsavelId: string | null;
  obs: string | null;
  atualizadoEm: string;
};

type Evento = {
  id: string;
  tipo: string;
  campo: string | null;
  de: string | null;
  para: string | null;
  ocorridoEm: string;
  usuario: { nome: string };
};

const ROTULO_EVENTO: Record<string, string> = {
  CADASTRO: "Cadastrado",
  EDICAO: "Editado",
  VINCULO: "Etiqueta do produto vinculada",
  DESVINCULO: "Etiqueta do produto removida",
  MUDANCA_STATUS: "Status alterado",
  MUDANCA_LOCAL: "Local alterado",
  CONFERENCIA: "Conferido",
};

const ROTULO_CAMPO: Record<string, string> = {
  nome: "Nome",
  categoria: "Categoria",
  local: "Local",
  status: "Status",
  responsavel: "Responsável",
  obs: "Observações",
  serial: "Etiqueta do produto",
};

function formatarData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mostrarValor(campo: string | null, valor: string | null) {
  if (valor === null || valor === "") return "vazio";
  if (campo === "status") return ROTULO_STATUS[valor as StatusAtivo] ?? valor;
  return valor;
}

type Formulario = {
  nome: string;
  categoria: string;
  local: string;
  status: StatusAtivo;
  responsavel: string;
  obs: string;
};

export function Ficha({ codigo, aoFechar }: { codigo: string; aoFechar: () => void }) {
  const { token } = useSessao();
  const fila = useQueryClient();
  const primeiroCampo = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<Formulario | null>(null);
  const [serialNovo, setSerialNovo] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const ativo = useQuery({
    queryKey: ["ativo", codigo],
    queryFn: () => requisicao<Ativo>("/ativos/" + codigo, { token }),
  });

  const responsaveis = useQuery({
    queryKey: ["responsaveis"],
    queryFn: () => requisicao<ResponsavelResumo[]>("/responsaveis", { token }),
  });

  // Responsável muda por rota própria, porque mexe em dois lugares: o
  // vínculo e o nome copiado no equipamento.
  const atribuir = useMutation({
    mutationFn: (responsavelId: string | null) =>
      requisicao<Ativo>("/responsaveis/atribuir/" + codigo, {
        metodo: "POST",
        token,
        corpo: { responsavelId },
      }),
    onSuccess: () => { setErro(null); atualizarTudo(); },
    onError: (e: any) => setErro(e.message),
  });

  const historico = useQuery({
    queryKey: ["historico", codigo],
    queryFn: () => requisicao<Evento[]>("/ativos/" + codigo + "/historico", { token }),
  });

  useEffect(() => {
    if (!ativo.data) return;
    setForm({
      nome: ativo.data.nome ?? "",
      categoria: ativo.data.categoria ?? "",
      local: ativo.data.local ?? "",
      status: ativo.data.status,
      responsavel: ativo.data.responsavel ?? "",
      obs: ativo.data.obs ?? "",
    });
  }, [ativo.data]);

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") aoFechar();
    }
    window.addEventListener("keydown", aoTeclar);
    primeiroCampo.current?.focus();
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aoFechar]);

  function atualizarTudo() {
    fila.invalidateQueries({ queryKey: ["ativo", codigo] });
    fila.invalidateQueries({ queryKey: ["historico", codigo] });
    fila.invalidateQueries({ queryKey: ["ativos"] });
    fila.invalidateQueries({ queryKey: ["opcoes"] });
  }

  const salvar = useMutation({
    mutationFn: (dados: Formulario) =>
      requisicao<Ativo>("/ativos/" + codigo, {
        metodo: "PATCH",
        token,
        // Campo vazio vira null: "sem local" e "local chamado vazio"
        // não podem virar a mesma coisa no banco.
        corpo: {
          nome: dados.nome,
          categoria: dados.categoria || null,
          local: dados.local || null,
          status: dados.status,
          responsavel: dados.responsavel || null,
          obs: dados.obs || null,
        },
      }),
    onSuccess: () => { setErro(null); atualizarTudo(); },
    onError: (e: any) => setErro(e.message),
  });

  const vincular = useMutation({
    mutationFn: (serial: string) =>
      requisicao<Ativo>("/ativos/" + codigo + "/vincular", {
        metodo: "POST",
        token,
        corpo: { serial },
      }),
    onSuccess: () => { setErro(null); setSerialNovo(""); atualizarTudo(); },
    onError: (e: any) => setErro(e.message),
  });

  const desvincular = useMutation({
    mutationFn: () =>
      requisicao<Ativo>("/ativos/" + codigo + "/vincular", { metodo: "DELETE", token }),
    onSuccess: () => { setErro(null); atualizarTudo(); },
    onError: (e: any) => setErro(e.message),
  });

  const dados = ativo.data;

  // Salvar fica desligado enquanto nada mudou. A API já ignora edição
  // sem alteração, mas o botão precisa dizer isso antes do clique.
  const mudou =
    !!dados &&
    !!form &&
    (form.nome !== (dados.nome ?? "") ||
      form.categoria !== (dados.categoria ?? "") ||
      form.local !== (dados.local ?? "") ||
      form.status !== dados.status ||
      form.responsavel !== (dados.responsavel ?? "") ||
      form.obs !== (dados.obs ?? ""));

  return (
    <>
      <div className="fundo-escuro" onClick={aoFechar} />
      <aside className="gaveta" role="dialog" aria-label={"Ativo " + codigo}>
        <div className="gaveta-topo">
          <div>
            <span className="codigo grande">{codigo}</span>
            {dados && (
              <div style={{ marginTop: 10 }}>
                <span className={"selo " + dados.status}>{ROTULO_STATUS[dados.status]}</span>
              </div>
            )}
          </div>
          <button className="fechar" onClick={aoFechar} aria-label="Fechar">×</button>
        </div>

        {ativo.isPending && <p className="aviso">Carregando ficha…</p>}
        {ativo.isError && <p className="erro">{(ativo.error as Error).message}</p>}

        {form && dados && (
          <>
            <div className="secao" style={{ borderTop: 0, marginTop: 18, paddingTop: 0 }}>
              <label className="rotulo" htmlFor="f-nome">Equipamento</label>
              <input
                id="f-nome"
                ref={primeiroCampo}
                className="campo"
                value={form.nome}
                placeholder="Ex.: Monitor 24 polegadas"
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />

              <div className="dupla">
                <div>
                  <label className="rotulo" htmlFor="f-cat">Categoria</label>
                  <input
                    id="f-cat"
                    className="campo"
                    value={form.categoria}
                    onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                  />
                </div>
                <div>
                  <label className="rotulo" htmlFor="f-local">Local</label>
                  <input
                    id="f-local"
                    className="campo"
                    value={form.local}
                    onChange={(e) => setForm({ ...form, local: e.target.value })}
                  />
                </div>
              </div>

              <div className="dupla">
                <div>
                  <label className="rotulo" htmlFor="f-status">Status</label>
                  <select
                    id="f-status"
                    className="campo"
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as StatusAtivo })
                    }
                  >
                    {Object.entries(ROTULO_STATUS).map(([valor, rotulo]) => (
                      <option key={valor} value={valor}>{rotulo}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="rotulo" htmlFor="f-resp">Responsável</label>
                  <select
                    id="f-resp"
                    className="campo"
                    value={ativo.data?.responsavelId ?? ""}
                    onChange={(e) => atribuir.mutate(e.target.value || null)}
                  >
                    <option value="">Ninguém</option>
                    {(responsaveis.data ?? [])
                      .filter((r) => r.ativo)
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nome}{r.email ? "" : " (sem e-mail)"}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <label className="rotulo" htmlFor="f-obs">Observações</label>
              <textarea
                id="f-obs"
                className="campo"
                rows={3}
                value={form.obs}
                onChange={(e) => setForm({ ...form, obs: e.target.value })}
              />

              {erro && <p className="erro">{erro}</p>}

              <div className="acoes">
                <button
                  className="botao principal"
                  disabled={!mudou || salvar.isPending}
                  onClick={() => salvar.mutate(form)}
                >
                  {salvar.isPending ? "Salvando…" : "Salvar alterações"}
                </button>
                <span className="espaco" />
                <span style={{ fontSize: 12, color: "var(--fraco)" }}>
                  {mudou ? "Alterações não salvas" : "Atualizado em " + formatarData(dados.atualizadoEm)}
                </span>
              </div>
            </div>

            <div className="secao">
              <h3>Etiqueta do produto</h3>
              {dados.serial ? (
                <div className="caixa-serial">
                  <span className="valor">{dados.serial}</span>
                  <button
                    className="botao discreto"
                    disabled={desvincular.isPending}
                    onClick={() => desvincular.mutate()}
                  >
                    Remover
                  </button>
                </div>
              ) : (
                <>
                  <p style={{ margin: "0 0 10px", color: "var(--fraco)", fontSize: 14 }}>
                    Nenhuma etiqueta de fabricante vinculada. Depois de vincular, este
                    ativo pode ser encontrado pelos dois códigos.
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      className="campo"
                      placeholder="Serial ou part number"
                      value={serialNovo}
                      onChange={(e) => setSerialNovo(e.target.value)}
                    />
                    <button
                      className="botao"
                      disabled={serialNovo.trim().length < 3 || vincular.isPending}
                      onClick={() => vincular.mutate(serialNovo.trim())}
                    >
                      Vincular
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="secao">
              <h3>Histórico</h3>
              {historico.isPending && <p className="vazio">Carregando…</p>}
              {historico.data?.length === 0 && (
                <p className="vazio">Nada registrado ainda para esta etiqueta.</p>
              )}
              <ul className="linha-tempo">
                {(historico.data ?? []).map((e) => (
                  <li key={e.id}>
                    <div className="quando">
                      {formatarData(e.ocorridoEm)} · {e.usuario?.nome ?? "—"}
                    </div>
                    <div className="mudanca">
                      {ROTULO_EVENTO[e.tipo] ?? e.tipo}
                      {e.campo && ROTULO_CAMPO[e.campo] && e.tipo === "EDICAO"
                        ? ": " + ROTULO_CAMPO[e.campo]
                        : ""}
                    </div>
                    {e.campo && (
                      <div style={{ fontSize: 14 }}>
                        <span className="de">{mostrarValor(e.campo, e.de)}</span>
                        {"  →  "}
                        <strong>{mostrarValor(e.campo, e.para)}</strong>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
