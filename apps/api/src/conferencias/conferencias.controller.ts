import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
} from "@nestjs/common";
import {
  AbrirConferencia as EsquemaAbrir,
  BiparConferencia as EsquemaBipar,
  ConfirmacaoEncerramento as EsquemaConfirmacao,
  type ConfirmacaoEncerramento,
  type AbrirConferencia,
  type BiparConferencia,
  type ConteudoToken,
} from "@ctdi/shared";
import { ZodPipe } from "../comum/zod.pipe";
import { UsuarioAtual } from "../auth/decoradores";
import { ConferenciasService } from "./conferencias.service";

@Controller("conferencias")
export class ConferenciasController {
  constructor(private readonly conferencias: ConferenciasService) {}

  // Rotas fixas antes das que têm :id.

  @Get("aberta")
  aberta() {
    return this.conferencias.aberta();
  }

  @Get()
  listar() {
    return this.conferencias.listar();
  }

  @Post()
  abrir(
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaAbrir)) dados: AbrirConferencia
  ) {
    return this.conferencias.abrir(dados, usuario.sub);
  }

  @Get(":id")
  resumo(@Param("id") id: string) {
    return this.conferencias.resumo(id);
  }

  @Get(":id/conferidos")
  conferidos(@Param("id") id: string) {
    return this.conferencias.conferidos(id);
  }

  @Get(":id/faltantes")
  faltantes(@Param("id") id: string) {
    return this.conferencias.faltantes(id);
  }

  @Get(":id/exportar")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="faltantes.csv"')
  exportar(@Param("id") id: string) {
    return this.conferencias.exportarFaltantes(id);
  }

  @Post(":id/bipar")
  bipar(
    @Param("id") id: string,
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaBipar)) dados: BiparConferencia
  ) {
    return this.conferencias.bipar(id, dados.codigo, usuario.sub);
  }

  @Post(":id/fechar")
  fechar(
    @Param("id") id: string,
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaConfirmacao)) confirmacao: ConfirmacaoEncerramento
  ) {
    return this.conferencias.fechar(id, usuario.sub, confirmacao);
  }
}
