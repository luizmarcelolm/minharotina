import { describe, expect, it } from "vitest";
import {
  INVITE_TTL_MS,
  hashToken,
  inviteExpiry,
  inviteState,
  isValidTokenFormat,
  newToken,
  whatsappLink,
} from "./invite";

const now = new Date("2026-03-10T12:00:00Z");
const future = new Date(now.getTime() + 1000);
const past = new Date(now.getTime() - 1000);

describe("estado do convite", () => {
  it("convite novo é válido", () => {
    expect(inviteState({ expiresAt: future, usedAt: null, revokedAt: null }, now)).toBe("valid");
  });
  it("convite expirado é recusado", () => {
    expect(inviteState({ expiresAt: past, usedAt: null, revokedAt: null }, now)).toBe("expired");
    expect(inviteState({ expiresAt: now, usedAt: null, revokedAt: null }, now)).toBe("expired");
  });
  it("convite usado é recusado", () => {
    expect(inviteState({ expiresAt: future, usedAt: past, revokedAt: null }, now)).toBe("used");
  });
  it("convite cancelado é recusado", () => {
    expect(inviteState({ expiresAt: future, usedAt: null, revokedAt: past }, now)).toBe("revoked");
  });
});

describe("token", () => {
  it("tem 256 bits em base64url e é único", () => {
    const a = newToken();
    expect(a).toHaveLength(43);
    expect(isValidTokenFormat(a)).toBe(true);
    expect(newToken()).not.toBe(a);
  });
  it("formato inválido é recusado", () => {
    expect(isValidTokenFormat("curto")).toBe(false);
    expect(isValidTokenFormat("x".repeat(43) + "!")).toBe(false);
    expect(isValidTokenFormat("a b".padEnd(43, "c"))).toBe(false);
  });
  it("guarda só o hash SHA-256, sem revelar o token", () => {
    const t = newToken();
    const h = hashToken(t);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain(t);
    expect(hashToken(t)).toBe(h);
  });
});

describe("prazo e WhatsApp", () => {
  it("expira em 24 horas", () => {
    expect(inviteExpiry(now).getTime() - now.getTime()).toBe(INVITE_TTL_MS);
    expect(INVITE_TTL_MS).toBe(86_400_000);
  });
  it("link do WhatsApp leva a URL do convite", () => {
    const link = whatsappLink("https://x.app/convite/abc");
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(link)).toContain("https://x.app/convite/abc");
  });
});
