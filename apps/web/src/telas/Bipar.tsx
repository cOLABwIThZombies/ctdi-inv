import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ROTULO_STATUS,
  ehEtiquetaCtdi,
  lerEtiquetaProduto,
  normalizarCodigo,
  type LeituraProduto,
  type StatusAtivo,
} from "@ctdi/shared";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Leitor } from "../componentes/Leitor";
import { retorno } from "../componentes/retorno";
import "../bipar.css";

type Ativo = {
  codigo: string;
  serial: string | null;
  nome: string;
  local: string | null;
  status: StatusAtivo;
};

type Modo = "consulta" | "vinculo";

export function Bipar() {
  const { token, usuario, sair } = useSessao();
  const fila = useQueryClient();

  const [modo, setModo] = useState<Modo>("consulta");
  const [camera, setCamera] = useState(false);
  const [digitado, setDigitado] = useState("");
  const [ativo, setAtivo] = useState<Ativo | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [formato, setFormato] = useState<string | null>(null);
  const [interno, setInterno] = useState("");
  const [candidato, setCandidato] = useState<LeituraProduto | null>(null);
  const [outros, setOutros] = useState<LeituraProduto[]>([]);

  const ultima = useRef<{ codigo: string; quando: number }>({ codigo: "", quando: 0 });

  function limparPar() {
    setInterno("");
    setCandidato(null);
    setOutros([]);
  }

  const buscar = useMutation({
    mutationFn: (codigo: string) => requisicao<Ativo>("/ativos/" + codigo, { token }),
    onSuccess: (a) => { setAtivo(a); setFalha(null); retorno(true); },
    onError: (e: any) => { setAtivo(null); setFalha(e.message); retorno(false); },
  });

  const mudarCampo = useMutation({
    mutationFn: (dados: Partial<Ativo>) =>
      requisicao<Ativo>("/ativos/" + (ativo?.codigo ?? ""), {
        metodo: "PATCH",
        token,
        corpo: dados,
      }),
    onSuccess: (a) => {
      setAtivo(a);
      setFalha(null);
      setRecado("Gravado.");
      retorno(true);
      fila.invalidateQueries({ queryKey: ["ativos"] });
    },
    onError: (e: any) => { setFalha(e.message); retorno(false); },
  });

  const vincular = useMutation({
    mutationFn: ({ codigo, serial }: { codigo: string; serial: string }) =>
      requisicao<Ativo>("/ativos/" + codigo + "/vincular", {
        metodo: "POST",
        token,
        corpo: { serial },
      }),
    onSuccess: (a) => {
      setAtivo(a);
      setFalha(null);
      setRecado("Vinculado: " + a.codigo + " ↔ " + a.serial);
      retorno(true);
      fila.invalidateQueries({ queryKey: ["ativos"] });
      limparPar();
    },
    onError: (e: any) => { setFalha(e.message); retorno(false); },
  });

  function aoLer(bruto: string, formatoLido?: string) {
    if (formatoLido) setFormato(formatoLido);

    const agora = Date.now();
    if (bruto === ultima.current.codigo && agora - ultima.current.quando < 2500) return;
    ultima.current = { codigo: bruto, quando: agora };
    setRecado(null);

    if (modo === "consulta") {
      buscar.mutate(normalizarCodigo(bruto));
      return;
    }

    // Etapa 1: a etiqueta CTDI, que tem formato conhecido.
    const normalizado = normalizarCodigo(bruto);
    if (!interno) {
      if (!ehEtiquetaCtdi(normalizado)) {
        setFalha("Comece pela etiqueta CTDI, de quatro dígitos.");
        retorno(false);
        return;
      }
      setInterno(normalizado);
      setFalha(null);
      setRecado("Agora mire só no código do número de série.");
      retorno(true);
      return;
    }

    // Etapa 2: a etiqueta do fabricante. Nada é gravado sem confirmação,
    // porque a etiqueta tem vários códigos e a câmera não sabe qual é
    // o certo — só o operador sabe.
    const leitura = lerEtiquetaProduto(bruto);

    if (leitura.valor === interno) {
      setFalha("Essa é a mesma etiqueta CTDI.");
      retorno(false);
      return;
    }

    setCandidato((atual) => {
      if (atual && atual.valor !== leitura.valor) {
        setOutros((lista) =>
          [atual, ...lista.filter((o) => o.valor !== atual.valor)].slice(0, 4)
        );
      }
      return leitura;
    });
    setFalha(null);
    retorno(true);
  }

  function enviarDigitado() {
    const valor = digitado.trim();
    if (!valor) return;
    setDigitado("");
    ultima.current = { codigo: "", quando: 0 };
    aoLer(valor);
  }

  const emVinculo = modo === "vinculo";

  return (
    <div className="bipar">
      <div id="clarao" className="clarao" />

      <div className="modos">
        <button
          className={modo === "consulta" ? "ativo" : ""}
          onClick={() => { setModo("consulta"); limparPar(); setFalha(null); }}
        >
          Consultar
        </button>
        <button
          className={emVinculo ? "ativo" : ""}
          onClick={() => { setModo("vinculo"); setAtivo(null); setFalha(null); }}
        >
          Vincular etiquetas
        </button>
      </div>

      {emVinculo && (
        <>
          <div className="par-vinculo">
            <div className={"encaixe" + (interno ? " pronto" : "")}>
              <b>1 · Etiqueta CTDI</b>
              <span>{interno || "aguardando"}</span>
            </div>
            <div className={"encaixe" + (candidato ? " pronto" : "")}>
              <b>2 · Número de série</b>
              <span>{candidato?.valor || "aguardando"}</span>
            </div>
          </div>
          {interno && !candidato && (
            <p className="dica-mira">
              A etiqueta do fabricante costuma ter vários códigos. Encoste a mira
              só na linha do número de série.
            </p>
          )}
        </>
      )}

      <Leitor
        ligado={camera}
        mira={emVinculo && !!interno ? "estreita" : "larga"}
        aoLer={aoLer}
        aoFalhar={(m) => { setCamera(false); setFalha(m); }}
      />

      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button
          className={"botao " + (camera ? "discreto" : "principal")}
          style={{ flex: 1 }}
          onClick={() => setCamera((c) => !c)}
        >
          {camera ? "Desligar câmera" : "Ligar câmera"}
        </button>
        {emVinculo && (interno || candidato) && (
          <button className="botao discreto" onClick={limparPar}>Recomeçar</button>
        )}
      </div>

      <div className="entrada-manual">
        <input
          className="campo"
          placeholder={emVinculo && interno ? "Ou digite o serial" : "Ou digite: 0001"}
          value={digitado}
          onChange={(e) => setDigitado(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") enviarDigitado(); }}
          aria-label="Digitar código"
        />
        <button className="botao" onClick={enviarDigitado}>OK</button>
      </div>

      {formato && (
        <p style={{ fontSize: 12, color: "var(--fraco)", margin: "0 0 12px" }}>
          Última leitura em {formato}
        </p>
      )}

      {falha && <div className="recado falha">{falha}</div>}
      {recado && !falha && <div className="recado">{recado}</div>}

      {/* Confirmação do serial: o passo que impede vincular o código errado */}
      {emVinculo && candidato && (
        <div className="cartao confirmar">
          <b>Vincular este número de série?</b>
          <div className="serial-lido">{candidato.valor}</div>
          <div className="cru">lido: {candidato.bruto}</div>
          {candidato.reconhecido && (
            <div className="reconhecido">
              Formato reconhecido: {candidato.reconhecido}
            </div>
          )}
          {candidato.aviso && <div className="recado falha">{candidato.aviso}</div>}

          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button
              className="botao principal"
              style={{ flex: 1 }}
              disabled={vincular.isPending || !interno}
              onClick={() => vincular.mutate({ codigo: interno, serial: candidato.valor })}
            >
              {vincular.isPending ? "Gravando…" : "Confirmar"}
            </button>
            <button className="botao discreto" onClick={() => setCandidato(null)}>
              Ler outro
            </button>
          </div>

          {outros.length > 0 && (
            <>
              <p className="outros-titulo">Outros códigos lidos desta etiqueta</p>
              {outros.map((o) => (
                <button
                  key={o.valor}
                  className="botao discreto outro"
                  onClick={() => setCandidato(o)}
                >
                  {o.valor}
                  {o.tipo !== "desconhecido" && o.tipo !== "serial" ? " · " + o.tipo : ""}
                </button>
              ))}
            </>
          )}
        </div>
      )}

      {buscar.isPending && <p className="aviso">Consultando…</p>}

      {ativo && modo === "consulta" && (
        <div className="cartao cartao-leitura">
          <span className="codigo grande">{ativo.codigo}</span>
          <div className="nome">{ativo.nome || "Sem nome"}</div>
          <div className="detalhe">
            {ativo.local || "sem local"}
            {ativo.serial ? " · " + ativo.serial : " · sem etiqueta de produto"}
          </div>

          <div className="acoes-rapidas">
            {Object.entries(ROTULO_STATUS).map(([valor, rotulo]) => (
              <button
                key={valor}
                className={"botao" + (ativo.status === valor ? " atual" : "")}
                disabled={ativo.status === valor || mudarCampo.isPending}
                onClick={() => mudarCampo.mutate({ status: valor as StatusAtivo })}
              >
                {rotulo}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <input
              className="campo"
              placeholder="Mudar local"
              defaultValue={ativo.local ?? ""}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  mudarCampo.mutate({ local: (e.target as HTMLInputElement).value });
                }
              }}
              aria-label="Novo local"
            />
          </div>
        </div>
      )}

      <div className="rodape-bipar">
        <span style={{ fontSize: 13, color: "var(--fraco)" }}>{usuario?.nome}</span>
        <span style={{ display: "flex", gap: 8 }}>
          <Link className="botao discreto" to="/">Painel</Link>
          <button className="botao discreto" onClick={sair}>Sair</button>
        </span>
      </div>
    </div>
  );
}
