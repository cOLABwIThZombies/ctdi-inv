import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ROTULO_STATUS_TERMO,
  type ResponsavelResumo,
  type TermoResumo,
} from "@ctdi/shared/web";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Icone } from "../componentes/Icone";

function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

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
    <section className="cartao secao-conta">
      <span className="sobretitulo">Termos de responsabilidade</span>
      <h2>Emitir termo</h2>
      <p className="explica">
        O termo congela a lista de equipamentos da pessoa no momento da emissão.
        Se o inventário mudar depois, o que foi assinado continua valendo.
      </p>

      <div className="emitir-termo">
        <select
          className="campo"
          value={escolhido}
          onChange={(e) => setEscolhido(e.target.value)}
          aria-label="Responsável"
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

      {erro && <div className="erro" role="alert">{erro}</div>}
      {recado && <div className="aviso-bom" role="status">{recado}</div>}

      <h2 style={{ marginTop: 28 }}>Emitidos</h2>
      {termos.isPending && (
        <div className="pilha" style={{ marginTop: 14 }}>
          <span className="esqueleto" style={{ height: 40 }} />
          <span className="esqueleto" style={{ height: 40 }} />
        </div>
      )}
      {termos.data?.length === 0 && (
        <p className="dica-campo">Nenhum termo emitido ainda.</p>
      )}

      <div className="lista-pessoas">
        {(termos.data ?? []).map((t) => (
          <div className="usuario-linha" key={t.id}>
            <div className="dados">
              <b>{t.responsavelNome}</b>
              <span>
                {t.quantidade} {t.quantidade === 1 ? "item" : "itens"} · emitido em{" "}
                {dataCurta(t.criadoEm)}
                {t.assinadoEm
                  ? " · assinado em " + dataCurta(t.assinadoEm)
                  : t.abertoEm
                    ? " · já abriu o link"
                    : t.enviadoEm
                      ? " · e-mail enviado"
                      : ""}
              </span>
            </div>

            <span className={"selo " + t.status}>{ROTULO_STATUS_TERMO[t.status]}</span>

            <div className="acoes-linha">
              {t.status === "PENDENTE" && (
                <>
                  <button
                    className="botao discreto sm"
                    disabled={!t.responsavelEmail || enviar.isPending}
                    title={t.responsavelEmail ? "" : "Sem e-mail cadastrado"}
                    onClick={() => enviar.mutate(t.id)}
                  >
                    <Icone nome="email" tamanho={14} />
                    {t.enviadoEm ? "Enviar de novo" : "Enviar"}
                  </button>
                  <button
                    className="botao discreto sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(t.link);
                      setRecado("Link copiado. Cole no e-mail ou no WhatsApp.");
                    }}
                  >
                    <Icone nome="copiar" tamanho={14} />
                    Copiar link
                  </button>
                </>
              )}

              <a className="botao discreto sm" href={t.link} target="_blank" rel="noreferrer">
                <Icone nome="abrir" tamanho={14} />
                Ver
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
