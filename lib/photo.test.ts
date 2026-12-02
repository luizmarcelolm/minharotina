import { describe, expect, it } from "vitest";
import { MAX_PHOTO_BYTES, checkPhoto, fitWithin, initialOf, isJpeg } from "./photo";

describe("redução da foto", () => {
  it("lado maior fica em 512 mantendo a proporção", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 512, height: 384 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 384, height: 512 });
  });
  it("imagem pequena não é ampliada", () => {
    expect(fitWithin(300, 200)).toEqual({ width: 300, height: 200 });
    expect(fitWithin(512, 512)).toEqual({ width: 512, height: 512 });
  });
  it("nunca devolve lado zero", () => {
    expect(fitWithin(10000, 1).height).toBe(1);
  });
});

describe("validação no servidor", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  it("aceita JPEG pequeno", () => {
    expect(isJpeg(jpeg)).toBe(true);
    expect(checkPhoto(jpeg)).toEqual({ ok: true });
  });
  it("recusa arquivo que não é JPEG", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]);
    expect(checkPhoto(png).ok).toBe(false);
  });
  it("recusa vazio e grande demais", () => {
    expect(checkPhoto(new Uint8Array()).ok).toBe(false);
    const big = new Uint8Array(MAX_PHOTO_BYTES + 1);
    big.set(jpeg);
    expect(checkPhoto(big).ok).toBe(false);
  });
});

describe("inicial do nome", () => {
  it("usa a primeira letra em maiúscula", () => {
    expect(initialOf("  ana")).toBe("A");
    expect(initialOf("érica")).toBe("É");
  });
  it("nome vazio vira ponto de interrogação", () => {
    expect(initialOf("   ")).toBe("?");
  });
});
