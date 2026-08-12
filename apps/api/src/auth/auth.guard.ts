import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { Papel } from "@ctdi/shared";
import { CHAVE_PAPEIS, CHAVE_PUBLICO } from "./decoradores";

/**
 * Aplicado globalmente: toda rota exige token, a menos que esteja
 * marcada com @Publico(). O padrão é fechado de propósito — esquecer
 * de proteger uma rota nova não deixa dado exposto.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publico = this.reflector.getAllAndOverride<boolean>(CHAVE_PUBLICO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publico) return true;

    const req = contexto.switchToHttp().getRequest();
    const cabecalho: string = req.headers.authorization ?? "";
    const [tipo, token] = cabecalho.split(" ");

    if (tipo !== "Bearer" || !token) {
      throw new UnauthorizedException("Token não informado");
    }

    try {
      req.usuario = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException("Sessão expirada ou token inválido");
    }

    const exigidos = this.reflector.getAllAndOverride<Papel[]>(CHAVE_PAPEIS, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (exigidos?.length && !exigidos.includes(req.usuario.papel)) {
      throw new ForbiddenException("Seu perfil não permite esta operação");
    }

    return true;
  }
}
