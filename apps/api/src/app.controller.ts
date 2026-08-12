import { Controller, Get } from "@nestjs/common";
import { normalizarCodigo } from "@ctdi/shared";
import { PrismaService } from "./prisma/prisma.service";

@Controller()
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Prova de vida. Se este endpoint responde com ativos: 200,
   * então banco, Prisma e pacote compartilhado estão todos de pé.
   */
  @Get("saude")
  async saude() {
    const ativos = await this.prisma.ativo.count();
    return {
      ok: true,
      ativos,
      exemploNormalizacao: normalizarCodigo("1"),
    };
  }
}
