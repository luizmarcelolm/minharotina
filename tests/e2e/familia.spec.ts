import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  PASSWORD,
  cleanup,
  createAccount,
  createdByOf,
  createChildViaUi,
  groupOf,
  idByEmail,
  resetRateLimit,
  tasksOf,
  testEmail,
  userExists,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const emails = {
  super: testEmail("f-super"),
  adminA: testEmail("f-admin-a"),
  adminB: testEmail("f-admin-b"), // co-admin, convidado pelo admin A
  adminC: testEmail("f-admin-c"), // outra família
  adminD: testEmail("f-admin-d"), // convidado pelo superadmin
  kid1: testEmail("f-kid1"),
  kid2: testEmail("f-kid2"), // convidado pelo co-admin B
  kid3: testEmail("f-kid3"),
};
const ids = { super: "", adminA: "", adminC: "", kid1: "", kid3: "", adminB: "", kid2: "", adminD: "" };

test.beforeAll(async () => {
  ids.super = await createAccount({ email: emails.super, name: "Super F", role: "superadmin", createdBy: null });
  ids.adminA = await createAccount({ email: emails.adminA, name: "Admin FA", role: "admin", createdBy: ids.super });
  ids.adminC = await createAccount({ email: emails.adminC, name: "Admin FC", role: "admin", createdBy: ids.super });
  ids.kid1 = await createAccount({ email: emails.kid1, name: "Kid Um", role: "user", createdBy: ids.adminA });
  ids.kid3 = await createAccount({ email: emails.kid3, name: "Kid Tres", role: "user", createdBy: ids.adminC });
});

test.afterAll(async () => {
  await cleanup();
});

async function openAs(browser: Browser, email: string) {
  await resetRateLimit();
  const context = await browser.newContext({ ...test.info().project.use });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/hoje$/);
  return { context, page };
}

async function inviteLink(page: Page, type: "admin" | "user"): Promise<string> {
  await page.goto("/perfil");
  await page.getByRole("radio", { name: type === "admin" ? "Admin" : "Usuário (filho)" }).check({ force: true });
  await page.getByRole("button", { name: /Gerar (convite|link)/ }).click();
  const field = page.getByLabel("Link do convite");
  await expect(field).toBeVisible();
  return field.inputValue();
}

async function signUp(browser: Browser, link: string, name: string, email: string) {
  const context = await browser.newContext({ ...test.info().project.use });
  const page = await context.newPage();
  await page.goto(link);
  await page.getByLabel("Nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel(/Senha/).fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/hoje$/);
  return { context, page };
}

const chooserLink = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Escolher filho" }).getByRole("link", { name, exact: true });

test("admin escolhe o tipo: convite de admin cria um co-admin da mesma família", async ({ browser }) => {
  const a = await openAs(browser, emails.adminA);
  await a.page.goto("/perfil");
  // O admin vê as duas opções e a explicação do co-admin.
  await expect(a.page.getByRole("radio", { name: "Usuário (filho)" })).toBeChecked();
  await a.page.getByRole("radio", { name: "Admin" }).check({ force: true });
  await expect(a.page.getByText("Vê e cuida dos mesmos filhos que você")).toBeVisible();

  const link = await inviteLink(a.page, "admin");
  const b = await signUp(browser, link, "Admin FB", emails.adminB);
  ids.adminB = await idByEmail(emails.adminB);

  // Mesma família do admin A; "convidado por" fica ao lado dele (o superadmin).
  expect(await groupOf(ids.adminB)).toBe(ids.adminA);
  expect(await createdByOf(ids.adminB)).toBe(ids.super);

  // O co-admin vê o filho do admin A e pode criar tarefa para ele.
  await expect(b.page.getByText("Rotina de Kid Um")).toBeVisible();
  await b.page.goto("/tarefas");
  await expect(b.page.getByText("Tarefas de Kid Um", { exact: true })).toBeVisible();
  const form = b.page.locator("section", { hasText: "Nova tarefa" });
  await form.getByLabel("Nome da tarefa").fill("Feita pelo co-admin");
  await form.getByLabel("Seg", { exact: true }).check({ force: true });
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect.poll(async () => (await tasksOf(ids.kid1)).map((t) => t.name)).toContain("Feita pelo co-admin");

  await a.context.close();
  await b.context.close();
});

test("filho convidado pelo co-admin entra na família e o admin A também o vê", async ({ browser }) => {
  const b = await openAs(browser, emails.adminB);
  await createChildViaUi(b.page, "Kid Dois");
  const link = await inviteLink(b.page, "user");
  const kid = await signUp(browser, link, "Kid Dois", emails.kid2);
  ids.kid2 = await idByEmail(emails.kid2);
  expect(await groupOf(ids.kid2)).toBe(ids.adminA);
  expect(await createdByOf(ids.kid2)).toBe(ids.adminB);
  await expect(kid.page.getByText("Nada para hoje.")).toBeVisible();

  const a = await openAs(browser, emails.adminA);
  await expect(chooserLink(a.page, "Kid Um")).toBeVisible();
  await expect(chooserLink(a.page, "Kid Dois")).toBeVisible();
  await chooserLink(a.page, "Kid Dois").click();
  await expect(a.page.getByText("Rotina de Kid Dois")).toBeVisible();

  await b.context.close();
  await kid.context.close();
  await a.context.close();
});

test("outra família não vê esses filhos e não grava tarefa neles", async ({ browser }) => {
  const c = await openAs(browser, emails.adminC);
  // Só o filho da própria família.
  await expect(c.page.getByText("Rotina de Kid Tres")).toBeVisible();
  await expect(c.page.getByRole("navigation", { name: "Escolher filho" })).toHaveCount(0);
  await c.page.goto(`/hoje?filho=${ids.kid1}`);
  await expect(c.page.getByText("Rotina de Kid Tres")).toBeVisible();

  // Forçar o formulário para o filho de outra família é recusado.
  await c.page.goto("/tarefas");
  const before = await tasksOf(ids.kid1);
  const form = c.page.locator("section", { hasText: "Nova tarefa" });
  await form.getByLabel("Nome da tarefa").fill("Invasão");
  await form.getByLabel("Seg", { exact: true }).check({ force: true });
  await form.locator('input[name="childId"]').evaluate((el, id) => ((el as HTMLInputElement).value = id), ids.kid1);
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(form.getByRole("alert")).toHaveText("Sem permissão.");
  expect(await tasksOf(ids.kid1)).toHaveLength(before.length);
  await c.context.close();

  // E o admin A não vê o filho da outra família.
  const a = await openAs(browser, emails.adminA);
  await expect(a.page.getByText("Kid Tres")).toHaveCount(0);
  await a.context.close();
});

test("superadmin convida admin ou filho e o admin novo começa uma família própria", async ({ browser }) => {
  const s = await openAs(browser, emails.super);
  await s.page.goto("/perfil");
  await expect(s.page.getByRole("radio", { name: "Admin" })).toHaveCount(1);
  await expect(s.page.getByRole("radio", { name: "Usuário (filho)" })).toHaveCount(1);

  const link = await inviteLink(s.page, "admin");
  const d = await signUp(browser, link, "Admin FD", emails.adminD);
  ids.adminD = await idByEmail(emails.adminD);
  expect(await groupOf(ids.adminD)).toBe(ids.adminD);
  expect(await groupOf(ids.adminD)).not.toBe(ids.adminA);
  expect(await createdByOf(ids.adminD)).toBe(ids.super);
  await expect(d.page.getByText("Convide um usuário em Perfil para acompanhar a rotina.")).toBeVisible();
  await d.context.close();
  await s.context.close();
});

test("excluir o admin fundador leva os filhos que ele convidou, mas não o co-admin nem os filhos dele", async ({ browser }) => {
  const s = await openAs(browser, emails.super);
  await s.page.goto("/perfil");
  const card = s.page.locator(`li[data-user="${ids.adminA}"]`);
  await card.getByRole("button", { name: "Excluir Admin FA" }).click();
  // Só o Kid Um foi convidado por ele: o aviso conta um.
  await expect(s.page.getByRole("dialog")).toContainText("também será excluída");
  await s.page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(card).toHaveCount(0);

  expect(await userExists(ids.adminA)).toBe(false);
  expect(await userExists(ids.kid1)).toBe(false);
  // O co-admin e o filho que ele convidou continuam.
  expect(await userExists(ids.adminB)).toBe(true);
  expect(await userExists(ids.kid2)).toBe(true);
  await s.context.close();

  const b = await openAs(browser, emails.adminB);
  await expect(b.page.getByText("Rotina de Kid Dois")).toBeVisible();
  await b.context.close();
});
