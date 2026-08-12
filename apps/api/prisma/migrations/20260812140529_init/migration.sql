-- CreateEnum
CREATE TYPE "Papel" AS ENUM ('OPERADOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "StatusAtivo" AS ENUM ('EM_ESTOQUE', 'EM_USO', 'MANUTENCAO', 'EMPRESTADO', 'BAIXADO');

-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('CADASTRO', 'EDICAO', 'VINCULO', 'DESVINCULO', 'MUDANCA_STATUS', 'MUDANCA_LOCAL', 'CONFERENCIA');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" "Papel" NOT NULL DEFAULT 'OPERADOR',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ativo" (
    "codigo" TEXT NOT NULL,
    "serial" TEXT,
    "nome" TEXT NOT NULL DEFAULT '',
    "categoria" TEXT,
    "local" TEXT,
    "status" "StatusAtivo" NOT NULL DEFAULT 'EM_ESTOQUE',
    "responsavel" TEXT,
    "obs" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ativo_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "Evento" (
    "id" TEXT NOT NULL,
    "clienteEventoId" TEXT NOT NULL,
    "ativoCodigo" TEXT NOT NULL,
    "tipo" "TipoEvento" NOT NULL,
    "campo" TEXT,
    "de" TEXT,
    "para" TEXT,
    "usuarioId" TEXT NOT NULL,
    "ocorridoEm" TIMESTAMP(3) NOT NULL,
    "registradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conferencia" (
    "id" TEXT NOT NULL,
    "nome" TEXT,
    "abertaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechadaEm" TIMESTAMP(3),
    "abertaPorId" TEXT NOT NULL,

    CONSTRAINT "Conferencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConferenciaItem" (
    "id" TEXT NOT NULL,
    "conferenciaId" TEXT NOT NULL,
    "ativoCodigo" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "vistoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConferenciaItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Ativo_serial_key" ON "Ativo"("serial");

-- CreateIndex
CREATE INDEX "Ativo_status_idx" ON "Ativo"("status");

-- CreateIndex
CREATE INDEX "Ativo_local_idx" ON "Ativo"("local");

-- CreateIndex
CREATE INDEX "Ativo_categoria_idx" ON "Ativo"("categoria");

-- CreateIndex
CREATE UNIQUE INDEX "Evento_clienteEventoId_key" ON "Evento"("clienteEventoId");

-- CreateIndex
CREATE INDEX "Evento_ativoCodigo_ocorridoEm_idx" ON "Evento"("ativoCodigo", "ocorridoEm" DESC);

-- CreateIndex
CREATE INDEX "Evento_registradoEm_idx" ON "Evento"("registradoEm");

-- CreateIndex
CREATE INDEX "Conferencia_fechadaEm_idx" ON "Conferencia"("fechadaEm");

-- CreateIndex
CREATE UNIQUE INDEX "ConferenciaItem_conferenciaId_ativoCodigo_key" ON "ConferenciaItem"("conferenciaId", "ativoCodigo");

-- AddForeignKey
ALTER TABLE "Evento" ADD CONSTRAINT "Evento_ativoCodigo_fkey" FOREIGN KEY ("ativoCodigo") REFERENCES "Ativo"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evento" ADD CONSTRAINT "Evento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conferencia" ADD CONSTRAINT "Conferencia_abertaPorId_fkey" FOREIGN KEY ("abertaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenciaItem" ADD CONSTRAINT "ConferenciaItem_conferenciaId_fkey" FOREIGN KEY ("conferenciaId") REFERENCES "Conferencia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenciaItem" ADD CONSTRAINT "ConferenciaItem_ativoCodigo_fkey" FOREIGN KEY ("ativoCodigo") REFERENCES "Ativo"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenciaItem" ADD CONSTRAINT "ConferenciaItem_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
