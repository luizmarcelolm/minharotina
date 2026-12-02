"use server";

import { revalidatePath } from "next/cache";
import { clientErrorSchema, idSchema } from "../../lib/schemas";
import { logError, setErrorResolved } from "../errors";
import { getCurrentUser, requireActor } from "../session";
import { setAdminBlocked } from "../system";

export async function setBlockedAction(formData: FormData): Promise<void> {
  const actor = await requireActor(["superadmin"]);
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return;
  await setAdminBlocked(actor, id.data, formData.get("blocked") === "1");
  revalidatePath("/sistema");
}

export async function setResolvedAction(formData: FormData): Promise<void> {
  await requireActor(["superadmin"]);
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return;
  await setErrorResolved(id.data, formData.get("resolved") === "1");
  revalidatePath("/sistema");
}

/** Erro de tela. Só aceita quem está logado; mensagem e stack são limpos antes de gravar. */
export async function reportClientErrorAction(input: unknown): Promise<void> {
  const parsed = clientErrorSchema.safeParse(input);
  if (!parsed.success || !(await getCurrentUser())) return;
  await logError({ source: "client", ...parsed.data });
}
