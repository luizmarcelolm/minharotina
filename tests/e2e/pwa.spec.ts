import { expect, test } from "@playwright/test";

type ManifestIcon = { src: string; sizes: string; type: string; purpose?: string };

test("manifest com o nome Minha Rotina e modo de app", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.name).toBe("Minha Rotina");
  expect(manifest.short_name).toBe("Minha Rotina");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");
  expect(manifest.lang).toBe("pt-BR");
  expect(manifest.background_color).toBe("#0b1020");
});

test("ícones do manifest existem e têm o tamanho declarado", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  const icons: ManifestIcon[] = manifest.icons;
  expect(icons.some((i) => i.sizes === "192x192")).toBe(true);
  expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "any")).toBe(true);
  expect(icons.some((i) => i.purpose === "maskable")).toBe(true);

  for (const icon of icons) {
    const response = await request.get(icon.src);
    expect(response.status(), icon.src).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    const png = await response.body();
    // A largura e a altura ficam no cabeçalho do PNG (bytes 16 a 24).
    const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
  }
});

test("a página liga o manifest e os ícones, e o título é Minha Rotina", async ({ page, request }) => {
  await page.goto("/login");
  await expect(page).toHaveTitle("Minha Rotina");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute("href", /icon/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0b1020");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Minha Rotina");

  // O ícone da aba e o do iPhone são servidos de verdade, como PNG.
  for (const selector of ['link[rel="icon"]', 'link[rel="apple-touch-icon"]']) {
    const href = await page.locator(selector).first().getAttribute("href");
    const response = await request.get(href!);
    expect(response.status(), selector).toBe(200);
    expect(response.headers()["content-type"], selector).toContain("image/png");
  }
});

test("o login mostra o logo e roda no tamanho de celular", async ({ page }) => {
  await page.goto("/login");
  const viewport = page.viewportSize()!;
  expect(viewport.width).toBeLessThan(500); // Pixel 7
  await expect(page.getByRole("heading", { name: "Minha Rotina" }).getByRole("img")).toBeVisible();
  // Sem rolagem para os lados.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
