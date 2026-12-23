import { readdirSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { bolumBasliklari } from "./sections.js";

// Sunum ve ses. Metinler içerikten okunur.
const oku = (yol) => JSON.parse(readFileSync(new URL(`../../content/${yol}`, import.meta.url), "utf8"));
const site = oku("site.json");
site.sections = bolumBasliklari(site);
const { ui } = site;
const projeSayisi = readdirSync(new URL("../../content/projects/", import.meta.url)).length;

const KUMANDA = ".tour-bar";
const durakAdi = (page) => page.locator(`${KUMANDA} p`);
const dugme = (page, ad) => page.locator(`${KUMANDA} .tour-${ad}`);
const oynuyor = (page) => page.evaluate(() => document.documentElement.classList.contains("tour-playing"));
const yer = (page) =>
  page.evaluate(() => window.scrollY + (new DOMMatrix(getComputedStyle(document.querySelector("main")).transform).m42 || 0) * -1);

// Ses bağlamı ve çalınan sesler sayılır: tuş 0,026 ve 0,042 sn, Enter'ın tok vuruşu 0,095 sn.
const sesKaydi = () => {
  window.__ses = { baglam: [], tus: 0, enter: 0, kazanc: [] };
  const Asil = window.AudioContext;
  window.AudioContext = class extends Asil {
    constructor() {
      super();
      window.__ses.baglam.push(this);
    }
    createBufferSource() {
      const kaynak = super.createBufferSource();
      const baslat = kaynak.start.bind(kaynak);
      kaynak.start = (at, ofset, sure) => {
        if (Math.abs(sure - 0.026) < 1e-6) window.__ses.tus += 1;
        if (Math.abs(sure - 0.095) < 1e-6) window.__ses.enter += 1;
        baslat(at, ofset, sure);
      };
      return kaynak;
    }
    createGain() {
      const g = super.createGain();
      const hedef = g.gain.setTargetAtTime.bind(g.gain);
      g.gain.setTargetAtTime = (deger, ...rest) => {
        window.__ses.kazanc.push(deger);
        return hedef(deger, ...rest);
      };
      return g;
    }
  };
};
const ses = (page) => page.evaluate(() => ({ baglam: window.__ses.baglam.length, durum: window.__ses.baglam[0]?.state, tus: window.__ses.tus, enter: window.__ses.enter, kazanc: window.__ses.kazanc.at(-1) }));

async function anaSayfa(page) {
  await page.goto("/");
  await page.waitForFunction(() => document.documentElement.dataset.motion !== "wait" && !document.querySelector(".hero .tour-start").disabled);
  await page.mouse.click(2, 200); // açılış dokununca biter
}

async function baslat(page) {
  await page.locator(".hero .tour-start").click();
  await expect(page.locator(KUMANDA)).toBeVisible();
}

// Sonraki düğmesiyle istenen durağa gidilir.
async function duraga(page, ad) {
  for (let i = 0; i < 40; i += 1) {
    if ((await durakAdi(page).textContent()) === ad) return;
    await dugme(page, "next").click();
    await page.waitForTimeout(80);
  }
  throw new Error(`durak yok: ${ad}`);
}

// Her karede konum, her 200 ms'de görünen parçaların yeri kaydedilir; sunum kapanınca kayıt biter.
const olcer = () => {
  const main = document.querySelector("main");
  const k = (window.__olcum = { sicrama: 0, kesik: [], gorulen: new Set(), uzun: new Map(), durak: 0, bitti: 0, basladi: performance.now() });
  let once = null;
  let sakin = 0;
  let iz = null;
  let sonOrnek = 0;
  const kare = (simdi) => {
    const bar = document.querySelector(".tour-bar");
    if (!bar) {
      k.bitti = performance.now() - k.basladi;
      return;
    }
    const y = window.scrollY - (new DOMMatrix(getComputedStyle(main).transform).m42 || 0);
    if (once) {
      const hiz = (y - once.y) / Math.max(1, simdi - once.t);
      if (once.hiz !== undefined && Math.abs(hiz - once.hiz) > k.sicrama) {
        k.sicrama = Math.abs(hiz - once.hiz);
        k.sicramaYeri = `${bar.querySelector("p").textContent} ${Math.round(once.y)}->${Math.round(y)} ${(simdi - once.t).toFixed(0)} ms, ${((simdi - k.basladi) / 1000).toFixed(1)} sn`;
      }
      once = { y, t: simdi, hiz };
    } else once = { y, t: simdi };
    if (simdi - sonOrnek >= 200) {
      sonOrnek = simdi;
      const acik = [...document.querySelectorAll(".tour-part:not(.tour-faded)")].filter((e) => e.offsetParent);
      // 200 ms'de en çok 6 px ve parçalar aynı: durakta süzülüyor
      sakin = iz && Math.abs(y - iz.y) <= 6 && iz.sayi === acik.length && iz.ilk === acik[0] ? sakin + 1 : 0;
      iz = { y, sayi: acik.length, ilk: acik[0] };
      if (sakin >= 3 && document.documentElement.classList.contains("tour-playing")) {
        k.durak += 1;
        const ust = 64;
        const alt = bar.getBoundingClientRect().top;
        for (const e of acik) {
          const r = e.getBoundingClientRect();
          const son = e.matches(".history > li") ? Math.max(...[...e.children].map((c) => c.getBoundingClientRect().bottom)) : r.bottom;
          k.gorulen.add(e);
          if (son - r.top > window.innerHeight - 64 - 14 - 94) {
            const u = k.uzun.get(e) ?? { bas: false, son: false, ad: e.className };
            u.bas ||= r.top >= ust - 1;
            u.son ||= son <= alt + 1;
            k.uzun.set(e, u);
          } else if (r.top < ust - 1 || son > alt + 1) k.kesik.push(`${e.tagName}.${e.className} ${Math.round(r.top)}-${Math.round(son)} / ${ust}-${Math.round(alt)}`);
        }
      }
    }
    requestAnimationFrame(kare);
  };
  requestAnimationFrame(kare);
};

// Süre tabanı tasarım örneğinin ölçüsüdür; 320'de yalnız durakların yeri ölçülür. Tur gerçek zamanlıdır: 1440×900 ve
// 1920×1080 koşulmaz (süre).
const BOYLAR = [
  [1280, 720, 74],
  [390, 844, 93],
  [320, 533, 0],
];

for (const [en, boy, sure] of BOYLAR) {
  test(`${en}x${boy}: duraklar tam oturur, konum sıçramaz${sure ? ", süre örneğin ±%10'u" : ""}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: en, height: boy });
    await anaSayfa(page);
    await baslat(page);
    await page.evaluate(olcer);
    await page.waitForFunction(() => window.__olcum.bitti > 0, null, { timeout: 220_000, polling: 1000 });
    const sonuc = await page.evaluate(() => {
      const k = window.__olcum;
      return {
        sure: k.bitti / 1000,
        sicrama: k.sicrama,
        sicramaYeri: k.sicramaYeri,
        durak: k.durak,
        kesik: [...new Set(k.kesik)],
        yarim: [...k.uzun.values()].filter((u) => !u.bas || !u.son),
        gorulmeyenProje: [...document.querySelectorAll(".project .shot")].filter((e) => !k.gorulen.has(e)).length,
      };
    });
    console.log(`${en}x${boy}: ${sonuc.sure.toFixed(1)} sn, en büyük hız farkı ${sonuc.sicrama.toFixed(2)} px/ms, ${sonuc.durak} örnek`);
    expect(sonuc.durak).toBeGreaterThan(20);
    expect(sonuc.kesik).toEqual([]);
    expect(sonuc.yarim).toEqual([]);
    expect(sonuc.gorulmeyenProje).toBe(0);
    expect(sonuc.sicrama, sonuc.sicramaYeri).toBeLessThan(0.6);
    if (sure) {
      expect(sonuc.sure).toBeGreaterThan(sure * 0.9);
      expect(sonuc.sure).toBeLessThan(sure * 1.1);
    }
  });
}

test("ziyaretçi dokununca durur, Devam et aynı duraktan sürer, boy değişince yeniden oturur", async ({ page }) => {
  await anaSayfa(page);
  await baslat(page);
  await duraga(page, site.sections.tech.heading);
  await page.waitForTimeout(2000);
  const eylemler = {
    tekerlek: () => page.mouse.wheel(0, 40),
    dokunma: () => page.evaluate(() => document.querySelector("main").dispatchEvent(new Event("touchstart", { bubbles: true }))),
    tiklama: () => page.mouse.click(4, 300),
    odak: () => page.evaluate(() => document.querySelector(".contact-links a").focus({ preventScroll: true })),
    yazdirma: () => page.evaluate(() => window.dispatchEvent(new Event("beforeprint"))),
  };
  for (const [ad, eylem] of Object.entries(eylemler)) {
    expect(await oynuyor(page), ad).toBe(true);
    await eylem();
    await expect.poll(() => oynuyor(page), ad).toBe(false);
    await expect(dugme(page, "play")).toHaveAttribute("aria-label", ui.tourResume);
    await expect(page.locator(".tour-faded")).toHaveCount(0);
    if (ad === "tekerlek") await page.evaluate(() => window.scrollBy({ top: -40, behavior: "instant" }));
    await dugme(page, "play").click();
    await expect(durakAdi(page)).toHaveText(site.sections.tech.heading);
  }
  // sekme gizlenince ilerlemez
  const gizle = (gizli) =>
    page.evaluate((v) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => v });
      document.dispatchEvent(new Event("visibilitychange"));
    }, gizli);
  await page.waitForTimeout(2000);
  await gizle(true);
  const once = await yer(page);
  await page.waitForTimeout(1500);
  expect(await yer(page)).toBeCloseTo(once, 1);
  await gizle(false);
  expect(await oynuyor(page)).toBe(true);
  // boy değişince aynı durak yeniden oturur
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(durakAdi(page)).toHaveText(site.sections.tech.heading);
  await page.waitForTimeout(2200);
  const ust = await page.locator("#tech-title").evaluate((e) => e.getBoundingClientRect().top);
  expect(await oynuyor(page)).toBe(true);
  expect(ust).toBeGreaterThanOrEqual(64);
  expect(ust).toBeLessThan(800 - 94);
});

test("kumanda ve klavye: düğmeler, kısayollar, 44 px, form, kapanınca odak", async ({ page }) => {
  await anaSayfa(page);
  await baslat(page);
  await expect(dugme(page, "play")).toBeFocused();
  await expect(durakAdi(page)).toHaveText(site.sections.about.heading);
  await dugme(page, "next").click();
  await expect(durakAdi(page)).toHaveText(site.about.areas[0].name);
  await dugme(page, "prev").click();
  await expect(durakAdi(page)).toHaveText(site.sections.about.heading);
  await page.keyboard.press("ArrowRight");
  await expect(durakAdi(page)).toHaveText(site.about.areas[0].name);
  await page.keyboard.press("ArrowLeft");
  await expect(durakAdi(page)).toHaveText(site.sections.about.heading);
  await dugme(page, "play").click();
  expect(await oynuyor(page)).toBe(false);
  await dugme(page, "play").click();
  expect(await oynuyor(page)).toBe(true);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press(" ");
  expect(await oynuyor(page)).toBe(false);
  await dugme(page, "sound").click();
  await expect(dugme(page, "sound")).toHaveAttribute("aria-pressed", "false");

  await page.setViewportSize({ width: 360, height: 700 });
  for (const b of await page.locator(`${KUMANDA} button`).all()) {
    const kutu = await b.boundingBox();
    expect(Math.min(kutu.width, kutu.height)).toBeGreaterThanOrEqual(44);
    expect(kutu.x).toBeGreaterThanOrEqual(0);
    expect(kutu.x + kutu.width).toBeLessThanOrEqual(360);
  }
  await page.setViewportSize({ width: 1280, height: 672 });

  const ad = await durakAdi(page).textContent();
  const konu = page.locator(".contact-form input");
  await konu.click();
  await page.keyboard.type("a b");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Escape");
  await expect(konu).toHaveValue("a b");
  await expect(page.locator(KUMANDA)).toBeVisible();
  await expect(durakAdi(page)).toHaveText(ad);

  await dugme(page, "play").click();
  await page.click('.site-nav a[href="#experiences"]');
  await page.waitForTimeout(1800);
  await dugme(page, "close").click();
  await expect(page.locator(KUMANDA)).toHaveCount(0);
  expect(await page.evaluate(() => !!document.activeElement.closest("#experiences"))).toBe(true);
  await baslat(page);
  await page.keyboard.press("Escape");
  await expect(page.locator(KUMANDA)).toHaveCount(0);
});

test("menü durakla değişir; menüden seçince sunum o bölüme gider", async ({ page }) => {
  const etkin = page.locator('.site-nav a[aria-current="true"]');
  const baslik = (id) => site.nav.find((n) => n.id === id).title;
  await anaSayfa(page);
  await baslat(page);
  await expect(etkin).toHaveText(baslik("about"));
  await duraga(page, site.sections.tech.heading);
  await expect(etkin).toHaveText(baslik("tech"));
  await page.click('.site-nav a[href="#contact"]');
  await expect(durakAdi(page)).toHaveText(site.sections.contact.heading);
  await expect(etkin).toHaveText(baslik("contact"));
  expect(await oynuyor(page)).toBe(true);
  await page.click(".brand");
  await expect(durakAdi(page)).toHaveText(ui.home);

  // telefon menüsü: hem başlatır hem bölüm seçtirir
  await page.setViewportSize({ width: 390, height: 844 });
  await dugme(page, "close").click();
  await page.click(".menu-button");
  await page.locator("#phone-menu .tour-start").click();
  await expect(page.locator("#phone-menu.open")).toHaveCount(0);
  await expect(durakAdi(page)).toHaveText(site.sections.about.heading);
  await page.click(".menu-button");
  await page.click('#phone-menu nav a[href="#experiences"]');
  await expect(durakAdi(page)).toHaveText(site.sections.experiences.heading);
  await page.waitForTimeout(2500);
  expect(await oynuyor(page)).toBe(true);
  await expect(durakAdi(page)).toHaveText(site.sections.experiences.heading);
});

test("ses yalnız sunumda: vurguda tuş, teknolojide Enter; durunca susar, kapanınca askıda", async ({ page }) => {
  await page.addInitScript(sesKaydi);
  await anaSayfa(page);
  for (const id of ["about", "tech", "projects", "contact"]) await page.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: "instant" }), id);
  await page.locator(".tech .el").first().dispatchEvent("pointerover", { pointerType: "mouse" });
  await page.waitForTimeout(500);
  expect((await ses(page)).baglam).toBe(0);
  await page.goto("/");
  await anaSayfa(page);
  await baslat(page);
  await expect.poll(async () => (await ses(page)).tus, { timeout: 15_000 }).toBeGreaterThan(0);
  await duraga(page, site.sections.tech.heading);
  await expect.poll(async () => (await ses(page)).enter, { timeout: 15_000 }).toBeGreaterThan(0);
  await dugme(page, "play").click();
  expect((await ses(page)).kazanc).toBe(0);
  await dugme(page, "play").click();
  expect((await ses(page)).kazanc).toBe(0.8);
  await dugme(page, "sound").click();
  const once = await ses(page);
  expect(once.kazanc).toBe(0);
  await page.click('.site-nav a[href="#about"]');
  await page.waitForTimeout(4000);
  const sonra = await ses(page);
  expect([sonra.tus, sonra.enter]).toEqual([once.tus, once.enter]);
  await dugme(page, "close").click();
  await expect.poll(async () => (await ses(page)).durum).toBe("suspended");
  expect((await ses(page)).baglam).toBe(1);
});

test("ses kurulamazsa ses düğmesi gizli, sunum sürer", async ({ page }) => {
  await page.addInitScript(() => (window.AudioContext = undefined));
  await anaSayfa(page);
  await baslat(page);
  await expect(dugme(page, "sound")).toBeHidden();
  await dugme(page, "next").click();
  await expect(durakAdi(page)).toHaveText(site.about.areas[0].name);
  expect(await oynuyor(page)).toBe(true);
});

test("sunum parçası ilk yüklemede inmez; yavaşsa düğme bekler, sunum bir kez başlar", async ({ page }) => {
  const istenen = [];
  page.on("request", (r) => /\/assets\/tour-[^/]*\.(js|css)$/.test(r.url()) && istenen.push(r.url()));
  await page.route(/\/assets\/tour-[^/]*\.js$/, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await anaSayfa(page);
  await page.waitForLoadState("networkidle");
  expect(istenen).toEqual([]);
  const izle = page.locator(".hero .tour-start");
  await izle.click();
  await expect(izle).toHaveAttribute("aria-busy", "true");
  await izle.click();
  await expect(page.locator(KUMANDA)).toBeVisible();
  await expect(page.locator(KUMANDA)).toHaveCount(1);
  await expect(izle).toHaveAttribute("aria-busy", "false");
});

test("hareket azaltmada duraklar kaymadan değişir, süzülme yok, işlevler çalışır", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".hero .tour-start")).toBeEnabled();
  await baslat(page);
  await page.waitForTimeout(300);
  const once = await yer(page);
  await page.waitForTimeout(1000);
  expect(await yer(page)).toBe(once);
  await duraga(page, site.sections.tech.heading);
  await page.waitForTimeout(100);
  const teknoloji = await yer(page); // geçiş kaymadan biter
  await page.waitForTimeout(600);
  expect(await yer(page)).toBe(teknoloji);
  await dugme(page, "play").click();
  await dugme(page, "play").click();
  await dugme(page, "prev").click();
  await dugme(page, "close").click();
  await expect(page.locator(KUMANDA)).toHaveCount(0);
});

test("aç-kapat 10 kez: dinleyici ve çizim çağrısı artmaz; detaya gidince sunum kapanır", async ({ page }) => {
  await page.addInitScript(() => {
    const acik = new Set();
    let no = 0;
    const kimlik = new WeakMap();
    const id = (o) => kimlik.get(o) ?? (kimlik.set(o, (no += 1)), no);
    for (const hedef of [window, document]) {
      const ekle = hedef.addEventListener.bind(hedef);
      const cikar = hedef.removeEventListener.bind(hedef);
      const ad = (tur, fn, o) => `${hedef === window ? "w" : "d"} ${tur} ${id(fn)} ${Boolean(o?.capture ?? o === true)}`;
      hedef.addEventListener = (tur, fn, o) => {
        if (typeof fn === "function") acik.add(ad(tur, fn, o));
        ekle(tur, fn, o);
      };
      hedef.removeEventListener = (tur, fn, o) => {
        if (typeof fn === "function") acik.delete(ad(tur, fn, o));
        cikar(tur, fn, o);
      };
    }
    let kare = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => {
      kare += 1;
      return raf(fn);
    };
    window.__say = () => ({ dinleyici: acik.size, kare });
  });
  await anaSayfa(page);
  const saniyelikKare = async () => {
    const a = await page.evaluate(() => window.__say().kare);
    await page.waitForTimeout(1000);
    return (await page.evaluate(() => window.__say().kare)) - a;
  };
  const tur = async () => {
    await baslat(page);
    await dugme(page, "close").click();
  };
  await tur();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(2500);
  const taban = { ...(await page.evaluate(() => window.__say())), saniyede: await saniyelikKare() };
  for (let i = 0; i < 10; i += 1) await tur();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(2500);
  expect((await page.evaluate(() => window.__say())).dinleyici).toBeLessThanOrEqual(taban.dinleyici);
  expect(await saniyelikKare()).toBeLessThanOrEqual(taban.saniyede * 1.2);

  await baslat(page);
  await duraga(page, await page.locator(".project h3").first().textContent());
  await page.waitForTimeout(1800);
  await dugme(page, "play").click(); // sunum oynarken detay bağlantısı gizlidir
  await page.locator(".project .detail-link").first().click();
  await expect(page.locator("dialog.detail-overlay")).toHaveCount(1);
  await expect(page.locator(KUMANDA)).toHaveCount(0);
  await expect(page.locator(".tour-faded")).toHaveCount(0);
  expect(await page.evaluate(() => document.querySelector("main").style.transform)).toBe("");
  await page.goBack();
  await expect(page.locator("dialog.detail-overlay")).toHaveCount(0);
  expect(projeSayisi).toBeGreaterThan(0);
});
