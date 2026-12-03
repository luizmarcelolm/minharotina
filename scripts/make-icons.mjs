// Gera os ícones do app a partir de public/app-icon.png. Uso: node scripts/make-icons.mjs
// Usa o Chromium do Playwright para desenhar, então não precisa de biblioteca de imagem.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app-icon.png", import.meta.url)).toString("base64");

// O desenho é um quadrado arredondado com uma folga transparente em volta. `scale` é quanto
// o arquivo original é ampliado (1.12 corta a folga e encosta o desenho nas bordas).
// - Ícones comuns ficam com cantos transparentes, como o desenho.
// - O do iPhone e o "maskable" ganham fundo sólido da cor do ícone: o iPhone não aceita
//   transparência, e o Android recorta o "maskable" na forma que quiser.
const icons = [
  { file: "public/icon-192.png", size: 192, scale: 1.12, solid: false },
  { file: "public/icon-512.png", size: 512, scale: 1.12, solid: false },
  { file: "public/icon-maskable-512.png", size: 512, scale: 0.8, solid: true },
  { file: "app/apple-icon.png", size: 180, scale: 1.12, solid: true },
  { file: "app/icon.png", size: 96, scale: 1.12, solid: false },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<img id="src" src="data:image/png;base64,${source}">`);
await page.waitForFunction(() => document.getElementById("src").complete);

for (const { file, size, scale, solid } of icons) {
  const dataUrl = await page.evaluate(
    ({ size, scale, solid }) => {
      const img = document.getElementById("src");
      // Cor do fundo do ícone: um ponto de dentro do desenho, perto da borda esquerda.
      const probe = document.createElement("canvas");
      probe.width = img.naturalWidth;
      probe.height = img.naturalHeight;
      const pctx = probe.getContext("2d");
      pctx.drawImage(img, 0, 0);
      const [r, g, b] = pctx.getImageData(Math.round(img.naturalWidth * 0.14), Math.round(img.naturalHeight * 0.5), 1, 1).data;

      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (solid) {
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(0, 0, size, size);
      }
      ctx.imageSmoothingQuality = "high";
      const side = size * scale;
      ctx.drawImage(img, (size - side) / 2, (size - side) / 2, side, side);
      return canvas.toDataURL("image/png");
    },
    { size, scale, solid },
  );
  writeFileSync(new URL(`../${file}`, import.meta.url), Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(`${file} (${size}x${size})`);
}

await browser.close();
