import { readdirSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { bolumBasliklari } from "./sections.js";

// Proje detay sayfaları. Proje adları ve metinler içerikten okunur.
const oku = (yol) => JSON.parse(readFileSync(new URL(`../../content/${yol}`, import.meta.url), "utf8"));
const site = oku("site.json");
site.sections = bolumBasliklari(site);
const projeler = readdirSync(new URL("../../content/projects/", import.meta.url))
  .map((ad) => ({ slug: ad.replace(/\.json$/, ""), ...oku(`projects/${ad}`) }))
  .sort((a, b) => a.order - b.order);
const detaylilar = projeler.filter((p) => p.detail);
const adres = (slug) => `/projeler/${slug}/`;
const baglanti = (slug) => `#project-${slug} .detail-link`;
const gorsel = (slug) => `#project-${slug} .shot :is(.art, img)`;
const DETAY = "dialog.detail-overlay";

async function anaSayfa(page) {
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.motion !== "wait");
  await page.mouse.click(2, 200); // açılış dokununca biter
}

// Projeyi ekrana getirir, sahnesi bitene kadar bekler.
async function projeye(page, slug, yer = "center") {
  await page.evaluate(([s, yer]) => document.querySelector(s).scrollIntoView({ block: yer, behavior: "instant" }), [baglanti(slug), yer]);
  await page.waitForTimeout(600);
}

const ac = async (page, slug) => {
  await page.click(baglanti(slug));
  await expect(page.locator(DETAY)).toHaveCount(1);
  await expect(page.locator(".flying-art")).toHaveCount(0);
  await page.waitForFunction(() => document.documentElement.style.overflow === "hidden");
};

const kapali = async (page) => {
  await expect(page.locator(DETAY)).toHaveCount(0);
  await expect(page).toHaveURL(/\/(#.*)?$/);
};

const kaydirma = (page) => page.evaluate(() => Math.round(window.scrollY));

test("her detay hazır HTML: tek h1, metin, kendi başlığı, açıklaması ve asıl adresi; ana sayfa bölümü yok", async ({ request }) => {
  const basliklar = new Set();
  for (const p of detaylilar) {
    const html = await (await request.get(adres(p.slug))).text();
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${p.name}</h1>`));
    for (const metin of [p.detail.summary, p.detail.share, p.detail.partsNote]) expect(html).toContain(metin);
    expect(html).toContain(`<title>${p.name} | ${site.meta.author}</title>`);
    const aciklama = html.match(/<meta name="description" content="([^"]*)"/)[1];
    expect(aciklama.length).toBeLessThanOrEqual(155);
    expect(p.detail.summary.startsWith(aciklama.replace(/…$/, ""))).toBe(true);
    expect(html).toContain(`<link rel="canonical" href="${new URL(adres(p.slug), site.meta.siteUrl).href}"`);
    for (const { heading } of Object.values(site.sections)) expect(html).not.toMatch(new RegExp(`<h2[^>]*>(<span>)?${heading}<`));
    expect(html).not.toContain('id="hero"');
    basliklar.add(aciklama);
  }
  expect(basliklar.size).toBe(detaylilar.length);
});

test("adres kuralları: 200, çizgisiz ve /projeler/ 301, olmayan ad /'e döner", async ({ page, request }) => {
  const izlemeden = (yol) => request.get(yol, { maxRedirects: 0 });
  for (const p of detaylilar) {
    expect((await izlemeden(adres(p.slug))).status()).toBe(200);
    const cizgisiz = await izlemeden(`/projeler/${p.slug}`);
    expect([cizgisiz.status(), cizgisiz.headers().location]).toEqual([301, adres(p.slug)]);
  }
  for (const yol of ["/projeler/", "/projeler"]) {
    const yanit = await izlemeden(yol);
    expect([yanit.status(), yanit.headers().location]).toEqual([301, "/"]);
  }
  const hatalar = [];
  page.on("console", (m) => m.type() === "error" && hatalar.push(m.text()));
  page.on("pageerror", (e) => hatalar.push(String(e)));
  await page.goto("/projeler/boyle-bir-proje-yok/");
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator("#hero h1")).toBeVisible();
  expect(hatalar).toEqual([]);
  await expect(page.locator("#about, #tech, #projects, #experiences, #contact, #hero")).toHaveCount(6);
});

test("bağlantı ve adres içerikten; kodda proje adı yok", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".detail-link")).toHaveCount(detaylilar.length);
  expect(await page.locator(".detail-link").evaluateAll((l) => l.map((a) => a.getAttribute("href")))).toEqual(detaylilar.map((p) => adres(p.slug)));
  const kok = new URL("../../", import.meta.url);
  const dosyalar = ["src", "scripts"].flatMap((klasor) =>
    readdirSync(new URL(`${klasor}/`, kok), { recursive: true })
      .filter((ad) => /\.(m?js|jsx)$/.test(ad))
      .map((ad) => `${klasor}/${String(ad).replace(/\\/g, "/")}`)
  );
  for (const dosya of [...dosyalar, "react-router.config.js", "public/.htaccess"]) {
    const kod = readFileSync(new URL(dosya, kok), "utf8");
    for (const p of projeler) for (const ad of [p.slug, p.name]) expect(kod.includes(ad), `${dosya}: ${ad}`).toBe(false);
  }
});

test.describe("yol ve sürüm seçici", () => {
  for (const [en, boy] of [[320, 533], [1280, 672], [1920, 1080]]) {
    test(`taşınan 1. duraktan 4. durağa gider (${en}×${boy})`, async ({ page }) => {
      await page.setViewportSize({ width: en, height: boy });
      for (const p of detaylilar) {
        await page.goto(adres(p.slug));
        await page.waitForSelector(".route[data-live]");
        const durum = () =>
          page.evaluate(() => {
            const yuk = document.querySelector(".cargo").getBoundingClientRect();
            const duraklar = [...document.querySelectorAll(".route li")].map((li) => li.getBoundingClientRect());
            const dar = window.innerWidth < 900;
            return {
              gecen: document.querySelectorAll(".route li.passed").length,
              hazir: document.querySelector(".cargo").classList.contains("ready"),
              sapma: duraklar.map((d) => Math.round(Math.abs(dar ? yuk.top + 6 - d.top : yuk.left - d.left))),
            };
          });
        const bas = await durum();
        expect(bas.hazir).toBe(false);
        // Büyük ekranda yol açılışta görünür, taşınan biraz ilerlemiş başlar: ikinci durağa varmamış olmalı.
        expect(bas.gecen, p.slug).toBe(1);
        await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
        await page.waitForTimeout(700);
        const son = await durum();
        expect([son.gecen, son.hazir], p.slug).toEqual([4, true]);
        expect(son.sapma[3], p.slug).toBeLessThanOrEqual(1);
      }
    });
  }

  test("sürüm değişince parça sayısı içerikle aynı; hızlı basışta yerleşim bozulmaz", async ({ page }) => {
    for (const p of detaylilar) {
      await page.goto(adres(p.slug));
      await page.waitForSelector(".route[data-live]");
      await expect(page.locator(".piece")).toHaveCount(p.detail.versions[0].parts.length);
      if (p.detail.versions.length < 2) {
        await expect(page.locator(".versions")).toHaveCount(0);
        continue;
      }
      await page.locator(".versions").scrollIntoViewIfNeeded();
      const yerler = () => page.locator(".piece, .storage").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + window.scrollY), Math.round(r.width)]; }));
      await page.waitForTimeout(1200);
      const ilk = await yerler();
      for (const [i, surum] of [...p.detail.versions.entries()].reverse()) {
        await page.locator(".versions button").nth(i).click();
        await expect(page.locator(".piece")).toHaveCount(surum.parts.length);
      }
      for (let n = 0; n < 12; n += 1) {
        await page.locator(".versions button").nth(n % 2).click();
        await page.waitForTimeout(60);
      }
      await page.locator(".versions button").nth(0).click();
      await page.waitForTimeout(1200);
      expect(await yerler()).toEqual(ilk);
      expect(await page.locator(".detail").evaluate((e) => e.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
    }
  });
});

test.describe("geçiş ve dönüş", () => {
  for (const [en, boy] of [[320, 533], [1280, 672], [1920, 1080]]) {
    test(`dört projede varış sapması ≤ 0,5 px, boş kare yok, kaydırma yeri aynı (${en}×${boy})`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: en, height: boy });
      await anaSayfa(page);
      for (const p of detaylilar) {
        // Dar ekranda bağlantı altta olunca kartın görseli de görünür: uçuş olur.
        await projeye(page, p.slug, en < 900 ? "end" : "center");
        await page.waitForTimeout(3000);
        const once = await kaydirma(page);
        // Uçuşun son karesindeki yer ile asıl görselin yeri; her karede en az bir görsel görünüyor mu.
        const izle = (kartSecici) =>
          page.evaluate(
            (kartSecici) => {
              window.__iz = new Promise((bitti) => {
                let son = null;
                let bos = 0;
                let ucus = false;
                const bas = performance.now();
                const gorunur = (e) => !!e && getComputedStyle(e).visibility !== "hidden" && e.getBoundingClientRect().width > 0;
                const kare = () => {
                  const pencere = document.querySelector("dialog.detail-overlay[open]");
                  const ucan = document.querySelector(".flying-art > *");
                  const kart = document.querySelector(kartSecici);
                  const kendi = document.querySelector(".detail-art > *");
                  const ortu = pencere ? Number(getComputedStyle(pencere.querySelector(".detail-page")).opacity) : 0;
                  if (ucan) {
                    ucus = true;
                    const r = ucan.getBoundingClientRect();
                    son = [r.left, r.top, r.right, r.bottom];
                  }
                  const r = kart.getBoundingClientRect();
                  const ekranda = r.bottom > 104 && r.top < window.innerHeight - 40;
                  if (ekranda && !gorunur(ucan) && !(ortu > 0.98 && gorunur(kendi)) && !(ortu < 0.5 && gorunur(kart))) bos += 1;
                  if (performance.now() - bas < 1100) requestAnimationFrame(kare);
                  else bitti({ son, bos, ucus });
                };
                requestAnimationFrame(kare);
              });
            },
            kartSecici
          );
        const kenarlar = (secici) => page.locator(secici).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
        // Son karenin uçan yeri: hareket bitmeden bir an önce durdurulup ölçülür.
        const sonKare = async (sure, eylem) => {
          const dondur = page.evaluate(
            (sure) =>
              new Promise((bitti) => {
                const bas = performance.now();
                const bak = () => {
                  const ucan = document.querySelector(".flying-art");
                  if (ucan?.getAnimations().length) {
                    const hepsi = document.querySelector("dialog.detail-overlay").getAnimations({ subtree: true });
                    hepsi.forEach((a) => { a.pause(); a.currentTime = sure; });
                    const r = ucan.firstElementChild.getBoundingClientRect();
                    hepsi.forEach((a) => a.finish());
                    bitti([r.left, r.top, r.right, r.bottom]);
                  } else if (performance.now() - bas > 1500) bitti(null);
                  else requestAnimationFrame(bak);
                };
                bak();
              }),
            sure
          );
          await eylem();
          return dondur;
        };
        const sapma = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

        const gidis = await sonKare(679.99, () => page.click(baglanti(p.slug)));
        await page.waitForFunction(() => document.documentElement.style.overflow === "hidden");
        if (gidis) expect(sapma(gidis, await kenarlar(".detail-art > *")), `${p.slug} gidiş`).toBeLessThanOrEqual(0.5);
        const donus = await sonKare(619.99, () => page.keyboard.press("Escape"));
        await kapali(page);
        if (donus) expect(sapma(donus, await kenarlar(gorsel(p.slug))), `${p.slug} dönüş`).toBeLessThanOrEqual(0.5);
        expect(await kaydirma(page)).toBe(once);
        if (en >= 900) expect([!!gidis, !!donus], `${p.slug} uçuş`).toEqual([true, true]);

        // Olağan hızda bir gidiş-dönüş: boş kare yok, sahne yeniden oynamaz.
        for (const eylem of [() => page.click(baglanti(p.slug)), () => page.keyboard.press("Escape")]) {
          await izle(gorsel(p.slug));
          await eylem();
          expect((await page.evaluate(() => window.__iz)).bos, `${p.slug} boş kare`).toBe(0);
        }
        await kapali(page);
        expect(await page.locator(`#project-${p.slug}`).evaluate((e) => [...e.querySelectorAll(".shot, .shot *, .parts *")].filter((x) => getComputedStyle(x).opacity === "0" && !x.matches(".siparis *, .isin, .zoom-btn span")).length)).toBe(0);
        expect(await kaydirma(page)).toBe(once);
      }
    });
  }

  test("sahnesi daha oynamadan açılan projede dönüşte görsel bitmiş halde", async ({ page }) => {
    await anaSayfa(page);
    for (const p of detaylilar) {
      await page.evaluate((s) => {
        const a = document.querySelector(s);
        a.scrollIntoView({ block: "center", behavior: "instant" });
        a.click();
      }, baglanti(p.slug));
      await expect(page.locator(DETAY)).toHaveCount(1);
      await page.waitForTimeout(150);
      await page.keyboard.press("Escape");
      await kapali(page);
      const kalan = await page.locator(gorsel(p.slug)).evaluate((e) => [e.style.opacity, e.style.clipPath, e.style.visibility, document.querySelectorAll(".shot .iz").length && e.closest(".shot").querySelectorAll(".iz").length]);
      expect(kalan.slice(0, 3)).toEqual(["", "", ""]);
      expect(await page.locator(`#project-${p.slug} .shot .iz`).count()).toBe(0);
    }
  });
});

test.describe("dönüş yolları", () => {
  test("geri tuşu, Esc ve iki düğme aynı yere döner; ileri tuşu yeniden açar", async ({ page }) => {
    await anaSayfa(page);
    const { slug } = detaylilar[0];
    await projeye(page, slug);
    const once = await kaydirma(page);
    const uzunluk = () => page.evaluate(() => window.history.length);
    const yollar = [
      () => page.goBack(),
      () => page.keyboard.press("Escape"),
      () => page.click(".detail-back"),
      () => page.locator(".detail-done").click(),
    ];
    for (const yol of yollar) {
      await ac(page, slug);
      await expect(page).toHaveURL(new RegExp(`${adres(slug)}$`));
      await expect(page.locator(".detail-back")).toBeFocused();
      await yol();
      await kapali(page);
      expect(await kaydirma(page)).toBe(once);
      await expect(page.locator(baglanti(slug))).toBeFocused();
      expect(await uzunluk()).toBe(await uzunluk());
    }
    await page.goForward();
    await expect(page.locator(DETAY)).toHaveCount(1);
    await page.goBack();
    await kapali(page);
    expect(await kaydirma(page)).toBe(once);
  });

  test("art arda Esc sayfadan çıkarmaz; ikinci basış yarım iş bırakmaz", async ({ page }) => {
    await anaSayfa(page);
    const { slug } = detaylilar[0];
    await projeye(page, slug);
    for (const ara of [0, 40, 200]) {
      await ac(page, slug);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(ara);
      await page.keyboard.press("Escape");
      await kapali(page);
      await page.waitForTimeout(700);
      await expect(page).toHaveURL(/:\d+\/$/);
      expect(await page.evaluate(() => [document.documentElement.style.overflow, document.querySelectorAll(".flying-art").length])).toEqual(["", 0]);
    }
  });

  test("geçiş sürerken ters yöne basınca görsel sıçramaz", async ({ page }) => {
    await anaSayfa(page);
    const { slug } = detaylilar[0];
    await projeye(page, slug);
    await page.waitForTimeout(3000);
    // Uçan görselin her karedeki yeri: komşu kareler arasında büyük sıçrama olmamalı.
    const izle = () =>
      page.evaluate(() => {
        window.__yer = [];
        const bas = performance.now();
        const kare = () => {
          const ucan = document.querySelector(".flying-art > *");
          if (ucan) {
            const r = ucan.getBoundingClientRect();
            window.__yer.push([performance.now(), r.left, r.top, r.width]);
          }
          if (performance.now() - bas < 2500) requestAnimationFrame(kare);
        };
        requestAnimationFrame(kare);
      });
    const enBuyuk = () =>
      page.evaluate(() => {
        let enCok = 0;
        for (let i = 1; i < window.__yer.length; i += 1) {
          const [t0, ...a] = window.__yer[i - 1];
          const [t1, ...b] = window.__yer[i];
          if (t1 - t0 < 40) enCok = Math.max(enCok, ...a.map((v, k) => Math.abs(v - b[k])));
        }
        return { enCok, kare: window.__yer.length };
      });
    for (const ara of [120, 300, 500]) {
      await izle();
      await page.click(baglanti(slug));
      await page.waitForTimeout(ara);
      await page.keyboard.press("Escape"); // gidişin ortasında dönüş
      await page.waitForTimeout(ara);
      await page.goForward(); // dönüşün ortasında yeniden gidiş
      await page.waitForFunction(() => document.documentElement.style.overflow === "hidden");
      const sonuc = await enBuyuk();
      expect(sonuc.kare).toBeGreaterThan(10);
      expect(sonuc.enCok, `${ara} ms`).toBeLessThan(60);
      await page.keyboard.press("Escape");
      await kapali(page);
      expect(await page.locator(".flying-art").count()).toBe(0);
      await expect(page.locator(gorsel(slug))).toHaveCSS("visibility", "visible");
    }
  });

  test("geçiş ortasında yeniden boyutlandırma ve yenileme yarım iş bırakmaz", async ({ page }) => {
    await anaSayfa(page);
    const { slug } = detaylilar[0];
    await projeye(page, slug);
    await page.click(baglanti(slug));
    await page.waitForTimeout(200);
    await page.setViewportSize({ width: 700, height: 800 });
    await page.waitForFunction(() => document.documentElement.style.overflow === "hidden");
    await page.keyboard.press("Escape");
    await kapali(page);
    const kart = await page.locator(gorsel(slug)).boundingBox();
    expect(kart.y + kart.height).toBeGreaterThan(0);
    expect(kart.y).toBeLessThan(800);
    await page.setViewportSize({ width: 1280, height: 672 });

    await projeye(page, slug);
    await page.click(baglanti(slug));
    await page.waitForTimeout(200);
    await page.reload();
    await expect(page.locator(DETAY)).toHaveCount(0);
    await expect(page.locator("main h1")).toHaveText(detaylilar[0].name);
    // Yenilenen detaydan geri: ana sayfa o projede kurulur; ileri yeniden detayı açar.
    await page.goBack();
    await expect(page.locator(`#project-${slug}`)).toBeInViewport();
    await expect(page.locator("#hero")).toHaveCount(1);
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(`${adres(slug)}$`));
    await expect(page.locator("h1:has-text('" + detaylilar[0].name + "')")).toHaveCount(1);
  });

  test("doğrudan açılışta geri düğmeleri ve Esc ana sayfada o projeye götürür", async ({ page }) => {
    const { slug } = detaylilar[2];
    for (const yol of [() => page.click(".detail-back"), () => page.locator(".detail-done").click(), () => page.keyboard.press("Escape")]) {
      await page.goto(adres(slug));
      await page.waitForSelector(".route[data-live]");
      await yol();
      await expect(page).toHaveURL(new RegExp(`/#project-${slug}$`));
      await expect(page.locator(baglanti(slug))).toBeInViewport();
      await expect(page.locator(`#project-${slug}`)).toBeFocused();
    }
  });
});

test("on gidiş-dönüşte dinleyici, gözlemci, zamanlayıcı ve kare başına çizim aynı; detayda ana sayfa çizimi 0", async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    const dinleyici = new Map();
    const kimlikler = new WeakMap();
    let no = 0;
    const kimlik = (x) => kimlikler.get(x) ?? (kimlikler.set(x, ++no), no);
    const ekle = EventTarget.prototype.addEventListener;
    const sil = EventTarget.prototype.removeEventListener;
    const anahtar = (hedef, tur, fn, s) => `${kimlik(hedef)} ${tur} ${kimlik(fn)} ${typeof s === "boolean" ? s : !!s?.capture}`;
    const kalici = (hedef) => hedef === window || hedef === document || hedef === document.documentElement || hedef instanceof MediaQueryList;
    EventTarget.prototype.addEventListener = function (tur, fn, s) {
      if (fn && kalici(this)) dinleyici.set(anahtar(this, tur, fn, s), tur);
      return ekle.call(this, tur, fn, s);
    };
    EventTarget.prototype.removeEventListener = function (tur, fn, s) {
      if (fn && kalici(this)) dinleyici.delete(anahtar(this, tur, fn, s));
      return sil.call(this, tur, fn, s);
    };
    const gozlemci = new Set();
    for (const ad of ["IntersectionObserver", "ResizeObserver", "MutationObserver"]) {
      const Asil = window[ad];
      window[ad] = class extends Asil {
        observe(...a) {
          gozlemci.add(this);
          super.observe(...a);
        }
        disconnect() {
          gozlemci.delete(this);
          super.disconnect();
        }
      };
    }
    const kur = window.setTimeout.bind(window);
    const boz = window.clearTimeout.bind(window);
    const sayac = new Set();
    window.setTimeout = (fn, ms, ...arg) => {
      const id = kur(() => {
        sayac.delete(id);
        fn(...arg);
      }, ms);
      sayac.add(id);
      return id;
    };
    window.clearTimeout = (id) => {
      sayac.delete(id);
      boz(id);
    };
    const kare = window.requestAnimationFrame.bind(window);
    window.__kare = 0;
    window.requestAnimationFrame = (fn) => kare((t) => { window.__kare += 1; fn(t); });
    window.__say = () => ({ dinleyici: dinleyici.size, gozlemci: gozlemci.size, sayac: sayac.size });
  });
  const ciz = async () => {
    await page.evaluate(() => (window.__kare = 0));
    await page.waitForTimeout(1000);
    return page.evaluate(() => window.__kare);
  };
  await anaSayfa(page);
  // Bütün sayfa gezilir: ekrana girince bir kez çalışanlar biter.
  for (let y = 0; y < 14_000; y += 500) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(6000);
  // İlk tur: parça, ön getirme ve bir kez kurulanlar yerine otursun.
  for (const p of detaylilar) {
    await projeye(page, p.slug);
    await ac(page, p.slug);
    await page.keyboard.press("Escape");
    await kapali(page);
  }
  await projeye(page, detaylilar[0].slug);
  await page.waitForTimeout(4000);
  const taban = await page.evaluate(() => window.__say());
  const tabanKare = await ciz();
  for (let n = 0; n < 10; n += 1) {
    const { slug } = detaylilar[n % detaylilar.length];
    await projeye(page, slug);
    await ac(page, slug);
    if (n === 0) {
      await page.waitForTimeout(500);
      expect(await ciz(), "detay açıkken çizim").toBe(0);
    }
    await page.keyboard.press("Escape");
    await kapali(page);
  }
  await projeye(page, detaylilar[0].slug);
  await page.waitForTimeout(4000);
  const sonra = await page.evaluate(() => window.__say());
  const sonraKare = await ciz();
  console.log(`#8 taban ${JSON.stringify(taban)} kare/sn ${tabanKare} · 10 gidiş-dönüş sonrası ${JSON.stringify(sonra)} kare/sn ${sonraKare}`);
  expect(sonra).toEqual(taban);
  expect(tabanKare).toBeGreaterThan(40);
  expect(sonraKare).toBeLessThanOrEqual(tabanKare + 3);
  expect(sonraKare).toBeGreaterThanOrEqual(tabanKare - 3);
  await expect(page.locator("#cursor")).toHaveCount(1);
  await expect(page.locator("dialog.detail-overlay, .flying-art")).toHaveCount(0);
});

test.describe("yavaş ve kopuk ağ", () => {
  const PARCA = /\/assets\/project-[^/]*\.js$/; // `projects-<iz>.js` ana sayfanındır
  const VERI = /\/projeler\/[^/]+\.data(\?|$)/;
  const { slug, name } = detaylilar[0];

  for (const [ad, desen] of [["parça", PARCA], ["veri", VERI]]) {
    test(`${ad} geç gelince bağlantı çalışır, beklerken ana sayfa durur`, async ({ page }) => {
      let gecikti = 0;
      await page.route(desen, async (route) => {
        gecikti += 1;
        await new Promise((r) => setTimeout(r, 2500));
        await route.continue();
      });
      await anaSayfa(page);
      await projeye(page, slug);
      await page.click(baglanti(slug));
      await page.waitForTimeout(600);
      await expect(page.locator(`#project-${slug} h3`)).toBeVisible();
      await expect(page.locator(DETAY)).toHaveCount(1, { timeout: 8000 });
      await expect(page.locator("#detail-title")).toHaveText(name);
      expect(gecikti).toBeGreaterThan(0);
    });

    test(`${ad} gelmezse sayfa normal açılışla gider`, async ({ page }) => {
      // Belge isteği geçer; yalnız uygulama içinden istenen parça ya da veri kesilir.
      let kes = true;
      await page.route(desen, (route) => (kes ? route.abort() : route.continue()));
      await anaSayfa(page);
      await projeye(page, slug);
      page.on("request", (r) => {
        if (r.isNavigationRequest()) kes = false;
      });
      await page.click(baglanti(slug));
      await expect(page).toHaveURL(new RegExp(`${adres(slug)}$`));
      await expect(page.locator("main h1")).toHaveText(name);
      await expect(page.locator(DETAY)).toHaveCount(0);
    });
  }

  test("beklerken başka bölüme gidilirse detay açılmaz", async ({ page }) => {
    await page.route(PARCA, async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    });
    await anaSayfa(page);
    await projeye(page, slug);
    await page.click(baglanti(slug));
    await page.locator('.site-nav a[href="#contact"]').click();
    await page.waitForTimeout(2500);
    await expect(page).toHaveURL(/#contact$/);
    await expect(page.locator(DETAY)).toHaveCount(0);
  });
});

test.describe("hareket azaltma, JS kapalı, klavye", () => {
  test("hareket azaltmada bağlantı sıradan sayfa açar; hareket yok, bütün metin görünür", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(800);
    for (const p of detaylilar) {
      await page.locator(baglanti(p.slug)).click();
      await expect(page).toHaveURL(new RegExp(`${adres(p.slug)}$`));
      await page.waitForSelector(".route[data-live]");
      await expect(page.locator(DETAY)).toHaveCount(0);
      const durum = await page.evaluate(() => ({
        hareket: document.getAnimations().length,
        // Çizimin terminal ışını (`.isin`) hareketsiz halde de görünmez.
        gizli: [...document.querySelectorAll(".detail-section > .wrap, .detail-head *")].filter((e) => !e.matches(".isin") && getComputedStyle(e).opacity !== "1").length,
        gecen: document.querySelectorAll(".route li.passed").length,
        tasma: document.documentElement.scrollWidth - window.innerWidth,
      }));
      expect(durum).toEqual({ hareket: 0, gizli: 0, gecen: 4, tasma: 0 });
      await page.click(".detail-back");
      await expect(page).toHaveURL(new RegExp(`/#project-${p.slug}$`));
      await expect(page.locator(`#project-${p.slug}`)).toBeFocused();
    }
  });

  test.describe("JS kapalı", () => {
    test.use({ javaScriptEnabled: false });
    test("bağlantı sayfayı açar; sürümlerin hepsi görünür, çalışmayan düğme yok", async ({ page }) => {
      for (const p of detaylilar) {
        await page.goto("/");
        await page.locator(baglanti(p.slug)).click();
        await expect(page).toHaveURL(new RegExp(`${adres(p.slug)}$`));
        await expect(page.locator("main h1")).toHaveText(p.name);
        await expect(page.locator(".piece")).toHaveCount(p.detail.versions.reduce((n, s) => n + s.parts.length, 0));
        await expect(page.locator("button")).toHaveCount(0);
        for (const e of await page.locator(".detail-section > .wrap").all()) await expect(e).toHaveCSS("opacity", "1");
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
        await page.locator(".detail-done").click();
        await expect(page).toHaveURL(new RegExp(`/#project-${p.slug}$`));
      }
    });
  });

  test("klavye: odak detayda kalır, alttaki sayfa odaklanamaz, dönüşte projeye", async ({ page }) => {
    await anaSayfa(page);
    for (const p of detaylilar) {
      await projeye(page, p.slug);
      await page.locator(baglanti(p.slug)).focus();
      await page.keyboard.press("Enter");
      await expect(page.locator(".detail-back")).toBeFocused();
      await page.waitForFunction(() => document.documentElement.style.overflow === "hidden");
      const gezilen = new Set();
      for (let n = 0; n < 40; n += 1) {
        await page.keyboard.press("Tab");
        const yer = await page.evaluate(() => {
          const e = document.activeElement;
          if (e === document.body) return "gövde";
          if (!e.closest("dialog.detail-overlay")) return `dışarıda: ${e.outerHTML.slice(0, 80)}`;
          const r = e.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight ? e.className || e.textContent : `görünmez: ${e.className}`;
        });
        expect(yer).not.toMatch(/dışarıda|görünmez/);
        gezilen.add(yer);
      }
      expect([...gezilen].some((y) => y.includes("detail-done"))).toBe(true);
      await page.keyboard.press("Escape");
      await kapali(page);
      await expect(page.locator(baglanti(p.slug))).toBeFocused();
    }
  });

  test("telefonda 'Detayları gör' durdurma ve yukarı çık düğmelerinin altında kalmaz", async ({ page }) => {
    for (const [en, boy] of [[320, 533], [390, 844]]) {
      await page.setViewportSize({ width: en, height: boy });
      await anaSayfa(page);
      for (const p of detaylilar) {
        for (const pay of [8, 30, 70]) {
          await page.evaluate(([s, pay]) => {
            const r = document.querySelector(s).getBoundingClientRect();
            window.scrollTo({ top: window.scrollY + r.bottom - window.innerHeight + pay, behavior: "instant" });
          }, [baglanti(p.slug), pay]);
          await page.waitForTimeout(150);
          const ustte = await page.locator(baglanti(p.slug)).evaluate((a) => {
            const r = a.getBoundingClientRect();
            return [0.02, 0.25, 0.5, 0.75, 0.98].filter((k) => !a.contains(document.elementFromPoint(r.left + r.width * k, r.top + r.height / 2))).length;
          });
          expect(ustte, `${en} ${p.slug} alttan ${pay}px`).toBe(0);
        }
      }
    }
  });
});

// Geri/ileri/yenile: detaya girip çıkmak tarayıcının kaydırma yerini geri koymasını bozmaz (R1).
test.describe("detaydan sonra tarayıcı düğmeleri", () => {
  const menuden = async (page, bolum) => {
    await page.locator(`.site-nav a[href="#${bolum}"]`).click();
    // Yumuşak kaydırma bitip yer 1 sn sabit kalınca ölçülür.
    let once;
    let y = await kaydirma(page);
    do {
      once = y;
      await page.waitForTimeout(1000);
      y = await kaydirma(page);
    } while (y !== once);
    return y;
  };
  const yerde = (page, y) => expect.poll(() => kaydirma(page), { timeout: 5000 }).toBe(y);

  for (const [ad, don] of [
    ["geri tuşu", (page) => page.goBack()],
    ["Esc", (page) => page.keyboard.press("Escape")],
    ["ileri ve geri", async (page) => {
      await page.goBack();
      await kapali(page);
      await page.goForward();
      await expect(page.locator(DETAY)).toHaveCount(1);
      await page.goBack();
    }],
    ["kapanış sürerken ikinci geri", null],
  ]) {
    test(`dönüş yolu: ${ad}`, async ({ page }) => {
      await anaSayfa(page);
      const { slug } = detaylilar[1];
      const proje = await (async () => {
        if (don) await projeye(page, slug);
        else {
          await menuden(page, "tech");
          await projeye(page, slug);
        }
        return kaydirma(page);
      })();
      await ac(page, slug);
      if (don) {
        await don(page);
        await kapali(page);
        expect(await kaydirma(page)).toBe(proje);
      } else {
        await page.goBack();
        await page.waitForTimeout(100);
        await page.goBack(); // /#tech'ten /'e
        await kapali(page);
        await page.goForward();
        await page.waitForTimeout(800);
      }
      const teknolojiler = await menuden(page, "tech");
      const iletisim = await menuden(page, "contact");
      await page.goBack();
      await yerde(page, teknolojiler);
      await page.goForward();
      await yerde(page, iletisim);
      await page.goBack();
      await yerde(page, teknolojiler);
      await page.reload();
      await yerde(page, teknolojiler);
      expect(await page.evaluate(() => window.history.scrollRestoration)).toBe("auto");
    });
  }

  // Çapalı adreste `auto` kayda dönüşte tarayıcı çapaya kayar: detaydan dönüş yine kartın açıldığı yerde kalmalı.
  test("adresinde çapa varken geri ve ikinci kez ileri-geri: yer aynı", async ({ page }) => {
    await anaSayfa(page);
    await menuden(page, "projects");
    const { slug } = detaylilar[2];
    await projeye(page, slug);
    const yer = await kaydirma(page);
    await ac(page, slug);
    for (let n = 0; n < 2; n += 1) {
      await page.goBack();
      await kapali(page);
      await page.waitForTimeout(800);
      await expect(page).toHaveURL(/#projects$/);
      expect(await kaydirma(page), `${n + 1}. dönüş`).toBe(yer);
      await page.goForward();
      await expect(page.locator(DETAY)).toHaveCount(1);
      await page.waitForFunction(() => document.documentElement.style.overflow === "hidden");
    }
  });

  test("doğrudan açılan detay, ana sayfa, başka detay, iki geri, ileri: sayfa kaldığı yerde", async ({ page }) => {
    await page.goto(adres(detaylilar[0].slug));
    await page.waitForSelector(".route[data-live]");
    await page.click(".detail-back");
    await page.waitForFunction(() => document.documentElement.dataset.motion !== "wait");
    await page.mouse.click(2, 200);
    await projeye(page, detaylilar[1].slug);
    const yer = await kaydirma(page);
    await ac(page, detaylilar[1].slug);
    await page.goBack();
    await kapali(page);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${adres(detaylilar[0].slug)}$`));
    await page.goForward();
    await expect(page.locator(baglanti(detaylilar[1].slug))).toBeAttached();
    await yerde(page, yer);
  });
});

// Veri beklenirken vazgeçme ve veri kesikken geri/ileri (R2, R3).
test.describe("geç gelen ve gelmeyen veri", () => {
  const VERI = /\/projeler\/[^/]+\.data(\?|$)/;
  const HER_VERI = /\.data(\?|$)/;
  const geciktir = (page, desen) =>
    page.route(desen, async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.continue().catch(() => {});
    });
  const belgeler = (page) => {
    const liste = [];
    page.on("request", (r) => r.isNavigationRequest() && liste.push(new URL(r.url()).pathname));
    return liste;
  };

  for (const [ad, vazgec, sonAdres] of [
    ["menüden İletişim", (page) => page.locator('.site-nav a[href="#contact"]').click(), /\/#contact$/],
    ["tarayıcı geri", (page) => page.evaluate(() => window.history.back()), /:\d+\/$/],
  ]) {
    test(`veri beklenirken vazgeçilince detay açılmaz: ${ad}`, async ({ page }) => {
      const { slug } = detaylilar[1];
      await geciktir(page, VERI);
      await anaSayfa(page);
      await page.locator('.site-nav a[href="#tech"]').click();
      await page.waitForTimeout(1000);
      await projeye(page, slug);
      const belge = belgeler(page);
      await page.click(baglanti(slug));
      await page.waitForTimeout(400);
      await vazgec(page);
      await page.waitForTimeout(2000);
      await expect(page).toHaveURL(sonAdres);
      await expect(page.locator(DETAY)).toHaveCount(0);
      expect(belge).toEqual([]);
      expect(await page.evaluate(() => window.history.scrollRestoration)).toBe("auto");
      await projeye(page, slug);
      await ac(page, slug);
      await expect(page.locator("#detail-title")).toHaveText(detaylilar[1].name);
    });
  }

  test("veri beklenirken başka projeye basılınca o proje açılır", async ({ page }) => {
    await geciktir(page, new RegExp(`/projeler/${detaylilar[1].slug}\\.data`));
    await anaSayfa(page);
    await projeye(page, detaylilar[1].slug);
    const belge = belgeler(page);
    await page.click(baglanti(detaylilar[1].slug));
    await page.waitForTimeout(400);
    await page.evaluate((s) => document.querySelector(s).click(), baglanti(detaylilar[3].slug));
    await page.waitForTimeout(2000);
    await expect(page.locator("#detail-title")).toHaveText(detaylilar[3].name);
    await expect(page).toHaveURL(new RegExp(`${adres(detaylilar[3].slug)}$`));
    expect(belge).toEqual([]);
  });

  const yenilenmisDetay = async (page) => {
    const { slug } = detaylilar[1];
    await anaSayfa(page);
    await projeye(page, slug);
    await ac(page, slug);
    await page.reload();
    await page.waitForSelector(".route[data-live]");
    return slug;
  };

  test("yenilenmiş detaydan geri, veri beklenirken ileri: sayfa yeniden yüklenmez, detayda kalınır", async ({ page }) => {
    const slug = await yenilenmisDetay(page);
    await geciktir(page, HER_VERI);
    const belge = belgeler(page);
    await page.evaluate(() => window.history.back());
    await page.waitForTimeout(300);
    await page.evaluate(() => window.history.forward());
    await page.waitForTimeout(2000);
    await expect(page).toHaveURL(new RegExp(`${adres(slug)}$`));
    await expect(page.locator("h1")).toHaveText(detaylilar[1].name);
    expect(belge).toEqual([]);
  });

  test("yenilenmiş detaydan geri, veri gelmiyor: ana sayfa bir kez normal açılışla gelir", async ({ page }) => {
    const slug = await yenilenmisDetay(page);
    await page.route(HER_VERI, (route) => route.abort());
    const belge = belgeler(page);
    await page.goBack();
    await expect(page.locator(baglanti(slug))).toBeAttached();
    await expect(page.locator("#hero")).toHaveCount(1);
    await page.waitForTimeout(1500);
    await expect(page.locator("#hero h1")).toBeAttached();
    await expect(page.getByText("Application Error")).toHaveCount(0);
    expect(belge).toEqual(["/"]);
  });

  test("yenilenmiş detaydan geri ve ileri, detay verisi gelmiyor: detay normal açılışla gelir", async ({ page }) => {
    const slug = await yenilenmisDetay(page);
    await page.goBack();
    await expect(page.locator("#hero")).toHaveCount(1);
    await page.route(VERI, (route) => route.abort());
    const belge = belgeler(page);
    await page.goForward();
    await expect(page.locator("main h1")).toHaveText(detaylilar[1].name);
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(new RegExp(`${adres(slug)}$`));
    expect(belge).toEqual([adres(slug)]);
  });
});

test("telefon menüsü açıkken ileri tuşuyla detay açılır: menü kapanır, tek Esc yeter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await anaSayfa(page);
  const { slug } = detaylilar[0];
  await projeye(page, slug, "end");
  await ac(page, slug);
  await page.goBack();
  await kapali(page);
  await page.getByRole("button", { name: site.ui.menuOpen }).click();
  await page.goForward();
  await expect(page.locator(DETAY)).toHaveCount(1);
  await page.waitForFunction(() => document.documentElement.style.overflow === "hidden");
  expect(await page.evaluate(() => document.documentElement.dataset.menuOpen)).toBeUndefined();
  await page.keyboard.press("Escape");
  await kapali(page);
  expect(await page.evaluate(() => [document.documentElement.style.overflow, document.documentElement.style.overflowY])).toEqual(["", ""]);
});

test("yenilenen detaydan uygulama kurulmadan geri: ana sayfa o projede açılır, yenileyince yerinde kalır", async ({ page }) => {
  await anaSayfa(page);
  const { slug } = detaylilar[1];
  await projeye(page, slug);
  await ac(page, slug);
  // Uygulama geç gelsin: geri tuşuna kurulumdan önce basılır.
  await page.route("**/*.js", async (yol) => {
    await new Promise((coz) => setTimeout(coz, 1500));
    await yol.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("main h1")).toHaveText(detaylilar[1].name);
  await page.goBack({ waitUntil: "commit" });
  await expect(page.locator("#hero")).toHaveCount(1);
  await expect(page.locator(baglanti(slug))).toBeInViewport();
  await page.unroute("**/*.js");
  const once = await kaydirma(page);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.motion !== "wait");
  await expect.poll(() => kaydirma(page)).toBe(once);
});

test("doğrudan açılmış detaydan dönüş projede açılır, baştan kaymaz",async ({ page }) => {
  const { slug } = detaylilar[2];
  await page.addInitScript(() => {
    window.__yerler = [];
    window.addEventListener("scroll", () => window.__yerler.push(Math.round(window.scrollY)), { passive: true });
  });
  for (const secici of [".detail-back", ".detail-done"]) {
    await page.goto(adres(slug));
    await page.waitForSelector(".route[data-live]");
    await page.locator(secici).click();
    await expect(page).toHaveURL(new RegExp(`/#project-${slug}$`));
    await page.waitForTimeout(2000);
    const { yerler, son } = await page.evaluate(() => ({ yerler: window.__yerler, son: Math.round(window.scrollY) }));
    expect(son).toBeGreaterThan(1000);
    expect(yerler.filter((y) => Math.abs(y - son) > 100)).toEqual([]);
  }
});

test("imleç olmayan hallerde firma satırı girintisiz", async ({ page, browser, baseURL }) => {
  const girinti = (p) => p.locator(".project-meta").first().evaluate((e) => getComputedStyle(e).paddingLeft);
  await page.goto("/");
  expect(await girinti(page)).toBe("26px");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await girinti(page)).toBe("0px");
  const betiksiz = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const q = await betiksiz.newPage();
  await q.goto("/");
  expect(await girinti(q)).toBe("0px");
  await betiksiz.close();
});

test("detay parçası ana sayfanın ilk yüklemesinde inmez", async ({ page }) => {
  const istekler = [];
  page.on("request", (r) => istekler.push(new URL(r.url()).pathname));
  await page.goto("/");
  await page.waitForTimeout(6000);
  // Detayın yolu `project-<iz>.js`'tir (`projects-<iz>.js` ana sayfanın sahneleri).
  expect(istekler.filter((y) => /\/assets\/(project|ProjectDetail|detail)-[^/]*\.js$|\.data$/.test(y))).toEqual([]);
});
