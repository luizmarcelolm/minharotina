import { expect, test, type Browser, type Page } from "@playwright/test";
import { PASSWORD, cleanup, createAccount, resetRateLimit, testEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

type Person = { email: string; name: string; color: string; role: "superadmin" | "admin" | "user" };

const people: Record<string, Person> = {
  super: { email: testEmail("p-super"), name: "Zelia Super", color: "#ff0000", role: "superadmin" },
  admin: { email: testEmail("p-admin"), name: "Bruno Admin", color: "#00ff00", role: "admin" },
  filho: { email: testEmail("p-filho"), name: "Carla Filha", color: "#0000ff", role: "user" },
};

test.beforeAll(async () => {
  const superId = await createAccount({ ...people.super, createdBy: null });
  const adminId = await createAccount({ ...people.admin, createdBy: superId });
  await createAccount({ ...people.filho, createdBy: adminId });
});

test.afterAll(async () => {
  await cleanup();
});

async function openAs(browser: Browser, person: Person) {
  await resetRateLimit();
  const context = await browser.newContext({ ...test.info().project.use });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/hoje$/);
  return { context, page };
}

/** Imagem grande (1600x1000) de uma cor só, criada no próprio navegador. */
async function bigImage(page: Page, color: string): Promise<Buffer> {
  const dataUrl = await page.evaluate((c) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1000;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1600, 1000);
    return canvas.toDataURL("image/png");
  }, color);
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

/** Lê /api/foto como a pessoa logada e devolve tamanho, pixel do meio e hash simples. */
async function readOwnPhoto(page: Page, query = "") {
  return page.evaluate(async (q) => {
    const response = await fetch(`/api/foto${q}`);
    if (!response.ok) return { status: response.status };
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    const [r, g, b] = ctx.getImageData(bitmap.width >> 1, bitmap.height >> 1, 1, 1).data;
    return {
      status: response.status,
      type: blob.type,
      width: bitmap.width,
      height: bitmap.height,
      pixel: [r, g, b],
      size: blob.size,
    };
  }, query);
}

for (const person of Object.values(people)) {
  test(`${person.role}: vê a inicial, troca a foto e vê a própria foto`, async ({ browser }) => {
    const { context, page } = await openAs(browser, person);
    const bar = page.locator("header");

    await expect(bar).toContainText(person.name);
    await expect(bar).toContainText(person.name[0]);
    expect((await readOwnPhoto(page)).status).toBe(404);

    await page.locator("header").getByRole("button", { name: "Editar perfil" }).click();
    await page.getByLabel("Escolher foto").setInputFiles({
      name: "grande.png",
      mimeType: "image/png",
      buffer: await bigImage(page, person.color),
    });
    await expect(page.getByText("Foto atualizada.")).toBeVisible();

    const photo = await readOwnPhoto(page);
    expect(photo.status).toBe(200);
    expect(photo.type).toBe("image/jpeg");
    expect(Math.max(photo.width!, photo.height!)).toBe(512);
    // Cada papel recebe a cor que enviou, nunca a de outro.
    const [r, g, b] = photo.pixel!;
    const expected = person.color;
    expect(r > 200).toBe(expected[1] === "f");
    expect(g > 200).toBe(expected[3] === "f");
    expect(b > 200).toBe(expected[5] === "f");

    await page.reload();
    await expect(page.locator("header img")).toBeVisible();
    await context.close();
  });
}

test("um usuário não lê a foto do outro", async ({ browser, request }) => {
  const admin = await openAs(browser, people.admin);
  const filho = await openAs(browser, people.filho);

  const adminPhoto = await readOwnPhoto(admin.page);
  const filhoPhoto = await readOwnPhoto(filho.page);
  expect(adminPhoto.pixel).not.toEqual(filhoPhoto.pixel);

  // Pedir com o id do outro não muda nada: a rota só devolve a foto de quem está logado.
  const sneaky = await readOwnPhoto(filho.page, "?id=outra-pessoa&userId=outra-pessoa");
  expect(sneaky.pixel).toEqual(filhoPhoto.pixel);

  // Sem login, não vê nada.
  const anonymous = await request.get("/api/foto");
  expect(anonymous.status()).toBe(401);

  await admin.context.close();
  await filho.context.close();
});

test("trocar nome e sair", async ({ browser }) => {
  const { context, page } = await openAs(browser, people.filho);
  await page.locator("header").getByRole("button", { name: "Editar perfil" }).click();
  await page.getByLabel("Trocar nome").fill("Carla Nova");
  await page.getByRole("button", { name: "Salvar nome" }).click();
  await expect(page.getByText("Nome atualizado.")).toBeVisible();
  await expect(page.locator("header")).toContainText("Carla Nova");
  await page.getByRole("dialog").getByRole("button", { name: "Fechar" }).click();

  await page.getByRole("link", { name: "Perfil" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/hoje");
  await expect(page).toHaveURL(/\/login$/);
  await context.close();
});

test("recusa arquivo que não é imagem", async ({ browser }) => {
  const { context, page } = await openAs(browser, people.admin);
  await page.locator("header").getByRole("button", { name: "Editar perfil" }).click();
  await page.getByLabel("Escolher foto").setInputFiles({
    name: "texto.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("isto não é uma imagem"),
  });
  await expect(page.getByText("Não foi possível ler esta imagem.")).toBeVisible();
  await context.close();
});
