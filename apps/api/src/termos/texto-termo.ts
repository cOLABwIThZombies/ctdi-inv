/**
 * TEXTO OFICIAL DO TERMO.
 *
 * Este é um texto provisório. Substitua pelo documento interno que a
 * empresa já usa — é só editar as linhas abaixo, sem mexer em mais nada.
 *
 * Marcadores disponíveis, que o sistema troca na hora de exibir:
 *   {NOME}       nome do responsável
 *   {QUANTIDADE} quantos equipamentos constam do termo
 *   {DATA}       data da emissão
 */
export const EMPRESA = "CTDI";

export const TEXTO_TERMO = [
  "Declaro ter recebido os equipamentos relacionados neste documento, em",
  "quantidade de {QUANTIDADE} item(ns), e assumo a responsabilidade por sua",
  "guarda, conservação e uso adequado durante o período em que estiverem sob",
  "minha posse.",
  "",
  "Comprometo-me a comunicar imediatamente à empresa qualquer ocorrência de",
  "perda, furto, dano ou defeito, bem como a devolver os equipamentos quando",
  "solicitado ou ao término do vínculo.",
  "",
  "Autorizo a empresa acima qualificada a descontar da minha remuneração o",
  "valor equivalente, caso ocorra extravio ou comprovado mau uso.",
  "",
  "Emitido em {DATA} para {NOME}.",
].join("\n");

export function montarTexto(nome: string, quantidade: number, data: Date) {
  return TEXTO_TERMO.replace(/{NOME}/g, nome)
    .replace(/{QUANTIDADE}/g, String(quantidade))
    .replace(/{DATA}/g, data.toLocaleDateString("pt-BR"));
}
