import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  AtualizarAtivo as EsquemaAtualizar,
  CriarFaixa as EsquemaCriarFaixa,
  EdicaoEmLote as EsquemaLote,
  FiltroAtivos as EsquemaFiltro,
  VincularSerial as EsquemaVincular,
  type AtualizarAtivo,
  type ConteudoToken,
  type CriarFaixa,
  type EdicaoEmLote,
  type FiltroAtivos,
  type VincularSerial,
} from "@ctdi/shared";
import { ZodPipe } from "../comum/zod.pipe";
import { ExigePapel, UsuarioAtual } from "../auth/decoradores";
import { AtivosService } from "./ativos.service";

@Controller("ativos")
export class AtivosController {
  constructor(private readonly ativos: AtivosService) {}

  // ATENÇÃO À ORDEM: rotas fixas precisam vir antes de :codigo,
  // senão o Nest interpreta "exportar" como se fosse um código.

  @Get("opcoes")
  opcoes() {
    return this.ativos.opcoes();
  }

  /** Planilha com tudo que os filtros selecionam, não só a página aberta. */
  @Get("exportar")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="ativos-ctdi.csv"')
  exportar(@Query(new ZodPipe(EsquemaFiltro)) filtro: FiltroAtivos) {
    return this.ativos.exportarCsv(filtro);
  }

  @Get()
  listar(@Query(new ZodPipe(EsquemaFiltro)) filtro: FiltroAtivos) {
    return this.ativos.listar(filtro);
  }

  @Post("lote")
  editarEmLote(
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaLote)) dados: EdicaoEmLote
  ) {
    return this.ativos.editarEmLote(dados, usuario.sub);
  }

  @ExigePapel("ADMIN")
  @Post("faixa")
  criarFaixa(
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaCriarFaixa)) dados: CriarFaixa
  ) {
    return this.ativos.criarFaixa(dados, usuario.sub);
  }

  @Get(":codigo")
  porEtiqueta(@Param("codigo") codigo: string) {
    return this.ativos.porEtiqueta(codigo);
  }

  @Get(":codigo/historico")
  historico(@Param("codigo") codigo: string) {
    return this.ativos.historico(codigo);
  }

  @Patch(":codigo")
  atualizar(
    @Param("codigo") codigo: string,
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaAtualizar)) dados: AtualizarAtivo
  ) {
    return this.ativos.atualizar(codigo, dados, usuario.sub);
  }

  @Post(":codigo/vincular")
  vincular(
    @Param("codigo") codigo: string,
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaVincular)) dados: VincularSerial
  ) {
    return this.ativos.vincular(codigo, dados.serial, usuario.sub);
  }

  @Delete(":codigo/vincular")
  desvincular(
    @Param("codigo") codigo: string,
    @UsuarioAtual() usuario: ConteudoToken
  ) {
    return this.ativos.desvincular(codigo, usuario.sub);
  }
}
