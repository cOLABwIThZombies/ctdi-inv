import { z } from "zod";

export const AssinarTermo = z.object({
  /** Quem assina digita o próprio nome, além de desenhar a assinatura. */
  nome: z.string().trim().min(3, "Informe seu nome completo").max(80),
  /** Imagem da assinatura desenhada na tela. */
  assinatura: z
    .string()
    .startsWith("data:image/png;base64,", "Assinatura inválida")
    .max(400000, "Assinatura muito grande"),
});
export type AssinarTermo = z.infer<typeof AssinarTermo>;

export type ItemTermo = {
  codigo: string;
  serial: string | null;
  nome: string;
  local: string | null;
  status: string;
  /** Linha do chip. Ausente nos termos emitidos antes do campo existir. */
  telefone?: string | null;
};

export type TermoPublico = {
  id: string;
  responsavel: string;
  criadoEm: string;
  assinadoEm: string | null;
  assinanteNome: string | null;
  itens: ItemTermo[];
  empresa: string;
  texto: string;
};

export type TermoResumo = {
  id: string;
  responsavelNome: string;
  responsavelEmail: string | null;
  status: "PENDENTE" | "ASSINADO" | "CANCELADO";
  quantidade: number;
  criadoEm: string;
  enviadoEm: string | null;
  abertoEm: string | null;
  assinadoEm: string | null;
  link: string;
};

export { ROTULO_STATUS_TERMO } from "./rotulos";
