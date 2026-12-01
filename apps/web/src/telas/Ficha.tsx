import { useEffect, useRef, useState } from "react";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  ROTULO_STATUS,
  formatarTelefone,
  normalizarTelefone,
  telefoneValido,
  usaChip,
  type ResponsavelResumo,
  type StatusAtivo,
} from "@ctdi/shared/web";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Icone } from "../componentes/Icone";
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
  telefone: string | null;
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
  telefone: "Linha (chip)",
};

/** Mesma chave e mesma busca em quem abre a ficha e em quem a antecipa. */
export function consultaAtivo(codigo: string, token: string | null) {
  return queryOptions({
    queryKey: ["ativo", codigo],
    queryFn: () => requisicao<Ativo>("/ativos/" + codigo, { token }),
  });
}

export function consultaHistorico(codigo: string, token: string | null) {
  return queryOptions({
    queryKey: ["historico", codigo],
    queryFn: () => requisicao<Evento[]>("/ativos/" + codigo + "/historico", { token }),
  });
}

/**
 * A linha clicada já veio completa na lista. Usá-la enquanto a ficha é
 * buscada faz a gaveta abrir preenchida, sem tela de "carregando".
 */
function procurarNasListas(fila: QueryClient, codigo: string): Ativo | undefined {
  for (const raiz of ["ativos", "faltantes", "conferidos"]) {
    for (const [, dados] of fila.getQueriesData<unknown>({ queryKey: [raiz] })) {
      const lista: any[] | undefined = Array.isArray(dados) ? dados : (dados as any)?.itens;
      const achado = lista?.find((a) => a?.codigo === codigo);
      if (achado && "atualizadoEm" in achado) return achado as Ativo;
    }
  }
  return undefined;
}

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
  if (campo === "telefone") return formatarTelefone(valor);
  return valor;
}

type Formulario = {
  nome: string;
  categoria: string;
  local: string;
  status: StatusAtivo;
  responsavel: string;
  obs: string;
  /** Como aparece no campo; vira só dígitos ao salvar. */
  telefone: string;
};

export function Ficha({ codigo, aoFechar }: { codigo: string; aoFechar: () => void }) {
  const { token } = useSessao();
  const fila = useQueryClient();
  const caixa = useRef<HTMLElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  const formDe = useRef<string | null>(null);

  const [form, setForm] = useState<Formulario | null>(null);
  const [serialNovo, setSerialNovo] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const ativo = useQuery({
    ...consultaAtivo(codigo, token),
    placeholderData: () => procurarNasListas(fila, codigo),
  });

  const historico = useQuery(consultaHistorico(codigo, token));

  const responsaveis = useQuery({
    queryKey: ["responsaveis"],
    queryFn: () => requisicao<ResponsavelResumo[]>("/responsaveis", { token }),
    staleTime: 5 * 60_000,
  });

  // O formulário é refeito só quando chega uma versão nova do ativo, e
  // não a cada busca: assim a confirmação do servidor não apaga o que a
  // pessoa começou a digitar.
  useEffect(() => {
    const d = ativo.data;
    if (!d) return;
    const versao = d.codigo + "|" + d.atualizadoEm;
    if (formDe.current === versao) return;
    formDe.current = versao;
    setForm({
      nome: d.nome ?? "",
      categoria: d.categoria ?? "",
      local: d.local ?? "",
      status: d.status,
      responsavel: d.responsavel ?? "",
      obs: d.obs ?? "",
      telefone: formatarTelefone(d.telefone),
    });
  }, [ativo.data]);

  // Uma vez por abertura. Depender de aoFechar refazia isto a cada
  // atualização da tela de trás (a conferência atualiza a cada 8 s) e
  // roubava o foco de quem estava digitando.
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus();
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") fechar.current();
    }
    window.addEventListener("keydown", aoTeclar);
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      antes?.focus?.();
    };
  }, []);

  function atualizarTudo() {
    fila.invalidateQueries({ queryKey: ["ativo", codigo] });
    fila.invalidateQueries({ queryKey: ["historico", codigo] });
    fila.invalidateQueries({ queryKey: ["ativos"] });
    fila.invalidateQueries({ queryKey: ["opcoes"] });
  }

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
          telefone: normalizarTelefone(dados.telefone) || null,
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
      form.obs !== (dados.obs ?? "") ||
      normalizarTelefone(form.telefone) !== (dados.telefone ?? ""));

  // A linha só interessa a aparelho com chip. O campo aparece assim que a
  // categoria indicar isso (até enquanto ela é digitada), e nunca some de
  // um ativo que já tem número gravado.
  const digitosTelefone = form ? normalizarTelefone(form.telefone) : "";
  const mostraTelefone =
    !!form && (usaChip(form.categoria, form.nome) || !!form.telefone || !!dados?.telefone);
  const telefoneIncompleto = digitosTelefone !== "" && !telefoneValido(digitosTelefone);

  return (
    <>
      <div className="fundo-escuro" onClick={aoFechar} />
      <aside
        ref={caixa}
        className="gaveta"
        role="dialog"
        aria-modal="true"
        aria-label={"Ativo " + codigo}
        tabIndex={-1}
      >
        <div className="gaveta-topo">
          <div>
            <span className="sobretitulo">Ficha do ativo</span>
            <span className="codigo grande">{codigo}</span>
            {dados && (
              <div className="gaveta-selos">
                <span className={"selo " + dados.status}>{ROTULO_STATUS[dados.status]}</span>
                {dados.local && <span className="selo sem-ponto">{dados.local}</span>}
                {dados.telefone && (
                  <span className="selo sem-ponto linha-chip">
                    <Icone nome="telefone" tamanho={12} />
                    {formatarTelefone(dados.telefone)}
                  </span>
                )}
              </div>
            )}
          </div>
          <button className="botao-icone" onClick={aoFechar} aria-label="Fechar">
            <Icone nome="fechar" />
          </button>
        </div>

        <div className="gaveta-corpo">
          {ativo.isPending && (
            <div className="pilha" style={{ marginTop: 22 }} aria-label="Carregando ficha">
              <span className="esqueleto" style={{ width: "30%" }} />
              <span className="esqueleto" style={{ height: 40 }} />
              <span className="esqueleto" style={{ width: "40%", marginTop: 8 }} />
              <span className="esqueleto" style={{ height: 40 }} />
            </div>
          )}
          {ativo.isError && <p className="erro">{(ativo.error as Error).message}</p>}

          {form && dados && (
            <>
              <section className="secao primeira">
                <label className="rotulo" htmlFor="f-nome">Equipamento</label>
                <input
                  id="f-nome"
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

                {mostraTelefone && (
                  <div className="campo-telefone">
                    <label className="rotulo" htmlFor="f-tel">Número da linha (chip)</label>
                    <div className="com-icone">
                      <Icone nome="telefone" tamanho={16} />
                      <input
                        id="f-tel"
                        className={"campo" + (telefoneIncompleto ? " invalido" : "")}
                        type="tel"
                        inputMode="tel"
                        autoComplete="off"
                        placeholder="(11) 98765-4321"
                        value={form.telefone}
                        aria-invalid={telefoneIncompleto}
                        aria-describedby="f-tel-dica"
                        onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                        onBlur={() =>
                          !telefoneIncompleto &&
                          setForm({ ...form, telefone: formatarTelefone(form.telefone) })
                        }
                      />
                    </div>
                    <p id="f-tel-dica" className={"dica" + (telefoneIncompleto ? " alerta" : "")}>
                      {telefoneIncompleto
                        ? "Número incompleto: use de 8 a 13 dígitos, com DDD."
                        : "O número do chip que está neste aparelho. Deixe vazio se ele estiver sem linha."}
                    </p>
                  </div>
                )}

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
                      value={dados.responsavelId ?? ""}
                      disabled={atribuir.isPending}
                      onChange={(e) => atribuir.mutate(e.target.value || null)}
                    >
                      <option value="">Ninguém</option>
                      {/* O atual aparece mesmo antes da lista chegar. */}
                      {dados.responsavelId && !responsaveis.data && (
                        <option value={dados.responsavelId}>{dados.responsavel}</option>
                      )}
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

                {erro && <p className="erro" role="alert">{erro}</p>}

                <div className="acoes">
                  <button
                    className="botao principal"
                    disabled={!mudou || telefoneIncompleto || salvar.isPending}
                    onClick={() => salvar.mutate(form)}
                  >
                    {salvar.isPending ? "Salvando…" : "Salvar alterações"}
                  </button>
                  <span className="espaco" />
                  <span className={"situacao" + (mudou ? " pendente" : "")}>
                    {mudou
                      ? "Alterações não salvas"
                      : "Atualizado em " + formatarData(dados.atualizadoEm)}
                  </span>
                </div>
              </section>

              <section className="secao">
                <h3>Etiqueta do produto</h3>
                {dados.serial ? (
                  <div className="caixa-serial">
                    <span className="valor">{dados.serial}</span>
                    <button
                      className="botao discreto sm"
                      disabled={desvincular.isPending}
                      onClick={() => desvincular.mutate()}
                    >
                      Remover
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="explica">
                      Nenhuma etiqueta de fabricante vinculada. Depois de vincular, este
                      ativo pode ser encontrado pelos dois códigos.
                    </p>
                    <div className="grupo-campo">
                      <input
                        className="campo"
                        placeholder="Serial ou part number"
                        value={serialNovo}
                        onChange={(e) => setSerialNovo(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && serialNovo.trim().length >= 3) {
                            vincular.mutate(serialNovo.trim());
                          }
                        }}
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
              </section>

              <section className="secao">
                <h3>Histórico</h3>
                {historico.isPending && (
                  <div className="pilha">
                    <span className="esqueleto" style={{ width: "50%" }} />
                    <span className="esqueleto" style={{ width: "70%" }} />
                  </div>
                )}
                {historico.data?.length === 0 && (
                  <p className="vazio">Nada registrado ainda para esta etiqueta.</p>
                )}
                <ol className="linha-tempo">
                  {(historico.data ?? []).map((e) => (
                    <li key={e.id} className={"evento-" + e.tipo}>
                      <div className="mudanca">
                        {ROTULO_EVENTO[e.tipo] ?? e.tipo}
                        {e.campo && ROTULO_CAMPO[e.campo] && e.tipo === "EDICAO"
                          ? ": " + ROTULO_CAMPO[e.campo]
                          : ""}
                      </div>
                      {e.campo && (
                        <div className="de-para">
                          <span className="de">{mostrarValor(e.campo, e.de)}</span>
                          <Icone nome="direita" tamanho={14} />
                          <strong>{mostrarValor(e.campo, e.para)}</strong>
                        </div>
                      )}
                      <div className="quando">
                        {formatarData(e.ocorridoEm)} · {e.usuario?.nome ?? "—"}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
