import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ROTULO_STATUS, type ResumoConferencia, type StatusAtivo } from "@ctdi/shared/web";
import { baixarArquivo, requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Icone } from "../componentes/Icone";
import { Leitor } from "../componentes/Leitor";
import { retorno } from "../componentes/retorno";
import { Ficha } from "./Ficha";
import { ConfirmarEncerramento } from "../componentes/ConfirmarEncerramento";
import "../bipar.css";
import "../conferencia.css";

type Ativo = {
  codigo: string;
  serial: string | null;
  nome: string;
  local: string | null;
  status: StatusAtivo;
};

type Conferido = Ativo & { vistoEm: string; vistoPor: string };

type RespostaBipada = {
  ativo: Ativo;
  repetido: boolean;
  foraDoFiltro: boolean;
  statusLegivel: string;
};

type Opcoes = { locais: string[]; categorias: string[] };
type Aba = "faltam" | "conferidos";

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Conferencia() {
  const { token, usuario } = useSessao();
  const fila = useQueryClient();

  const [camera, setCamera] = useState(false);
  const [digitado, setDigitado] = useState("");
  const [ultima, setUltima] = useState<RespostaBipada | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [local, setLocal] = useState("");
  const [aba, setAba] = useState<Aba | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const anterior = useRef<{ codigo: string; quando: number }>({ codigo: "", quando: 0 });

  const sessao = useQuery({
    queryKey: ["conferencia-aberta"],
    queryFn: () => requisicao<ResumoConferencia | null>("/conferencias/aberta", { token }),
    refetchInterval: 8000,
  });

  const opcoes = useQuery({
    queryKey: ["opcoes"],
    queryFn: () => requisicao<Opcoes>("/ativos/opcoes", { token }),
    staleTime: 5 * 60_000,
  });

  const conf = sessao.data ?? null;

  const faltantes = useQuery({
    queryKey: ["faltantes", conf?.id],
    queryFn: () => requisicao<Ativo[]>("/conferencias/" + conf!.id + "/faltantes", { token }),
    enabled: !!conf && aba === "faltam",
    refetchInterval: aba === "faltam" ? 8000 : false,
  });

  const conferidos = useQuery({
    queryKey: ["conferidos", conf?.id],
    queryFn: () => requisicao<Conferido[]>("/conferencias/" + conf!.id + "/conferidos", { token }),
    enabled: !!conf && aba === "conferidos",
    refetchInterval: aba === "conferidos" ? 8000 : false,
  });

  const abrir = useMutation({
    mutationFn: () =>
      requisicao("/conferencias", {
        metodo: "POST",
        token,
        corpo: { filtroLocal: local || undefined },
      }),
    onSuccess: () => {
      setFalha(null);
      fila.invalidateQueries({ queryKey: ["conferencia-aberta"] });
    },
    onError: (e: any) => setFalha(e.message),
  });

  const fechar = useMutation({
    mutationFn: (confirmacao: any) =>
      requisicao("/conferencias/" + conf!.id + "/fechar", {
        metodo: "POST",
        token,
        corpo: confirmacao,
      }),
    onSuccess: () => {
      setUltima(null);
      setAba(null);
      setCamera(false);
      setConfirmando(false);
      fila.invalidateQueries({ queryKey: ["conferencia-aberta"] });
    },
    onError: (e: any) => setFalha(e.message),
  });

  const bipar = useMutation({
    mutationFn: (codigo: string) =>
      requisicao<RespostaBipada>("/conferencias/" + conf!.id + "/bipar", {
        metodo: "POST",
        token,
        corpo: { codigo },
      }),
    onSuccess: (r) => {
      setFalha(null);
      setUltima(r);
      retorno(!r.repetido);

      // A tela responde na hora com o que a bipada já disse; a consulta
      // ao servidor logo em seguida traz o que os colegas biparam.
      if (!r.repetido && conf) {
        const conta = !r.foraDoFiltro && r.ativo.status !== "BAIXADO";
        fila.setQueryData<ResumoConferencia | null>(["conferencia-aberta"], (atual) =>
          !atual
            ? atual
            : conta
              ? {
                  ...atual,
                  conferidos: atual.conferidos + 1,
                  faltantes: Math.max(0, atual.faltantes - 1),
                }
              : { ...atual, forasteiros: atual.forasteiros + 1 }
        );
        fila.setQueryData<Ativo[]>(["faltantes", conf.id], (lista) =>
          lista?.filter((a) => a.codigo !== r.ativo.codigo)
        );
      }

      fila.invalidateQueries({ queryKey: ["conferencia-aberta"] });
      fila.invalidateQueries({ queryKey: ["faltantes"] });
      fila.invalidateQueries({ queryKey: ["conferidos"] });
    },
    onError: (e: any) => {
      setUltima(null);
      setFalha(e.message);
      retorno(false);
    },
  });

  function aoLer(bruto: string) {
    const agora = Date.now();
    if (bruto === anterior.current.codigo && agora - anterior.current.quando < 2500) return;
    anterior.current = { codigo: bruto, quando: agora };
    bipar.mutate(bruto);
  }

  function enviarDigitado() {
    const v = digitado.trim();
    if (!v) return;
    setDigitado("");
    anterior.current = { codigo: "", quando: 0 };
    bipar.mutate(v);
  }

  async function exportar() {
    if (!conf) return;
    setExportando(true);
    try {
      await baixarArquivo(
        "/conferencias/" + conf.id + "/exportar",
        "faltantes-" + new Date().toISOString().slice(0, 10) + ".csv",
        token
      );
    } catch (e: any) {
      setFalha(e.message);
    } finally {
      setExportando(false);
    }
  }

  if (sessao.isPending) {
    return (
      <div className="pagina estreita">
        <div className="pilha" aria-label="Verificando">
          <span className="esqueleto" style={{ width: "55%", height: 26 }} />
          <span className="esqueleto" style={{ width: "35%" }} />
          <span className="esqueleto" style={{ height: 150, marginTop: 12, borderRadius: 14 }} />
        </div>
      </div>
    );
  }

  if (sessao.isError && !conf) {
    return (
      <div className="pagina estreita">
        <p className="erro">{(sessao.error as Error).message}</p>
      </div>
    );
  }

  // ---------- nenhuma sessão aberta ----------
  if (!conf) {
    return (
      <div className="pagina estreita">
        <div className="cabecalho-pagina">
          <div>
            <h1>Conferência de inventário</h1>
            <p>
              Ao abrir, todo mundo da equipe passa a bipar na mesma sessão. A lista
              de faltantes encolhe na tela de todos ao mesmo tempo.
            </p>
          </div>
        </div>

        <div className="cartao abrir-conferencia">
          <label className="rotulo" htmlFor="c-local" style={{ marginTop: 0 }}>
            O que conferir
          </label>
          <select
            id="c-local"
            className="campo"
            value={local}
            onChange={(e) => setLocal(e.target.value)}
          >
            <option value="">Inventário completo</option>
            {(opcoes.data?.locais ?? []).map((l) => (
              <option key={l} value={l}>Somente {l}</option>
            ))}
          </select>

          {falha && <div className="erro" role="alert">{falha}</div>}

          <button
            className="botao principal grande largo"
            style={{ marginTop: 16 }}
            disabled={abrir.isPending}
            onClick={() => abrir.mutate()}
          >
            {abrir.isPending ? "Abrindo…" : "Abrir conferência"}
          </button>
        </div>
      </div>
    );
  }

  // ---------- sessão em andamento ----------
  const porcento = conf.esperados > 0 ? (conf.conferidos / conf.esperados) * 100 : 0;
  const situacaoUltima = ultima
    ? ultima.foraDoFiltro ? "fora" : ultima.repetido ? "repetido" : "ok"
    : "";

  return (
    <div className="pagina estreita conferencia">
      <div id="clarao" className="clarao" />

      <div className="cabecalho-pagina">
        <div>
          <span className="ao-vivo">Em andamento</span>
          <h1>{conf.filtroLocal ? "Conferindo " + conf.filtroLocal : "Inventário completo"}</h1>
          <p>
            Aberta por {conf.abertaPor} às {hora(conf.abertaEm)}
            {usuario ? " · bipando como " + usuario.nome.split(" ")[0] : ""}
          </p>
        </div>
      </div>

      <div className="cartao painel-progresso">
        <div className="progresso-topo">
          <b className="porcento">{Math.floor(porcento)}%</b>
          <span>
            {conf.conferidos.toLocaleString("pt-BR")} de{" "}
            {conf.esperados.toLocaleString("pt-BR")} conferidos
          </span>
        </div>
        <div
          className="barra-progresso"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={conf.esperados}
          aria-valuenow={conf.conferidos}
          aria-label="Progresso da conferência"
        >
          <i style={{ width: porcento + "%" }} />
        </div>
        <div className="numeros">
          <div className="numero ok"><b>{conf.conferidos}</b><span>conferidos</span></div>
          <div className="numero falta"><b>{conf.faltantes}</b><span>faltam</span></div>
          <div className="numero"><b>{conf.forasteiros}</b><span>fora do setor</span></div>
        </div>
      </div>

      <Leitor ligado={camera} aoLer={aoLer} aoFalhar={(m) => { setCamera(false); setFalha(m); }} />

      <div className="linha-botoes">
        <button
          className={"botao grande largo " + (camera ? "discreto" : "principal")}
          onClick={() => setCamera((c) => !c)}
        >
          <Icone nome={camera ? "fechar" : "camera"} />
          {camera ? "Desligar câmera" : "Ligar câmera"}
        </button>
      </div>

      <div className="grupo-campo entrada-manual">
        <input
          className="campo"
          placeholder="Ou digite: 0001"
          value={digitado}
          onChange={(e) => setDigitado(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") enviarDigitado(); }}
          aria-label="Digitar código"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
        />
        <button className="botao" onClick={enviarDigitado} disabled={bipar.isPending}>
          {bipar.isPending ? <span className="girando" /> : "OK"}
        </button>
      </div>

      {falha && <div className="recado falha" role="alert">{falha}</div>}

      {ultima && (
        <button
          className={"cartao ultima-leitura " + situacaoUltima}
          onClick={() => setAberto(ultima.ativo.codigo)}
          aria-live="polite"
        >
          <span className="ultima-topo">
            <span className="codigo">{ultima.ativo.codigo}</span>
            <span className="selo-leitura">
              {situacaoUltima === "ok" && <><Icone nome="certo" tamanho={14} /> Conferido</>}
              {situacaoUltima === "repetido" && "Já conferido"}
              {situacaoUltima === "fora" && "Fora do setor"}
            </span>
          </span>
          <span className="destaque">{ultima.ativo.nome || "Sem nome"}</span>
          <span className="detalhe">
            {ultima.ativo.local || "sem local"} · {ultima.statusLegivel} · toque para abrir
          </span>
          {ultima.repetido && (
            <span className="recado alerta">Este já tinha sido conferido nesta sessão.</span>
          )}
          {ultima.foraDoFiltro && (
            <span className="recado falha">
              Registrado em {ultima.ativo.local || "outro local"} — está fora do
              setor que está sendo conferido.
            </span>
          )}
        </button>
      )}

      <div className="segmentos abas-lista" role="tablist" aria-label="Listas">
        <button
          role="tab"
          aria-selected={aba === "faltam"}
          className={aba === "faltam" ? "ativo" : ""}
          onClick={() => setAba(aba === "faltam" ? null : "faltam")}
        >
          O que falta <span className="conta-aba">{conf.faltantes}</span>
        </button>
        <button
          role="tab"
          aria-selected={aba === "conferidos"}
          className={aba === "conferidos" ? "ativo" : ""}
          onClick={() => setAba(aba === "conferidos" ? null : "conferidos")}
        >
          Já conferidos <span className="conta-aba">{conf.conferidos}</span>
        </button>
      </div>

      {aba === "faltam" && (
        <div className="cartao lista-conferencia">
          {faltantes.isPending && <p className="aviso"><span className="girando" /></p>}
          {faltantes.data?.length === 0 && (
            <div className="estado-vazio">
              <Icone nome="certo" tamanho={30} />
              <b>Nada faltando</b>
              <p>Todos os itens esperados foram conferidos.</p>
            </div>
          )}
          {(faltantes.data ?? []).map((a) => (
            <button className="linha-item" key={a.codigo} onClick={() => setAberto(a.codigo)}>
              <span className="codigo">{a.codigo}</span>
              <span className="meio">
                <b>{a.nome || "sem nome"}</b>
                <span>{a.local || "sem local"}</span>
              </span>
              <span className={"selo " + a.status}>{ROTULO_STATUS[a.status]}</span>
              <span className="seta"><Icone nome="direita" tamanho={16} /></span>
            </button>
          ))}
        </div>
      )}

      {aba === "conferidos" && (
        <div className="cartao lista-conferencia">
          {conferidos.isPending && <p className="aviso"><span className="girando" /></p>}
          {conferidos.data?.length === 0 && (
            <div className="estado-vazio">
              <Icone nome="bipar" tamanho={30} />
              <b>Nenhum item conferido ainda</b>
              <p>Ligue a câmera ou digite um código para começar.</p>
            </div>
          )}
          {(conferidos.data ?? []).map((a) => (
            <button className="linha-item" key={a.codigo} onClick={() => setAberto(a.codigo)}>
              <span className="codigo">{a.codigo}</span>
              <span className="meio">
                <b>{a.nome || "sem nome"}</b>
                <span>{hora(a.vistoEm)} · {a.vistoPor}</span>
              </span>
              <span className="seta"><Icone nome="direita" tamanho={16} /></span>
            </button>
          ))}
        </div>
      )}

      <div className="linha-botoes rodape-conferencia">
        <button className="botao discreto" style={{ flex: 1 }} onClick={exportar} disabled={exportando}>
          {exportando ? <span className="girando" /> : <Icone nome="baixar" tamanho={16} />}
          Exportar faltantes
        </button>
        <button
          className="botao perigo"
          disabled={fechar.isPending}
          onClick={() => { setFalha(null); setConfirmando(true); }}
        >
          {fechar.isPending ? "Encerrando…" : "Encerrar"}
        </button>
      </div>

      {confirmando && (
        <ConfirmarEncerramento
          token={token}
          enviando={fechar.isPending}
          aoCancelar={() => setConfirmando(false)}
          aoConfirmar={(c) => fechar.mutate(c)}
        />
      )}

      {aberto && <Ficha codigo={aberto} aoFechar={() => setAberto(null)} />}
    </div>
  );
}
