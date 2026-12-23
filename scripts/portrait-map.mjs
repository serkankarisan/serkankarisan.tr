// Portrenin karakter haritası. Çalıştırma: `npm run portrait-map`.
// `content/site.json` `hero.photo` görselinden `content/portrait.json` üretir: her hane o noktanın parlaklığı
// (0-f), boşluk = saydam zemin. Fotoğraf değişince yeniden çalıştırılır; aynı fotoğrafta dosya değişmez.
// Yöntem: Playwright'ın Chromium'u görseli harita boyuna küçültür (yeni paket yok). Parlaklık, saydam olmayan
// noktaların %1 ile %95'lik değerleri arasına yayılır.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const COLS = 104;
const CELL_RATIO = 1.72; // karakter hücresinin boyu / eni
const OPAQUE = 96;
const MIME = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

const root = new URL("..", import.meta.url);
const file = (path) => fileURLToPath(new URL(path, root));
const { photo } = JSON.parse(readFileSync(file("content/site.json"), "utf8")).hero;
const mime = MIME[extname(photo).toLowerCase()];
if (!mime) throw new Error(`Desteklenmeyen fotoğraf türü: ${photo}`);

const browser = await chromium.launch();
let grid;
try {
  const page = await browser.newPage();
  grid = await page.evaluate(
    async ({ src, cols, ratio }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const rows = Math.round((cols * image.naturalHeight) / image.naturalWidth / ratio);
      const canvas = document.createElement("canvas");
      canvas.width = cols;
      canvas.height = rows;
      const g = canvas.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(image, 0, 0, cols, rows);
      return { rows, data: [...g.getImageData(0, 0, cols, rows).data] };
    },
    { src: `data:${mime};base64,${readFileSync(file(`content/images/${photo}`)).toString("base64")}`, cols: COLS, ratio: CELL_RATIO }
  );
} finally {
  await browser.close();
}

const points = Array.from({ length: COLS * grid.rows }, (_, i) => {
  const [r, g, b, a] = grid.data.slice(i * 4, i * 4 + 4);
  return a > OPAQUE ? 0.299 * r + 0.587 * g + 0.114 * b : null;
});
const sorted = points.filter((v) => v !== null).sort((a, b) => a - b);
const quantile = (f) => sorted[Math.floor(f * (sorted.length - 1))];
const low = quantile(0.01);
const span = Math.max(1, quantile(0.95) - low);
const digit = (v) => (v === null ? " " : Math.max(0, Math.min(15, Math.round(((v - low) / span) * 15))).toString(16));
const map = Array.from({ length: grid.rows }, (_, y) => points.slice(y * COLS, (y + 1) * COLS).map(digit).join(""));

const output = `${JSON.stringify({ cols: COLS, rows: grid.rows, map }, null, 2)}\n`;
const target = file("content/portrait.json");
if (existsSync(target) && readFileSync(target, "utf8").replace(/\r\n/g, "\n") === output) {
  console.log("Değişen dosya: 0 (content/portrait.json güncel).");
} else {
  writeFileSync(target, output);
  console.log(`content/portrait.json yazıldı: ${COLS}x${grid.rows}. Değişen dosya: 1.`);
}
