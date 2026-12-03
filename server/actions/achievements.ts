"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addDays, dateInSaoPaulo } from "../../lib/week";
import { idSchema } from "../../lib/schemas";
import { excuseDay, removeExcuse, setRanking } from "../achievements";
import { ForbiddenError, requireActor } from "../session";

export type AchievementActionState = { error?: string };

const DENIED = "Sem permissão.";
/** Abono de dia passado ou futuro dentro de uma janela razoável. */
const PAST_DAYS = 90;
const FUTURE_DAYS = 120;

const excuseSchema = z.object({
  childId: idSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().max(120, "Motivo muito longo."),
});

function dateInWindow(date: string): boolean {
  const today = dateInSaoPaulo(new Date());
  return date >= addDays(today, -PAST_DAYS) && date <= addDays(today, FUTURE_DAYS) && !Number.isNaN(Date.parse(date));
}

export async function excuseDayAction(input: unknown): Promise<AchievementActionState> {
  const parsed = excuseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  if (!dateInWindow(parsed.data.date)) return { error: "Essa data está fora do prazo para abonar." };
  try {
    const actor = await requireActor(["admin", "superadmin"]);
    if (!(await excuseDay(actor, parsed.data.childId, parsed.data.date, parsed.data.reason))) return { error: DENIED };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: DENIED };
    throw error;
  }
  revalidatePath("/hoje");
  revalidatePath("/conquistas");
  return {};
}

export async function removeExcuseAction(childId: unknown, date: unknown): Promise<AchievementActionState> {
  const parsed = excuseSchema.pick({ childId: true, date: true }).safeParse({ childId, date });
  if (!parsed.success) return { error: "Dados inválidos." };
  try {
    const actor = await requireActor(["admin", "superadmin"]);
    if (!(await removeExcuse(actor, parsed.data.childId, parsed.data.date))) return { error: DENIED };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: DENIED };
    throw error;
  }
  revalidatePath("/hoje");
  revalidatePath("/conquistas");
  return {};
}

export async function setRankingAction(childId: unknown, enabled: unknown): Promise<AchievementActionState> {
  const parsed = z.object({ childId: idSchema, enabled: z.boolean() }).safeParse({ childId, enabled });
  if (!parsed.success) return { error: "Dados inválidos." };
  try {
    const actor = await requireActor(["admin", "superadmin"]);
    if (!(await setRanking(actor, parsed.data.childId, parsed.data.enabled))) return { error: DENIED };
  } catch (error) {
    if (error instanceof ForbiddenError) return { error: DENIED };
    throw error;
  }
  revalidatePath("/conquistas");
  return {};
}
