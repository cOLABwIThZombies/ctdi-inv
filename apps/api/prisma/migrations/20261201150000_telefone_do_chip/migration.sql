-- AlterTable
ALTER TABLE "Ativo" ADD COLUMN     "telefone" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Ativo_telefone_key" ON "Ativo"("telefone");
