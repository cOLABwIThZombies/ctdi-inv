import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.usuario.upsert({
    where: { email: "admin@ctdi.local" },
    update: {},
    create: {
      nome: "Administrador",
      email: "admin@ctdi.local",
      senhaHash: await hash("trocar123", 10),
      papel: "ADMIN",
    },
  });

  // Etiquetas 0001 a 0200, que é o rolo que já está impresso.
  const ativos = Array.from({ length: 200 }, (_, i) => ({
    codigo: String(i + 1).padStart(4, "0"),
    nome: "",
    status: "EM_ESTOQUE" as const,
  }));

  const { count } = await prisma.ativo.createMany({
    data: ativos,
    skipDuplicates: true, // rodar de novo não quebra nem duplica
  });

  console.log("Admin: " + admin.email + " | ativos novos: " + count);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
