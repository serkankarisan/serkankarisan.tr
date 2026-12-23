// İçerik okuma. `.server.js` uzantısı bu modülü istemci paketinin dışında tutar:
// içerik yalnız derlemede, yolun `loader`'ında okunur ve ön üretilmiş HTML'e yazılır.
// Şekil ve zorunlu alanlar `scripts/check-content.mjs` ile `npm run build` öncesinde denetlenir.
import { readFileSync } from "node:fs";
import partMap from "./components/partMap";

const jsonlar = import.meta.glob("/content/**/*.json", { eager: true, import: "default" });
// Görseller Vite'tan geçer (parmak izli ad); değer çıktıdaki adrestir.
const gorseller = import.meta.glob("/content/images/**/*.{webp,svg,png,jpg,jpeg}", {
  eager: true,
  query: "?url",
  import: "default",
});

const sirala = (liste) => [...liste].sort((a, b) => a.order - b.order);

function json(yol) {
  const veri = jsonlar[yol];
  if (veri === undefined) throw new Error(`İçerik dosyası yok: ${yol}`);
  return veri;
}

function gorsel(yol) {
  const adres = gorseller[`/content/images/${yol}`];
  if (adres === undefined) throw new Error(`İçerik görseli yok: content/images/${yol}`);
  return adres;
}

// Klasör koleksiyonu: `/content/<klasor>/<slug>.json` dosyaları; slug dosya adıdır.
function klasor(ad) {
  const onek = `/content/${ad}/`;
  const kayitlar = Object.entries(jsonlar)
    .filter(([yol]) => yol.startsWith(onek))
    .map(([yol, veri]) => ({ ...veri, slug: yol.slice(onek.length, -".json".length) }));
  return sirala(kayitlar);
}

// Görselin eni ve boyu (WebP başlığından): `img` yer ayırır, sayfa görsel inince kaymaz.
function webpBoyutu(yol) {
  if (!yol.endsWith(".webp")) return {};
  const veri = readFileSync(`content/images/${yol}`);
  const tur = veri.toString("ascii", 12, 16);
  if (tur === "VP8X") return { width: veri.readUIntLE(24, 3) + 1, height: veri.readUIntLE(27, 3) + 1 };
  if (tur === "VP8 ") return { width: veri.readUInt16LE(26) & 0x3fff, height: veri.readUInt16LE(28) & 0x3fff };
  const bit = veri.readUInt32LE(21); // VP8L
  return { width: (bit & 0x3fff) + 1, height: ((bit >> 14) & 0x3fff) + 1 };
}

// Küçük sürümler: `<ad>-kucuk.webp` ve `<ad>-orta.webp` (`npm run optimize-images` üretir) varsa `srcset` yazılır.
function kucukSurumlu(yol) {
  const surumler = ["-kucuk", "-orta"]
    .map((ek) => yol.replace(/\.webp$/, `${ek}.webp`))
    .filter((surum) => surum !== yol && gorseller[`/content/images/${surum}`]);
  if (surumler.length === 0) return undefined;
  return [...surumler, yol].map((surum) => `${gorsel(surum)} ${webpBoyutu(surum).width}w`).join(", ");
}

// Gösterim genişlikleri `styles/sections.css` `.portrait` ve `.project > .wrap` (`.wrap`: `styles/site.css`) ile
// `styles/detail.css` `.detail-art` ile aynıdır.
const PORTRE_BOYU = "(max-width: 899px) clamp(200px, (100svh - 400px) * 0.92, min(92vw, 50svh)), min(47vw, 77svh)";
const KART_BOYU = "(max-width: 899px) calc(100vw - 2 * clamp(20px, 5vw, 88px)), calc((min(90vw, 1360px) - 6vw) * 0.625)";
const DETAY_BOYU = "(max-width: 899px) calc(100vw - 40px), 620px";

function gorselliProje(kayit) {
  const proje = { ...kayit };
  if (proje.image) {
    Object.assign(proje, webpBoyutu(proje.image));
    proje.srcSet = kucukSurumlu(proje.image);
    proje.sizes = proje.srcSet && KART_BOYU;
    proje.image = gorsel(proje.image);
  }
  return proje;
}

// Detay metinleri ana sayfa verisine girmez (ilk HTML şişmesin); detay sayfası onları kendisi okur.
function anaSayfaProjesi(kayit) {
  const proje = gorselliProje(kayit);
  proje.hasDetail = Boolean(proje.detail);
  delete proje.detail;
  return proje;
}

const teknolojiler = () =>
  sirala(json("/content/technologies.json")).map((grup) => ({
    ...grup,
    items: grup.items.map((oge) => (oge.icon ? { ...oge, icon: gorsel(oge.icon) } : oge)),
  }));

export function icerikOku() {
  const site = json("/content/site.json");
  // Bölüm başlığı menüdeki addır; farklı olacaksa `nav` satırına `heading` yazılır.
  const sections = Object.fromEntries(site.nav.map(({ id, title, heading }) => [id, { heading: heading ?? title }]));
  return {
    site: {
      ...site,
      sections,
      hero: { ...site.hero, photo: gorsel(site.hero.photo), srcSet: kucukSurumlu(site.hero.photo), sizes: PORTRE_BOYU },
    },
    tech: teknolojiler(),
    projects: klasor("projects").map(anaSayfaProjesi),
    experiences: klasor("experiences"),
  };
}

// Tek projenin detay sayfası; `detail` alanı olmayan projenin sayfası yoktur.
export function projeOku(slug) {
  const kayit = klasor("projects").find((proje) => proje.slug === slug && proje.detail);
  if (!kayit) throw new Response("Proje yok", { status: 404 });
  const { meta, ui } = json("/content/site.json");
  const parts = partMap(teknolojiler());
  const project = gorselliProje(kayit);
  return {
    // `cardSizes`: ana sayfanın üstünde açılan detay, karttaki görselin seçtiği sürümü kullanır.
    project: { ...project, cardSizes: project.sizes, sizes: project.srcSet && DETAY_BOYU },
    tags: kayit.detail.tags.map((name) => ({ name, kind: "cip", ...parts.get(name) })),
    ui,
    seo: meta,
  };
}
