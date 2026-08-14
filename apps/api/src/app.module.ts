import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { AtivosModule } from "./ativos/ativos.module";
import { AuthModule } from "./auth/auth.module";
import { AuthGuard } from "./auth/auth.guard";
import { BiometriaModule } from "./biometria/biometria.module";
import { ConferenciasModule } from "./conferencias/conferencias.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ResponsaveisModule } from "./responsaveis/responsaveis.module";
import { TermosModule } from "./termos/termos.module";
import { SyncModule } from "./sync/sync.module";

@Module({
  imports: [PrismaModule, AuthModule, AtivosModule, SyncModule, BiometriaModule, ConferenciasModule, ResponsaveisModule, TermosModule],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
