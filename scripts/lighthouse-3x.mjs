// Hız ölçümü: ana sayfada Lighthouse 12.8.2'yi 3 kez koşar,
// medyan, en küçük ve en büyük değeri yazar. Önce `npm run build` ve `npm run preview` gerekir.
// Kullanım: `npm run lighthouse` (adres: LIGHTHOUSE_ADRES ya da http://127.0.0.1:<PORT|4173>/).
//
// Lighthouse paket olarak `package.json`'a girmez: 12.8.2'nin bağımlılık ağacı `npm audit
// --audit-level=high` koşulunu sağlamıyor. Sürüm burada sabitlenir ve ölçüm
// kaydına yazılır; araç `npx` ile geçici önbellekten çalışır, kilit dosyasına ve projenin
// bağımlılık ağacına girmez.
// Yöntem (olcum.md madde 2): mobil profil (varsayılan), `simulate` kısıtlama, teslim yapılandırması.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";

const LIGHTHOUSE_SURUMU = "12.8.2";
const TEKRAR = 3;
const kok = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cikti = join(kok, ".lighthouse");
const adres =
  process.env.LIGHTHOUSE_ADRES || `http://127.0.0.1:${Number(process.env.PORT) || 4173}/`;

mkdirSync(cikti, { recursive: true });

function medyan(dizi) {
  const sirali = [...dizi].sort((a, b) => a - b);
  const orta = Math.floor(sirali.length / 2);
  return sirali.length % 2 ? sirali[orta] : (sirali[orta - 1] + sirali[orta]) / 2;
}

function ozet(dizi, basamak) {
  const yuvarla = (x) => Number(x.toFixed(basamak));
  return {
    medyan: yuvarla(medyan(dizi)),
    enKucuk: yuvarla(Math.min(...dizi)),
    enBuyuk: yuvarla(Math.max(...dizi)),
  };
}

// JS parçalarının (dist/client içindeki yollar) gzip toplamı (kB) ve sayısı.
function gzipToplami(yollar) {
  let toplam = 0;
  for (const yol of yollar) {
    toplam += gzipSync(readFileSync(join(kok, "dist", "client", yol))).length;
  }
  return { kB: Number((toplam / 1000).toFixed(2)), parcaSayisi: yollar.size };
}

// index.html'in ilk yüklemede istediği parçalar.
function htmlParcalari() {
  const html = readFileSync(join(kok, "dist", "client", "index.html"), "utf8");
  const parcalar = new Set();
  for (const e of html.matchAll(/<link [^>]*?rel="modulepreload" href="([^"]+\.js)"/g)) {
    parcalar.add(e[1]);
  }
  for (const e of html.matchAll(/(?:import|from)\s*\(?\s*"(\/assets\/[^"]+\.js)"/g)) {
    parcalar.add(e[1]);
  }
  return parcalar;
}

// Ölçüm sırasında gerçekten inen parçalar.
const inenParcalar = new Set();

// Tarayıcı: Playwright'ın Chromium'u. Başsız (headless) çalıştığı için Playwright'ın
// `chrome-headless-shell` ikilisi tercih edilir; CHROME_PATH verilmişse o kullanılır.
function kromYolu() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const tam = chromium.executablePath();
  const kabuk = tam
    .replace(/chromium-(\d+)/, "chromium_headless_shell-$1")
    .replace(/chrome-win64[\\/]chrome\.exe$/, "chrome-headless-shell-win64\\chrome-headless-shell.exe");
  return existsSync(kabuk) ? kabuk : tam;
}
const krom = kromYolu();
const sonuclar = [];
for (let i = 1; i <= TEKRAR; i += 1) {
  const dosya = join(cikti, `ana-sayfa-${i}.json`);
  const komut = [
    "--yes",
    `lighthouse@${LIGHTHOUSE_SURUMU}`,
    adres,
    "--output=json",
    `--output-path=${dosya}`,
    "--only-categories=performance,accessibility,seo",
    "--throttling-method=simulate",
    "--chrome-flags=--headless --disable-gpu",
    "--quiet",
  ];
  const calisma = spawnSync("npx", komut, {
    cwd: kok,
    env: { ...process.env, CHROME_PATH: krom },
    stdio: ["ignore", "inherit", "inherit"],
    shell: process.platform === "win32",
  });
  if (calisma.status !== 0) {
    console.error(`Ölçüm ${i} başarısız (çıkış ${calisma.status}).`);
    process.exit(1);
  }
  const rapor = JSON.parse(readFileSync(dosya, "utf8"));
  const a = rapor.audits;
  for (const istek of a["network-requests"].details.items) {
    if (istek.resourceType === "Script") inenParcalar.add(new URL(istek.url).pathname);
  }
  sonuclar.push({
    surum: rapor.lighthouseVersion,
    krom: rapor.environment?.hostUserAgent,
    performans: rapor.categories.performance.score * 100,
    erisilebilirlik: rapor.categories.accessibility.score * 100,
    seo: rapor.categories.seo.score * 100,
    lcpSn: a["largest-contentful-paint"].numericValue / 1000,
    cls: a["cumulative-layout-shift"].numericValue,
    tbtMs: a["total-blocking-time"].numericValue,
    toplamBaytKb: a["total-byte-weight"].numericValue / 1000,
    kontrastHata: a["color-contrast"]?.score === 0 ? "var" : "yok",
  });
  console.log(`Ölçüm ${i}/${TEKRAR} tamam.`);
}

const html = htmlParcalari();
const tumu = new Set([...html, ...inenParcalar]);
const rapor = {
  adres,
  lighthouseSurumu: sonuclar[0].surum,
  krom: sonuclar[0].krom,
  tekrar: TEKRAR,
  ham: sonuclar,
  ozet: {
    performans: ozet(sonuclar.map((s) => s.performans), 0),
    lcpSn: ozet(sonuclar.map((s) => s.lcpSn), 2),
    cls: ozet(sonuclar.map((s) => s.cls), 3),
    tbtMs: ozet(sonuclar.map((s) => s.tbtMs), 0),
    toplamBaytKb: ozet(sonuclar.map((s) => s.toplamBaytKb), 0),
    erisilebilirlik: ozet(sonuclar.map((s) => s.erisilebilirlik), 0),
    seo: ozet(sonuclar.map((s) => s.seo), 0),
    // Çıta (satır 5) "hepsi" ile karşılaştırılır: index.html'dekiler ve ilk yüklemede inenlerin birleşimi.
    girisJsGzipKb: { hepsi: gzipToplami(tumu), indexHtml: gzipToplami(html), inen: gzipToplami(inenParcalar) },
  },
  dosyalar: readdirSync(cikti).filter((d) => d.startsWith("ana-sayfa-")),
};
writeFileSync(join(cikti, "ozet.json"), JSON.stringify(rapor, null, 2));
console.log(JSON.stringify(rapor.ozet, null, 2));
console.log(`Lighthouse ${rapor.lighthouseSurumu}; ayrıntı: .lighthouse/ozet.json`);
