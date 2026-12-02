import { expect, test, type Browser } from "@playwright/test";
import { addDays, dateInSaoPaulo, monthStart, weekStart, weekdayOf } from "../../lib/week";
import {
  PASSWORD,
  checksOfUser,
  cleanup,
  createAccount,
  createTaskRow,
  insertCheck,
  resetRateLimit,
  tasksOf,
  testEmail,
  userExists,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const today = dateInSaoPaulo(new Date());
const yesterday = addDays(today, -1);
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const SIXTY_DAYS_AGO = new Date(Date.now() - 60 * 24 * 3600 * 1000);

const emails = {
  super: testEmail("a-super"),
  adminA: testEmail("a-admin-a"),
  adminB: testEmail("a-admin-b"),
  ana: testEmail("a-ana"),
  bia: testEmail("a-bia"),
  caio: testEmail("a-caio"),
};
const ids = { super: "", adminA: "", adminB: "", ana: "", bia: "", caio: "" };

test.beforeAll(async () => {
  ids.super = await createAccount({ email: emails.super, name: "Super P", role: "superadmin", createdBy: null });
  ids.adminA = await createAccount({ email: emails.adminA, name: "Admin PA", role: "admin", createdBy: ids.super });
  ids.adminB = await createAccount({ email: emails.adminB, name: "Admin PB", role: "admin", createdBy: ids.super });
  ids.ana = await createAccount({ email: emails.ana, name: "Ana", role: "user", createdBy: ids.adminA });
  ids.bia = await createAccount({ email: emails.bia, name: "Bia", role: "user", createdBy: ids.adminA });
  ids.caio = await createAccount({ email: emails.caio, name: "Caio", role: "user", createdBy: ids.adminB });

  // Ana: duas tarefas todo dia. Hoje a X está feita; ontem a Y estava feita.
  const x = await createTaskRow({ userId: ids.ana, name: "Tarefa X", days: ALL_DAYS, position: 1, createdAt: SIXTY_DAYS_AGO });
  const y = await createTaskRow({ userId: ids.ana, name: "Tarefa Y", days: ALL_DAYS, position: 2, createdAt: SIXTY_DAYS_AGO });
  await insertCheck({ taskId: x.id, userId: ids.ana, date: today, status: "done" });
  await insertCheck({ taskId: y.id, userId: ids.ana, date: yesterday, status: "done" });

  const bia = await createTaskRow({ userId: ids.bia, name: "Tarefa da Bia", days: ALL_DAYS, position: 1, createdAt: SIXTY_DAYS_AGO });
  await insertCheck({ taskId: bia.id, userId: ids.bia, date: today, status: "pending" });

  const caio = await createTaskRow({ userId: ids.caio, name: "Tarefa do Caio", days: ALL_DAYS, position: 1, createdAt: SIXTY_DAYS_AGO });
  await insertCheck({ taskId: caio.id, userId: ids.caio, date: today, status: "done" });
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

test("Dia, Semana e Mês: feitas sobre o total, só até hoje", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.adminA);
  const resumo = page.getByTestId("resumo");

  // Admin com dois filhos: escolhe no topo; abre no primeiro (Ana).
  const chooser = page.getByRole("navigation", { name: "Escolher filho" });
  await expect(chooser.getByRole("link")).toHaveText(["Ana", "Bia"]);
  await expect(page.getByText("Rotina de Ana")).toBeVisible();

  // Dia: hoje, X feita e Y sem marcação (conta como não feita).
  await expect(resumo).toHaveText("1 de 2");
  await expect(page.locator('li[data-status="done"]')).toHaveCount(1);
  await expect(page.locator('li[data-status="pending"]')).toHaveCount(1);

  // Semana: de segunda até hoje, 2 tarefas por dia; dias seguintes ficam de fora.
  await page.getByRole("link", { name: "Semana" }).click();
  const daysInWeek = weekdayOf(today) + 1;
  const doneInWeek = 1 + (yesterday >= weekStart(today) ? 1 : 0);
  await expect(resumo).toHaveText(`${doneInWeek} de ${daysInWeek * 2}`);
  await expect(page.locator('li[aria-label$="ainda não chegou"]')).toHaveCount(6 - weekdayOf(today));

  // Mês: do dia 1 até hoje, sem contar os dias que ainda não chegaram.
  await page.getByRole("link", { name: "Mês" }).click();
  const dayOfMonth = Number(today.slice(8));
  const doneInMonth = 1 + (yesterday >= monthStart(today) ? 1 : 0);
  await expect(resumo).toHaveText(`${doneInMonth} de ${dayOfMonth * 2}`);
  await context.close();
});

test("trocar de filho mantém o período e mostra o outro filho", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.adminA);
  await page.getByRole("link", { name: "Semana" }).click();
  await expect(page.getByRole("link", { name: "Semana" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("navigation", { name: "Escolher filho" }).getByRole("link", { name: "Bia" }).click();
  await expect(page.getByText("Rotina de Bia")).toBeVisible();
  await expect(page.getByRole("link", { name: "Semana" })).toHaveAttribute("aria-current", "page");
  const daysInWeek = weekdayOf(today) + 1;
  await expect(page.getByTestId("resumo")).toHaveText(`0 de ${daysInWeek}`);
  await context.close();
});

test("admin com um filho abre nele; não vê filho de outro admin", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.adminB);
  await expect(page.getByText("Rotina de Caio")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Escolher filho" })).toHaveCount(0);
  await expect(page.getByTestId("resumo")).toHaveText("1 de 1");

  // Pedir o filho de outro admin pela rua não funciona: cai no próprio filho.
  await page.goto(`/hoje?filho=${ids.ana}&periodo=dia`);
  await expect(page.getByText("Rotina de Caio")).toBeVisible();
  await expect(page.getByText("Rotina de Ana")).toHaveCount(0);
  await context.close();
});

test("superadmin acompanha todo mundo", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.super);
  // Outras contas reais podem existir no banco: confere só as de teste.
  const chooser = page.getByRole("navigation", { name: "Escolher filho" });
  for (const name of ["Ana", "Bia", "Caio"]) {
    await expect(chooser.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await page.getByRole("link", { name: "Caio" }).click();
  await expect(page.getByText("Rotina de Caio")).toBeVisible();
  await context.close();
});

test("excluir pede confirmação; Cancelar mantém; Excluir apaga conta, tarefas e marcações", async ({ browser }) => {
  const bia = await openAs(browser, emails.bia); // sessão aberta da Bia, para provar que cai
  const { context, page } = await openAs(browser, emails.adminA);
  await page.getByRole("link", { name: "Perfil" }).click();
  const biaCard = page.locator(`li[data-user="${ids.bia}"]`);
  await expect(page.locator("li[data-user]")).toHaveCount(2);
  await expect(page.locator(`li[data-user="${ids.adminA}"]`)).toHaveCount(0); // ninguém se exclui

  await biaCard.getByRole("button", { name: "Excluir Bia" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Excluir Bia?");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  expect(await userExists(ids.bia)).toBe(true);

  await biaCard.getByRole("button", { name: "Excluir Bia" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(biaCard).toHaveCount(0);

  expect(await userExists(ids.bia)).toBe(false);
  expect(await tasksOf(ids.bia)).toHaveLength(0);
  expect(await checksOfUser(ids.bia)).toHaveLength(0);

  // Isolamento depois da exclusão: a sessão dela cai e os outros seguem intactos.
  await bia.page.goto("/hoje");
  await expect(bia.page).toHaveURL(/\/login$/);
  await bia.page.getByLabel("E-mail").fill(emails.bia);
  await bia.page.getByLabel("Senha").fill(PASSWORD);
  await bia.page.getByRole("button", { name: "Entrar" }).click();
  await expect(bia.page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await bia.context.close();

  expect(await userExists(ids.ana)).toBe(true);
  expect(await tasksOf(ids.ana)).toHaveLength(2);
  expect(await checksOfUser(ids.ana)).toHaveLength(2);
  expect(await checksOfUser(ids.caio)).toHaveLength(1);

  await page.getByRole("link", { name: "Hoje" }).click();
  await expect(page.getByText("Rotina de Ana")).toBeVisible();
  await expect(page.getByTestId("resumo")).toHaveText("1 de 2");
  await expect(page.getByRole("navigation", { name: "Escolher filho" })).toHaveCount(0);
  await context.close();
});

test("admin não exclui filho de outro admin", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.adminB);
  await page.getByRole("link", { name: "Perfil" }).click();
  const caioCard = page.locator(`li[data-user="${ids.caio}"]`);
  await expect(page.locator("li[data-user]")).toHaveCount(1);

  // Troca o id escondido do formulário pelo da Ana (filha do outro admin).
  await caioCard.getByRole("button", { name: "Excluir Caio" }).click();
  await caioCard.locator('input[name="userId"]').evaluate((el, id) => ((el as HTMLInputElement).value = id), ids.ana);
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(caioCard.getByRole("alert")).toHaveText("Sem permissão.");
  expect(await userExists(ids.ana)).toBe(true);
  expect(await userExists(ids.caio)).toBe(true);

  // Nem outro admin: aponta o formulário para o admin A.
  await caioCard.getByRole("button", { name: "Excluir Caio" }).click();
  await caioCard.locator('input[name="userId"]').evaluate((el, id) => ((el as HTMLInputElement).value = id), ids.adminA);
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect.poll(async () => userExists(ids.adminA)).toBe(true);
  expect(await userExists(ids.caio)).toBe(true);
  await context.close();
});

test("superadmin exclui um admin e os usuários dele vão junto", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.super);
  await page.getByRole("link", { name: "Perfil" }).click();
  // Todas as contas, menos a dele mesmo (outras contas reais podem aparecer também).
  for (const id of [ids.adminA, ids.adminB, ids.ana, ids.caio]) {
    await expect(page.locator(`li[data-user="${id}"]`)).toHaveCount(1);
  }
  await expect(page.locator(`li[data-user="${ids.super}"]`)).toHaveCount(0);

  const adminBCard = page.locator(`li[data-user="${ids.adminB}"]`);
  await expect(adminBCard).toContainText("Admin");
  await adminBCard.getByRole("button", { name: "Excluir Admin PB" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("também será excluída");
  // Cancelar não apaga nada.
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  expect(await userExists(ids.adminB)).toBe(true);
  expect(await userExists(ids.caio)).toBe(true);

  await adminBCard.getByRole("button", { name: "Excluir Admin PB" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(adminBCard).toHaveCount(0);
  await expect(page.locator(`li[data-user="${ids.caio}"]`)).toHaveCount(0);

  // O admin e o filho dele somem, com tarefas e marcações.
  expect(await userExists(ids.adminB)).toBe(false);
  expect(await userExists(ids.caio)).toBe(false);
  expect(await tasksOf(ids.caio)).toHaveLength(0);
  expect(await checksOfUser(ids.caio)).toHaveLength(0);

  // Quem é de outro admin não é tocado.
  expect(await userExists(ids.adminA)).toBe(true);
  expect(await userExists(ids.ana)).toBe(true);
  expect(await tasksOf(ids.ana)).toHaveLength(2);
  expect(await checksOfUser(ids.ana)).toHaveLength(2);

  // Nenhum dos dois entra mais.
  for (const email of [emails.adminB, emails.caio]) {
    await resetRateLimit();
    const gone = await browser.newContext({ ...test.info().project.use });
    const gonePage = await gone.newPage();
    await gonePage.goto("/login");
    await gonePage.getByLabel("E-mail").fill(email);
    await gonePage.getByLabel("Senha").fill(PASSWORD);
    await gonePage.getByRole("button", { name: "Entrar" }).click();
    await expect(gonePage.getByText("E-mail ou senha incorretos.")).toBeVisible();
    await gone.close();
  }
  await context.close();
});

test("superadmin exclui qualquer usuário", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.super);
  await page.getByRole("link", { name: "Perfil" }).click();
  for (const id of [ids.adminA, ids.ana]) {
    await expect(page.locator(`li[data-user="${id}"]`)).toHaveCount(1);
  }
  const anaCard = page.locator(`li[data-user="${ids.ana}"]`);
  await anaCard.getByRole("button", { name: "Excluir Ana" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(anaCard).toHaveCount(0);
  expect(await userExists(ids.ana)).toBe(false);
  expect(await tasksOf(ids.ana)).toHaveLength(0);
  expect(await checksOfUser(ids.ana)).toHaveLength(0);
  expect(await userExists(ids.adminA)).toBe(true); // o admin dela continua
  await context.close();
});
