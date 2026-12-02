import { eq } from "drizzle-orm";
import { PHOTO_TYPE } from "../lib/photo";
import { db, schema } from "./db";

const { profilePhoto } = schema;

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
