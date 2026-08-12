import { SetMetadata, createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { ConteudoToken, Papel } from "@ctdi/shared";

export const CHAVE_PUBLICO = "rota_publica";
export const CHAVE_PAPEIS = "papeis_exigidos";

/** Marca a rota como aberta: não exige token. */
export const Publico = () => SetMetadata(CHAVE_PUBLICO, true);

/** Restringe a rota a determinados papéis. */
export const ExigePapel = (...papeis: Papel[]) => SetMetadata(CHAVE_PAPEIS, papeis);

/** Injeta o usuário do token no método do controller. */
export const UsuarioAtual = createParamDecorator(
  (_dado: unknown, ctx: ExecutionContext): ConteudoToken => {
    return ctx.switchToHttp().getRequest().usuario;
  }
);
