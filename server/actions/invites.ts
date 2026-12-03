"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { whatsappLink } from "../../lib/invite";
import { idSchema } from "../../lib/schemas";
import { createInvite, revokeInvite } from "../invites";
import { appOrigin } from "../origin";
import { ForbiddenError, requireActor } from "../session";

export type InviteFormState = { link?: string; whatsapp?: string; error?: string };

export async function createInviteAction(
  role: unknown,
  childId?: unknown,
  rankingVisible?: unknown,
  accessChildIds?: unknown,
): Promise<InviteFormState> {
  const parsed = z.enum(["admin", "user"]).safeParse(role);
  if (!parsed.success) return { error: "Convite inválido." };
  const child = z.string().min(1).max(128).optional().safeParse(childId ?? undefined);
  if (!child.success) return { error: "Convite inválido." };
  if (parsed.data === "user" && !child.data) return { error: "Escolha para qual filho é o link." };
  try {
    const actor = await requireActor(["superadmin", "admin"]);
    const ranking = z.boolean().optional().safeParse(rankingVisible ?? undefined);
    if (!ranking.success) return { error: "Convite inválido." };
    const access = z.array(idSchema).max(200).optional().safeParse(accessChildIds ?? undefined);
    if (!access.success) return { error: "Convite inválido." };
    const created = await createInvite(actor, parsed.data, child.data, ranking.data, access.data);
    if (!created) return { error: "Sem permissão." };
    const link = `${await appOrigin()}/convite/${created.token}`;
    revalidatePath("/perfil");
    revalidatePath("/sistema");
    return { link, whatsapp: whatsappLink(link) };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: "Sem permissão." };
    throw error;
  }
}

export async function revokeInviteAction(formData: FormData): Promise<void> {
  const actor = await requireActor(["superadmin", "admin"]);
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return;
  await revokeInvite(actor.id, id.data);
  revalidatePath("/perfil");
  revalidatePath("/sistema");
}
