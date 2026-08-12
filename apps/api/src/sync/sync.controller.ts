import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import {
  DesdeQuando as EsquemaDesde,
  LoteSincronizacao as EsquemaLote,
  type ConteudoToken,
  type DesdeQuando,
  type LoteSincronizacao,
} from "@ctdi/shared";
import { ZodPipe } from "../comum/zod.pipe";
import { UsuarioAtual } from "../auth/decoradores";
import { SyncService } from "./sync.service";

@Controller("sync")
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  /** Envia a fila acumulada no aparelho. */
  @Post("eventos")
  enviar(
    @UsuarioAtual() usuario: ConteudoToken,
    @Body(new ZodPipe(EsquemaLote)) lote: LoteSincronizacao
  ) {
    return this.sync.receber(lote, usuario.sub);
  }

  /** Baixa o que mudou desde a última sincronização. */
  @Get("ativos")
  puxar(@Query(new ZodPipe(EsquemaDesde)) q: DesdeQuando) {
    return this.sync.puxar(q.desde);
  }
}
