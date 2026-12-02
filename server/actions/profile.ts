"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { checkPhoto } from "../../lib/photo";
import { nameSchema } from "../../lib/schemas";
import { db, schema } from "../db";
import { saveOwnPhoto } from "../photo";
import { requireActor } from "../session";

export type ProfileFormState = { error?: string; saved?: boolean };

export async function updateNameAction(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const actor = await requireActor();
  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Nome inválido." };
  await db.update(schema.user).set({ name: parsed.data }).where(eq(schema.user.id, actor.id));
  revalidatePath("/", "layout");
  return { saved: true };
}

export async function uploadPhotoAction(formData: FormData): Promise<ProfileFormState> {
  const actor = await requireActor();
  const file = formData.get("photo");
  if (!(file instanceof File)) return { error: "Escolha uma imagem." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkPhoto(bytes);
  if (!check.ok) return { error: check.error };
  await saveOwnPhoto(actor.id, Buffer.from(bytes));
  revalidatePath("/", "layout");
  return { saved: true };
}
