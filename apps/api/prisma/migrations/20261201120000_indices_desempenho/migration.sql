-- CreateIndex
CREATE INDEX "Ativo_responsavelId_idx" ON "Ativo"("responsavelId");

-- CreateIndex
CREATE INDEX "ConferenciaItem_conferenciaId_vistoEm_idx" ON "ConferenciaItem"("conferenciaId", "vistoEm" DESC);
