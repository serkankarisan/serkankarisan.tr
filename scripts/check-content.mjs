// İçerik denetimi. `npm run build`'den önce `prebuild` olarak
// çalışır. Denetler: zorunlu alan ve türü, `slug` tekliği ve biçimi, tür adları, vurgu sözü ve giriş kodu değeri
// metinde geçiyor mu, projenin iş adı var mı, görsel dosyası var mı, görsel boyutu (`GORSEL_SINIRI_BAYT`),
// `nav` kimlikleri, en az 1 proje, `cv.file` `public/`'te mi.
// Hatada dosya + alan adını yazar ve 1 ile çıkar. Paket yok (Node yerleşik).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const kok = resolve(fileURLToPath(new URL("..", import.meta.url)));
const icerikKlasoru = join(kok, "content");
const gorselKlasoru = join(icerikKlasoru, "images");
const NAV_KIMLIKLERI = ["about", "tech", "projects", "experiences", "contact"];
const NAV_YER_TUTUCULARI = ["{technologies}", "{projects}", "{companies}"];
const TEKNOLOJI_TURLERI = ["cip", "pencere", "sekme", "disk", "kutu", "klemens", "grafik", "tus"];
const SAHNELER = ["depo", "pazaryeri", "grafik", "silo"];
// Bu sahneler kodla çizilir; diğerleri (ve sahnesiz proje) görselle durur.
const CIZIMLI_SAHNELER = ["depo", "pazaryeri"];
const TASINANLAR = ["koli", "siparis", "veri", "beton"];
const PARCA_TURLERI = ["pencere", "terminal", "api", "servis"];
const DENEYIM_TURLERI = ["job", "internship", "school"];
const UI_ALANLARI = [
  "skipToContent", "home", "mainNav", "menuOpen", "menuClose", "close", "sections", "listJoin",
  "scrollDown", "backToTop", "newTab", "projectsLink", "technologiesUsed", "imageAlt", "imageDialog",
  "enlargeImage", "viewDetails", "backToProjects", "partsTitle", "version", "myShare", "sceneDepo",
  "scenePazaryeri", "formRequired", "sendGmail", "sendOutlook", "sendMail", "mailOpening", "copyEmail",
  "copied", "copyFailed", "watchTour", "tour", "tourPrevious", "tourNext", "tourPause", "tourResume",
  "tourSound", "tourClose", "motionStop", "motionStart",
];
const GORSEL_UZANTILARI = [".webp", ".svg", ".png", ".jpg", ".jpeg"];
const SLUG_BICIMI = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// İçerik görselinin en büyük dosya boyutu (250 kB; 1 kB = 1000 bayt).
export const GORSEL_SINIRI_BAYT = 250_000;

export function gorselDosyalari() {
  const sonuc = [];
  const gez = (klasor) => {
    if (!existsSync(klasor)) return;
    for (const ad of readdirSync(klasor)) {
      const tam = join(klasor, ad);
      if (statSync(tam).isDirectory()) gez(tam);
      else sonuc.push(tam);
    }
  };
  gez(gorselKlasoru);
  return sonuc;
}

const goreli = (tam) => relative(kok, tam).split(sep).join("/");
const yazi = (v) => typeof v === "string" && v.trim() !== "";
const nesne = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const oku = (veri, yol) => yol.split(".").reduce((o, a) => (o !== null && typeof o === "object" ? o[a] : undefined), veri);

function denetle() {
  const hatalar = [];
  const hata = (dosya, alan, mesaj) => hatalar.push(`${dosya}${alan ? ` · ${alan}` : ""}: ${mesaj}`);

  const jsonOku = (tam) => {
    const dosya = goreli(tam);
    if (!existsSync(tam)) {
      hata(dosya, "", "dosya yok");
      return undefined;
    }
    try {
      // Windows düzenleyicileri dosyanın başına BOM koyabilir; JSON.parse onu kabul etmez.
      return JSON.parse(readFileSync(tam, "utf8").replace(/^\uFEFF/, ""));
    } catch (e) {
      hata(dosya, "", `JSON okunamadı (${e.message})`);
      return undefined;
    }
  };

  // Alan yardımcıları: `yol` noktalı alan adıdır ("detail.route.stops.0.name").
  const zorunlu = (dosya, veri, ...yollar) => {
    for (const yol of yollar) {
      if (!yazi(oku(veri, yol))) hata(dosya, yol, "zorunlu metin alanı eksik ya da boş");
    }
  };
  const istege = (dosya, veri, ...yollar) => {
    for (const yol of yollar) {
      const deger = oku(veri, yol);
      if (deger !== undefined && typeof deger !== "string") hata(dosya, yol, "metin olmalı");
    }
  };
  const tur = (dosya, veri, yol, secenekler) => {
    const deger = oku(veri, yol);
    if (!secenekler.includes(deger)) hata(dosya, yol, `"${deger}" geçersiz; yalnız ${secenekler.join(", ")}`);
  };
  // Dizi: en az `enAz`, `tam` verilirse tam o kadar öğe. Dönen: diziyse kendisi, değilse boş.
  const dizi = (dosya, veri, yol, { enAz = 1, tam } = {}) => {
    const deger = oku(veri, yol);
    const uygun = Array.isArray(deger) && (tam === undefined ? deger.length >= enAz : deger.length === tam);
    if (!uygun) hata(dosya, yol, tam === undefined ? `en az ${enAz} öğeli dizi olmalı` : `tam ${tam} öğeli dizi olmalı`);
    return Array.isArray(deger) ? deger : [];
  };
  const yaziDizisi = (dosya, veri, yol, secenek) => {
    const liste = dizi(dosya, veri, yol, secenek);
    if (!liste.every(yazi)) hata(dosya, yol, "yalnız boş olmayan metin içermeli");
    return liste.filter(yazi);
  };
  const sira = (dosya, veri) => {
    if (!Number.isInteger(veri.order) || veri.order < 0) hata(dosya, "order", "zorunlu, 0 ya da büyük tam sayı olmalı");
  };
  const adres = (dosya, veri, yol) => {
    const deger = oku(veri, yol);
    if (!yazi(deger) || !/^https?:\/\//.test(deger)) hata(dosya, yol, "http(s):// ile başlayan adres olmalı");
  };
  const gorsel = (dosya, veri, yol) => {
    const deger = oku(veri, yol);
    if (!yazi(deger)) {
      hata(dosya, yol, "zorunlu görsel yolu eksik ya da boş");
      return;
    }
    const uzanti = extname(deger).toLowerCase();
    if (!GORSEL_UZANTILARI.includes(uzanti)) {
      hata(dosya, yol, `desteklenmeyen görsel türü (${GORSEL_UZANTILARI.join(", ")})`);
      return;
    }
    const tam = resolve(gorselKlasoru, deger);
    if (!tam.startsWith(gorselKlasoru + sep) || !existsSync(tam)) {
      // Görsel betiği PNG/JPG'yi WebP'ye çevirip özgünü siler: JSON'da eski ad kalmışsa ipucu ver.
      const webp = deger.slice(0, -uzanti.length) + ".webp";
      const ipucu = uzanti !== ".webp" && existsSync(resolve(gorselKlasoru, webp)) ? ` (JSON'da "${webp}" yazın)` : "";
      hata(dosya, yol, `görsel dosyası yok: content/images/${deger}${ipucu}`);
    }
  };
  // Sözlerin her biri metinlerin birinde aynen geçmeli.
  const metindeGecer = (dosya, yol, sozler, metinler) => {
    for (const soz of sozler) {
      if (!metinler.some((m) => yazi(m) && m.includes(soz))) hata(dosya, yol, `"${soz}" metinde geçmiyor`);
    }
  };

  // --- site.json
  const siteYolu = join(icerikKlasoru, "site.json");
  const siteDosya = goreli(siteYolu);
  const site = jsonOku(siteYolu);
  if (nesne(site)) {
    zorunlu(
      siteDosya, site,
      "meta.title", "meta.description", "meta.author", "meta.siteUrl", "meta.locale", "meta.ogImage", "meta.themeColor"
    );
    adres(siteDosya, site, "meta.siteUrl");

    const satirlar = yaziDizisi(siteDosya, site, "hero.lines", { tam: 2 });
    zorunlu(siteDosya, site, "hero.role", "hero.intro");
    gorsel(siteDosya, site, "hero.photo");
    for (const alan of ["name", "role", "start", "call"]) {
      const yol = `hero.code.${alan}`;
      zorunlu(siteDosya, site, yol);
      const deger = oku(site, yol);
      if (yazi(deger)) metindeGecer(siteDosya, yol, [deger], [...satirlar, site.hero?.role, site.hero?.intro]);
    }

    const paragraflar = yaziDizisi(siteDosya, site, "about.paragraphs", { tam: 2 });
    metindeGecer(siteDosya, "about.highlights", yaziDizisi(siteDosya, site, "about.highlights", { enAz: 0 }), paragraflar);
    for (const [i] of dizi(siteDosya, site, "about.areas").entries()) {
      zorunlu(siteDosya, site, `about.areas.${i}.name`, `about.areas.${i}.text`);
    }
    zorunlu(siteDosya, site, "about.scene.label", "about.scene.title", "about.scene.action");
    for (const [i] of dizi(siteDosya, site, "about.scene.fields", { tam: 3 }).entries()) {
      zorunlu(siteDosya, site, `about.scene.fields.${i}.key`, `about.scene.fields.${i}.value`);
      istege(siteDosya, site, `about.scene.fields.${i}.label`);
    }
    yaziDizisi(siteDosya, site, "about.scene.systems", { tam: 4 });

    const gorulen = new Set();
    for (const [i, oge] of dizi(siteDosya, site, "nav", { tam: NAV_KIMLIKLERI.length }).entries()) {
      zorunlu(siteDosya, site, `nav.${i}.title`, `nav.${i}.hint`);
      istege(siteDosya, site, `nav.${i}.heading`);
      tur(siteDosya, site, `nav.${i}.id`, NAV_KIMLIKLERI);
      if (gorulen.has(oge?.id)) hata(siteDosya, `nav.${i}.id`, `"${oge?.id}" tekrarlanıyor`);
      gorulen.add(oge?.id);
      for (const tutucu of (typeof oge?.hint === "string" && oge.hint.match(/\{[^}]*\}/g)) || []) {
        if (!NAV_YER_TUTUCULARI.includes(tutucu)) hata(siteDosya, `nav.${i}.hint`, `bilinmeyen yer tutucu ${tutucu}`);
      }
    }

    zorunlu(siteDosya, site, "contact.email", "contact.subjectLabel", "contact.messageLabel");
    istege(siteDosya, site, "contact.subjectPlaceholder", "contact.messagePlaceholder");
    if (yazi(site.contact?.email) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(site.contact.email)) {
      hata(siteDosya, "contact.email", "e-posta adresi biçimi geçersiz");
    }
    for (const [i] of dizi(siteDosya, site, "contact.links", { enAz: 0 }).entries()) {
      zorunlu(siteDosya, site, `contact.links.${i}.label`);
      adres(siteDosya, site, `contact.links.${i}.url`);
    }

    zorunlu(siteDosya, site, "cv.label", "cv.file");
    const cvDosya = site.cv?.file;
    if (yazi(cvDosya)) {
      if (!cvDosya.startsWith("/")) hata(siteDosya, "cv.file", "`/` ile başlamalı (ör. /serkan-karisan-cv.pdf)");
      else if (!existsSync(resolve(kok, "public", `.${cvDosya}`))) {
        hata(siteDosya, "cv.file", `dosya public/ altında yok: public${cvDosya}`);
      }
    }
    for (const alan of UI_ALANLARI) zorunlu(siteDosya, site, `ui.${alan}`);
  } else if (site !== undefined) {
    hata(siteDosya, "", "kök nesne olmalı");
  }

  // --- technologies.json
  const teknolojiYolu = join(icerikKlasoru, "technologies.json");
  const teknolojiDosya = goreli(teknolojiYolu);
  const gruplar = jsonOku(teknolojiYolu);
  if (Array.isArray(gruplar)) {
    const turler = new Set();
    gruplar.forEach((grup, i) => {
      const onek = `${teknolojiDosya} [${i}]`;
      if (!nesne(grup)) {
        hata(onek, "", "nesne olmalı");
        return;
      }
      zorunlu(onek, grup, "name");
      tur(onek, grup, "kind", TEKNOLOJI_TURLERI);
      // Tür grubun kimliğidir (liste başlığının `id`'si).
      if (turler.has(grup.kind)) hata(onek, "kind", `"${grup.kind}" iki grupta`);
      turler.add(grup.kind);
      sira(onek, grup);
      for (const [j, oge] of dizi(onek, grup, "items").entries()) {
        zorunlu(onek, grup, `items.${j}.name`);
        if (oge?.icon !== undefined) gorsel(onek, grup, `items.${j}.icon`);
        if (oge?.aliases !== undefined) yaziDizisi(onek, grup, `items.${j}.aliases`);
      }
    });
  } else if (gruplar !== undefined) {
    hata(teknolojiDosya, "", "dizi olmalı");
  }

  // --- klasör koleksiyonları: experiences/<slug>.json, projects/<slug>.json
  const klasorDenetle = (klasor, enAz, kayitDenetle) => {
    const tam = join(icerikKlasoru, klasor);
    const dosyalar = existsSync(tam) ? readdirSync(tam).filter((a) => a.endsWith(".json")) : [];
    if (dosyalar.length < enAz) {
      hata(`content/${klasor}/`, "", `en az ${enAz} kayıt gerekli (bulunan: ${dosyalar.length})`);
    }
    const slugler = new Map();
    for (const ad of dosyalar) {
      const dosya = `content/${klasor}/${ad}`;
      const slug = ad.slice(0, -".json".length);
      if (!SLUG_BICIMI.test(slug)) {
        hata(dosya, "slug", "dosya adı küçük harf, rakam ve tire içermeli (ör. ornek-proje-adi)");
      }
      const k = slug.toLowerCase();
      if (slugler.has(k)) hata(dosya, "slug", `"${slugler.get(k)}" ile aynı slug`);
      else slugler.set(k, ad);
      const veri = jsonOku(join(tam, ad));
      if (veri === undefined) continue;
      if (!nesne(veri)) {
        hata(dosya, "", "kök nesne olmalı");
        continue;
      }
      sira(dosya, veri);
      kayitDenetle(dosya, veri);
    }
    return new Set([...slugler.keys()]);
  };

  const isler = klasorDenetle("experiences", 0, (dosya, veri) => {
    zorunlu(dosya, veri, "title", "company", "period");
    istege(dosya, veri, "companyShort", "text");
    tur(dosya, veri, "kind", DENEYIM_TURLERI);
  });

  klasorDenetle("projects", 1, (dosya, veri) => {
    zorunlu(dosya, veri, "name", "company", "period", "experience", "text", "mine");
    if (yazi(veri.experience) && !isler.has(veri.experience)) {
      hata(dosya, "experience", `"${veri.experience}" adlı iş dosyası yok (content/experiences/)`);
    }
    if (veri.highlights !== undefined) {
      metindeGecer(dosya, "highlights", yaziDizisi(dosya, veri, "highlights", { enAz: 0 }), [veri.text]);
    }
    yaziDizisi(dosya, veri, "tags", { enAz: 0 });
    if (veri.scene !== undefined) tur(dosya, veri, "scene", SAHNELER);
    if (veri.image !== undefined || !CIZIMLI_SAHNELER.includes(veri.scene)) gorsel(dosya, veri, "image");

    if (veri.detail === undefined) return;
    zorunlu(
      dosya, veri,
      "detail.summary", "detail.route.title", "detail.partsNote", "detail.storage", "detail.share"
    );
    tur(dosya, veri, "detail.route.cargo", TASINANLAR);
    for (const [i] of dizi(dosya, veri, "detail.route.stops", { tam: 4 }).entries()) {
      zorunlu(dosya, veri, `detail.route.stops.${i}.name`, `detail.route.stops.${i}.text`);
    }
    const surumler = dizi(dosya, veri, "detail.versions");
    surumler.forEach((surum, i) => {
      // Sürüm adı yalnız seçici gerektiğinde (iki ve daha çok sürüm) zorunlu.
      if (surumler.length > 1) zorunlu(dosya, veri, `detail.versions.${i}.name`);
      for (const [j] of dizi(dosya, veri, `detail.versions.${i}.parts`).entries()) {
        const parca = `detail.versions.${i}.parts.${j}`;
        zorunlu(dosya, veri, `${parca}.name`, `${parca}.tech`, `${parca}.text`);
        tur(dosya, veri, `${parca}.kind`, PARCA_TURLERI);
      }
    });
    yaziDizisi(dosya, veri, "detail.tags");
  });

  // --- görsel boyutu: referanslı olsun olmasın her dosya
  for (const tam of gorselDosyalari()) {
    const boyut = statSync(tam).size;
    if (boyut > GORSEL_SINIRI_BAYT) {
      hata(goreli(tam), "boyut", `${boyut} bayt, sınır ${GORSEL_SINIRI_BAYT} bayt; \`npm run optimize-images\` çalıştırın`);
    }
  }
  return hatalar;
}

// Yalnız doğrudan çalıştırılınca denetler (optimize-images.mjs sınırı ve dosya listesini içe aktarır).
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const hatalar = denetle();
  if (hatalar.length > 0) {
    console.error(`İçerik denetimi başarısız (${hatalar.length} hata):`);
    for (const h of hatalar) console.error(`  - ${h}`);
    process.exit(1);
  }
  console.log("İçerik denetimi geçti.");
}
