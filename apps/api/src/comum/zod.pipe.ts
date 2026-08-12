import { BadRequestException, PipeTransform } from "@nestjs/common";
import type { ZodSchema } from "zod";

/**
 * Valida o corpo da requisição usando o MESMO schema que o front usa.
 * É isso que garante que a regra de e-mail ou de senha não exista em
 * dois lugares com redações diferentes.
 */
export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(valor: unknown) {
    const r = this.schema.safeParse(valor);
    if (r.success) return r.data;

    throw new BadRequestException({
      mensagem: "Dados inválidos",
      erros: r.error.issues.map((i) => ({
        campo: i.path.join(".") || "(corpo)",
        erro: i.message,
      })),
    });
  }
}
