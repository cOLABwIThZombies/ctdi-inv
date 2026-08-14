import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ROTULO_STATUS, type ResumoConferencia, type StatusAtivo } from "@ctdi/shared";
import { baixarArquivo, requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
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
  const { token, usuario, sair } = useSessao();
  const fila = useQueryClient();

  const [camera, setCamera] = useState(false);
  const [digitado, setDigitado] = useState("");
  const [ultima, setUltima] = useState<RespostaBipada | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [local, setLocal] = useState("");
  const [aba, setAba] = useState<Aba | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const anterior = useRef<{ codigo: string; quando: number }>({ codigo: "", quando: 0 });

  const sessao = useQuery({
    queryKey: ["conferencia-aberta"],
    queryFn: () => requisicao<ResumoConferencia | null>("/conferencias/aberta", { token }),
    refetchInterval: 8000,
  });

  const opcoes = useQuery({
    queryKey: ["opcoes"],
    queryFn: () => requisicao<Opcoes>("/ativos/opcoes", { token }),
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

  const rodape = (
    <div className="rodape-bipar">
      <span style={{ fontSize: 13, color: "var(--fraco)" }}>{usuario?.nome}</span>
      <span style={{ display: "flex", gap: 8 }}>
        <Link className="botao discreto" to="/bipar">Bipar</Link>
        <Link className="botao discreto" to="/">Painel</Link>
        <button className="botao discreto" onClick={sair}>Sair</button>
      </span>
    </div>
  );

  if (sessao.isPending) {
    return <div className="conferencia"><p className="aviso">Verificando…</p></div>;
  }

  // ---------- nenhuma sessão aberta ----------
  if (!conf) {
    return (
      <div className="conferencia">
        <h2 style={{ marginTop: 0 }}>Conferência de inventário</h2>
        <p style={{ color: "var(--fraco)" }}>
          Ao abrir, todo mundo da equipe passa a bipar na mesma sessão. A lista
          de faltantes encolhe na tela de todos ao mesmo tempo.
        </p>

        <label className="rotulo">Conferir</label>
        <select className="campo" value={local} onChange={(e) => setLocal(e.target.value)}>
          <option value="">Inventário completo</option>
          {(opcoes.data?.locais ?? []).map((l) => (
            <option key={l} value={l}>Somente {l}</option>
          ))}
        </select>

        {falha && <div className="recado falha" style={{ marginTop: 12 }}>{falha}</div>}

        <button
          className="botao principal"
          style={{ width: "100%", marginTop: 16 }}
          disabled={abrir.isPending}
          onClick={() => abrir.mutate()}
        >
          {abrir.isPending ? "Abrindo…" : "Abrir conferência"}
        </button>
        {rodape}
      </div>
    );
  }

  // ---------- sessão em andamento ----------
  const porcento = conf.esperados > 0 ? (conf.conferidos / conf.esperados) * 100 : 0;

  return (
    <div className="conferencia">
      <div id="clarao" className="clarao" />

      <h2 style={{ margin: "0 0 4px" }}>
        {conf.filtroLocal ? "Conferindo " + conf.filtroLocal : "Inventário completo"}
      </h2>
      <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--fraco)" }}>
        Aberta por {conf.abertaPor}
      </p>

      <div className="barra-progresso">
        <i style={{ width: porcento + "%" }} />
        <b>{conf.conferidos} de {conf.esperados}</b>
      </div>

      <div className="numeros">
        <div className="numero"><b>{conf.conferidos}</b><span>conferidos</span></div>
        <div className="numero"><b>{conf.faltantes}</b><span>faltam</span></div>
        <div className="numero"><b>{conf.forasteiros}</b><span>fora do setor</span></div>
      </div>

      <Leitor ligado={camera} aoLer={aoLer} aoFalhar={(m) => { setCamera(false); setFalha(m); }} />

      <button
        className={"botao " + (camera ? "discreto" : "principal")}
        style={{ width: "100%", marginBottom: 12 }}
        onClick={() => setCamera((c) => !c)}
      >
        {camera ? "Desligar câmera" : "Ligar câmera"}
      </button>

      <div className="entrada-manual">
        <input
          className="campo"
          placeholder="Ou digite: 0001"
          value={digitado}
          onChange={(e) => setDigitado(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") enviarDigitado(); }}
          aria-label="Digitar código"
        />
        <button className="botao" onClick={enviarDigitado}>OK</button>
      </div>

      {falha && <div className="recado falha">{falha}</div>}

      {ultima && (
        <button
          className="cartao ultima-leitura"
          style={{ width: "100%", textAlign: "left", cursor: "pointer" }}
          onClick={() => setAberto(ultima.ativo.codigo)}
        >
          <span className="codigo">{ultima.ativo.codigo}</span>
          <div className="destaque">{ultima.ativo.nome || "Sem nome"}</div>
          <div style={{ fontSize: 14, color: "var(--fraco)" }}>
            {ultima.ativo.local || "sem local"} · {ultima.statusLegivel} · toque para abrir
          </div>
          {ultima.repetido && (
            <div className="recado" style={{ marginTop: 10, marginBottom: 0 }}>
              Este já tinha sido conferido nesta sessão.
            </div>
          )}
          {ultima.foraDoFiltro && (
            <div className="recado falha" style={{ marginTop: 10, marginBottom: 0 }}>
              Registrado em {ultima.ativo.local || "outro local"} — está fora do
              setor que está sendo conferido.
            </div>
          )}
        </button>
      )}

      <div className="abas-lista">
        <button
          className={aba === "faltam" ? "ativo" : ""}
          onClick={() => setAba(aba === "faltam" ? null : "faltam")}
        >
          O que falta ({conf.faltantes})
        </button>
        <button
          className={aba === "conferidos" ? "ativo" : ""}
          onClick={() => setAba(aba === "conferidos" ? null : "conferidos")}
        >
          Já conferidos ({conf.conferidos})
        </button>
      </div>

      {aba === "faltam" && (
        <div className="cartao">
          {faltantes.isPending && <p className="aviso">Carregando…</p>}
          {faltantes.data?.length === 0 && (
            <p className="aviso">Nada faltando. Conferência completa.</p>
          )}
          {(faltantes.data ?? []).map((a) => (
            <button className="linha-item" key={a.codigo} onClick={() => setAberto(a.codigo)}>
              <span className="codigo">{a.codigo}</span>
              <span className="meio">
                <b>{a.nome || "sem nome"}</b>
                <span>{a.local || "sem local"}</span>
              </span>
              <span className={"selo " + a.status}>{ROTULO_STATUS[a.status]}</span>
              <span className="seta">›</span>
            </button>
          ))}
        </div>
      )}

      {aba === "conferidos" && (
        <div className="cartao">
          {conferidos.isPending && <p className="aviso">Carregando…</p>}
          {conferidos.data?.length === 0 && (
            <p className="aviso">Nenhum item conferido ainda.</p>
          )}
          {(conferidos.data ?? []).map((a) => (
            <button className="linha-item" key={a.codigo} onClick={() => setAberto(a.codigo)}>
              <span className="codigo">{a.codigo}</span>
              <span className="meio">
                <b>{a.nome || "sem nome"}</b>
                <span>{hora(a.vistoEm)} · {a.vistoPor}</span>
              </span>
              <span className="seta">›</span>
            </button>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          className="botao discreto"
          style={{ flex: 1 }}
          onClick={() =>
            baixarArquivo(
              "/conferencias/" + conf.id + "/exportar",
              "faltantes-" + new Date().toISOString().slice(0, 10) + ".csv",
              token
            ).catch((e) => setFalha(e.message))
          }
        >
          Exportar faltantes
        </button>
        <button
          className="botao"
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

      {rodape}
    </div>
  );
}
