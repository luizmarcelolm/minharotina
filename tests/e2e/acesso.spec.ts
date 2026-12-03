import { expect, test, type Browser } from "@playwright/test";
import { PASSWORD, cleanup, createAccount, createChildViaUi, idByEmail, resetRateLimit, testEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

const emails = { admin: testEmail("a-admin"), esposa: testEmail("a-esposa") };
let adminId = "";
let yaraId = "";

test.beforeAll(async () => {
  adminId = await createAccount({ email: emails.admin, name: "Admin AC", role: "admin", createdBy: null });
  await createAccount({ email: testEmail("a-xavier"), name: "Xavier AC", role: "user", createdBy: adminId });
  yaraId = await createAccount({ email: testEmail("a-yara"), name: "Yara AC", role: "user", createdBy: adminId });
});

test.afterAll(async () => {
  await cleanup();
});

async function login(browser: Browser, email: string) {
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

test("convite de admin escolhe os filhos: a esposa só vê os marcados", async ({ browser }) => {
  const admin = await login(browser, emails.admin);
  await admin.page.goto("/perfil");
  await admin.page.getByRole("radio", { name: "Admin" }).check({ force: true });
  // Começa com todos marcados; o admin tira a Yara.
  await expect(admin.page.getByRole("checkbox", { name: "Xavier AC" })).toBeChecked();
  await expect(admin.page.getByRole("checkbox", { name: "Yara AC" })).toBeChecked();
  await admin.page.getByRole("checkbox", { name: "Yara AC" }).uncheck({ force: true });
  await admin.page.getByRole("button", { name: "Gerar convite de admin" }).click();
  const link = await admin.page.getByLabel("Link do convite").inputValue();

  const context = await browser.newContext({ ...test.info().project.use });
  const page = await context.newPage();
  await page.goto(link);
  await page.getByLabel("Nome").fill("Esposa AC");
  await page.getByLabel("E-mail").fill(emails.esposa);
  await page.getByLabel(/Senha/).fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/hoje$/);

  await expect(page.getByText("Rotina de Xavier AC", { exact: true })).toBeVisible();
  await expect(page.getByText("Yara AC")).toHaveCount(0);
  // Pedir a Yara pelo endereço não adianta: cai no filho que ela pode ver.
  await page.goto(`/tarefas?filho=${yaraId}`);
  await expect(page.getByText("Tarefas de Xavier AC", { exact: true })).toBeVisible();
  await expect(page.getByText("Yara AC")).toHaveCount(0);
  await context.close();
  await admin.context.close();
});

test("o admin que abriu a família muda a lista depois", async ({ browser }) => {
  const admin = await login(browser, emails.admin);
  await admin.page.goto("/perfil");
  const esposaId = (await idByEmail(emails.esposa))!;
  const card = admin.page.locator(`li[data-admin="${esposaId}"]`);
  await expect(card.getByRole("checkbox", { name: "Xavier AC" })).toBeChecked();
  await expect(card.getByRole("checkbox", { name: "Yara AC" })).not.toBeChecked();
  const yara = card.getByRole("checkbox", { name: "Yara AC" });
  await expect(async () => {
    await card.locator("label", { hasText: "Yara AC" }).click();
    await expect(yara).toBeChecked({ timeout: 1000 });
  }).toPass();
  await card.getByRole("button", { name: "Salvar filhos" }).click();
  await expect(card.getByText("Salvo.")).toBeVisible();

  const esposa = await login(browser, emails.esposa);
  await expect(esposa.page.getByRole("navigation", { name: "Escolher filho" }).getByRole("link", { name: "Yara AC", exact: true })).toBeVisible();
  await esposa.context.close();
  await admin.context.close();
});

test("filho criado pela esposa também aparece para o admin", async ({ browser }) => {
  const esposa = await login(browser, emails.esposa);
  await createChildViaUi(esposa.page, "Zeca AC");

  const admin = await login(browser, emails.admin);
  await admin.page.goto("/tarefas");
  await expect(admin.page.getByRole("navigation", { name: "Escolher filho" }).getByRole("link", { name: /Zeca AC/ })).toBeVisible();
  await esposa.context.close();
  await admin.context.close();
});
