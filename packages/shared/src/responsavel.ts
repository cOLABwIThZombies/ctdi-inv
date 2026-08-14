import { z } from "zod";

export const CriarResponsavel = z.object({
  nome: z.string().trim().min(2, "Informe o nome").max(80),
  // Opcional porque o cadastro vem antes do e-mail: dá para importar os
  // nomes que já estão nos ativos e completar os e-mails depois.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("E-mail inválido")
    .optional()
    .or(z.literal("").transform(() => undefined)),
});
export type CriarResponsavel = z.infer<typeof CriarResponsavel>;

export const AtualizarResponsavel = CriarResponsavel.partial().extend({
  ativo: z.boolean().optional(),
});
export type AtualizarResponsavel = z.infer<typeof AtualizarResponsavel>;

export const AtribuirResponsavel = z.object({
  /** Nulo tira o responsável do equipamento. */
  responsavelId: z.string().uuid().nullable(),
});
export type AtribuirResponsavel = z.infer<typeof AtribuirResponsavel>;

export type ResponsavelResumo = {
  id: string;
  nome: string;
  email: string | null;
  ativo: boolean;
  equipamentos: number;
};
