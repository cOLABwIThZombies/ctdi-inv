import { z } from "zod";

export const Papel = z.enum(["OPERADOR", "ADMIN"]);
export type Papel = z.infer<typeof Papel>;

export const ROTULO_PAPEL: Record<Papel, string> = {
  OPERADOR: "Operador",
  ADMIN: "Administrador",
};

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("E-mail inválido");

/**
 * Oito caracteres é o mínimo que não atrapalha quem digita numa
 * tela de celular com a mão suja de graxa no estoque. Regra de
 * complexidade (maiúscula, símbolo) foi deliberadamente deixada de
 * fora: na prática ela produz senha anotada em papel colado no monitor.
 */
const senha = z.string().min(8, "A senha precisa ter ao menos 8 caracteres");

export const Login = z.object({
  email,
  senha: z.string().min(1, "Informe a senha"),
});
export type Login = z.infer<typeof Login>;

export const CriarUsuario = z.object({
  nome: z.string().trim().min(2, "Informe o nome").max(80),
  email,
  senha,
  papel: Papel.default("OPERADOR"),
});
export type CriarUsuario = z.infer<typeof CriarUsuario>;

export const TrocarSenha = z.object({
  senhaAtual: z.string().min(1, "Informe a senha atual"),
  novaSenha: senha,
});
export type TrocarSenha = z.infer<typeof TrocarSenha>;

export const UsuarioPublico = z.object({
  id: z.string().uuid(),
  nome: z.string(),
  email: z.string(),
  papel: Papel,
  ativo: z.boolean(),
});
export type UsuarioPublico = z.infer<typeof UsuarioPublico>;

export const RespostaLogin = z.object({
  token: z.string(),
  usuario: UsuarioPublico,
});
export type RespostaLogin = z.infer<typeof RespostaLogin>;

/** Conteúdo de dentro do token. O front lê isso para saber quem está logado. */
export type ConteudoToken = {
  sub: string;
  nome: string;
  papel: Papel;
  iat: number;
  exp: number;
};

/**
 * Usada pelo administrador quando alguém esquece a senha. Não pede a
 * senha atual justamente porque a pessoa não a tem mais.
 */
export const RedefinirSenha = z.object({
  novaSenha: senha,
});
export type RedefinirSenha = z.infer<typeof RedefinirSenha>;
