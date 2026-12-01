/* =========================================================
   Rótulos legíveis dos enums.
   Sem zod: o painel importa isto pela entrada "@ctdi/shared/web".
   As importações abaixo são só de tipo e somem no build.
   ========================================================= */

import type { StatusAtivo } from "./ativo";
import type { Papel } from "./auth";

export const ROTULO_STATUS: Record<StatusAtivo, string> = {
  EM_ESTOQUE: "Em estoque",
  EM_USO: "Em uso",
  MANUTENCAO: "Manutenção",
  EMPRESTADO: "Emprestado",
  BAIXADO: "Baixado",
};

export const ROTULO_PAPEL: Record<Papel, string> = {
  OPERADOR: "Operador",
  ADMIN: "Administrador",
};

export const ROTULO_STATUS_TERMO: Record<string, string> = {
  PENDENTE: "Aguardando assinatura",
  ASSINADO: "Assinado",
  CANCELADO: "Cancelado",
};
