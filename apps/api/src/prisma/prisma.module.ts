import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

/**
 * Global para existir uma conexão só com o banco em toda a aplicação.
 * Sem isso, cada módulo que importasse o PrismaService abriria seu
 * próprio pool de conexões — e o Neon tem limite.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
