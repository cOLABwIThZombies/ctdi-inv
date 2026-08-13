import { Module } from "@nestjs/common";
import { ConferenciasController } from "./conferencias.controller";
import { ConferenciasService } from "./conferencias.service";

@Module({
  controllers: [ConferenciasController],
  providers: [ConferenciasService],
})
export class ConferenciasModule {}
