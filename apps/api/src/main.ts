import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  const porta = process.env.PORT ?? 3000;
  await app.listen(porta);
  console.log("API no ar em http://localhost:" + porta + "/saude");
}

bootstrap();
