import { z } from "zod";

/* =========================================================
   Códigos de etiqueta
   Regra única para os três clientes. Se isso divergir entre
   app e API, a busca por "1" não acha o ativo "0001" e o
   operador conclui que o item sumiu.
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

export const codigoCtdi = z
  .string()
  .transform(normalizarCodigo)
  .refine(ehEtiquetaCtdi, "Etiqueta CTDI precisa ter 4 dígitos");

export const serialProduto = z
  .string()
  .trim()
  .min(3, "Serial curto demais")
  .max(64)
  .transform((s) => s.toUpperCase());

/* =========================================================
   Domínio
   ========================================================= */

export const StatusAtivo = z.enum([
  "EM_ESTOQUE",
  "EM_USO",
  "MANUTENCAO",
  "EMPRESTADO",
  "BAIXADO",
]);
export type StatusAtivo = z.infer<typeof StatusAtivo>;

export const ROTULO_STATUS: Record<StatusAtivo, string> = {
  EM_ESTOQUE: "Em estoque",
  EM_USO: "Em uso",
  MANUTENCAO: "Manutenção",
  EMPRESTADO: "Emprestado",
  BAIXADO: "Baixado",
};

export const TipoEvento = z.enum([
  "CADASTRO",
  "EDICAO",
  "VINCULO",
  "DESVINCULO",
  "MUDANCA_STATUS",
  "MUDANCA_LOCAL",
  "CONFERENCIA",
]);
export type TipoEvento = z.infer<typeof TipoEvento>;

export const Ativo = z.object({
  codigo: codigoCtdi,
  serial: serialProduto.nullable(),
  nome: z.string().max(120).default(""),
  categoria: z.string().max(60).nullable(),
  local: z.string().max(60).nullable(),
  status: StatusAtivo,
  responsavel: z.string().max(80).nullable(),
  obs: z.string().max(2000).nullable(),
  criadoEm: z.string().datetime(),
  atualizadoEm: z.string().datetime(),
});
export type Ativo = z.infer<typeof Ativo>;

/* =========================================================
   Escrita: tudo entra pela fila de eventos, inclusive online.
   Um caminho só de escrita significa um lugar só onde a
   idempotência pode falhar.
   ========================================================= */

export const EventoEntrada = z.object({
  /** crypto.randomUUID() no aparelho, antes de tentar enviar. */
  clienteEventoId: z.string().uuid(),
  ativoCodigo: codigoCtdi,
  tipo: TipoEvento,
  campo: z.string().max(40).nullish(),
  de: z.string().max(200).nullish(),
  para: z.string().max(200).nullish(),
  /** Relógio do aparelho no instante da bipada. */
  ocorridoEm: z.string().datetime(),
});
export type EventoEntrada = z.infer<typeof EventoEntrada>;

export const LoteSincronizacao = z.object({
  eventos: z.array(EventoEntrada).min(1).max(500),
});
export type LoteSincronizacao = z.infer<typeof LoteSincronizacao>;

export const ResultadoSincronizacao = z.object({
  aceitos: z.array(z.string().uuid()),
  duplicados: z.array(z.string().uuid()),
  rejeitados: z.array(
    z.object({ clienteEventoId: z.string().uuid(), motivo: z.string() })
  ),
  ativos: z.array(Ativo),
});
export type ResultadoSincronizacao = z.infer<typeof ResultadoSincronizacao>;

/* =========================================================
   Busca por qualquer uma das duas etiquetas
   ========================================================= */

export const BuscaPorEtiqueta = z.object({
  codigo: z.string().transform(normalizarCodigo),
});

export const EdicaoEmLote = z.object({
  codigos: z.array(codigoCtdi).min(1).max(500),
  campo: z.enum(["status", "local", "categoria", "responsavel"]),
  valor: z.string().max(200),
});
export type EdicaoEmLote = z.infer<typeof EdicaoEmLote>;
