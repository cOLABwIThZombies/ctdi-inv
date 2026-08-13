/**
 * Etiquetas de fabricante trazem vÃ¡rios cÃ³digos de barras: nÃºmero de
 * sÃ©rie, part number, modelo, cÃ³digo comercial, Ã s vezes endereÃ§o MAC.
 * Ler o cÃ³digo errado e vinculÃ¡-lo como serial estraga a
 * rastreabilidade de um jeito difÃ­cil de perceber depois.
 *
 * Aqui a gente extrai o que der para extrair com seguranÃ§a, RECONHECE
 * os formatos que jÃ¡ vimos, e AVISA quando o que foi lido nÃ£o parece
 * um nÃºmero de sÃ©rie.
 */

export type TipoCodigo = "serial" | "part" | "modelo" | "mac" | "gtin" | "desconhecido";

export type LeituraProduto = {
  /** Exatamente o que a cÃ¢mera devolveu, sem limpeza. */
  bruto: string;
  /** O valor pronto para virar serial. */
  valor: string;
  tipo: TipoCodigo;
  /** Aparece quando o cÃ³digo lido provavelmente nÃ£o Ã© um serial. */
  aviso?: string;
  /** Aparece quando o formato bate com um padrÃ£o que jÃ¡ conhecemos. */
  reconhecido?: string;
};

/**
 * Formatos que jÃ¡ encontramos em equipamento real.
 *
 * Acrescente aqui conforme novos fabricantes aparecerem: Ã© o lugar que
 * transforma "confirme se estÃ¡ certo" em "confira e siga".
 */
const PADROES_CONHECIDOS: { nome: string; re: RegExp }[] = [
  {
    // Samsung: 15 caracteres, letras e dÃ­gitos misturados.
    // Visto em: monitor S22A300B, S/N 0216HQAB900169N
    nome: "Samsung",
    re: /^(?=.*[A-Z])(?=.*\d)[0-9A-Z]{15}$/,
  },
];

const PREFIXOS: { re: RegExp; tipo: TipoCodigo }[] = [
  { re: /^(?:S\/?N|SER(?:IAL)?(?:\s*N[ORÂº.]*)?)\s*[:=-]?\s*/i, tipo: "serial" },
  { re: /^(?:P\/?N|PART(?:\s*N[ORÂº.]*)?)\s*[:=-]?\s*/i, tipo: "part" },
  { re: /^(?:M\/?N|MODEL(?:O)?)\s*[:=-]?\s*/i, tipo: "modelo" },
  { re: /^MAC(?:\s*ADDR(?:ESS)?)?\s*[:=-]?\s*/i, tipo: "mac" },
];

/** Separador de campo do padrÃ£o GS1, que vem dentro do cÃ³digo. */
const FNC1 = "\u001d";

const AVISO_GTIN =
  "Isso Ã© o cÃ³digo comercial do produto. Todos os aparelhos deste modelo " +
  "tÃªm o mesmo nÃºmero â€” ele nÃ£o identifica esta unidade.";

function padraoConhecido(valor: string): string | undefined {
  return PADROES_CONHECIDOS.find((p) => p.re.test(valor))?.nome;
}

function pareceMac(v: string): boolean {
  const separado = /^([0-9A-F]{2}[:\-.]){5}[0-9A-F]{2}$/i.test(v);
  if (separado) return true;

  // Sem separador, 12 caracteres hexadecimais tambÃ©m podem ser um
  // serial numÃ©rico comum. SÃ³ chamamos de MAC se houver letra de A a F.
  const limpo = v.replace(/[:\-.]/g, "");
  return /^[0-9A-F]{12}$/i.test(limpo) && /[A-F]/i.test(limpo);
}

/**
 * CÃ³digos GS1 trazem campos identificados por nÃºmero: 21 Ã© o serial,
 * 01 Ã© o GTIN do produto, 10 Ã© o lote.
 */
function lerGs1(bruto: string): LeituraProduto | null {
  let texto = bruto;
  if (texto.startsWith("]C1") || texto.startsWith("]e0")) texto = texto.slice(3);
  if (!texto.includes(FNC1) && !/^01\d{14}/.test(texto)) return null;

  const campos: Record<string, string> = {};
  for (const parte of texto.split(FNC1).filter(Boolean)) {
    let resto = parte;
    while (resto.length > 2) {
      const ai = resto.slice(0, 2);
      if (ai === "01" && resto.length >= 16) {
        campos["01"] = resto.slice(2, 16);
        resto = resto.slice(16);
        continue;
      }
      if (ai === "17" || ai === "11") {
        campos[ai] = resto.slice(2, 8);
        resto = resto.slice(8);
        continue;
      }
      campos[ai] = resto.slice(2);
      resto = "";
    }
  }

  if (campos["21"]) {
    return {
      bruto,
      valor: campos["21"].toUpperCase(),
      tipo: "serial",
      reconhecido: "GS1",
    };
  }
  if (campos["01"]) {
    return { bruto, valor: campos["01"], tipo: "gtin", aviso: AVISO_GTIN };
  }
  return null;
}

export function lerEtiquetaProduto(bruto: string): LeituraProduto {
  const texto = bruto.trim();

  const gs1 = lerGs1(texto);
  if (gs1) return gs1;

  for (const { re, tipo } of PREFIXOS) {
    if (re.test(texto)) {
      const valor = texto.replace(re, "").trim().toUpperCase();
      if (tipo === "serial") {
        return { bruto, valor, tipo, reconhecido: padraoConhecido(valor) ?? "prefixo S/N" };
      }
      return {
        bruto,
        valor,
        tipo,
        aviso:
          tipo === "part"
            ? "Isso parece um part number, que Ã© igual em todos os aparelhos do mesmo modelo."
            : tipo === "modelo"
              ? "Isso parece o modelo, nÃ£o o nÃºmero de sÃ©rie."
              : "Isso parece um endereÃ§o MAC.",
      };
    }
  }

  const limpo = texto.toUpperCase();

  // EAN-13 e EAN-8: cÃ³digo de barras comercial, o mesmo da caixa na loja.
  if (/^\d{13}$/.test(limpo) || /^\d{8}$/.test(limpo)) {
    return { bruto, valor: limpo, tipo: "gtin", aviso: AVISO_GTIN };
  }

  // Formato que jÃ¡ conhecemos: trata como serial sem ressalva.
  const conhecido = padraoConhecido(limpo);
  if (conhecido) {
    return { bruto, valor: limpo, tipo: "serial", reconhecido: conhecido };
  }

  if (pareceMac(limpo)) {
    return {
      bruto,
      valor: limpo,
      tipo: "mac",
      aviso: "Isso parece um endereÃ§o MAC. Confirme se Ã© mesmo o nÃºmero de sÃ©rie.",
    };
  }

  if (/^\d{4}$/.test(limpo)) {
    return {
      bruto,
      valor: limpo,
      tipo: "desconhecido",
      aviso: "Quatro dÃ­gitos Ã© o formato da etiqueta CTDI, nÃ£o do fabricante.",
    };
  }

  if (limpo.length < 4) {
    return {
      bruto,
      valor: limpo,
      tipo: "desconhecido",
      aviso: "CÃ³digo muito curto para ser um nÃºmero de sÃ©rie.",
    };
  }

  return { bruto, valor: limpo, tipo: "desconhecido" };
}
