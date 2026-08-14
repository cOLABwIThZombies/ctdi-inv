-- CreateEnum
CREATE TYPE "StatusTermo" AS ENUM ('PENDENTE', 'ASSINADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "Termo" (
    "id" TEXT NOT NULL,
    "responsavelId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "itens" JSONB NOT NULL,
    "status" "StatusTermo" NOT NULL DEFAULT 'PENDENTE',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criadoPorId" TEXT NOT NULL,
    "enviadoEm" TIMESTAMP(3),
    "abertoEm" TIMESTAMP(3),
    "assinadoEm" TIMESTAMP(3),
    "assinatura" TEXT,
    "assinanteNome" TEXT,
    "enderecoIp" TEXT,
    "navegador" TEXT,

    CONSTRAINT "Termo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Termo_token_key" ON "Termo"("token");

-- CreateIndex
CREATE INDEX "Termo_responsavelId_idx" ON "Termo"("responsavelId");

-- CreateIndex
CREATE INDEX "Termo_status_idx" ON "Termo"("status");

-- AddForeignKey
ALTER TABLE "Termo" ADD CONSTRAINT "Termo_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Responsavel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Termo" ADD CONSTRAINT "Termo_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
