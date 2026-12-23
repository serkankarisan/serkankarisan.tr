// Paylaşım görseli: `public/og-image.png`, 1200×630. Çalıştırma: `npm run og-image`.
// Ad, unvan, alan adı ve fotoğraf `content/`'ten; yazı tipi ve renkler sitenin kendisinden. Yeni paket yok.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const kok = fileURLToPath(new URL("..", import.meta.url));
const b64 = (yol) => readFileSync(`${kok}${yol}`).toString("base64");
const { meta, hero } = JSON.parse(readFileSync(`${kok}content/site.json`, "utf8").replace(/^\uFEFF/, ""));
const kacis = (metin) => metin.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const yazi = (dosya) => `@font-face{font-family:Geist;font-weight:100 900;src:url(data:font/woff2;base64,${b64(dosya)}) format("woff2")`;

const html = `<!doctype html><meta charset="utf-8"><style>
${yazi("src/fonts/geist-latin-ext.woff2")};unicode-range:U+0100-02BA,U+1E00-1E9F}
${yazi("src/fonts/geist-latin.woff2")};unicode-range:U+0000-00FF,U+0131,U+2000-206F}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:${meta.themeColor};color:#eef6f5;font-family:Geist}
svg,img{position:absolute}
img{right:40px;bottom:0;width:496px;-webkit-mask:linear-gradient(90deg,transparent,#000 9% 88%,transparent 99%)}
div{position:absolute;left:80px;top:0;bottom:0;width:600px;display:flex;flex-direction:column;justify-content:center}
h1{font-size:92px;line-height:1.05;font-weight:700}
p{font-size:36px;line-height:1.35;margin-top:28px;color:#7ff0e6;font-weight:500}
small{font-size:26px;margin-top:44px;color:#9fbdbd}
</style>
<svg width="1200" height="630" viewBox="0 0 1200 630"><path fill="#0b6a72" d="M760 90C880 20 1100 40 1170 170S1200 470 1200 630H680C640 520 610 420 640 300S670 140 760 90Z"/></svg>
<img alt="" src="data:image/webp;base64,${b64(`content/images/${hero.photo}`)}">
<div><h1>${kacis(meta.author)}</h1><p>${kacis(hero.role)}</p><small>${kacis(new URL(meta.siteUrl).host)}</small></div>`;

const tarayici = await chromium.launch();
try {
  const sayfa = await tarayici.newPage({ viewport: { width: 1200, height: 630 } });
  await sayfa.setContent(html);
  await sayfa.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
  const png = await sayfa.screenshot({ type: "png" });
  writeFileSync(`${kok}public/og-image.png`, png);
  console.log(`public/og-image.png: ${png.length} bayt`);
} finally {
  await tarayici.close();
}
