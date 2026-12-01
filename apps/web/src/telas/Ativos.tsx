import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ROTULO_STATUS, formatarTelefone, type StatusAtivo } from "@ctdi/shared/web";
import { baixarArquivo, requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Icone } from "../componentes/Icone";
import { Ficha, consultaAtivo, consultaHistorico } from "./Ficha";
import { BarraLote } from "./BarraLote";
import "../ativos.css";

type Ativo = {
  codigo: string;
  serial: string | null;
  nome: string;
  categoria: string | null;
  local: string | null;
  status: StatusAtivo;
  responsavel: string | null;
  telefone: string | null;
};

type Pagina = { itens: Ativo[]; total: number; pagina: number; tamanho: number };
type Opcoes = { locais: string[]; categorias: string[] };
type Filtro = { busca: string; status: string; local: string; semSerial: boolean };

const TAMANHO = 50;

function montarParametros(f: Filtro, pagina?: number) {
  const p = new URLSearchParams();
  if (f.busca) p.set("q", f.busca);
  if (f.status) p.set("status", f.status);
  if (f.local) p.set("local", f.local);
  if (f.semSerial) p.set("semSerial", "true");
  if (pagina !== undefined) {
    p.set("pagina", String(pagina));
    p.set("tamanho", String(TAMANHO));
  }
  return p.toString();
}

export function Ativos() {
  const { token } = useSessao();
  const fila = useQueryClient();

  const [busca, setBusca] = useState("");
  const [buscaAtrasada, setBuscaAtrasada] = useState("");
  const [status, setStatus] = useState("");
  const [local, setLocal] = useState("");
  const [semSerial, setSemSerial] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [aberto, setAberto] = useState<string | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set());
  const [baixando, setBaixando] = useState(false);
  const [erroDownload, setErroDownload] = useState<string | null>(null);
  const espera = useRef<number>();

  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAtrasada(busca.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [busca]);

  const filtro: Filtro = { busca: buscaAtrasada, status, local, semSerial };
  const chave = montarParametros(filtro, pagina);
  const filtrando = !!(buscaAtrasada || status || local || semSerial);

  const buscarPagina = (parametros: string) =>
    requisicao<Pagina>("/ativos?" + parametros, { token });

  const consulta = useQuery({
    queryKey: ["ativos", chave],
    queryFn: () => buscarPagina(chave),
    // Ao trocar de página ou de filtro, a lista anterior fica na tela
    // (esmaecida) até a nova chegar, em vez de sumir e piscar.
    placeholderData: keepPreviousData,
  });

  const opcoes = useQuery({
    queryKey: ["opcoes"],
    queryFn: () => requisicao<Opcoes>("/ativos/opcoes", { token }),
    staleTime: 5 * 60_000,
  });

  // Trocar de página ou de filtro limpa a seleção: manter marcado o que
  // saiu da tela leva a aplicar mudança em coisa que ninguém está vendo.
  useEffect(() => {
    setMarcados(new Set());
  }, [chave]);

  const dados = consulta.data;
  const ultimaPagina = dados ? Math.max(1, Math.ceil(dados.total / dados.tamanho)) : 1;
  const daPagina = dados?.itens.map((a) => a.codigo) ?? [];
  const todosMarcados = daPagina.length > 0 && daPagina.every((c) => marcados.has(c));
  const algunsMarcados = !todosMarcados && daPagina.some((c) => marcados.has(c));

  // Busca a próxima página enquanto a pessoa lê esta: o "Próxima" abre na hora.
  const chaveProxima =
    dados && !consulta.isPlaceholderData && pagina < ultimaPagina
      ? montarParametros(filtro, pagina + 1)
      : null;
  useEffect(() => {
    if (!chaveProxima) return;
    fila.prefetchQuery({
      queryKey: ["ativos", chaveProxima],
      queryFn: () => buscarPagina(chaveProxima),
    });
    // buscarPagina só muda com o token, que já reinicia a tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveProxima, fila]);

  // Ao parar o mouse sobre uma linha, a ficha já começa a ser buscada.
  function preverFicha(codigo: string) {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => {
      fila.prefetchQuery(consultaAtivo(codigo, token));
      fila.prefetchQuery(consultaHistorico(codigo, token));
    }, 120);
  }
  function esquecerPrevisao() {
    window.clearTimeout(espera.current);
  }
  useEffect(() => () => window.clearTimeout(espera.current), []);

  function alternar(codigo: string) {
    setMarcados((atuais) => {
      const novos = new Set(atuais);
      if (novos.has(codigo)) novos.delete(codigo);
      else novos.add(codigo);
      return novos;
    });
  }

  function limparFiltros() {
    setBusca("");
    setBuscaAtrasada("");
    setStatus("");
    setLocal("");
    setSemSerial(false);
    setPagina(1);
  }

  async function exportar() {
    setErroDownload(null);
    setBaixando(true);
    try {
      const hoje = new Date().toISOString().slice(0, 10);
      await baixarArquivo(
        "/ativos/exportar?" + montarParametros(filtro),
        "ativos-ctdi-" + hoje + ".csv",
        token
      );
    } catch (e: any) {
      setErroDownload(e.message);
    } finally {
      setBaixando(false);
    }
  }

  const inicio = dados && dados.total > 0 ? (dados.pagina - 1) * dados.tamanho + 1 : 0;
  const fim = dados ? Math.min(dados.pagina * dados.tamanho, dados.total) : 0;
  const atualizando = consulta.isFetching && !consulta.isPending;

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <div>
          <h1>Ativos</h1>
          <p>
            {dados
              ? dados.total.toLocaleString("pt-BR") +
                (dados.total === 1 ? " ativo" : " ativos") +
                (filtrando ? " com estes filtros" : " no inventário")
              : "Carregando inventário…"}
            {atualizando && <> <span className="girando" aria-label="Atualizando" /></>}
          </p>
        </div>
        <span className="espaco" />
        {erroDownload && <span className="recado falha" style={{ margin: 0 }}>{erroDownload}</span>}
        <button className="botao" onClick={exportar} disabled={baixando}>
          {baixando ? <span className="girando" /> : <Icone nome="baixar" tamanho={16} />}
          {baixando ? "Gerando…" : "Exportar planilha"}
        </button>
      </div>

      <div className="cartao filtros">
        <div className="com-icone">
          <Icone nome="busca" tamanho={17} />
          <input
            className="campo"
            type="search"
            placeholder="Buscar por código, serial, nome, local, responsável ou linha"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar ativos"
          />
        </div>
        <select
          className="campo"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPagina(1); }}
          aria-label="Filtrar por status"
        >
          <option value="">Todos os status</option>
          {Object.entries(ROTULO_STATUS).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>{rotulo}</option>
          ))}
        </select>
        <select
          className="campo"
          value={local}
          onChange={(e) => { setLocal(e.target.value); setPagina(1); }}
          aria-label="Filtrar por local"
        >
          <option value="">Todos os locais</option>
          {(opcoes.data?.locais ?? []).map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <label className="marcar">
          <input
            type="checkbox"
            checked={semSerial}
            onChange={(e) => { setSemSerial(e.target.checked); setPagina(1); }}
          />
          Sem etiqueta de produto
        </label>
      </div>

      <div className="cartao lista-ativos">
        {consulta.isError && !dados && (
          <p className="erro" style={{ margin: 16 }}>{(consulta.error as Error).message}</p>
        )}

        {dados && dados.itens.length === 0 && (
          <div className="estado-vazio">
            <Icone nome="caixa" tamanho={34} />
            <b>Nenhum ativo encontrado</b>
            <p>
              {filtrando
                ? "Nenhum ativo corresponde a esses filtros."
                : "O inventário ainda não tem ativos cadastrados."}
            </p>
            {filtrando && (
              <button className="botao discreto sm" style={{ marginTop: 8 }} onClick={limparFiltros}>
                Limpar filtros
              </button>
            )}
          </div>
        )}

        {(consulta.isPending || (dados && dados.itens.length > 0)) && (
          <table className={"tabela" + (consulta.isPlaceholderData ? " esmaecida" : "")}>
            <thead>
              <tr>
                <th className="col-marcar">
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    ref={(el) => { if (el) el.indeterminate = algunsMarcados; }}
                    disabled={!dados}
                    onChange={(e) => setMarcados(new Set(e.target.checked ? daPagina : []))}
                    aria-label="Selecionar todos desta página"
                  />
                </th>
                <th style={{ width: 120 }}>Etiqueta</th>
                <th>Equipamento</th>
                <th className="esconde-mobile">Local</th>
                <th className="esconde-mobile">Etiqueta do produto</th>
                <th style={{ width: 140 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {consulta.isPending &&
                Array.from({ length: 8 }, (_, i) => (
                  <tr key={i} aria-hidden="true">
                    <td className="col-marcar" />
                    <td><span className="esqueleto" style={{ width: 56 }} /></td>
                    <td><span className="esqueleto" style={{ width: 40 + ((i * 23) % 45) + "%" }} /></td>
                    <td className="esconde-mobile"><span className="esqueleto" style={{ width: "60%" }} /></td>
                    <td className="esconde-mobile"><span className="esqueleto" style={{ width: "70%" }} /></td>
                    <td><span className="esqueleto" style={{ width: 84, height: 22, borderRadius: 99 }} /></td>
                  </tr>
                ))}

              {dados?.itens.map((a) => {
                const marcado = marcados.has(a.codigo);
                return (
                  <tr
                    key={a.codigo}
                    className={"clicavel" + (marcado ? " marcado" : "")}
                    onClick={() => setAberto(a.codigo)}
                    onMouseEnter={() => preverFicha(a.codigo)}
                    onMouseLeave={esquecerPrevisao}
                  >
                    <td className="col-marcar" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => alternar(a.codigo)}
                        aria-label={"Selecionar " + a.codigo}
                      />
                    </td>
                    <td>
                      <button
                        className="botao-codigo"
                        onClick={(e) => { e.stopPropagation(); setAberto(a.codigo); }}
                        aria-label={"Abrir ficha do ativo " + a.codigo}
                      >
                        <span className="codigo">{a.codigo}</span>
                      </button>
                    </td>
                    <td>
                      {a.nome || <span className="vazio">sem nome</span>}
                      {(a.responsavel || a.telefone) && (
                        <span className="secundario">
                          {a.responsavel}
                          {a.responsavel && a.telefone && " · "}
                          {a.telefone && (
                            <span className="linha-chip" title="Número da linha (chip)">
                              <Icone nome="telefone" tamanho={12} />
                              {formatarTelefone(a.telefone)}
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="esconde-mobile">
                      {a.local || <span className="vazio">—</span>}
                    </td>
                    <td className="esconde-mobile serial">
                      {a.serial || <span className="vazio">não vinculada</span>}
                    </td>
                    <td>
                      <span className={"selo " + a.status}>{ROTULO_STATUS[a.status]}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <BarraLote selecionados={[...marcados]} aoLimpar={() => setMarcados(new Set())} />

        {dados && dados.total > 0 && (
          <div className="paginacao">
            <span>
              Mostrando <b>{inicio}–{fim}</b> de <b>{dados.total.toLocaleString("pt-BR")}</b>
            </span>
            <span className="espaco" />
            <span className="esconde-mobile">página {dados.pagina} de {ultimaPagina}</span>
            <button
              className="botao discreto sm"
              onClick={() => setPagina((p) => p - 1)}
              disabled={pagina <= 1}
              aria-label="Página anterior"
            >
              <Icone nome="esquerda" tamanho={16} />
              <span className="esconde-mobile">Anterior</span>
            </button>
            <button
              className="botao discreto sm"
              onClick={() => setPagina((p) => p + 1)}
              disabled={pagina >= ultimaPagina}
              aria-label="Próxima página"
            >
              <span className="esconde-mobile">Próxima</span>
              <Icone nome="direita" tamanho={16} />
            </button>
          </div>
        )}
      </div>

      {aberto && <Ficha codigo={aberto} aoFechar={() => setAberto(null)} />}
    </div>
  );
}
