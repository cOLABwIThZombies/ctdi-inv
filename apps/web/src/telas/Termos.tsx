import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ROTULO_STATUS_TERMO, type ResponsavelResumo, type TermoResumo } from "@ctdi/shared";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";

export function Termos() {
  const { token } = useSessao();
  const fila = useQueryClient();
  const [erro, setErro] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState("");

  const responsaveis = useQuery({
    queryKey: ["responsaveis"],
    queryFn: () => requisicao<ResponsavelResumo[]>("/responsaveis", { token }),
  });

  const termos = useQuery({
    queryKey: ["termos"],
    queryFn: () => requisicao<TermoResumo[]>("/termos", { token }),
  });

  function atualizar() {
    fila.invalidateQueries({ queryKey: ["termos"] });
  }

  const gerar = useMutation({
    mutationFn: () =>
      requisicao("/termos/gerar/" + escolhido, { metodo: "POST", token }),
    onSuccess: () => {
      setErro(null);
      setRecado("Termo gerado. Envie por e-mail ou copie o link.");
      setEscolhido("");
      atualizar();
    },
    onError: (e: any) => setErro(e.message),
  });

  const enviar = useMutation({
    mutationFn: (id: string) =>
      requisicao<any>("/termos/" + id + "/enviar", { metodo: "POST", token }),
    onSuccess: (r) => {
      setErro(null);
      setRecado(
        r.enviado
          ? "E-mail enviado."
          : "Não foi possível enviar por e-mail (" + r.motivo + "). Use o link."
      );
      atualizar();
    },
    onError: (e: any) => setErro(e.message),
  });

  const comItens = (responsaveis.data ?? []).filter((r) => r.equipamentos > 0 && r.ativo);

  return (
    <section className="secao-conta">
      <h3>Termos de responsabilidade</h3>
      <h2>Emitir termo</h2>

      <p style={{ fontSize: 14, color: "var(--fraco)", marginTop: 0 }}>
        O termo congela a lista de equipamentos da pessoa no momento da emissão.
        Se o inventário mudar depois, o que foi assinado continua valendo.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <select
          className="campo"
          style={{ flex: 1, minWidth: 200 }}
          value={escolhido}
          onChange={(e) => setEscolhido(e.target.value)}
        >
          <option value="">Escolha o responsável</option>
          {comItens.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nome} — {r.equipamentos} {r.equipamentos === 1 ? "item" : "itens"}
              {r.email ? "" : " (sem e-mail)"}
            </option>
          ))}
        </select>
        <button
          className="botao principal"
          disabled={!escolhido || gerar.isPending}
          onClick={() => gerar.mutate()}
        >
          {gerar.isPending ? "Gerando…" : "Gerar termo"}
        </button>
      </div>

      {erro && <div className="erro">{erro}</div>}
      {recado && <div className="aviso-bom">{recado}</div>}

      <h2 style={{ marginTop: 26 }}>Emitidos</h2>
      {termos.isPending && <p className="aviso">Carregando…</p>}
      {termos.data?.length === 0 && (
        <p style={{ color: "var(--fraco)", fontSize: 14 }}>Nenhum termo emitido ainda.</p>
      )}

      {(termos.data ?? []).map((t) => (
        <div className="usuario-linha" key={t.id}>
          <div className="dados">
            <b>{t.responsavelNome}</b>
            <span>
              {t.quantidade} {t.quantidade === 1 ? "item" : "itens"} ·{" "}
              {ROTULO_STATUS_TERMO[t.status]}
              {t.assinadoEm
                ? " em " + new Date(t.assinadoEm).toLocaleDateString("pt-BR")
                : t.abertoEm
                  ? " · já abriu o link"
                  : t.enviadoEm
                    ? " · e-mail enviado"
                    : ""}
            </span>
          </div>

          {t.status === "PENDENTE" && (
            <>
              <button
                className="botao discreto sm"
                disabled={!t.responsavelEmail || enviar.isPending}
                title={t.responsavelEmail ? "" : "Sem e-mail cadastrado"}
                onClick={() => enviar.mutate(t.id)}
              >
                {t.enviadoEm ? "Enviar de novo" : "Enviar por e-mail"}
              </button>
              <button
                className="botao discreto sm"
                onClick={() => {
                  navigator.clipboard?.writeText(t.link);
                  setRecado("Link copiado. Cole no e-mail ou no WhatsApp.");
                }}
              >
                Copiar link
              </button>
            </>
          )}

          <a className="botao discreto sm" href={t.link} target="_blank" rel="noreferrer">
            Ver
          </a>
        </div>
      ))}
    </section>
  );
}
