import { describe, it, expect } from "vitest";
import { lerEtiquetaProduto } from "./etiqueta-produto";

/** Serial real, lido da etiqueta de um monitor Samsung S22A300B. */
const SAMSUNG = "0216HQAB900169N";

describe("lerEtiquetaProduto", () => {
  it("reconhece o padrÃ£o Samsung de 15 caracteres", () => {
    const r = lerEtiquetaProduto(SAMSUNG);
    expect(r.tipo).toBe("serial");
    expect(r.valor).toBe(SAMSUNG);
    expect(r.reconhecido).toBe("Samsung");
    expect(r.aviso).toBeUndefined();
  });

  it("reconhece o mesmo serial digitado em minÃºsculas", () => {
    expect(lerEtiquetaProduto(SAMSUNG.toLowerCase()).valor).toBe(SAMSUNG);
  });

  it("reconhece mesmo se a etiqueta trouxer o prefixo no cÃ³digo", () => {
    const r = lerEtiquetaProduto("S/N: " + SAMSUNG);
    expect(r.tipo).toBe("serial");
    expect(r.valor).toBe(SAMSUNG);
    expect(r.reconhecido).toBe("Samsung");
  });

  it("nÃ£o confunde o model code com o serial", () => {
    // LS22A300BSLZD tem 13 caracteres: fora do padrÃ£o de 15.
    const r = lerEtiquetaProduto("LS22A300BSLZD");
    expect(r.reconhecido).toBeUndefined();
    expect(r.tipo).toBe("desconhecido");
  });

  it("tira o prefixo de nÃºmero de sÃ©rie", () => {
    expect(lerEtiquetaProduto("S/N: ln32ab7").valor).toBe("LN32AB7");
    expect(lerEtiquetaProduto("SN-XYZ998").valor).toBe("XYZ998");
  });

  it("avisa quando o cÃ³digo Ã© part number", () => {
    const r = lerEtiquetaProduto("P/N 9J2-004");
    expect(r.tipo).toBe("part");
    expect(r.aviso).toContain("part number");
  });

  it("reconhece endereÃ§o MAC com separador", () => {
    expect(lerEtiquetaProduto("00:1A:2B:3C:4D:5E").tipo).toBe("mac");
  });

  it("nÃ£o acusa MAC em serial sÃ³ de dÃ­gitos", () => {
    expect(lerEtiquetaProduto("123456789012").tipo).toBe("desconhecido");
    expect(lerEtiquetaProduto("123456789012").aviso).toBeUndefined();
  });

  it("avisa que EAN-13 identifica o modelo, nÃ£o a unidade", () => {
    const r = lerEtiquetaProduto("7896886435714");
    expect(r.tipo).toBe("gtin");
    expect(r.aviso).toContain("mesmo nÃºmero");
  });

  it("avisa tambÃ©m para EAN-8", () => {
    expect(lerEtiquetaProduto("96385074").tipo).toBe("gtin");
  });

  it("extrai o serial de um cÃ³digo GS1", () => {
    const r = lerEtiquetaProduto("01079567890123452\u001d21SN9988776");
    expect(r.tipo).toBe("serial");
    expect(r.valor).toBe("SN9988776");
  });

  it("avisa quando leram a etiqueta CTDI por engano", () => {
    expect(lerEtiquetaProduto("0042").aviso).toContain("CTDI");
  });

  it("deixa passar um serial comum sem prefixo", () => {
    const r = lerEtiquetaProduto("cnu1234xyz");
    expect(r.valor).toBe("CNU1234XYZ");
    expect(r.aviso).toBeUndefined();
  });
});
