import { expect, test, type Browser } from "@playwright/test";
import { PASSWORD, cleanup, createAccount, createTaskRow, resetRateLimit, testEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const emails = { admin: testEmail("c-admin"), ana: testEmail("c-ana"), beto: testEmail("c-beto") };

test.beforeAll(async () => {
  const adminId = await createAccount({ email: emails.admin, name: "Admin C", role: "admin", createdBy: null });
  const ana = await createAccount({ email: emails.ana, name: "Aurelia C", role: "user", createdBy: adminId });
  await createAccount({ email: emails.beto, name: "Benicio C", role: "user", createdBy: adminId });
  await createTaskRow({ userId: ana, name: "Guardar os brinquedos", days: ALL_DAYS, position: 1 });
  await createTaskRow({ userId: ana, name: "Ler um livro", days: ALL_DAYS, position: 2 });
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

test("a estrela só vem com todas as tarefas, aparece o popup e some se desfizer", async ({ browser }) => {
  const { context, page } = await openAs(browser, emails.ana);
  await page.locator("li[data-status]", { hasText: "Guardar os brinquedos" }).getByRole("button", { name: "Feito" }).click();
  await expect(page.getByTestId("award-popup")).toHaveCount(0); // falta uma tarefa

  await page.locator("li[data-status]", { hasText: "Ler um livro" }).getByRole("button", { name: "Feito" }).click();
  await expect(page.getByTestId("award-popup")).toContainText("estrela hoje");
  await expect(page.getByTestId("award-popup")).toHaveCount(0, { timeout: 10_000 }); // fecha sozinho

  await page.getByRole("link", { name: "Conquistas" }).click();
  await expect(page.getByTestId("count-star")).toHaveText("1");
  await expect(page.getByTestId("count-medal")).toHaveText("0");

  // Desfazer antes da meia-noite tira a estrela.
  await page.getByRole("link", { name: "Tarefas" }).click();
  await page.locator("li[data-status]", { hasText: "Ler um livro" }).getByRole("button", { name: "Desfazer" }).click();
  await page.getByRole("link", { name: "Conquistas" }).click();
  await expect(page.getByTestId("count-star")).toHaveText("0");
  await context.close();
});

test("lista de participantes: foto, nome e totais, sem posição; o admin tira e põe o filho", async ({ browser }) => {
  const aurelia = await openAs(browser, emails.ana);
  // Volta a ganhar a estrela para ter o que mostrar.
  for (const name of ["Guardar os brinquedos", "Ler um livro"]) {
    const row = aurelia.page.locator("li[data-status]", { hasText: name });
    if (await row.getByRole("button", { name: "Feito" }).count()) await row.getByRole("button", { name: "Feito" }).click();
  }
  await expect(aurelia.page.getByTestId("award-popup")).toBeVisible(); // a estrela já está gravada
  await aurelia.page.getByRole("link", { name: "Conquistas" }).click();
  const mine = aurelia.page.locator("[data-ranking-row]", { hasText: "Aurelia" });
  await expect(mine).toHaveCount(1);
  await expect(mine.getByLabel("1 estrelas")).toBeVisible();
  await expect(aurelia.page.locator("[data-ranking-row]", { hasText: "Benicio" })).toHaveCount(1);
  await expect(aurelia.page.getByText(/\dº/)).toHaveCount(0); // ordena, mas não classifica

  // Só o primeiro nome aparece.
  await expect(mine).not.toContainText("Aurelia C");

  const admin = await openAs(browser, emails.admin);
  await admin.page.getByRole("link", { name: "Conquistas" }).click();
  await expect(admin.page).toHaveURL(/\/conquistas$/);
  await admin.page.getByRole("link", { name: "Aurelia C" }).click();
  await expect(admin.page).toHaveURL(/conquistas\?filho=/);
  await expect(admin.page.getByTestId("count-star")).toHaveText("1");
  // A chave fica no topo, junto do filho escolhido; embaixo o admin vê os dois filhos.
  await expect(admin.page.locator("[data-ranking-row]")).toHaveCount(2);
  await expect(admin.page.getByRole("switch")).toHaveCount(1);
  const chave = admin.page.getByRole("switch", { name: /Aurelia C aparece na lista/ });
  await expect(chave).toHaveAttribute("aria-checked", "true");
  await chave.click();
  await expect(chave).toHaveAttribute("aria-checked", "false");
  await expect(admin.page.locator("[data-ranking-row]")).toHaveCount(2); // continua ali, para poder voltar

  // Tirada da lista, ela não vê os outros e os outros não a veem.
  await aurelia.page.reload();
  await expect(aurelia.page.locator("[data-ranking-row]")).toHaveCount(0);
  const benicio = await openAs(browser, emails.beto);
  await benicio.page.getByRole("link", { name: "Conquistas" }).click();
  await expect(benicio.page.locator("[data-ranking-row]", { hasText: "Benicio" })).toHaveCount(1);
  await expect(benicio.page.locator("[data-ranking-row]", { hasText: "Aurelia" })).toHaveCount(0);

  // A foto de quem saiu da lista não é servida; a de quem está nela, só com login.
  const outsider = await browser.newContext({ ...test.info().project.use });
  expect((await outsider.request.get("/api/foto/participante/qualquer-id")).status()).toBe(401);
  expect((await benicio.page.request.get("/api/foto/participante/id-que-nao-existe")).status()).toBe(404);
  await outsider.close();

  await chave.click(); // volta a pôr
  await expect(chave).toHaveAttribute("aria-checked", "true");
  await aurelia.page.reload();
  await expect(aurelia.page.locator("[data-ranking-row]", { hasText: "Aurelia" })).toHaveCount(1);
  await aurelia.context.close();
  await benicio.context.close();
  await admin.context.close();
});

test("admin abona o dia e o filho vê o aviso", async ({ browser }) => {
  const admin = await openAs(browser, emails.admin);
  await admin.page.getByRole("link", { name: "Aurelia C" }).click();
  await expect(admin.page).toHaveURL(/filho=/);
  await admin.page.getByRole("link", { name: "Semana" }).click();
  await expect(admin.page).toHaveURL(/periodo=semana/);
  const todayCell = admin.page.locator("li[aria-label^='Dia'] button[aria-pressed='true']");
  await expect(todayCell).toBeVisible(); // hoje já vem selecionado
  await admin.page.getByRole("button", { name: "Abonar este dia" }).click();
  await admin.page.getByLabel("Motivo (opcional)").fill("Doente");
  await admin.page.getByRole("button", { name: "Abonar", exact: true }).click();
  await expect(admin.page.getByText("Dia abonado: Doente")).toBeVisible();

  const ana = await openAs(browser, emails.ana);
  await expect(ana.page.getByText("Hoje foi abonado: Doente")).toBeVisible();

  await admin.page.getByRole("button", { name: "Remover abono" }).click();
  await expect(admin.page.getByRole("button", { name: "Abonar este dia" })).toBeVisible();
  await ana.page.reload();
  await expect(ana.page.getByText("Hoje foi abonado")).toHaveCount(0);
  await ana.context.close();
  await admin.context.close();
});
