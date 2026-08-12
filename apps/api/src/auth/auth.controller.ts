import { Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import {
  CriarUsuario as EsquemaCriarUsuario,
  Login as EsquemaLogin,
  TrocarSenha as EsquemaTrocarSenha,
  type ConteudoToken,
  type CriarUsuario,
  type Login,
  type TrocarSenha,
} from "@ctdi/shared";
import { ZodPipe } from "../comum/zod.pipe";
import { AuthService } from "./auth.service";
import { ExigePapel, Publico, UsuarioAtual } from "./decoradores";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Publico()
  @Post("login")
  login(@Body(new ZodPipe(EsquemaLogin)) dados: Login) {
    return this.auth.login(dados);
  }

  /** Quem sou eu — o front chama isso ao abrir para validar a sessão. */
  @Get("eu")
  eu(@UsuarioAtual() usuario: ConteudoToken) {
    return {
      id: usuario.sub,
      nome: usuario.nome,
      papel: usuario.papel,
      expiraEm: new Date(usuario.exp * 1000).toISOString(),
    };
  }

  @Post("trocar-senha")
  trocarSenha(
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaTrocarSenha)) dados: TrocarSenha
  ) {
    return this.auth.trocarSenha(usuario.sub, dados);
  }

  @ExigePapel("ADMIN")
  @Get("usuarios")
  listar() {
    return this.auth.listarUsuarios();
  }

  @ExigePapel("ADMIN")
  @Post("usuarios")
  criar(@Body(new ZodPipe(EsquemaCriarUsuario)) dados: CriarUsuario) {
    return this.auth.criarUsuario(dados);
  }

  @ExigePapel("ADMIN")
  @Delete("usuarios/:id")
  desativar(@Param("id") id: string) {
    return this.auth.desativar(id);
  }
}
