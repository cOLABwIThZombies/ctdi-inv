/* =========================================================
   Códigos de etiqueta
   Regra única para os três clientes. Se isso divergir entre
   app e API, a busca por "1" não acha o ativo "0001" e o
   operador conclui que o item sumiu.

   Fica num arquivo sem zod de propósito: o painel usa estas
   funções e não precisa carregar a biblioteca de validação.
   ========================================================= */

export const RE_ETIQUETA_CTDI = /^\d{4}$/;

/** "1" | "01" | "0001" -> "0001". Serial de fabricante passa intacto. */
export function normalizarCodigo(bruto: string): string {
  const v = bruto.trim().replace(/\s+/g, "");
  if (!/^\d+$/.test(v)) return v.toUpperCase();
  const semZeros = v.replace(/^0+/, "") || "0";
  return semZeros.length <= 4 ? semZeros.padStart(4, "0") : semZeros;
}

/** Decide se a bipada é etiqueta interna ou etiqueta do produto. */
export function ehEtiquetaCtdi(codigo: string): boolean {
  return RE_ETIQUETA_CTDI.test(codigo);
}
