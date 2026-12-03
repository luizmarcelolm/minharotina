import { expect, type Page } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { and, eq, gte, like } from "drizzle-orm";
import { connect, schema } from "../../db/connect";
import { placeholderEmail } from "../../lib/children";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente. Rode com npm run test:e2e.");

export const db = connect(url);
export const PASSWORD = "senha-de-teste-123";
const DOMAIN = "@minharotina.test";
/** Quando este teste começou: o log de erros criado depois disso é do teste. */
const STARTED_AT = new Date();

export function testEmail(label: string): string {
  return `e2e-${label}-${Date.now()}${DOMAIN}`;
}

export async function createSuperadmin(email: string) {
  return createAccount({ email, name: "Super Teste", role: "superadmin", createdBy: null });
}

/** Cria uma conta direto no banco, sem passar pelo convite (atalho só dos testes). */
export async function createAccount(input: {
  email: string;
  name: string;
  role: "superadmin" | "admin" | "user";
  createdBy: string | null;
  /** Família. Se faltar: admin funda a própria; filho entra na de quem o convidou. */
  groupId?: string | null;
}) {
  const { email, name, role, createdBy } = input;
  const id = crypto.randomUUID();
  let groupId = input.groupId;
  if (groupId === undefined) {
    if (role === "admin") groupId = id;
    else if (role === "user" && createdBy) {
      const [creator] = await db.select({ g: schema.user.groupId }).from(schema.user).where(eq(schema.user.id, createdBy));
      groupId = creator?.g ?? null;
    } else groupId = null;
  }
  await db.batch([
    db.insert(schema.user).values({ id, name, email, role, createdBy, groupId }),
    db.insert(schema.account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(PASSWORD),
    }),
  ]);
  return id;
}

/** O limitador de login (poucas tentativas por IP) barra testes seguidos; zera antes de entrar. */
export async function resetRateLimit() {
  await db.delete(schema.rateLimit);
}

/** Vence o convite mais recente de quem o criou (simula as 24 horas). */
export async function expireInvitesOf(creatorId: string) {
  await db
    .update(schema.invite)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(schema.invite.createdBy, creatorId));
}

/** Cria uma tarefa direto no banco (atalho só dos testes). `days` usa 0 = Seg ... 6 = Dom. */
export async function createTaskRow(input: {
  userId: string;
  name: string;
  description?: string;
  days: number[];
  position: number;
  createdAt?: Date;
}) {
  const mask = input.days.reduce((m, d) => m | (1 << d), 0);
  const [row] = await db
    .insert(schema.task)
    .values({
      userId: input.userId,
      name: input.name,
      description: input.description ?? "",
      days: mask,
      position: input.position,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    })
    .returning();
  return row;
}

export async function userExists(userId: string): Promise<boolean> {
  const rows = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, userId));
  return rows.length > 0;
}

export async function createdByOf(userId: string): Promise<string | null> {
  const [row] = await db.select({ by: schema.user.createdBy }).from(schema.user).where(eq(schema.user.id, userId));
  return row?.by ?? null;
}

export async function idByEmail(email: string): Promise<string> {
  const [row] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
  if (!row) throw new Error(`conta de teste não encontrada: ${email}`);
  return row.id;
}

export async function groupOf(userId: string): Promise<string | null> {
  const [row] = await db.select({ g: schema.user.groupId }).from(schema.user).where(eq(schema.user.id, userId));
  return row?.g ?? null;
}

export async function checksOfUser(userId: string) {
  return db.select().from(schema.taskCheck).where(eq(schema.taskCheck.userId, userId));
}

export async function tasksOf(userId: string) {
  return db.select().from(schema.task).where(eq(schema.task.userId, userId));
}

export async function checksOf(taskId: string) {
  return db.select().from(schema.taskCheck).where(eq(schema.taskCheck.taskId, taskId));
}

export async function insertCheck(input: {
  taskId: string;
  userId: string;
  date: string;
  status: "pending" | "done";
}) {
  await db.insert(schema.taskCheck).values({
    ...input,
    doneAt: input.status === "done" ? new Date() : null,
  });
}

export async function markDone(checkId: string) {
  await db
    .update(schema.taskCheck)
    .set({ status: "done", doneAt: new Date() })
    .where(eq(schema.taskCheck.id, checkId));
}

/**
 * Apaga o que o teste criou: as contas de teste (dos filhos para os pais, com tudo que é
 * delas) e as linhas do log de erros nascidas durante a rodada. Erros mais antigos, que já
 * existiam, ficam como estão.
 */
export async function cleanup() {
  for (const role of ["user", "admin", "superadmin"] as const) {
    await db
      .delete(schema.user)
      .where(and(like(schema.user.email, `e2e-%${DOMAIN}`), eq(schema.user.role, role)));
  }
  await db.delete(schema.errorLog).where(gte(schema.errorLog.createdAt, STARTED_AT));
}

/** Cria um filho (só o nome) pela tela Tarefas e devolve o id dele, tirado da URL. */
export async function createChildViaUi(page: Page, name: string): Promise<string> {
  await page.goto("/tarefas");
  const field = page.getByLabel("Nome do filho");
  const more = page.getByText("Adicionar outro filho");
  // Espera a tela de verdade (e não o esqueleto de carregamento) antes de decidir se abre o "Adicionar outro filho".
  await expect(field.or(more).first()).toBeVisible();
  if (!(await field.isVisible())) await more.click();
  await field.fill(name);
  await page.getByRole("button", { name: "Adicionar filho" }).click();
  await expect(page).toHaveURL(/\/tarefas\?filho=/);
  return new URL(page.url()).searchParams.get("filho")!;
}

/** Filho sem conta, criado direto no banco (atalho só dos testes). */
export async function createPendingChild(input: { name: string; createdBy: string; groupId: string | null }) {
  const id = crypto.randomUUID();
  await db.insert(schema.user).values({
    id,
    name: input.name,
    email: placeholderEmail(id),
    role: "user",
    createdBy: input.createdBy,
    groupId: input.groupId,
    pending: true,
  });
  return id;
}

export async function userRow(userId: string) {
  const [row] = await db.select().from(schema.user).where(eq(schema.user.id, userId));
  return row ?? null;
}

export async function hasCredential(userId: string): Promise<boolean> {
  const rows = await db.select({ id: schema.account.id }).from(schema.account).where(eq(schema.account.userId, userId));
  return rows.length > 0;
}

export async function inviteOf(childId: string) {
  const [row] = await db.select().from(schema.invite).where(eq(schema.invite.childId, childId));
  return row ?? null;
}
