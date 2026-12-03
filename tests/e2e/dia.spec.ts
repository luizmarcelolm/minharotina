import { expect, test, type Browser, type Page } from "@playwright/test";
import { dateInSaoPaulo, weekdayOf } from "../../lib/week";
import {
  PASSWORD,
  checksOf,
  cleanup,
  createAccount,
  createTaskRow,
  insertCheck,
  resetRateLimit,
  testEmail,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const today = dateInSaoPaulo(new Date());
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const otherDay = (weekdayOf(today) + 3) % 7;

function previousDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

const emails = { admin: testEmail("d-admin"), filho: testEmail("d-filho"), vazio: testEmail("d-vazio") };
let filhoId = "";
let oldTaskId = "";

test.beforeAll(async () => {
  const adminId = await createAccount({ email: emails.admin, name: "Admin D", role: "admin", createdBy: null });
  filhoId = await createAccount({ email: emails.filho, name: "Filho D", role: "user", createdBy: adminId });
  await createAccount({ email: emails.vazio, name: "Filho Vazio", role: "user", createdBy: adminId });

  await createTaskRow({ userId: filhoId, name: "Escovar os dentes", description: "Dois minutos\nde manhã", days: ALL_DAYS, position: 1 });
  await createTaskRow({ userId: filhoId, name: "Arrumar a cama", days: ALL_DAYS, position: 2 });
  await createTaskRow({ userId: filhoId, name: "Só em outro dia", days: [otherDay], position: 3 });
  const old = await createTaskRow({ userId: filhoId, name: "Tarefa de ontem", days: ALL_DAYS, position: 4 });
  oldTaskId = old.id;
  // Ontem ficou aberta: não aparece hoje e conta como não feita.
  await insertCheck({ taskId: old.id, userId: filhoId, date: previousDay(today), status: "pending" });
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

const card = (page: Page, name: string) => page.locator("li[data-status]", { hasText: name });

test("a lista é a do dia, na ordem, tudo pendente", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.filho);
  const cards = page.locator("li[data-status]");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("Escovar os dentes");
  await expect(cards.nth(1)).toContainText("Arrumar a cama");
  await expect(cards.nth(2)).toContainText("Tarefa de ontem");
  await expect(page.getByText("Só em outro dia")).toHaveCount(0);
  for (const status of await cards.evaluateAll((els) => els.map((el) => el.getAttribute("data-status")))) {
    expect(status).toBe("pending");
  }
  // Botões grandes: no mínimo 48 px.
  const box = await cards.nth(0).getByRole("button", { name: "Feito" }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(48);
  await expect(page.locator("nav a")).toHaveText(["Tarefas", "Conquistas", "Perfil"]);
  await context.close();
});

test("Ver abre a descrição num popup e fecha", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.filho);
  await card(page, "Escovar os dentes").getByRole("button", { name: "Ver" }).click();
  const popup = page.getByRole("dialog");
  await expect(popup).toBeVisible();
  await expect(popup).toContainText("Dois minutos");
  await expect(popup).toContainText("de manhã");
  await popup.getByRole("button", { name: "Fechar" }).click();
  await expect(popup).toBeHidden();

  await card(page, "Arrumar a cama").getByRole("button", { name: "Ver" }).click();
  await expect(page.getByRole("dialog")).toContainText("Sem descrição.");
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await context.close();
});

test("Feito passa para verde, Desfazer volta; confete só na última", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.filho);
  const confetti = page.getByTestId("confetti");
  const dentes = card(page, "Escovar os dentes");
  const cama = card(page, "Arrumar a cama");
  const ontem = card(page, "Tarefa de ontem");

  await dentes.getByRole("button", { name: "Feito" }).click();
  await expect(dentes).toHaveAttribute("data-status", "done");
  await expect(dentes.getByRole("button", { name: "Desfazer" })).toBeVisible();
  await expect(confetti).toBeHidden();

  await dentes.getByRole("button", { name: "Desfazer" }).click();
  await expect(dentes).toHaveAttribute("data-status", "pending");
  await expect(dentes.getByRole("button", { name: "Feito" })).toBeVisible();

  // Conclui o dia: dentes, cama e a terceira. O confete cai só no último toque.
  await dentes.getByRole("button", { name: "Feito" }).click();
  await expect(dentes).toHaveAttribute("data-status", "done");
  await cama.getByRole("button", { name: "Feito" }).click();
  await expect(cama).toHaveAttribute("data-status", "done");
  await expect(confetti).toBeHidden();
  await ontem.getByRole("button", { name: "Feito" }).click();
  await expect(ontem).toHaveAttribute("data-status", "done");
  await expect(confetti).toBeVisible();
  await expect(confetti).toBeHidden({ timeout: 30_000 });

  // O estado fica guardado.
  await page.reload();
  await expect(page.locator('li[data-status="done"]')).toHaveCount(3);
  await expect(confetti).toBeHidden();

  // Desfazer e completar de novo toca outra vez.
  await cama.getByRole("button", { name: "Desfazer" }).click();
  await expect(cama).toHaveAttribute("data-status", "pending");
  await expect(confetti).toBeHidden();
  await cama.getByRole("button", { name: "Feito" }).click();
  await expect(cama).toHaveAttribute("data-status", "done");
  await expect(confetti).toBeVisible();
  await context.close();
});

test("o passado não muda e hoje ficou guardado só para hoje", async () => {
  // A marcação aberta de ontem continua pendente (conta como não feita).
  const checks = await checksOf(oldTaskId);
  const byDate = Object.fromEntries(checks.map((c) => [c.date, c.status]));
  expect(byDate[previousDay(today)]).toBe("pending");
  expect(byDate[today]).toBe("done");
});

test("dia sem tarefa mostra Nada para hoje", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.vazio);
  await expect(page.getByText("Nada para hoje.")).toBeVisible();
  await expect(page.getByTestId("confetti")).toBeHidden();
  await context.close();
});
