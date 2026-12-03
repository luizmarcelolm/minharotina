"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dateInSaoPaulo } from "../../lib/week";
import type { Awards } from "../achievements";
import { setCheck } from "../day";
import { ForbiddenError, requireActor } from "../session";

export type SetCheckState = { error?: string; allDone?: boolean; awards?: Awards };

const inputSchema = z.object({ checkId: z.uuid(), done: z.boolean() });

/** Só o filho marca, só a própria tarefa e só o dia de hoje (conferido no servidor). */
export async function setCheckAction(checkId: unknown, done: unknown): Promise<SetCheckState> {
  const parsed = inputSchema.safeParse({ checkId, done });
  if (!parsed.success) return { error: "Tarefa inválida." };
  try {
    const actor = await requireActor(["user"]);
    const result = await setCheck(actor.id, parsed.data.checkId, parsed.data.done, dateInSaoPaulo(new Date()));
    revalidatePath("/hoje");
    if (!result.ok) return { error: "O dia mudou. Atualizando a lista." };
    return { allDone: result.allDone, awards: result.awards };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: "Sem permissão." };
    throw error;
  }
}
