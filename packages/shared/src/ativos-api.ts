import { z } from "zod";
import { StatusAtivo, normalizarCodigo, serialProduto } from "./ativo";
import { normalizarTelefone, telefoneValido } from "./telefone";

/**
 * Número da linha (chip). Aceita qualquer formatação e guarda só os
 * dígitos; texto vazio apaga o número.
 */
const telefoneLinha = z
  .string()
  .max(40)
  .transform(normalizarTelefone)
  .refine(
    (d) => d === "" || telefoneValido(d),
    "Número de telefone inválido: use de 8 a 13 dígitos, com DDD"
  )
  .transform((d) => (d === "" ? null : d));

/** Campos editáveis. Código e serial têm rotas próprias e não entram aqui. */
export const AtualizarAtivo = z
  .object({
    nome: z.string().max(120).optional(),
    categoria: z.string().max(60).nullish(),
    local: z.string().max(60).nullish(),
    status: StatusAtivo.optional(),
    responsavel: z.string().max(80).nullish(),
    obs: z.string().max(2000).nullish(),
    telefone: telefoneLinha.nullish(),
  })
  .refine((o) => Object.keys(o).length > 0, "Nada para atualizar");
export type AtualizarAtivo = z.infer<typeof AtualizarAtivo>;

export const VincularSerial = z.object({ serial: serialProduto });
export type VincularSerial = z.infer<typeof VincularSerial>;

/**
 * Criação de faixa para quando chegar o próximo rolo de etiquetas.
 * O teto de 2000 por vez existe para a operação caber numa transação
 * sem estourar o tempo limite do banco.
 */
export const CriarFaixa = z
  .object({
    de: z.coerce.number().int().min(1).max(9999),
    ate: z.coerce.number().int().min(1).max(9999),
    nome: z.string().max(120).default(""),
    local: z.string().max(60).optional(),
  })
  .refine((f) => f.ate >= f.de, "O fim da faixa é menor que o início")
  .refine((f) => f.ate - f.de < 2000, "No máximo 2000 etiquetas por vez");
export type CriarFaixa = z.infer<typeof CriarFaixa>;

export const FiltroAtivos = z.object({
  q: z.string().trim().max(80).optional(),
  status: StatusAtivo.optional(),
  local: z.string().max(60).optional(),
  categoria: z.string().max(60).optional(),
  /** "true" lista só o que ainda não tem etiqueta de produto vinculada. */
  semSerial: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  pagina: z.coerce.number().int().min(1).default(1),
  tamanho: z.coerce.number().int().min(1).max(200).default(50),
});
export type FiltroAtivos = z.infer<typeof FiltroAtivos>;

/** Usado pelo front para montar os menus de filtro sem chutar valores. */
export type OpcoesFiltro = {
  locais: string[];
  categorias: string[];
};

export { normalizarCodigo };
