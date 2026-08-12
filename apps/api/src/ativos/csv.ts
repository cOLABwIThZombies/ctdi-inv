type Linha = Record<string, unknown>;

/**
 * Excel em português usa ponto e vírgula como separador. Com vírgula, a
 * planilha abre com tudo espremido numa coluna só e o usuário conclui
 * que o sistema exportou errado.
 */
const SEPARADOR = ";";

function celula(valor: unknown): string {
  if (valor === null || valor === undefined) return '""';
  const texto = valor instanceof Date ? valor.toISOString() : String(valor);
  return '"' + texto.replace(/"/g, '""') + '"';
}

export function montarCsv(
  colunas: { chave: string; titulo: string }[],
  linhas: Linha[]
): string {
  const cabecalho = colunas.map((c) => celula(c.titulo)).join(SEPARADOR);
  const corpo = linhas.map((l) =>
    colunas.map((c) => celula(l[c.chave])).join(SEPARADOR)
  );
  // O BOM no início é o que faz o Excel entender a acentuação.
  return "\uFEFF" + [cabecalho, ...corpo].join("\r\n");
}
