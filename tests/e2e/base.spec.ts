import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  PASSWORD,
  cleanup,
  createSuperadmin,
  expireInvitesOf,
  createChildViaUi,
  resetRateLimit,
  testEmail,
} from "./helpers";

const INVALID = "Convite inválido ou expirado. Peça um novo.";

test.describe.configure({ mode: "serial" });

let superId = "";
const superEmail = testEmail("super");
const adminEmail = testEmail("admin");
const userEmail = testEmail("filho");

test.beforeAll(async () => {
  superId = await createSuperadmin(superEmail);
});

test.afterAll(async () => {
  await cleanup();
});

async function login(page: Page, email: string, password = PASSWORD) {
  await resetRateLimit();
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function newInviteLink(page: Page, type: "admin" | "user"): Promise<string> {
  await page.getByRole("radio", { name: type === "admin" ? "Admin" : "Usuário (filho)" }).check({ force: true });
  await page.getByRole("button", { name: /Gerar (convite|link)/ }).click();
  const field = page.getByLabel("Link do convite");
  await expect(field).toBeVisible();
  return field.inputValue();
}

async function signUp(browser: Browser, link: string, name: string, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(link);
  await page.getByLabel("Nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel(/Senha/).fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/hoje$/);
  return { context, page };
}

test("login mostra o título e cadastro sem convite é recusado", async ({ page, request }) => {
  await page.goto("/login");
  await expect(page).toHaveTitle("Minha Rotina");
  await expect(page.getByRole("heading", { name: "Minha Rotina" })).toBeVisible();

  const response = await request.post("/api/auth/sign-up/email", {
    data: { name: "Invasor", email: testEmail("invasor"), password: PASSWORD },
  });
  expect(response.ok()).toBe(false);

  await page.goto("/convite/" + "a".repeat(43));
  await expect(page.getByText(INVALID)).toBeVisible();
});

test("fluxo de convites, papéis e bloqueio", async ({ page, browser }) => {
  // Superadmin entra e chega ao Sistema por dentro do Perfil.
  await login(page, superEmail);
  await expect(page).toHaveURL(/\/hoje$/);
  await page.getByRole("link", { name: "Perfil" }).click();
  await page.getByRole("link", { name: "Sistema" }).click();
  await expect(page.getByRole("heading", { name: "Sistema" })).toBeVisible();

  // Convites ficam em Perfil: o superadmin escolhe se a pessoa entra como admin ou como filho.
  await page.getByRole("link", { name: "Perfil" }).click();
  await expect(page.getByRole("radio", { name: "Admin" })).toHaveCount(1);
  await expect(page.getByRole("radio", { name: "Usuário (filho)" })).toHaveCount(1);

  // Convite de admin: funciona uma vez e depois é recusado.
  const adminLink = await newInviteLink(page, "admin");
  const admin = await signUp(browser, adminLink, "Admin Teste", adminEmail);
  const reuse = await browser.newContext();
  const reusePage = await reuse.newPage();
  await reusePage.goto(adminLink);
  await expect(reusePage.getByText(INVALID)).toBeVisible();
  await reuse.close();

  // Convite cancelado é recusado.
  const cancelledLink = await newInviteLink(page, "admin");
  await page.reload();
  await page.getByRole("button", { name: "Cancelar" }).first().click();
  await expect(page.getByRole("button", { name: "Cancelar" })).toHaveCount(0); // já saiu da lista
  const cancelled = await browser.newContext();
  const cancelledPage = await cancelled.newPage();
  await cancelledPage.goto(cancelledLink);
  await expect(cancelledPage.getByText(INVALID)).toBeVisible();
  await cancelled.close();

  // Convite vencido é recusado.
  const expiredLink = await newInviteLink(page, "admin");
  await expireInvitesOf(superId);
  const expired = await browser.newContext();
  const expiredPage = await expired.newPage();
  await expiredPage.goto(expiredLink);
  await expect(expiredPage.getByText(INVALID)).toBeVisible();
  await expired.close();

  // Admin: barra Hoje · Tarefas · Conquistas · Perfil, sem Sistema, e /sistema volta para o início.
  const nav = admin.page.locator("nav");
  await expect(nav.getByRole("link")).toHaveText(["Hoje", "Tarefas", "Conquistas", "Perfil"]);
  await admin.page.goto("/sistema");
  await expect(admin.page).toHaveURL(/\/hoje$/);

  // Admin cria o filho primeiro e depois gera o link dele.
  await createChildViaUi(admin.page, "Filho Teste");
  await admin.page.getByRole("link", { name: "Perfil" }).click();
  const userLink = await newInviteLink(admin.page, "user");
  const child = await signUp(browser, userLink, "Filho Teste", userEmail);

  // Filho: só as abas Tarefas, Conquistas e Perfil; sem a tela de tarefas do admin nem Sistema.
  await expect(child.page.getByText("Nada para hoje.")).toBeVisible();
  await expect(child.page.locator("nav a")).toHaveText(["Tarefas", "Conquistas", "Perfil"]);
  for (const path of ["/tarefas", "/sistema"]) {
    await child.page.goto(path);
    await expect(child.page).toHaveURL(/\/hoje$/);
  }

  // Superadmin bloqueia o admin: a sessão aberta cai e o login é recusado.
  await page.goto("/sistema");
  await page.getByRole("button", { name: "Bloquear" }).first().click();
  await expect(page.getByRole("button", { name: "Desbloquear" })).toBeVisible();
  await admin.page.goto("/perfil");
  await expect(admin.page).toHaveURL(/\/login$/);
  await login(admin.page, adminEmail);
  await expect(admin.page.getByText("Conta bloqueada.")).toBeVisible();

  // O filho continua entrando.
  await child.page.goto("/hoje");
  await expect(child.page.getByText("Nada para hoje.")).toBeVisible();

  await admin.context.close();
  await child.context.close();
});

test("superadmin também convida usuário", async ({ page, browser }) => {
  await login(page, superEmail);
  await expect(page).toHaveURL(/\/hoje$/);
  await createChildViaUi(page, "Filho do Super");
  await page.getByRole("link", { name: "Perfil" }).click();
  const link = await newInviteLink(page, "user");
  const child = await signUp(browser, link, "Filho do Super", testEmail("filho-super"));
  await expect(child.page.getByText("Nada para hoje.")).toBeVisible();
  await child.context.close();
});
