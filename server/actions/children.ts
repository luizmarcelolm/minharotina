"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { idSchema, nameSchema } from "../../lib/schemas";
import { createChild, duplicateChild } from "../children";
import { ForbiddenError, requireActor } from "../session";

export type ChildFormState = { error?: string };

const DENIED = "Sem permissão.";

/** Cria o filho (só o nome). Ele já pode receber tarefas, antes de ter conta. */
export async function createChildAction(_prev: ChildFormState, formData: FormData): Promise<ChildFormState> {
  const name = nameSchema.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0]?.message ?? "Nome inválido." };
  let id: string | null;
  try {
    const actor = await requireActor(["admin", "superadmin"]);
    id = await createChild(actor, name.data, formData.get("ranking") === "on");
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: DENIED };
    throw error;
  }
  if (!id) return { error: DENIED };
  revalidatePath("/tarefas");
  redirect(`/tarefas?filho=${id}`);
}

/** Duplica o filho com todas as tarefas, para outro nome. */
export async function duplicateChildAction(_prev: ChildFormState, formData: FormData): Promise<ChildFormState> {
  const name = nameSchema.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0]?.message ?? "Nome inválido." };
  const source = idSchema.safeParse(formData.get("sourceId"));
  if (!source.success) return { error: "Filho inválido." };
  let id: string | null;
  try {
    const actor = await requireActor(["admin", "superadmin"]);
    id = await duplicateChild(actor, source.data, name.data);
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: DENIED };
    throw error;
  }
  if (!id) return { error: DENIED };
  revalidatePath("/tarefas");
  redirect(`/tarefas?filho=${id}`);
}
