import "reflect-metadata";
import compression from "compression";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

/**
 * Falha cedo e alto.
 *
 * Sem JWT_SECRET, a aplicação subiria e só quebraria no primeiro login,
 * com uma mensagem que não aponta para a causa. Melhor não subir.
 */
function conferirAmbiente() {
  const obrigatorias = ["DATABASE_URL", "JWT_SECRET"];
  const faltando = obrigatorias.filter((v) => !process.env[v]);

  if (faltando.length) {
    console.error(
      "\nFalta configurar: " + faltando.join(", ") + "\n" +
        "Em desenvolvimento, o arquivo é apps/api/.env\n" +
        "Em produção, são as variáveis de ambiente do servidor.\n"
    );
    process.exit(1);
  }

  if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET!.length < 32) {
    console.error("\nJWT_SECRET curto demais para produção.\n");
    process.exit(1);
  }
}

async function bootstrap() {
  conferirAmbiente();

  const app = await NestFactory.create(AppModule);

  /**
   * Gzip nas respostas. JSON de lista e planilha CSV encolhem de cinco a
   * dez vezes, e quem mais sente é o celular no 4G do galpão, que puxa a
   * lista de faltantes a cada poucos segundos durante a conferência.
   */
  app.use(compression());

  /**
   * Em desenvolvimento o navegador fala com o Vite, que repassa: não há
   * origem cruzada. Em produção o painel mora em outro endereço, então
   * a origem precisa ser declarada — e só ela.
   */
  const origens = (process.env.ORIGENS_PERMITIDAS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors(
    origens.length ? { origin: origens, credentials: false } : {}
  );

  const porta = process.env.PORT ?? 3000;
  await app.listen(porta, "0.0.0.0");
  console.log("API no ar na porta " + porta);
}

bootstrap();
