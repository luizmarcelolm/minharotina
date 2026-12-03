"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { idSchema } from "../../lib/schemas";
import { setAdminAccess } from "../access";
import { ForbiddenError, requireActor } from "../session";

export type AccessFormState = { error?: string; saved?: boolean };

/** O admin que abriu a família escolhe quais filhos outro admin da família vê. */
export async function setAdminAccessAction(adminId: unknown, childIds: unknown): Promise<AccessFormState> {
  const parsed = z.object({ adminId: idSchema, childIds: z.array(idSchema).max(200) }).safeParse({ adminId, childIds });
  if (!parsed.success) return { error: "Dados inválidos." };
  try {
    const actor = await requireActor(["admin"]);
    if (!(await setAdminAccess(actor, parsed.data.adminId, parsed.data.childIds))) return { error: "Sem permissão." };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: "Sem permissão." };
    throw error;
  }
  revalidatePath("/perfil");
  return { saved: true };
}
