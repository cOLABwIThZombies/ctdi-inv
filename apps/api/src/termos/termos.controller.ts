import { Body, Controller, Get, Headers, Ip, Param, Post } from "@nestjs/common";
import { AssinarTermo as EsquemaAssinar, type AssinarTermo, type ConteudoToken } from "@ctdi/shared";
import { ZodPipe } from "../comum/zod.pipe";
import { Publico, UsuarioAtual } from "../auth/decoradores";
import { TermosService } from "./termos.service";

@Controller()
export class TermosController {
  constructor(private readonly termos: TermosService) {}

  /* ---------- área interna ---------- */

  @Get("termos")
  listar() {
    return this.termos.listar();
  }

  @Get("termos/:id")
  detalhe(@Param("id") id: string) {
    return this.termos.detalhe(id);
  }

  @Post("termos/gerar/:responsavelId")
  gerar(
    @Param("responsavelId") responsavelId: string,
    @UsuarioAtual() usuario: ConteudoToken
  ) {
    return this.termos.gerar(responsavelId, usuario.sub);
  }

  @Post("termos/:id/enviar")
  enviar(@Param("id") id: string) {
    return this.termos.enviar(id);
  }

  @Post("termos/:id/cancelar")
  cancelar(@Param("id") id: string) {
    return this.termos.cancelar(id);
  }

  /* ---------- link público, sem login ---------- */

  @Publico()
  @Get("publico/termo/:token")
  ver(@Param("token") token: string) {
    return this.termos.porToken(token);
  }

  @Publico()
  @Post("publico/termo/:token/assinar")
  assinar(
    @Param("token") token: string,
    @Body(new ZodPipe(EsquemaAssinar)) dados: AssinarTermo,
    @Ip() ip: string,
    @Headers("user-agent") navegador: string
  ) {
    return this.termos.assinar(token, dados, { ip, navegador });
  }
}
