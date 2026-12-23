// Görsel küçültme. Çalıştırma: `npm run optimize-images`.
//
// `content/images/` altında yalnız şunu yapar:
//   - `.png`, `.jpg`, `.jpeg` dosyayı WebP'ye çevirir (aynı ad, `.webp` uzantısı) ve özgün dosyayı siler.
//   - sınırı (`check-content.mjs` `GORSEL_SINIRI_BAYT`) aşan `.webp` dosyayı yeniden sıkıştırır.
//   - sınırı aşmayan `.webp` ve `.svg` dosyalara dokunmaz: ikinci koşuda değişen dosya 0.
// Yöntem: Playwright'ın Chromium'u dosyayı çözer, tuvale çizer, `toBlob("image/webp", kalite)` ile kodlar.
// En yüksek kaliteden başlar (1 = kayıpsız); sınıra sığan ilk kaliteyi alır; hiçbiri sığmazsa boyutu %15 küçültür.
// Yeni paket yok. Tarayıcı yoksa: `npx playwright install chromium`.
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { extname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { gorselDosyalari, GORSEL_SINIRI_BAYT } from "./check-content.mjs";

const kok = fileURLToPath(new URL("..", import.meta.url));
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const KALITELER = [1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.6, 0.5];
const EN_KUCUK_GENISLIK = 320;

const sinir = GORSEL_SINIRI_BAYT;
const goreli = (tam) => relative(kok, tam).split(sep).join("/");

// Her dosya için: işlenecek mi?
const adaylar = gorselDosyalari().filter((tam) => {
  const uzanti = extname(tam).toLowerCase();
  if (uzanti === ".svg") return false;
  if (uzanti === ".webp") return readFileSync(tam).length > sinir;
  return uzanti in MIME;
});

// Telefona küçük sürüm (`<ad>-kucuk.webp`): giriş fotoğrafı ve proje görselleri. Proje görselleri ayrıca orta boy
// (`<ad>-orta.webp`) alır: 3x telefon büyük görseli indirmesin. Görsel o boydan dar ya da eşitse sürüm üretilmez.
const KUCUK_EN = 720; // hız ölçümünün telefonunda (412 px, 1,75x) iki görsele de yeter
const ORTA_EN = 1200; // 3x telefonda kart (yaklaşık 350–390 px) 1050–1170 px ister
const jsonOku = (yol) => JSON.parse(readFileSync(`${kok}content/${yol}`, "utf8").replace(/^\uFEFF/, ""));
function surumler() {
  const webp = (yol) => `${kok}content/images/${yol.replace(/\.(png|jpe?g)$/i, ".webp")}`;
  const projeler = readdirSync(`${kok}content/projects`)
    .filter((ad) => ad.endsWith(".json"))
    .map((ad) => jsonOku(`projects/${ad}`).image)
    .filter(Boolean);
  const kucuk = [jsonOku("site.json").hero.photo, ...projeler].map((yol) => ({ tam: webp(yol), en: KUCUK_EN, ek: "-kucuk" }));
  const orta = projeler.map((yol) => ({ tam: webp(yol), en: ORTA_EN, ek: "-orta" }));
  return [...kucuk, ...orta].filter(({ tam }) => tam.endsWith(".webp"));
}

const tarayici = await chromium.launch();
let degisen = 0;
let basarisiz = 0;
try {
  const sayfa = await tarayici.newPage();
  for (const tam of adaylar) {
    const uzanti = extname(tam).toLowerCase();
    const girdi = readFileSync(tam);
    // Sayfa içinde: çöz, tuvale çiz, sınıra sığan ilk kaliteyle WebP'ye kodla.
    const sonuc = await sayfa.evaluate(
      async ({ b64, mime, sinirBayt, kaliteler, enKucuk }) => {
        const resim = new Image();
        resim.src = `data:${mime};base64,${b64}`;
        await resim.decode();
        let g = resim.naturalWidth;
        let y = resim.naturalHeight;
        for (;;) {
          const tuval = document.createElement("canvas");
          tuval.width = g;
          tuval.height = y;
          tuval.getContext("2d").drawImage(resim, 0, 0, g, y);
          for (const kalite of kaliteler) {
            const blob = await new Promise((coz) => tuval.toBlob(coz, "image/webp", kalite));
            if (blob && blob.size <= sinirBayt) {
              const veri = await new Promise((coz) => {
                const okuyucu = new FileReader();
                okuyucu.onload = () => coz(okuyucu.result.split(",")[1]);
                okuyucu.readAsDataURL(blob);
              });
              return { b64: veri, kalite, genislik: g, yukseklik: y };
            }
          }
          if (g <= enKucuk) return null;
          g = Math.round(g * 0.85);
          y = Math.round(y * 0.85);
        }
      },
      { b64: girdi.toString("base64"), mime: MIME[uzanti], sinirBayt: sinir, kaliteler: KALITELER, enKucuk: EN_KUCUK_GENISLIK }
    );
    if (!sonuc) {
      console.error(`BAŞARISIZ ${goreli(tam)}: ${EN_KUCUK_GENISLIK} px genişliğe inse de sınıra (${sinir} bayt) sığmadı.`);
      basarisiz += 1;
      continue;
    }
    const cikti = Buffer.from(sonuc.b64, "base64");
    const hedef = tam.slice(0, tam.length - uzanti.length) + ".webp";
    writeFileSync(hedef, cikti);
    if (hedef !== tam) unlinkSync(tam);
    degisen += 1;
    console.log(
      `${goreli(tam)} -> ${goreli(hedef)}: ${girdi.length} -> ${cikti.length} bayt ` +
        `(kalite ${sonuc.kalite === 1 ? "kayıpsız" : sonuc.kalite}, ${sonuc.genislik}x${sonuc.yukseklik})`
    );
  }
  // Yalnız içerik değiştiyse yazılır: ikinci koşuda değişen dosya 0.
  for (const { tam, en, ek } of surumler()) {
    const b64 = await sayfa.evaluate(
      async ({ veri, en }) => {
        const resim = new Image();
        resim.src = `data:image/webp;base64,${veri}`;
        await resim.decode();
        if (resim.naturalWidth <= en) return null;
        const tuval = document.createElement("canvas");
        tuval.width = en;
        tuval.height = Math.round((resim.naturalHeight * en) / resim.naturalWidth);
        const c = tuval.getContext("2d");
        c.imageSmoothingQuality = "high";
        c.drawImage(resim, 0, 0, tuval.width, tuval.height);
        return tuval.toDataURL("image/webp", 0.82).split(",")[1];
      },
      { veri: readFileSync(tam).toString("base64"), en }
    );
    if (!b64) continue;
    const hedef = tam.replace(/\.webp$/, `${ek}.webp`);
    const cikti = Buffer.from(b64, "base64");
    if (existsSync(hedef) && readFileSync(hedef).equals(cikti)) continue;
    writeFileSync(hedef, cikti);
    degisen += 1;
    console.log(`${goreli(hedef)}: ${cikti.length} bayt (${en} px)`);
  }
} finally {
  await tarayici.close();
}
console.log(`Değişen dosya: ${degisen}.`);
if (basarisiz > 0) process.exit(1);
