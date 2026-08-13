import { z } from "zod";

export const AbrirConferencia = z.object({
  nome: z.string().trim().max(80).optional(),
  /** Vazio = inventário completo. Preenchido = só aquele local. */
  filtroLocal: z.string().trim().max(60).optional(),
});
export type AbrirConferencia = z.infer<typeof AbrirConferencia>;

export const BiparConferencia = z.object({
  /** Aceita a etiqueta CTDI ou o serial do fabricante. */
  codigo: z.string().trim().min(1).max(64),
});
export type BiparConferencia = z.infer<typeof BiparConferencia>;

export type ResumoConferencia = {
  id: string;
  nome: string | null;
  filtroLocal: string | null;
  abertaEm: string;
  fechadaEm: string | null;
  abertaPor: string;
  esperados: number;
  conferidos: number;
  faltantes: number;
  forasteiros: number;
};
