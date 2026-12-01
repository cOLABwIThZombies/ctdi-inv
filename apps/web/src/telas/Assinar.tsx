import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { formatarTelefone } from "@ctdi/shared/web";
import { requisicao } from "../api/cliente";
import { Assinatura } from "../componentes/Assinatura";
import { Icone } from "../componentes/Icone";
import "../termo.css";

type Item = {
  codigo: string;
  serial: string | null;
  nome: string;
  local: string | null;
  status: string;
  telefone?: string | null;
};

type Termo = {
  id: string;
  responsavel: string;
  criadoEm: string;
  assinadoEm: string | null;
  assinanteNome: string | null;
  assinatura: string | null;
  itens: Item[];
  empresa: string;
  texto: string;
};

export function Assinar() {
  const { token } = useParams();
  const fila = useQueryClient();
  const [nome, setNome] = useState("");
  const [desenho, setDesenho] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const termo = useQuery({
    queryKey: ["termo-publico", token],
    queryFn: () => requisicao<Termo>("/publico/termo/" + token),
  });

  const assinar = useMutation({
    mutationFn: () =>
      requisicao("/publico/termo/" + token + "/assinar", {
        metodo: "POST",
        corpo: { nome, assinatura: desenho },
      }),
    onSuccess: () => {
      setErro(null);
      fila.invalidateQueries({ queryKey: ["termo-publico", token] });
    },
    onError: (e: any) => setErro(e.message),
  });

  if (termo.isPending) {
    return (
      <div className="folha">
        <p className="aviso"><span className="girando" /> Carregando termo…</p>
      </div>
    );
  }

  if (termo.isError) {
    return (
      <div className="folha">
        <div className="erro">{(termo.error as Error).message}</div>
        <p style={{ color: "var(--fraco)" }}>
          Confira se o link foi copiado por inteiro. Se o problema continuar,
          fale com quem enviou o termo.
        </p>
      </div>
    );
  }

  const t = termo.data!;
  const assinado = !!t.assinadoEm;
  // A coluna da linha só aparece quando algum item tem chip.
  const temLinha = t.itens.some((i) => !!i.telefone);

  return (
    <div className="folha">
      <div className="cabecalho-termo">
        <div className="marca"><span>CTDI</span>INV ATIVOS</div>
        <h1>Termo de responsabilidade</h1>
        <p className="sub-termo">
          {t.responsavel} · emitido em{" "}
          {new Date(t.criadoEm).toLocaleDateString("pt-BR")}
        </p>
      </div>

      {assinado && (
        <div className="faixa-assinado">
          <Icone nome="certo" tamanho={16} />
          Assinado em {new Date(t.assinadoEm!).toLocaleString("pt-BR")}
          {t.assinanteNome ? " por " + t.assinanteNome : ""}
        </div>
      )}

      {/*
        O texto oficial vem quebrado em linhas curtas, do jeito que está
        escrito no código. Na tela, só a linha em branco separa parágrafos;
        o resto flui conforme a largura, sem frase cortada ao meio no celular.
      */}
      <div className="texto-termo">
        {t.texto.split(/\n\s*\n/).map((paragrafo, i) => (
          <p key={i}>{paragrafo.replace(/\s*\n\s*/g, " ")}</p>
        ))}
      </div>

      <h2 className="titulo-lista">
        Equipamentos ({t.itens.length})
      </h2>

      <div className="tabela-rolagem">
      <table className="tabela-termo">
        <thead>
          <tr>
            <th>Etiqueta</th>
            <th>Equipamento</th>
            <th>Série</th>
            {temLinha && <th>Linha</th>}
            <th>Local</th>
          </tr>
        </thead>
        <tbody>
          {t.itens.map((i) => (
            <tr key={i.codigo}>
              <td className="mono">{i.codigo}</td>
              <td>{i.nome || "—"}</td>
              <td className="mono">{i.serial ?? "—"}</td>
              {temLinha && (
                <td className="mono">{i.telefone ? formatarTelefone(i.telefone) : "—"}</td>
              )}
              <td>{i.local ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      {assinado ? (
        <div className="bloco-assinado">
          {t.assinatura && <img src={t.assinatura} alt="Assinatura" />}
          <div className="risco" />
          <p>{t.assinanteNome}</p>
          <p className="sub-termo">
            Este termo já está assinado e guardado no sistema. Pode fechar
            esta página.
          </p>
          <button className="botao discreto" style={{ marginTop: 14 }} onClick={() => window.print()}>
            Imprimir ou salvar em PDF
          </button>
        </div>
      ) : (
        <div className="bloco-assinar">
          <h2 className="titulo-lista">Assinatura</h2>
          <p style={{ fontSize: 14, color: "var(--fraco)" }}>
            Confira a lista acima. Se algum equipamento não estiver com você,
            fale com o responsável pelo inventário antes de assinar.
          </p>

          <label className="rotulo" htmlFor="a-nome">Seu nome completo</label>
          <input
            id="a-nome"
            className="campo"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Como assina"
          />

          <label className="rotulo" style={{ marginTop: 14 }}>Sua assinatura</label>
          <Assinatura aoMudar={setDesenho} />

          {erro && <div className="erro">{erro}</div>}

          <button
            className="botao principal grande largo"
            style={{ marginTop: 18 }}
            disabled={nome.trim().length < 3 || !desenho || assinar.isPending}
            onClick={() => assinar.mutate()}
          >
            {assinar.isPending ? "Registrando…" : "Assinar termo"}
          </button>
        </div>
      )}
    </div>
  );
}
