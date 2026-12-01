import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ROTULO_STATUS } from "@ctdi/shared/web";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Icone } from "../componentes/Icone";

type Campo = "status" | "local" | "categoria" | "responsavel";

const ROTULO_CAMPO: Record<Campo, string> = {
  status: "Status",
  local: "Local",
  categoria: "Categoria",
  responsavel: "Responsável",
};

type Resultado = { atualizados: number; semMudanca: number };

export function BarraLote({
  selecionados,
  aoLimpar,
}: {
  selecionados: string[];
  aoLimpar: () => void;
}) {
  const { token } = useSessao();
  const fila = useQueryClient();
  const [campo, setCampo] = useState<Campo>("local");
  const [valor, setValor] = useState("");
  const [recado, setRecado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const aplicar = useMutation({
    mutationFn: () =>
      requisicao<Resultado>("/ativos/lote", {
        metodo: "POST",
        token,
        corpo: { codigos: selecionados, campo, valor },
      }),
    onSuccess: (r) => {
      setErro(null);
      const partes = [r.atualizados + " atualizados"];
      if (r.semMudanca > 0) partes.push(r.semMudanca + " já estavam assim");
      setRecado(partes.join(" · "));
      setValor("");
      fila.invalidateQueries({ queryKey: ["ativos"] });
      fila.invalidateQueries({ queryKey: ["opcoes"] });
      aoLimpar();
    },
    onError: (e: any) => {
      setRecado(null);
      setErro(e.message);
    },
  });

  if (selecionados.length === 0) {
    if (!recado) return null;
    return (
      <div className="barra-lote fechada" role="status">
        <Icone nome="certo" tamanho={17} />
        <span>{recado}</span>
        <span className="espaco" />
        <button className="botao discreto sm" onClick={() => setRecado(null)}>
          Fechar
        </button>
      </div>
    );
  }

  const preenchido = campo === "status" ? valor !== "" : valor.trim() !== "";

  return (
    <div className="barra-lote" role="region" aria-label="Edição em lote">
      <strong>
        {selecionados.length}{" "}
        {selecionados.length === 1 ? "selecionado" : "selecionados"}
      </strong>

      <select
        className="campo"
        value={campo}
        onChange={(e) => {
          setCampo(e.target.value as Campo);
          setValor("");
        }}
        aria-label="Campo a alterar"
      >
        {Object.entries(ROTULO_CAMPO).map(([v, r]) => (
          <option key={v} value={v}>{r}</option>
        ))}
      </select>

      {campo === "status" ? (
        <select
          className="campo"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          aria-label="Novo status"
        >
          <option value="">Escolha o status</option>
          {Object.entries(ROTULO_STATUS).map(([v, r]) => (
            <option key={v} value={v}>{r}</option>
          ))}
        </select>
      ) : (
        <input
          className="campo"
          placeholder={"Novo " + ROTULO_CAMPO[campo].toLowerCase()}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          aria-label="Novo valor"
        />
      )}

      <button
        className="botao principal"
        disabled={!preenchido || aplicar.isPending}
        onClick={() => aplicar.mutate()}
      >
        {aplicar.isPending ? "Aplicando…" : "Aplicar a todos"}
      </button>

      <button className="botao discreto" onClick={aoLimpar}>
        Cancelar
      </button>

      {erro && <span className="recado-erro">{erro}</span>}
    </div>
  );
}
