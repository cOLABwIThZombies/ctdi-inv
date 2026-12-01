/**
 * Entrada do navegador: "@ctdi/shared/web".
 *
 * Traz só o que o painel executa (rótulos, regras de código e leitura
 * da etiqueta do fabricante) e os tipos. Os esquemas zod ficam de fora:
 * quem valida é a API, e a biblioteca pesaria no carregamento de toda
 * tela sem nunca ser usada ali.
 */
export * from "./codigos";
export * from "./rotulos";
export * from "./etiqueta-produto";
export * from "./telefone";

export type { StatusAtivo, TipoEvento } from "./ativo";
export type { Papel, UsuarioPublico, ConteudoToken } from "./auth";
export type { ResumoConferencia } from "./conferencia";
export type { ResponsavelResumo } from "./responsavel";
export type { ItemTermo, TermoPublico, TermoResumo } from "./termo";
