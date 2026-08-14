import { Module } from "@nestjs/common";
import { EmailService } from "./email.service";
import { TermosController } from "./termos.controller";
import { TermosService } from "./termos.service";

@Module({
  controllers: [TermosController],
  providers: [TermosService, EmailService],
})
export class TermosModule {}
