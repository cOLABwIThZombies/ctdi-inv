import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BiometriaModule } from "../biometria/biometria.module";
import { ConferenciasController } from "./conferencias.controller";
import { ConferenciasService } from "./conferencias.service";

@Module({
  imports: [AuthModule, BiometriaModule],
  controllers: [ConferenciasController],
  providers: [ConferenciasService],
})
export class ConferenciasModule {}
