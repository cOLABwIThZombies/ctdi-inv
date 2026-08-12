import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ROTULO_STATUS, type StatusAtivo } from "@ctdi/shared";
import { requisicao } from "../api/cliente";
import { useSessao, useTrataExpiracao } from "../auth/sessao";
import { Ficha } from "./Ficha";

type Ativo = {
  codigo: string;
  serial: string | null;
  nome: string;
  categoria: string | null;
  local: string | null;
  status: StatusAtivo;
  responsavel: string | null;
};

type Pagina = { itens: Ativo[]; total: number; pagina: number; tamanho: number };
type Opcoes = { locais: string[]; categorias: string[] };

const TAMANHO = 50;

export function Ativos() {
  const { token } = useSessao();
  const trataExpiracao = useTrataExpiracao();

  const [busca, setBusca] = useState("");
  const [buscaAtrasada, setBuscaAtrasada] = useState("");
  const [status, setStatus] = useState("");
  const [local, setLocal] = useState("");
  const [semSerial, setSemSerial] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [aberto, setAberto] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAtrasada(busca);
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [busca]);

  const parametros = new URLSearchParams();
  if (buscaAtrasada) parametros.set("q", buscaAtrasada);
  if (status) parametros.set("status", status);
  if (local) parametros.set("local", local);
  if (semSerial) parametros.set("semSerial", "true");
  parametros.set("pagina", String(pagina));
  parametros.set("tamanho", String(TAMANHO));

  const consulta = useQuery({
    queryKey: ["ativos", parametros.toString()],
    queryFn: () => requisicao<Pagina>("/ativos?" + parametros.toString(), { token }),
  });

  const opcoes = useQuery({
    queryKey: ["opcoes"],
    queryFn: () => requisicao<Opcoes>("/ativos/opcoes", { token }),
  });

  useEffect(() => {
    if (consulta.error) trataExpiracao(consulta.error);
  }, [consulta.error]);

  const dados = consulta.data;
  const ultimaPagina = dados ? Math.max(1, Math.ceil(dados.total / dados.tamanho)) : 1;

  return (
    <>
      <div className="cartao filtros">
        <input
          className="campo"
          placeholder="Buscar por código, serial, nome, local ou responsável"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar ativos"
        />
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

      <div className="cartao">
        {consulta.isError && <p className="aviso">{(consulta.error as Error).message}</p>}
        {consulta.isPending && <p className="aviso">Carregando ativos…</p>}

        {dados && dados.itens.length === 0 && (
          <p className="aviso">
            Nenhum ativo corresponde a esses filtros. Limpe a busca para ver todos.
          </p>
        )}

        {dados && dados.itens.length > 0 && (
          <table className="tabela">
            <thead>
              <tr>
                <th style={{ width: 110 }}>Etiqueta</th>
                <th>Equipamento</th>
                <th className="esconde-mobile">Local</th>
                <th className="esconde-mobile">Etiqueta do produto</th>
                <th style={{ width: 130 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {dados.itens.map((a) => (
                <tr
                  key={a.codigo}
                  className="clicavel"
                  tabIndex={0}
                  onClick={() => setAberto(a.codigo)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setAberto(a.codigo);
                    }
                  }}
                >
                  <td><span className="codigo">{a.codigo}</span></td>
                  <td>
                    {a.nome || <span className="vazio">sem nome</span>}
                    {a.responsavel && (
                      <div style={{ fontSize: 13, color: "var(--fraco)" }}>
                        {a.responsavel}
                      </div>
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
              ))}
            </tbody>
          </table>
        )}

        {dados && (
          <div className="paginacao">
            <span>
              {dados.total} {dados.total === 1 ? "ativo" : "ativos"}
              {dados.total > 0 && " · página " + dados.pagina + " de " + ultimaPagina}
            </span>
            <span className="espaco" />
            <button
              className="botao discreto"
              onClick={() => setPagina((p) => p - 1)}
              disabled={pagina <= 1}
            >
              Anterior
            </button>
            <button
              className="botao discreto"
              onClick={() => setPagina((p) => p + 1)}
              disabled={pagina >= ultimaPagina}
            >
              Próxima
            </button>
          </div>
        )}
      </div>

      {aberto && <Ficha codigo={aberto} aoFechar={() => setAberto(null)} />}
    </>
  );
}
