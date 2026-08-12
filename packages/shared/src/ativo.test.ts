import { describe, it, expect } from "vitest";
import { normalizarCodigo, ehEtiquetaCtdi } from "./ativo";

describe("normalizarCodigo", () => {
  it("completa com zeros à esquerda até 4 dígitos", () => {
    expect(normalizarCodigo("1")).toBe("0001");
    expect(normalizarCodigo("01")).toBe("0001");
    expect(normalizarCodigo("200")).toBe("0200");
    expect(normalizarCodigo("0001")).toBe("0001");
  });

  it("ignora espaço que o leitor às vezes manda junto", () => {
    expect(normalizarCodigo("  0001 ")).toBe("0001");
    expect(normalizarCodigo("00 01")).toBe("0001");
  });

  it("não mexe em número maior que 4 dígitos", () => {
    expect(normalizarCodigo("12345")).toBe("12345");
    expect(normalizarCodigo("7891234567890")).toBe("7891234567890");
  });

  it("padroniza serial alfanumérico em maiúsculas", () => {
    expect(normalizarCodigo("ln-32ab7")).toBe("LN-32AB7");
    expect(normalizarCodigo("abc123")).toBe("ABC123");
  });

  it("é idempotente: normalizar duas vezes dá o mesmo resultado", () => {
    for (const entrada of ["1", "0042", "abc-1", "12345", ""]) {
      const uma = normalizarCodigo(entrada);
      expect(normalizarCodigo(uma)).toBe(uma);
    }
  });

  it("comportamento atual para zero — decidir se é aceitável", () => {
    // O rolo começa em 0001, então "0000" nunca deveria existir.
    expect(normalizarCodigo("0")).toBe("0000");
  });
});

describe("ehEtiquetaCtdi", () => {
  it("aceita exatamente 4 dígitos", () => {
    expect(ehEtiquetaCtdi("0001")).toBe(true);
    expect(ehEtiquetaCtdi("0200")).toBe(true);
  });

  it("recusa o que é serial de fabricante", () => {
    expect(ehEtiquetaCtdi("12345")).toBe(false);
    expect(ehEtiquetaCtdi("LN-32AB7")).toBe(false);
    expect(ehEtiquetaCtdi("001")).toBe(false);
  });
});
