"use server";

import { revalidatePath } from "next/cache";
import { idSchema, taskSchema } from "../../lib/schemas";
import { ForbiddenError, requireActor } from "../session";
import { createTask, setTaskActive, updateTask } from "../tasks";

export type TaskFormValues = { name: string; description: string; days: number[] };
export type TaskFormState = { error?: string; saved?: boolean; values?: TaskFormValues };

const DENIED = "Sem permissão.";

/** O que a pessoa digitou, para o formulário não perder tudo quando há erro. */
function typedValues(formData: FormData): TaskFormValues {
  return {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    days: formData
      .getAll("days")
      .map(Number)
      .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
  };
}

function readTask(formData: FormData) {
  return taskSchema.safeParse({
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
    days: formData.getAll("days"),
  });
}

/** Cria (com childId) ou edita (com taskId). Salvar já vale. */
export async function saveTaskAction(_prev: TaskFormState, formData: FormData): Promise<TaskFormState> {
  try {
    const actor = await requireActor(["admin", "superadmin"]);
    const parsed = readTask(formData);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Dados inválidos.", values: typedValues(formData) };
    }

    const taskId = formData.get("taskId");
    const childId = formData.get("childId");
    let ok = false;
    if (typeof taskId === "string" && taskId) {
      ok = await updateTask(actor, idSchema.parse(taskId), parsed.data);
    } else if (typeof childId === "string" && childId) {
      ok = await createTask(actor, idSchema.parse(childId), parsed.data);
    }
    if (!ok) return { error: DENIED, values: typedValues(formData) };
    revalidatePath("/tarefas");
    return { saved: true };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: DENIED };
    throw error;
  }
}

export async function setTaskActiveAction(formData: FormData): Promise<void> {
  const actor = await requireActor(["admin", "superadmin"]);
  const id = idSchema.safeParse(formData.get("taskId"));
  if (!id.success) return;
  await setTaskActive(actor, id.data, formData.get("active") === "1");
  revalidatePath("/tarefas");
}
