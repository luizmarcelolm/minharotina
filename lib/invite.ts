import { createHash, randomBytes } from "node:crypto";

export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
export const INVALID_INVITE_MESSAGE = "Convite inválido ou expirado. Peça um novo.";

export type InviteState = "valid" | "expired" | "used" | "revoked";

type InviteDates = { expiresAt: Date; usedAt: Date | null; revokedAt: Date | null };

/** 256 bits em base64url (43 caracteres). */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isValidTokenFormat(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function inviteExpiry(now: Date): Date {
  return new Date(now.getTime() + INVITE_TTL_MS);
}

export function inviteState(invite: InviteDates, now: Date): InviteState {
  if (invite.revokedAt) return "revoked";
  if (invite.usedAt) return "used";
  if (invite.expiresAt.getTime() <= now.getTime()) return "expired";
  return "valid";
}

export function whatsappLink(url: string): string {
  const text = `Você foi convidado para o Minha Rotina. Crie sua conta em até 24 horas: ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
