"use server";

import { revalidatePath } from "next/cache";
import { idSchema } from "../../lib/schemas";
import { ForbiddenError, requireActor } from "../session";
import { deleteUser } from "../users";

export type DeleteUserState = { error?: string; deleted?: boolean };

export async function deleteUserAction(_prev: DeleteUserState, formData: FormData): Promise<DeleteUserState> {
  const id = idSchema.safeParse(formData.get("userId"));
  if (!id.success) return { error: "Usuário inválido." };
  try {
    const actor = await requireActor(["admin", "superadmin"]);
    if (!(await deleteUser(actor, id.data))) return { error: "Sem permissão." };
    revalidatePath("/perfil");
    revalidatePath("/hoje");
    revalidatePath("/tarefas");
    return { deleted: true };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: "Sem permissão." };
    throw error;
  }
}
