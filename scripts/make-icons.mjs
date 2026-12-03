// Gera os ícones do app a partir de public/logo.png. Uso: node scripts/make-icons.mjs
// Usa o Chromium do Playwright para desenhar, então não precisa de biblioteca de imagem.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";

const BACKGROUND = "#0b1020";
const logo = readFileSync(new URL("../public/logo.png", import.meta.url)).toString("base64");

// `fill` é a parte do quadrado que o logo ocupa. O ícone "maskable" precisa de folga
// nas bordas, porque o Android recorta em círculo ou em outras formas.
const icons = [
  { file: "public/icon-192.png", size: 192, fill: 0.86 },
  { file: "public/icon-512.png", size: 512, fill: 0.86 },
  { file: "public/icon-maskable-512.png", size: 512, fill: 0.6 },
  { file: "app/apple-icon.png", size: 180, fill: 0.86 },
  { file: "app/icon.png", size: 96, fill: 0.9 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<img id="logo" src="data:image/png;base64,${logo}">`);
await page.waitForFunction(() => document.getElementById("logo").complete);

for (const { file, size, fill } of icons) {
  const dataUrl = await page.evaluate(
    ({ size, fill, background }) => {
      const img = document.getElementById("logo");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size, size);
      ctx.imageSmoothingQuality = "high";
      const side = size * fill;
      ctx.drawImage(img, (size - side) / 2, (size - side) / 2, side, side);
      return canvas.toDataURL("image/png");
    },
    { size, fill, background: BACKGROUND },
  );
  writeFileSync(new URL(`../${file}`, import.meta.url), Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(`${file} (${size}x${size})`);
}

await browser.close();
