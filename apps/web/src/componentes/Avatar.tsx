/** "Maria da Silva" -> "MS". Ajuda a achar a pessoa na lista de relance. */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

export function Avatar({ nome, claro = false }: { nome: string; claro?: boolean }) {
  return (
    <span className={"avatar" + (claro ? " claro" : "")} aria-hidden="true">
      {iniciais(nome)}
    </span>
  );
}
