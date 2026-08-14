import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import {
  AtribuirResponsavel as EsquemaAtribuir,
  AtualizarResponsavel as EsquemaAtualizar,
  CriarResponsavel as EsquemaCriar,
  type AtribuirResponsavel,
  type AtualizarResponsavel,
  type ConteudoToken,
  type CriarResponsavel,
} from "@ctdi/shared";
import { ZodPipe } from "../comum/zod.pipe";
import { UsuarioAtual } from "../auth/decoradores";
import { ResponsaveisService } from "./responsaveis.service";

@Controller("responsaveis")
export class ResponsaveisController {
  constructor(private readonly responsaveis: ResponsaveisService) {}

  @Get()
  listar() {
    return this.responsaveis.listar();
  }

  @Post()
  criar(@Body(new ZodPipe(EsquemaCriar)) dados: CriarResponsavel) {
    return this.responsaveis.criar(dados);
  }

  @Post("importar")
  importar() {
    return this.responsaveis.importarDosAtivos();
  }

  @Get(":id/equipamentos")
  equipamentos(@Param("id") id: string) {
    return this.responsaveis.equipamentos(id);
  }

  @Patch(":id")
  atualizar(
    @Param("id") id: string,
    @Body(new ZodPipe(EsquemaAtualizar)) dados: AtualizarResponsavel
  ) {
    return this.responsaveis.atualizar(id, dados);
  }

  @Post("/atribuir/:codigo")
  atribuir(
    @Param("codigo") codigo: string,
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaAtribuir)) dados: AtribuirResponsavel
  ) {
    return this.responsaveis.atribuir(codigo, dados.responsavelId, usuario.sub);
  }
}
