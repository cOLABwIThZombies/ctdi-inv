import { describe, it, expect } from "vitest";
import { formatarTelefone, normalizarTelefone, telefoneValido, usaChip } from "./telefone";

describe("normalizarTelefone", () => {
  it("guarda só os dígitos", () => {
    expect(normalizarTelefone("(11) 98765-4321")).toBe("11987654321");
  });

  it("tira o +55: com e sem código do país é o mesmo chip", () => {
    expect(normalizarTelefone("+55 11 98765-4321")).toBe("11987654321");
    expect(normalizarTelefone("+55 11 3456-7890")).toBe("1134567890");
    expect(normalizarTelefone("0055 11 98765-4321")).toBe("11987654321");
  });

  it("não confunde o DDD 55 com o código do país", () => {
    expect(normalizarTelefone("(55) 99123-4567")).toBe("55991234567");
    expect(normalizarTelefone("+55 (55) 99123-4567")).toBe("55991234567");
  });

  it("tira o zero da operadora antiga", () => {
    expect(normalizarTelefone("011 98765-4321")).toBe("11987654321");
  });

  it("vazio continua vazio", () => {
    expect(normalizarTelefone("   ")).toBe("");
  });
});

describe("telefoneValido", () => {
  it("aceita de 8 a 13 dígitos", () => {
    expect(telefoneValido("98765432")).toBe(true);
    expect(telefoneValido("11987654321")).toBe(true);
    // Número estrangeiro, que fica com o código do país.
    expect(telefoneValido("4915123456789")).toBe(true);
  });

  it("recusa número curto ou longo demais", () => {
    expect(telefoneValido("1234567")).toBe(false);
    expect(telefoneValido("55119876543210")).toBe(false);
  });
});

describe("formatarTelefone", () => {
  it("celular e fixo com DDD", () => {
    expect(formatarTelefone("11987654321")).toBe("(11) 98765-4321");
    expect(formatarTelefone("1134567890")).toBe("(11) 3456-7890");
  });

  it("com código do país, mostra sem o +55", () => {
    expect(formatarTelefone("+55 11 98765-4321")).toBe("(11) 98765-4321");
  });

  it("sem DDD", () => {
    expect(formatarTelefone("987654321")).toBe("98765-4321");
  });

  it("aceita o número já formatado", () => {
    expect(formatarTelefone("(11) 98765-4321")).toBe("(11) 98765-4321");
  });

  it("nulo vira texto vazio", () => {
    expect(formatarTelefone(null)).toBe("");
  });
});

describe("usaChip", () => {
  it("reconhece aparelhos com chip pela categoria", () => {
    expect(usaChip("Celular")).toBe(true);
    expect(usaChip("Aparelho celular")).toBe(true);
    expect(usaChip("Telefonia")).toBe(true);
    expect(usaChip("Smartphones")).toBe(true);
    expect(usaChip("Tablet")).toBe(true);
    expect(usaChip("Modem 4G")).toBe(true);
    expect(usaChip("TELEFONE")).toBe(true);
  });

  it("não confunde com outros equipamentos", () => {
    expect(usaChip("Monitor")).toBe(false);
    expect(usaChip("Fone de ouvido")).toBe(false);
    expect(usaChip("Headphone")).toBe(false);
  });

  it("olha o nome só quando a categoria está vazia", () => {
    expect(usaChip(null, "Celular Samsung A15")).toBe(true);
    expect(usaChip("", "iPhone 13")).toBe(true);
    expect(usaChip("Acessório", "Carregador de celular")).toBe(false);
  });

  it("sem categoria e sem nome não mostra", () => {
    expect(usaChip(null, null)).toBe(false);
    expect(usaChip("", "")).toBe(false);
  });
});
