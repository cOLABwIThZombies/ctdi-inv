import { Controller, Get } from "@nestjs/common";
import { normalizarCodigo } from "@ctdi/shared";
import { PrismaService } from "./prisma/prisma.service";
import { Publico } from "./auth/decoradores";

@Controller()
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Prova de vida, pública de propósito: serve para monitoramento
   * externo saber se a API está no ar sem precisar de credencial.
   */
  @Publico()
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
