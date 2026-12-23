// Yerel önizleme sunucusu: dist/client/ klasörünü cPanel'deki sunucu gibi sunar.
// dist/client/.htaccess içindeki RewriteRule satırlarını okur ve aynı biçimde uygular:
// `RewriteRule <desen> <hedef> [R=301,L]` eşleşen adresi yönlendirir; `RewriteRule ^ <yol> [L]` ile var olmayan
// dosya isteği yedek sayfaya gider (durum 200, adres değişmez).
// Kullanım: `npm run preview` (önce `npm run build`). Port: PORT ortam değişkeni, yoksa 4173.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const kok = resolve(fileURLToPath(new URL("../dist/client", import.meta.url)));
const port = Number(process.env.PORT) || 4173;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".otf": "font/otf",
  ".pdf": "application/pdf",
  ".xml": "application/xml; charset=utf-8",
};

if (!existsSync(join(kok, "index.html"))) {
  console.error("dist/client/index.html yok. Önce `npm run build` çalıştırın.");
  process.exit(1);
}

const htaccessYolu = join(kok, ".htaccess");
if (!existsSync(htaccessYolu)) {
  console.error("dist/client/.htaccess yok (public/.htaccess derlemeye girmemiş).");
  process.exit(1);
}
const htaccess = readFileSync(htaccessYolu, "utf8");
const yedekEslesme = htaccess.match(/^\s*RewriteRule\s+\^\s+(\S+)\s+\[L\]/m);
if (!yedekEslesme) {
  console.error("dist/client/.htaccess içinde yedek sayfa kuralı (RewriteRule ^ <yol> [L]) yok.");
  process.exit(1);
}
const yedekYolu = yedekEslesme[1];

// `[R=301,L]` satırları: eşleşen adres kalıcı olarak yönlenir (Location: hedef). Desen, baştaki `/` olmadan eşleşir.
const yonlendirmeler = [...htaccess.matchAll(/^\s*RewriteRule\s+(\S+)\s+(\S+)\s+\[R=301,L\]/gm)].map(
  (eslesme) => ({ desen: new RegExp(eslesme[1]), hedef: eslesme[2] })
);

// Dosya yolunu kök altında tutar; kök dışına çıkan istek yok sayılır.
function dosyaYolu(urlYolu) {
  let temiz = normalize(decodeURIComponent(urlYolu));
  while (temiz.startsWith("/") || temiz.startsWith("\\")) temiz = temiz.slice(1);
  const tam = resolve(kok, temiz);
  if (tam !== kok && !tam.startsWith(kok + sep)) return null;
  return tam;
}

async function dosyaMi(yol) {
  try {
    return (await stat(yol)).isFile();
  } catch {
    return false;
  }
}

async function klasorMu(yol) {
  try {
    return (await stat(yol)).isDirectory();
  } catch {
    return false;
  }
}

// .htaccess'teki mod_deflate bloğunun karşılığı: metin türleri gzip ile sıkıştırılır.
const SIKISTIRILAN = /^(text\/|application\/json|image\/svg\+xml)/;

async function gonder(yanit, yontem, yol, durum, kabulGzip) {
  let icerik = await readFile(yol);
  const tur = MIME[extname(yol).toLowerCase()] || "application/octet-stream";
  const baslik = { "Content-Type": tur };
  if (SIKISTIRILAN.test(tur)) {
    baslik.Vary = "Accept-Encoding";
    if (kabulGzip) {
      icerik = gzipSync(icerik);
      baslik["Content-Encoding"] = "gzip";
    }
  }
  baslik["Content-Length"] = icerik.length;
  if (yol.startsWith(join(kok, "assets") + sep)) {
    baslik["Cache-Control"] = "public, max-age=31536000, immutable";
  }
  // .htaccess'teki `no-cache` bloğunun karşılığı (CV ve sayfalar).
  if (yol === join(kok, "serkan-karisan-cv.pdf") || extname(yol) === ".html") {
    baslik["Cache-Control"] = "no-cache";
  }
  yanit.writeHead(durum, baslik);
  yanit.end(yontem === "HEAD" ? undefined : icerik);
}

const sunucu = createServer(async (istek, yanit) => {
  try {
    if (istek.method !== "GET" && istek.method !== "HEAD") {
      yanit.writeHead(405, { Allow: "GET, HEAD" });
      yanit.end();
      return;
    }
    const urlYolu = new URL(istek.url, "http://yerel").pathname;
    // .htaccess'teki 301 kuralları dosya aramasından önce uygulanır.
    const yonlendirme = yonlendirmeler.find((kural) => kural.desen.test(urlYolu.slice(1)));
    if (yonlendirme) {
      yanit.writeHead(301, { Location: yonlendirme.hedef });
      yanit.end();
      return;
    }
    let yol = dosyaYolu(urlYolu);
    if (yol === null) {
      yanit.writeHead(400);
      yanit.end();
      return;
    }
    // Çizgisiz klasör adresi çizgiliye yönlenir (Apache mod_dir DirectorySlash).
    if (!urlYolu.endsWith("/") && yol !== kok && (await klasorMu(yol))) {
      yanit.writeHead(301, { Location: `${urlYolu}/` });
      yanit.end();
      return;
    }
    // Dizin isteği index.html'e gider (Apache DirectoryIndex).
    if (urlYolu.endsWith("/") || yol === kok) yol = join(yol, "index.html");
    const kabulGzip = /\bgzip\b/.test(istek.headers["accept-encoding"] || "");
    if (await dosyaMi(yol)) {
      await gonder(yanit, istek.method, yol, 200, kabulGzip);
      return;
    }
    // Var olmayan dosya: .htaccess'teki yedek kuralı.
    await gonder(yanit, istek.method, join(kok, yedekYolu), 200, kabulGzip);
  } catch (hata) {
    console.error("Sunucu hatası:", hata.message);
    if (!yanit.headersSent) yanit.writeHead(500);
    yanit.end();
  }
});

sunucu.listen(port, () => {
  console.log(`Önizleme: http://localhost:${port}  (dist/client, yedek sayfa ${yedekYolu})`);
});
