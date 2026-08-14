-- AlterTable
ALTER TABLE "Conferencia" ADD COLUMN     "confirmacao" TEXT,
ADD COLUMN     "fechadaPorId" TEXT;

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "desafioAtual" TEXT;

-- CreateTable
CREATE TABLE "Credencial" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "credencialId" TEXT NOT NULL,
    "chavePublica" TEXT NOT NULL,
    "contador" INTEGER NOT NULL DEFAULT 0,
    "transportes" TEXT,
    "apelido" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimoUso" TIMESTAMP(3),

    CONSTRAINT "Credencial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Credencial_credencialId_key" ON "Credencial"("credencialId");

-- CreateIndex
CREATE INDEX "Credencial_usuarioId_idx" ON "Credencial"("usuarioId");

-- AddForeignKey
ALTER TABLE "Credencial" ADD CONSTRAINT "Credencial_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conferencia" ADD CONSTRAINT "Conferencia_fechadaPorId_fkey" FOREIGN KEY ("fechadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
