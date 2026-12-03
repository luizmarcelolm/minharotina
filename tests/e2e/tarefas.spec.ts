import { expect, test, type Browser, type Locator } from "@playwright/test";
import { dateInSaoPaulo, DAY_LABELS, weekdayOf } from "../../lib/week";
import {
  PASSWORD,
  checksOf,
  cleanup,
  createAccount,
  insertCheck,
  markDone,
  resetRateLimit,
  tasksOf,
  testEmail,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const today = dateInSaoPaulo(new Date());
const todayLabel = DAY_LABELS[weekdayOf(today)];

function previousDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

const emails = {
  super: testEmail("t-super"),
  adminA: testEmail("t-admin-a"),
  adminB: testEmail("t-admin-b"),
  filhoA: testEmail("t-filho-a"),
  filhoB: testEmail("t-filho-b"),
};
const ids = { super: "", adminA: "", adminB: "", filhoA: "", filhoB: "" };

test.beforeAll(async () => {
  ids.super = await createAccount({ email: emails.super, name: "Super T", role: "superadmin", createdBy: null });
  ids.adminA = await createAccount({ email: emails.adminA, name: "Admin A", role: "admin", createdBy: ids.super });
  ids.adminB = await createAccount({ email: emails.adminB, name: "Admin B", role: "admin", createdBy: ids.super });
  ids.filhoA = await createAccount({ email: emails.filhoA, name: "Filho A", role: "user", createdBy: ids.adminA });
  ids.filhoB = await createAccount({ email: emails.filhoB, name: "Filho B", role: "user", createdBy: ids.adminB });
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

async function setDays(scope: Locator, wanted: readonly string[]) {
  for (const label of DAY_LABELS) {
    await scope.getByLabel(label, { exact: true }).setChecked(wanted.includes(label), { force: true });
  }
}

function setHidden(input: Locator, value: string) {
  return input.evaluate((el, v) => ((el as HTMLInputElement).value = v), value);
}

test("admin só vê o próprio filho e cria tarefa com os dias marcados", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.adminA);
  await page.getByRole("link", { name: "Tarefas" }).click();
  await expect(page.getByText("Tarefas de Filho A", { exact: true })).toBeVisible();
  await expect(page.getByText("Filho B")).toHaveCount(0);

  const form = page.locator("section", { hasText: "Nova tarefa" });
  await form.getByLabel("Nome da tarefa").fill("Escovar os dentes");
  await form.getByLabel("Descrição").fill("Dois minutos");
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(form.getByRole("alert")).toHaveText("Marque ao menos um dia.");

  await setDays(form, DAY_LABELS);
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(page.getByText("Escovar os dentes")).toBeVisible();

  const [created] = await tasksOf(ids.filhoA);
  expect(created.name).toBe("Escovar os dentes");
  expect(created.days).toBe(127);
  // Rodando todo dia, hoje já tem a marcação pendente.
  const checks = await checksOf(created.id);
  expect(checks.map((c) => [c.date, c.status])).toEqual([[today, "pending"]]);
  await context.close();
});

test("editar muda o hoje e preserva o passado", async ({ browser }) => {
  const [task] = await tasksOf(ids.filhoA);
  const yesterday = previousDay(today);
  await insertCheck({ taskId: task.id, userId: ids.filhoA, date: yesterday, status: "done" });
  const snapshot = async () =>
    (await checksOf(task.id)).map((c) => [c.date, c.status]).sort((x, y) => x[0].localeCompare(y[0]));

  const { context, page } = await openAs(browser, emails.adminA);
  await page.goto("/tarefas");
  const card = page.locator("li", { hasText: "Escovar os dentes" });
  await card.locator("summary").click();
  const saveButton = card.getByRole("button", { name: "Salvar" });
  const save = async () => {
    await saveButton.click();
    await expect(card.getByRole("button", { name: "Salvando…" })).toHaveCount(0);
  };

  // Tira o dia de hoje: a marcação pendente de hoje some; a de ontem continua feita.
  const others = DAY_LABELS.filter((l) => l !== todayLabel);
  await setDays(card, others);
  await save();
  await expect.poll(snapshot).toEqual([[yesterday, "done"]]);
  await expect(saveButton).toBeEnabled();

  // Põe hoje de volta: a marcação de hoje volta pendente e o passado segue igual.
  await setDays(card, DAY_LABELS);
  await save();
  await expect.poll(snapshot).toEqual([
    [yesterday, "done"],
    [today, "pending"],
  ]);
  await expect(saveButton).toBeEnabled();

  // O que já está feito hoje continua feito, mesmo tirando o dia de hoje.
  const todayCheck = (await checksOf(task.id)).find((c) => c.date === today)!;
  await markDone(todayCheck.id);
  await setDays(card, others);
  await save();
  await expect(card.getByText("Salvo.")).toBeVisible();
  await expect.poll(async () => (await tasksOf(ids.filhoA))[0].days).toBe(127 - (1 << weekdayOf(today)));
  expect(await snapshot()).toEqual([
    [yesterday, "done"],
    [today, "done"],
  ]);
  await context.close();
});

test("editar nome aparece na lista", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.adminA);
  await page.goto("/tarefas");
  const card = page.locator("li", { hasText: "Escovar os dentes" });
  await card.locator("summary").click();
  await card.getByLabel("Nome da tarefa").fill("Escovar e passar fio");
  await card.getByRole("button", { name: "Salvar" }).click();
  await expect.poll(async () => (await tasksOf(ids.filhoA))[0].name).toBe("Escovar e passar fio");
  await page.reload();
  await expect(page.getByText("Escovar e passar fio")).toBeVisible();
  await context.close();
});

test("admin não grava tarefa em filho de outro admin", async ({ browser }) => {
  const before = await tasksOf(ids.filhoA);
  const { context, page } = await openAs(browser, emails.adminB);
  await page.goto("/tarefas");
  await expect(page.getByText("Tarefas de Filho B", { exact: true })).toBeVisible();

  // Criar: troca o filho escondido do formulário pelo filho do outro admin.
  const form = page.locator("section", { hasText: "Nova tarefa" });
  await form.getByLabel("Nome da tarefa").fill("Invasão");
  await setDays(form, ["Seg"]);
  await setHidden(form.locator('input[name="childId"]'), ids.filhoA);
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(form.getByRole("alert")).toHaveText("Sem permissão.");
  expect(await tasksOf(ids.filhoA)).toHaveLength(before.length);

  // Editar: cria uma tarefa legítima e aponta o formulário dela para a tarefa do filho A.
  await setHidden(form.locator('input[name="childId"]'), ids.filhoB);
  await form.getByLabel("Nome da tarefa").fill("Tarefa do B");
  await setDays(form, ["Seg"]);
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(page.getByText("Tarefa do B").first()).toBeVisible();

  const card = page.locator("li", { hasText: "Tarefa do B" });
  await card.locator("summary").click();
  await setHidden(card.locator('input[name="taskId"]').first(), before[0].id);
  await card.getByLabel("Nome da tarefa").fill("Sequestrada");
  await card.getByRole("button", { name: "Salvar" }).click();
  await expect(card.getByRole("alert")).toHaveText("Sem permissão.");
  const after = await tasksOf(ids.filhoA);
  expect(after.map((t) => t.name)).toEqual(before.map((t) => t.name));
  await context.close();
});

test("superadmin vê todos os filhos e cria tarefa para qualquer um", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.super);
  await page.getByRole("link", { name: "Tarefas" }).click();
  await expect(page).toHaveURL(/\/tarefas/);
  const chooser = page.getByRole("navigation", { name: "Escolher filho" });
  // Outras contas reais podem existir no banco: confere só as de teste.
  await expect(chooser.getByRole("link", { name: "Filho A", exact: true })).toBeVisible();
  await expect(chooser.getByRole("link", { name: "Filho B", exact: true })).toBeVisible();

  await chooser.getByRole("link", { name: "Filho A" }).click();
  await expect(page.getByText("Tarefas de Filho A", { exact: true })).toBeVisible();
  const form = page.locator("section", { hasText: "Nova tarefa" });
  await form.getByLabel("Nome da tarefa").fill("Feita pelo super");
  await setDays(form, DAY_LABELS);
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(page.getByText("Feita pelo super")).toBeVisible();
  expect((await tasksOf(ids.filhoA)).some((t) => t.name === "Feita pelo super")).toBe(true);
  await context.close();
});

test("desativar tira a tarefa de hoje; reativar traz de volta", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.super);
  await page.goto(`/tarefas?filho=${ids.filhoA}`);
  const card = page.locator("li", { hasText: "Feita pelo super" });
  const [task] = (await tasksOf(ids.filhoA)).filter((t) => t.name === "Feita pelo super");
  expect(await checksOf(task.id)).toHaveLength(1);

  await card.locator("summary").click();
  await card.getByRole("button", { name: "Desativar" }).click();
  await expect(card.getByText("(desativada)")).toBeVisible();
  expect(await checksOf(task.id)).toHaveLength(0);

  // O cartão continua aberto depois de salvar; abre só se tiver fechado.
  const reactivate = card.getByRole("button", { name: "Reativar" });
  if (!(await reactivate.isVisible())) await card.locator("summary").click();
  await reactivate.click();
  await expect(card.getByText("(desativada)")).toHaveCount(0);
  expect(await checksOf(task.id)).toHaveLength(1);
  await context.close();
});
