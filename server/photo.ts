import { and, eq } from "drizzle-orm";
import { PHOTO_TYPE } from "../lib/photo";
import { db, schema } from "./db";

const { profilePhoto, user } = schema;

/** A foto de quem pediu. Não existe leitura da foto de outra pessoa. */
export async function getOwnPhoto(userId: string) {
  const [row] = await db
    .select({ bytes: profilePhoto.bytes, contentType: profilePhoto.contentType })
    .from(profilePhoto)
    .where(eq(profilePhoto.userId, userId))
    .limit(1);
  return row ?? null;
}

/** Versão da foto (para o navegador recarregar ao trocar). Null se não houver. */
export async function getPhotoVersion(userId: string): Promise<number | null> {
  const [row] = await db
    .select({ updatedAt: profilePhoto.updatedAt })
    .from(profilePhoto)
    .where(eq(profilePhoto.userId, userId))
    .limit(1);
  return row ? row.updatedAt.getTime() : null;
}

/** Uma foto por pessoa: a nova substitui a anterior. */
export async function saveOwnPhoto(userId: string, bytes: Buffer) {
  const now = new Date();
  await db
    .insert(profilePhoto)
    .values({ userId, contentType: PHOTO_TYPE, bytes, updatedAt: now })
    .onConflictDoUpdate({
      target: profilePhoto.userId,
      set: { contentType: PHOTO_TYPE, bytes, updatedAt: now },
    });
}

/**
 * Foto de um filho que aparece na lista de conquistas: só filho com conta, ativo, e que o admin deixou
 * na lista. Qualquer outra pessoa (admin, filho tirado da lista, inexistente) dá null.
 */
export async function getParticipantPhoto(userId: string) {
  const [row] = await db
    .select({ bytes: profilePhoto.bytes, contentType: profilePhoto.contentType })
    .from(profilePhoto)
    .innerJoin(user, eq(user.id, profilePhoto.userId))
    .where(
      and(
        eq(profilePhoto.userId, userId),
        eq(user.role, "user"),
        eq(user.pending, false),
        eq(user.status, "active"),
        eq(user.rankingVisible, true),
      ),
    )
    .limit(1);
  return row ?? null;
}
