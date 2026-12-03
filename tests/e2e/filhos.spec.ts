import { expect, test, type Browser, type Page } from "@playwright/test";
import { isPlaceholderEmail } from "../../lib/children";
import { toMask } from "../../lib/week";
import {
  PASSWORD,
  checksOf,
  cleanup,
  createAccount,
  createChildViaUi,
  createPendingChild,
  createTaskRow,
  hasCredential,
  inviteOf,
  resetRateLimit,
  tasksOf,
  testEmail,
  userExists,
  userRow,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const emails = {
  super: testEmail("c-super"),
  adminA: testEmail("c-admin-a"),
  adminZ: testEmail("c-admin-z"),
  davi: testEmail("c-davi"),
  sol: testEmail("c-sol"),
};
const ids = { super: "", adminA: "", adminZ: "", zeca: "", davi: "", eva: "", sol: "" };

test.beforeAll(async () => {
  ids.super = await createAccount({ email: emails.super, name: "Super C", role: "superadmin", createdBy: null });
  ids.adminA = await createAccount({ email: emails.adminA, name: "Admin CA", role: "admin", createdBy: ids.super });
  ids.adminZ = await createAccount({ email: emails.adminZ, name: "Admin CZ", role: "admin", createdBy: ids.super });
  // Filho sem conta de OUTRA família.
  ids.zeca = await createPendingChild({ name: "Zeca", createdBy: ids.adminZ, groupId: ids.adminZ });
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

async function addTask(page: Page, name: string, days: readonly string[]) {
  const form = page.locator("section", { hasText: "Nova tarefa" });
  await form.getByLabel("Nome da tarefa").fill(name);
  for (const day of days) await form.getByLabel(day, { exact: true }).check({ force: true });
  await form.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(page.locator("li", { hasText: name }).first()).toBeVisible();
}

const ALL = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

test("primeiro o filho e as tarefas; depois o link, escolhendo o filho", async ({ browser }) => {
  const a = await openAs(browser, emails.adminA);
  await a.page.goto("/tarefas");
  await expect(a.page.getByText("Comece criando o seu filho")).toBeVisible();

  ids.davi = await createChildViaUi(a.page, "Davi");
  await expect(a.page.getByText("Davi ainda não tem conta.")).toBeVisible();
  await addTask(a.page, "Escovar os dentes", ALL);

  // O filho existe sem conta: sem senha, com e-mail provisório, na família do admin.
  let child = (await userRow(ids.davi))!;
  expect(child.pending).toBe(true);
  expect(isPlaceholderEmail(child.email)).toBe(true);
  expect(child.groupId).toBe(ids.adminA);
  expect(child.rankingVisible).toBe(true); // a pergunta de criar o filho vem marcada
  expect(await hasCredential(ids.davi)).toBe(false);
  expect(await tasksOf(ids.davi)).toHaveLength(1);

  // Sem conta, ele não aparece no acompanhamento de Hoje.
  await a.page.goto("/hoje");
  await expect(a.page.getByText("Convide um usuário em Perfil para acompanhar a rotina.")).toBeVisible();

  // Em Perfil, ele aparece aguardando cadastro.
  await a.page.goto("/perfil");
  await expect(a.page.locator(`li[data-user="${ids.davi}"]`)).toContainText("Aguardando cadastro");

  // O atalho da tela Tarefas já leva ao link com o filho escolhido.
  await a.page.goto(`/tarefas?filho=${ids.davi}`);
  await a.page.getByRole("link", { name: "Gerar o link de cadastro" }).click();
  await expect(a.page).toHaveURL(/\/perfil\?filho=/);
  await expect(a.page.getByLabel("Para qual filho é este link?")).toContainText("Davi");
  // Ao gerar o link o admin escolhe se o filho aparece na lista de conquistas.
  await expect(a.page.getByLabel(/Aparecer na lista de conquistas/)).toBeChecked();
  await a.page.getByLabel(/Aparecer na lista de conquistas/).uncheck();
  await a.page.getByRole("button", { name: "Gerar link para Davi" }).click();
  const link = await a.page.getByLabel("Link do convite").inputValue();
  expect((await inviteOf(ids.davi))?.role).toBe("user");
  expect((await userRow(ids.davi))?.rankingVisible).toBe(false);

  // Quem abre o link assume o Davi, com as tarefas que já estavam prontas.
  const kidContext = await browser.newContext({ ...test.info().project.use });
  const kid = await kidContext.newPage();
  await kid.goto(link);
  await expect(kid.getByText("Cadastro de Davi")).toBeVisible();
  await expect(kid.getByLabel("Nome")).toHaveValue("Davi");
  await kid.getByLabel("E-mail").fill(emails.davi);
  await kid.getByLabel(/Senha/).fill(PASSWORD);
  await kid.getByRole("button", { name: "Criar conta" }).click();
  await expect(kid).toHaveURL(/\/hoje$/);
  await expect(kid.locator("li[data-status]", { hasText: "Escovar os dentes" })).toBeVisible();

  // A mesma pessoa (mesmo id), agora com conta, família e dono preservados.
  child = (await userRow(ids.davi))!;
  expect(child.pending).toBe(false);
  expect(child.email).toBe(emails.davi);
  expect(child.groupId).toBe(ids.adminA);
  expect(child.createdBy).toBe(ids.adminA);
  expect(await hasCredential(ids.davi)).toBe(true);
  expect((await inviteOf(ids.davi))?.usedBy).toBe(ids.davi);
  expect(await tasksOf(ids.davi)).toHaveLength(1);

  // O link só vale uma vez.
  const reuse = await browser.newContext();
  const reusePage = await reuse.newPage();
  await reusePage.goto(link);
  await expect(reusePage.getByText("Convite inválido ou expirado. Peça um novo.")).toBeVisible();
  await reuse.close();

  // Agora o admin acompanha o Davi em Hoje.
  await a.page.goto("/hoje");
  await expect(a.page.getByText("Rotina de Davi")).toBeVisible();
  await kidContext.close();
  await a.context.close();
});

test("duplicar um filho copia as tarefas e muda só o nome", async ({ browser }) => {
  // Uma segunda tarefa com dias diferentes, para conferir que a cópia leva os dias.
  await createTaskRow({ userId: ids.davi, name: "Arrumar a cama", description: "Antes do café", days: [0, 2], position: 2 });
  const a = await openAs(browser, emails.adminA);
  await a.page.goto(`/tarefas?filho=${ids.davi}`);
  await expect(a.page.getByText("Tarefas de Davi", { exact: true })).toBeVisible();

  await a.page.getByLabel("Nome do novo filho").fill("Eva");
  await a.page.getByRole("button", { name: "Duplicar tarefas" }).click();
  await expect(a.page.getByText("Tarefas de Eva", { exact: true })).toBeVisible();
  await expect(a.page.getByText("Eva ainda não tem conta.")).toBeVisible();
  ids.eva = new URL(a.page.url()).searchParams.get("filho")!;
  expect(ids.eva).not.toBe(ids.davi);

  // As mesmas tarefas, em nome da Eva, sem conta e na mesma família.
  await expect(a.page.locator("li", { hasText: "Escovar os dentes" }).first()).toBeVisible();
  await expect(a.page.locator("li", { hasText: "Arrumar a cama" }).first()).toBeVisible();
  const eva = (await userRow(ids.eva))!;
  expect([eva.pending, eva.groupId, eva.createdBy]).toEqual([true, ids.adminA, ids.adminA]);
  const davi = await tasksOf(ids.davi);
  const copia = await tasksOf(ids.eva);
  const resumo = (rows: typeof davi) => rows.map((t) => [t.name, t.description, t.days, t.position]).sort();
  expect(resumo(copia)).toEqual(resumo(davi));
  expect(copia.map((t) => t.id).some((id) => davi.map((d) => d.id).includes(id))).toBe(false);
  expect(copia.find((t) => t.name === "Arrumar a cama")!.days).toBe(toMask([0, 2]));

  // As cópias são independentes: mudar a da Eva não muda a do Davi.
  const card = a.page.locator("li", { hasText: "Arrumar a cama" }).first();
  await card.locator("summary").click();
  await card.getByLabel("Nome da tarefa").fill("Arrumar o quarto");
  await card.getByRole("button", { name: "Salvar" }).click();
  await expect.poll(async () => (await tasksOf(ids.eva)).map((t) => t.name).sort()).toEqual(["Arrumar o quarto", "Escovar os dentes"]);
  expect((await tasksOf(ids.davi)).map((t) => t.name).sort()).toEqual(["Arrumar a cama", "Escovar os dentes"]);

  // Tarefa que roda hoje já tem a marcação de hoje na cópia, como no original.
  const escovar = copia.find((t) => t.name === "Escovar os dentes")!;
  expect(await checksOf(escovar.id)).toHaveLength(1);
  await a.context.close();
});

test("o link só pode ser de um filho sem conta da própria família", async ({ browser }) => {
  const a = await openAs(browser, emails.adminA);
  await a.page.goto("/perfil");
  const select = a.page.getByLabel("Para qual filho é este link?");
  // Só a Eva (sem conta). O Davi já tem conta e o Zeca é de outra família.
  await expect(select.locator("option")).toHaveText(["Eva"]);
  // Espera o React assumir a tela: mexer no select antes disso faz a hidratação apagar a opção forjada.
  await select.evaluate(
    (el) =>
      new Promise<void>((resolve) => {
        const ready = () => Object.keys(el).some((key) => key.startsWith("__reactProps"));
        if (ready()) return resolve();
        const timer = setInterval(() => ready() && (clearInterval(timer), resolve()), 50);
      }),
  );

  // Forçar o filho de outra família é recusado pelo servidor.
  await select.evaluate((el, value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = "Zeca";
    el.appendChild(option);
  }, ids.zeca);
  await select.selectOption(ids.zeca);
  await a.page.getByRole("button", { name: /Gerar link para/ }).click();
  await expect(a.page.getByRole("alert").filter({ hasText: "Sem permissão." })).toBeVisible();
  expect(await inviteOf(ids.zeca)).toBeNull();

  // O Davi, que já tem conta, também não pode receber outro link.
  await select.evaluate((el, value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = "Davi";
    el.appendChild(option);
  }, ids.davi);
  await select.selectOption(ids.davi);
  await a.page.getByRole("button", { name: /Gerar link para/ }).click();
  await expect(a.page.getByRole("alert").filter({ hasText: "Sem permissão." })).toBeVisible();
  expect((await inviteOf(ids.davi))?.usedBy).toBe(ids.davi); // só o convite antigo, já usado
  await a.context.close();
});

test("excluir um filho sem conta apaga as tarefas dele e só dele", async ({ browser }) => {
  const a = await openAs(browser, emails.adminA);
  await a.page.goto("/perfil");
  const card = a.page.locator(`li[data-user="${ids.eva}"]`);
  await card.getByRole("button", { name: "Excluir Eva" }).click();
  await a.page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(card).toHaveCount(0);
  expect(await userExists(ids.eva)).toBe(false);
  expect(await tasksOf(ids.eva)).toHaveLength(0);
  expect(await userExists(ids.davi)).toBe(true);
  expect(await tasksOf(ids.davi)).toHaveLength(2);
  await a.context.close();
});

test("superadmin também cria o filho primeiro e escolhe o filho no link", async ({ browser }) => {
  const s = await openAs(browser, emails.super);
  ids.sol = await createChildViaUi(s.page, "Sol");
  await s.page.goto("/perfil");
  await s.page.getByLabel("Para qual filho é este link?").selectOption({ label: "Sol" });
  await s.page.getByRole("button", { name: "Gerar link para Sol" }).click();
  const link = await s.page.getByLabel("Link do convite").inputValue();

  const kidContext = await browser.newContext({ ...test.info().project.use });
  const kid = await kidContext.newPage();
  await kid.goto(link);
  await expect(kid.getByText("Cadastro de Sol")).toBeVisible();
  await kid.getByLabel("E-mail").fill(emails.sol);
  await kid.getByLabel(/Senha/).fill(PASSWORD);
  await kid.getByRole("button", { name: "Criar conta" }).click();
  await expect(kid).toHaveURL(/\/hoje$/);

  // O filho do superadmin não tem família: o admin A não o vê.
  const sol = (await userRow(ids.sol))!;
  expect([sol.pending, sol.groupId, sol.createdBy]).toEqual([false, null, ids.super]);
  await kidContext.close();
  await s.context.close();

  const a = await openAs(browser, emails.adminA);
  await a.page.goto("/tarefas");
  await expect(a.page.getByText("Sol")).toHaveCount(0);
  await a.context.close();
});
