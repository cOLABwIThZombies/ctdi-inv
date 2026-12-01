/* =========================================================
   Número da linha (chip) de celulares, telefones e afins.

   Guardado só com dígitos, para a busca achar o número do
   jeito que a pessoa digitar: "(11) 98765-4321", "11987654321"
   ou "+55 11 98765-4321" viram a mesma coisa.

   Sem zod: o painel usa estas funções.
   ========================================================= */

/** Menor e maior quantidade de dígitos aceita (sem DDD até com +55). */
export const DIGITOS_TELEFONE = { min: 8, max: 13 } as const;

/**
 * "(011) 98765-4321" e "+55 11 98765-4321" -> "11987654321".
 *
 * O +55 sai porque o mesmo chip, escrito com e sem o código do país,
 * precisa ser reconhecido como o mesmo número. Nenhum número brasileiro
 * sem o código passa de 11 dígitos, então 12 ou 13 dígitos começando
 * com 55 é sempre o código do país, mesmo quando o DDD também é 55.
 */
export function normalizarTelefone(bruto: string): string {
  const d = bruto.replace(/\D/g, "").replace(/^0+/, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d.slice(2);
  return d;
}

export function telefoneValido(digitos: string): boolean {
  return digitos.length >= DIGITOS_TELEFONE.min && digitos.length <= DIGITOS_TELEFONE.max;
}

function comDdd(d: string): string {
  if (d.length === 11) return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  if (d.length === 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
  if (d.length === 9) return d.slice(0, 5) + "-" + d.slice(5);
  if (d.length === 8) return d.slice(0, 4) + "-" + d.slice(4);
  return d;
}

/** "11987654321" -> "(11) 98765-4321". Formato desconhecido volta só com os dígitos. */
export function formatarTelefone(valor: string | null | undefined): string {
  if (!valor) return "";
  return comDdd(normalizarTelefone(valor));
}

/**
 * Palavras que indicam aparelho com chip. Comparadas sem acento e sem
 * diferença de maiúsculas, como palavra inteira: "Celular", "Aparelho
 * celular" e "Smartphones" entram; "Fone de ouvido" não.
 */
const COM_CHIP =
  /\b(celular(es)?|telefones?|telefonia|smartphones?|iphones?|tablets?|ipads?|modems?|chips?|4g|5g|mifi|rastreador(es)?)\b/;

function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Decide se o equipamento é do tipo que usa linha telefônica.
 *
 * A categoria manda quando existe. O nome só é olhado quando a categoria
 * está vazia: "Carregador de celular" na categoria "Acessório" não é um
 * aparelho com chip.
 */
export function usaChip(categoria?: string | null, nome?: string | null): boolean {
  const base = categoria?.trim() ? categoria : nome;
  return !!base && COM_CHIP.test(semAcento(base));
}
