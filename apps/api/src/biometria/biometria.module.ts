import { Module } from "@nestjs/common";
import { BiometriaController } from "./biometria.controller";
import { BiometriaService } from "./biometria.service";

@Module({
  controllers: [BiometriaController],
  providers: [BiometriaService],
  exports: [BiometriaService],
})
export class BiometriaModule {}
