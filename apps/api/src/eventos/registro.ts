import { randomUUID } from "node:crypto";
import type { Prisma, TipoEvento } from "@prisma/client";

/**
 * Monta uma linha do histórico. Toda escrita em ativo passa por aqui.
 *
 * O clienteEventoId é gerado no servidor quando a origem é o painel web.
 * Quando a origem for o celular (parte 2C), ele vem pronto do aparelho —
 * é o que permite reenviar a mesma bipada sem duplicar.
 */
export function montarEvento(dados: {
  ativoCodigo: string;
  tipo: TipoEvento;
  usuarioId: string;
  campo?: string | null;
  de?: string | null;
  para?: string | null;
  clienteEventoId?: string;
  ocorridoEm?: Date;
}): Prisma.EventoCreateManyInput {
  return {
    clienteEventoId: dados.clienteEventoId ?? randomUUID(),
    ativoCodigo: dados.ativoCodigo,
    tipo: dados.tipo,
    usuarioId: dados.usuarioId,
    campo: dados.campo ?? null,
    de: dados.de ?? null,
    para: dados.para ?? null,
    ocorridoEm: dados.ocorridoEm ?? new Date(),
  };
}

/** Qual tipo de evento corresponde à alteração de cada campo. */
export function tipoPorCampo(campo: string): TipoEvento {
  if (campo === "status") return "MUDANCA_STATUS";
  if (campo === "local") return "MUDANCA_LOCAL";
  return "EDICAO";
}
