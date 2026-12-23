import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { bolumBasliklari } from "./sections.js";

// Giriş ve hakkımda hareketi. Metinler içerikten okunur.
const site = JSON.parse(readFileSync(new URL("../../content/site.json", import.meta.url), "utf8"));
site.sections = bolumBasliklari(site);
const BOLUMLER = ["about", "tech", "projects", "experiences", "contact"];
const ascii = (s) => s.replace(/[çğıöşüİ]/g, (c) => "cgiosuI"["çğıöşüİ".indexOf(c)]);
const METIN = "main h2 > span, .about-lead, .about-more, .hero [data-value], .hero .actions";

// Hareketle gizlenebilen metinlerden o anda görünmeyenlerin sayısı.
const gizliSayisi = (page) =>
  page.evaluate((secici) => [...document.querySelectorAll(secici)].filter((e) => getComputedStyle(e).opacity !== "1").length, METIN);

const kaydir = (page, y) => page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
const oneGetir = (page, secici, pay = 120) =>
  page.evaluate(
    ([secici, pay]) => {
      const e = document.querySelector(secici);
      window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - pay, behavior: "instant" });
    },
    [secici, pay]
  );

// Açılışın kurulduğu ve söküldüğü anları sayfa içinde kaydeder.
const acilisKaydi = () => {
  window.__acilis = { basladi: 0, bitti: 0, kez: 0 };
  new MutationObserver(() => {
    const var_ = !!document.querySelector(".hero-code");
    const k = window.__acilis;
    if (var_ && !k.basladi) {
      k.basladi = performance.now();
      k.kez += 1;
    }
    if (!var_ && k.basladi && !k.bitti) k.bitti = performance.now();
  }).observe(document, { subtree: true, childList: true });
};

// Girişin tam hali (ekran dışındaki başlık ve paragraflar sırasını bekler).
async function tamHal(page) {
  expect(await page.evaluate(() => [...document.querySelectorAll(".hero [data-value], .hero .actions")].filter((e) => getComputedStyle(e).opacity !== "1").length)).toBe(0);
  await expect(page.locator(".hero-code, .flying")).toHaveCount(0);
  const sil = await page.locator(".portrait img").evaluate((e) => e.style.getPropertyValue("--sil"));
  expect(["", "116%"]).toContain(sil);
}

test("gizleme ilk boyamadan önce: yavaş açılışta metin görünüp kaybolmaz; ilk HTML'de metin var", async ({ page, request }) => {
  const govde = await (await request.get("/")).text();
  for (const metin of [...site.hero.lines, site.hero.role, site.about.areas[0].name]) expect(govde).toContain(metin);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await page.addInitScript((secici) => {
    window.__ihlal = 0;
    window.__kare = 0;
    const gorunen = new WeakSet();
    const bak = () => {
      for (const e of document.querySelectorAll(secici)) {
        // yalnız ekranda görünen metin sayılır: ekran dışındaki, sırası gelince hareketle gelir
        const r = e.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
        let acik = e.getClientRects().length > 0;
        for (let n = e; acik && n; n = n.parentElement) acik = getComputedStyle(n).opacity !== "0";
        if (acik) gorunen.add(e);
        // başlık çağrısı ve açılış dışında: bir kez görünen metin yeniden gizlenmez
        else if (gorunen.has(e)) window.__ihlal += 1;
      }
      window.__kare += 1;
      requestAnimationFrame(bak);
    };
    requestAnimationFrame(bak);
  }, METIN);

  // Uygulama 4 sn'den önce (açılış oynar) ve sonra (süre dolar, metin açık kalır) gelir.
  for (const [hiz, gecikme] of [
    [4, 100],
    [6, 900],
  ]) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: hiz });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: gecikme, downloadThroughput: 200_000, uploadThroughput: 90_000 });
    await cdp.send("Network.clearBrowserCache");
    await page.goto("/", { timeout: 40_000 });
    await page.waitForLoadState("networkidle", { timeout: 40_000 });
    await page.waitForTimeout(4000);
    const { ihlal, kare } = await page.evaluate(() => ({ ihlal: window.__ihlal, kare: window.__kare }));
    console.log(`#1 işlemci ${hiz}x, gecikme ${gecikme} ms: ${kare} kare, görünüp kaybolan ${ihlal}`);
    expect(ihlal).toBe(0);
    await expect.poll(() => page.locator(".hero [data-value].pending").count()).toBe(0);
  }
});

test("uygulama gelmezse gizleme 4 sn'de kalkar", async ({ page }) => {
  await page.route("**/*.js", (yol) => yol.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);
  expect(await gizliSayisi(page)).toBeGreaterThan(0);
  await page.waitForTimeout(3300);
  expect(await gizliSayisi(page)).toBe(0);
  await expect(page.locator(".portrait img")).toHaveCSS("mask-image", "none");
});

test("sekme gizliyken ve hareket azaltmada döngü çalışmaz; kare başına tek çizim çağrısı", async ({ page }) => {
  await page.addInitScript(() => {
    const asil = window.requestAnimationFrame.bind(window);
    window.__kareler = [];
    window.requestAnimationFrame = (fn) =>
      asil((t) => {
        window.__kareler.push(t);
        fn(t);
      });
  });
  const say = async () => {
    await page.evaluate(() => (window.__kareler = []));
    await page.waitForTimeout(1000);
    return page.evaluate(() => ({ cagri: window.__kareler.length, kare: new Set(window.__kareler).size }));
  };
  await page.goto("/");
  await page.waitForTimeout(5000);
  const acik = await say();
  expect(acik.cagri).toBeGreaterThan(20);
  expect(acik.cagri).toBe(acik.kare);
  await expect(page.locator("#cursor")).toHaveCount(1);

  const gizle = (gizli) =>
    page.evaluate((gizli) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => gizli });
      document.dispatchEvent(new Event("visibilitychange"));
    }, gizli);
  await gizle(true);
  expect((await say()).cagri).toBe(0);
  await gizle(false);
  expect((await say()).cagri).toBeGreaterThan(20);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#cursor, .motion-toggle, .portrait canvas")).toHaveCount(0);
  expect((await say()).cagri).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("bileşen kalkınca gözlemci, zamanlayıcı ve pencere dinleyicisi kalmaz", async ({ page }) => {
  await page.addInitScript(() => {
    const dinleyiciler = new Map();
    const anahtar = new WeakMap();
    let no = 0;
    const kimlik = (fn) => anahtar.get(fn) ?? (anahtar.set(fn, ++no), no);
    for (const [ad, hedef] of [["window", window], ["document", document]]) {
      const ekle = hedef.addEventListener.bind(hedef);
      const sil = hedef.removeEventListener.bind(hedef);
      hedef.addEventListener = (tur, fn, s) => {
        if (fn) dinleyiciler.set(`${ad} ${tur} ${kimlik(fn)}`, 1);
        ekle(tur, fn, s);
      };
      hedef.removeEventListener = (tur, fn, s) => {
        if (fn) dinleyiciler.delete(`${ad} ${tur} ${kimlik(fn)}`);
        sil(tur, fn, s);
      };
    }
    const Asil = window.IntersectionObserver;
    const gozlemciler = new Set();
    window.IntersectionObserver = class extends Asil {
      observe(e) {
        gozlemciler.add(this);
        super.observe(e);
      }
      disconnect() {
        gozlemciler.delete(this);
        super.disconnect();
      }
    };
    const kur = window.setTimeout.bind(window);
    const boz = window.clearTimeout.bind(window);
    const sayaclar = new Set();
    window.setTimeout = (fn, ms, ...arg) => {
      const id = kur(() => {
        sayaclar.delete(id);
        fn(...arg);
      }, ms);
      sayaclar.add(id);
      return id;
    };
    window.clearTimeout = (id) => {
      sayaclar.delete(id);
      boz(id);
    };
    window.__say = () => ({ dinleyici: dinleyiciler.size, gozlemci: gozlemciler.size, sayac: sayaclar.size });
  });
  const say = () => page.evaluate(() => window.__say());

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(1500);
  const taban = await say(); // hareketsiz sayfanın kendi dinleyicileri
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForTimeout(300);
  const kurulu = await say();
  expect(kurulu.dinleyici).toBeGreaterThan(taban.dinleyici);
  expect(kurulu.gozlemci).toBeGreaterThan(0);
  // Kurulum ortasında (bölüm çağrısı ve tur sürerken) bırakılır.
  await oneGetir(page, ".sahne", 120);
  await page.waitForTimeout(2000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(3200); // uygulamanın kısa zamanlayıcıları biter
  const sonra = await say();
  console.log(`#4 taban ${JSON.stringify(taban)} · kurulu ${JSON.stringify(kurulu)} · bırakınca ${JSON.stringify(sonra)}`);
  expect(sonra).toEqual(taban);
  await expect(page.locator("#cursor, .call, .hero-code, .pending")).toHaveCount(0);
});

test.describe("açılış", () => {
  test.use({ hasTouch: true });

  test("kendiliğinden en geç 6,5 sn'de biter, bir kez oynar, geçici öğe kalmaz", async ({ page }) => {
    await page.addInitScript(acilisKaydi);
    await page.goto("/");
    await expect.poll(() => page.evaluate(() => window.__acilis.bitti), { timeout: 8000 }).toBeGreaterThan(0);
    const { basladi, bitti, kez } = await page.evaluate(() => window.__acilis);
    console.log(`#5 açılış ${(bitti - basladi).toFixed(0)} ms (sayfa açılışından ${bitti.toFixed(0)} ms)`);
    expect(bitti - basladi).toBeLessThanOrEqual(6500);
    expect(kez).toBe(1);
    await page.waitForTimeout(700);
    await tamHal(page);
  });

  for (const ad of ["tekerlek", "dokunma", "tıklama", "tuş"]) {
    test(`${ad} açılışı bir sonraki karede bitirir`, async ({ page }) => {
      await page.goto("/");
      await page.waitForSelector(".hero-code", { state: "attached" });
      await page.waitForTimeout(250);
      if (ad === "tekerlek") await page.mouse.wheel(0, 20);
      if (ad === "dokunma") await page.touchscreen.tap(600, 400);
      if (ad === "tıklama") await page.mouse.click(600, 400);
      if (ad === "tuş") await page.keyboard.press("Shift");
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
      await tamHal(page);
      expect(await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target?.closest(".hero-copy")).length)).toBe(0);
    });
  }

  test("çapalı adreste ve kaydırılmış sayfada yenilemede oynamaz", async ({ page }) => {
    await page.addInitScript(acilisKaydi);
    await page.goto("/#about");
    await page.waitForTimeout(1500);
    expect((await page.evaluate(() => window.__acilis)).kez).toBe(0);
    await page.goto("/");
    await page.keyboard.press("Shift");
    await oneGetir(page, "#tech", 0);
    await page.reload();
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    // Kaydırma açılış kurulduktan sonra geri yüklenirse açılış hemen biter: görünür bir kalıntı olmaz.
    await expect(page.locator(".hero-code, .flying")).toHaveCount(0);
    await expect.poll(() => gizliSayisiEkranda(page)).toBe(0);
  });
});

// Ekranda olup görünmeyen metin.
const gizliSayisiEkranda = (page) =>
  page.evaluate(
    (secici) =>
      [...document.querySelectorAll(secici)].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight * 0.8 && getComputedStyle(e).opacity !== "1";
      }).length,
    METIN
  );

// Uygulama kurulurken gelen tıklama ya da tuş (React #345) uygulamayı düşürmemeli.
for (const ad of ["tıklama", "tuş", "forma yazma"]) {
  test(`sayfa yüklenirken ${ad} uygulamayı düşürmez, metin hemen açılır`, async ({ page }) => {
    const hatalar = [];
    page.on("pageerror", (e) => hatalar.push(e.message));
    await page.goto("/");
    if (ad === "tıklama") await page.mouse.click(600, 400);
    if (ad === "tuş") await page.keyboard.press("Shift");
    if (ad === "forma yazma") await page.locator('input[name="subject"]').evaluate((e) => (e.focus(), e.dispatchEvent(new Event("input", { bubbles: true }))));
    await page.waitForTimeout(1500);
    expect(hatalar).toEqual([]);
    await expect(page.locator("#cursor")).toHaveCount(1);
    await expect(page.locator(".area")).toHaveCount(site.about.areas.length);
  });
}

test("fare portrenin üstündeyken koddan portre görünür, çıkınca kapanır", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Shift");
  await expect.poll(() => page.locator(".portrait canvas").evaluate((c) => c.width).catch(() => 0)).toBeGreaterThan(300);
  const yaricap = () => page.locator(".portrait").evaluate((e) => parseFloat(e.style.getPropertyValue("--cr")) || 0);
  const kutu = await page.locator(".portrait").boundingBox();
  await page.mouse.move(kutu.x + kutu.width / 2, kutu.y + kutu.height * 0.35, { steps: 4 });
  await expect.poll(yaricap).toBeGreaterThan(kutu.width * 0.2);
  await page.mouse.move(20, 300, { steps: 4 });
  await expect.poll(yaricap).toBe(0);
});

// Uygulama kurulunca açılışı atlar (kurulumdan önceki tuş yalnız girişi açar).
async function acilisiAtla(page) {
  await page.waitForSelector("#cursor", { state: "attached" });
  await page.keyboard.press("Shift");
}

test("beş bölümde çağrı yazılır ve başlığa dönüşür; ekran okuyucuda yalnız başlık", async ({ page }) => {
  await page.goto("/");
  await acilisiAtla(page);
  for (const id of BOLUMLER) {
    const baslik = site.sections[id].heading;
    await oneGetir(page, `#${id}-title`, 200);
    await expect(page.locator(`#${id} .call`)).toHaveText(`ben.${ascii(baslik)}();`);
    await expect(page.locator(`#${id} .call`)).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator(`#${id}-title`)).toHaveAccessibleName(baslik);
    await expect(page.locator(`#${id} .call`)).toHaveCount(0);
    await expect(page.locator(`#${id}-title > span`)).toHaveCSS("opacity", "1");
  }
});

test("hızlı kaydırınca başlık gizli kalmaz", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const son = await page.evaluate(() => document.documentElement.scrollHeight);
  await kaydir(page, son);
  await page.waitForTimeout(100);
  await kaydir(page, 0);
  await page.waitForTimeout(100);
  for (let y = 0; y < son; y += 1400) await kaydir(page, y);
  await kaydir(page, son);
  await page.waitForTimeout(2000);
  await expect(page.locator(".call")).toHaveCount(0);
  await expect(page.locator("main h2 > span.pending")).toHaveCount(0);
});

test("dört biçim tur, düğme ve klavyeyle gelir; seçimden sonra tur durur", async ({ page }) => {
  await page.goto("/");
  await acilisiAtla(page);
  const dugmeler = page.locator(".area");
  const sahne = page.locator(".sahne");
  const bekle = async (i) => {
    await expect(sahne).toHaveAttribute("data-mod", String(i));
    for (const [k] of site.about.areas.entries()) await expect(dugmeler.nth(k)).toHaveAttribute("aria-pressed", String(k === i));
  };
  await oneGetir(page, ".sahne", 120);
  for (const i of [1, 2, 3, 0]) await bekle(i);

  await page.reload();
  await acilisiAtla(page);
  await oneGetir(page, ".sahne", 120);
  await bekle(1);
  await dugmeler.nth(3).click();
  await bekle(3);
  await page.waitForTimeout(3800); // tur sürseydi iki biçim değişirdi
  await bekle(3);

  await dugmeler.nth(0).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await bekle(0);
  await page.keyboard.press("Tab");
  await bekle(1);
  await page.keyboard.press("Tab");
  await bekle(2);
  await page.keyboard.press("Enter");
  await bekle(2);
});

test.describe("durdurma düğmesi", () => {
  // İmleç ve açılış dışında yalnız sürekli hareketler kalsın diye açılış atlanır ve imleç gizlenir.
  async function hazirla(page) {
    await page.goto("/");
    await page.keyboard.press("Shift");
    await page.addStyleTag({ content: "#cursor{display:none!important}" });
    await page.waitForTimeout(1500);
  }
  const ikiKare = async (page, secici) => {
    const a = await page.locator(secici).screenshot();
    await page.waitForTimeout(1000);
    const b = await page.locator(secici).screenshot();
    return a.equals(b);
  };

  test("klavyeyle ulaşılır, adı değişir, kütle ve 'Aşağı kaydır' durur ve sürer", async ({ page }) => {
    await hazirla(page);
    const dur = page.getByRole("button", { name: site.ui.motionStop });
    await expect(dur).toBeVisible();
    expect(await ikiKare(page, "#hero")).toBe(false);
    await page.locator(".scroll-cue").focus();
    await page.keyboard.press("Tab");
    await expect(dur).toBeFocused();
    await page.keyboard.press("Enter");
    const basla = page.getByRole("button", { name: site.ui.motionStart });
    await expect(basla).toBeFocused();
    await basla.evaluate((e) => e.blur());
    await page.waitForTimeout(600);
    expect(await ikiKare(page, "#hero")).toBe(true);
    await basla.click();
    await page.waitForTimeout(300);
    expect(await ikiKare(page, "#hero")).toBe(false);
  });

  test("entegrasyon akışı ekrandayken görünür ve durur; hareketli alan yokken gizli", async ({ page }) => {
    await hazirla(page);
    await oneGetir(page, ".sahne", 120);
    await page.locator(".area").nth(0).click(); // turu durdurur
    await expect(page.locator(".motion-toggle")).toBeHidden();
    await page.locator(".area").nth(3).click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1200);
    const dur = page.getByRole("button", { name: site.ui.motionStop });
    await expect(dur).toBeVisible();
    expect(await ikiKare(page, ".sahne")).toBe(false);
    await dur.click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(600);
    expect(await ikiKare(page, ".sahne")).toBe(true);
    await page.getByRole("button", { name: site.ui.motionStart }).click();
    await page.waitForTimeout(300);
    expect(await ikiKare(page, ".sahne")).toBe(false);
  });
});

test("animasyon hata verirse metin tam halinde görünür", async ({ page }) => {
  await page.addInitScript(() => {
    Element.prototype.animate = () => {
      throw new Error("deneme hatası");
    };
  });
  await page.goto("/");
  await page.waitForTimeout(2000);
  await expect(page.locator(".hero-code, .flying")).toHaveCount(0);
  for (const id of BOLUMLER) {
    await oneGetir(page, `#${id}-title`, 200);
    await page.waitForTimeout(150);
    await expect(page.locator(`#${id}-title > span`)).toHaveCSS("opacity", "1");
    await expect(page.locator(`#${id} .call`)).toHaveCount(0);
  }
  expect(await gizliSayisi(page)).toBe(0);
  await gez(page);
  await page.waitForTimeout(3000);
  expect(await gizliParca(page)).toEqual([]);
});

/* ---------- Diğer bölümler ---------- */
const parcaSayisi = JSON.parse(readFileSync(new URL("../../content/technologies.json", import.meta.url), "utf8")).reduce((n, g) => n + g.items.length, 0);
const SURELER = { cip: 760, pencere: 720, sekme: 620, disk: 860, kutu: 1050, klemens: 640, grafik: 760, tus: 560 };

// Sayfayı ekran ekran sona kadar gezer.
async function gez(page, ara = 120) {
  const boy = page.viewportSize().height;
  const toplam = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= toplam; y += boy * 0.7) {
    await kaydir(page, y);
    await page.waitForTimeout(ara);
  }
}

// Hareketle gizlenen parçalardan görünmeyenler (yerinden oynamış, kırpılmış ya da saydam kalan).
const gizliParca = (page, kapsam = "main") =>
  page.evaluate((kapsam) =>
    [...document.querySelectorAll(".parts .el, .project h3, .history > li, .code-message, .shot img, .art .koli, .art .terminal, .art .kaynak > g, .art .merkez, .art .yol path")]
      .filter((e) => e.closest(kapsam))
      .filter((e) => {
        for (let n = e; n; n = n.parentElement) if (getComputedStyle(n).opacity !== "1" && !n.classList.contains("isin")) return true;
        const s = getComputedStyle(e);
        return s.clipPath !== "none" || (e.closest(".yol") && parseFloat(s.strokeDashoffset) !== 0);
      })
      .map((e) => `${e.tagName}.${e.getAttribute("class")} ${e.textContent.slice(0, 20)}`), kapsam);

async function hazir(page) {
  await page.goto("/");
  await acilisiAtla(page);
  await page.evaluate(() => document.fonts.ready);
}

test("sekiz tür kendi süresiyle gelir; sonunda bütün parçalar yerinde", async ({ page }) => {
  await page.addInitScript(() => {
    window.__gelis = [];
    const asil = Element.prototype.animate;
    Element.prototype.animate = function (kareler, secenek) {
      if (this.matches(".tech .el")) window.__gelis.push({ tur: [...this.classList].find((c) => c.startsWith("t-")).slice(2), ms: secenek.duration, gecikme: secenek.delay });
      return asil.call(this, kareler, secenek);
    };
  });
  await hazir(page);
  await expect(page.locator(".tech .el")).toHaveCount(parcaSayisi);
  await expect(page.locator(".tech .el.pending")).toHaveCount(parcaSayisi);
  await gez(page, 600);
  await page.waitForTimeout(3000);
  const gelis = await page.evaluate(() => window.__gelis);
  expect(gelis.length).toBe(parcaSayisi);
  expect(Object.fromEntries(gelis.map((g) => [g.tur, g.ms]))).toEqual(SURELER);
  expect(gelis[1].gecikme - gelis[0].gecikme).toBe(85);
  await expect(page.locator(".tech .el.pending")).toHaveCount(0);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target?.closest(".tech")).length)).toBe(0);
  expect(await gizliParca(page)).toEqual([]);
  // yerinde: parça yuvasıyla aynı kutuda
  const kayan = await page.evaluate(
    () =>
      [...document.querySelectorAll(".tech .el")].filter((e) => {
        const a = e.getBoundingClientRect();
        const b = e.parentElement.getBoundingClientRect();
        return Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1 || Math.abs(a.width - b.width) > 1;
      }).length
  );
  expect(kayan).toBe(0);
});

test("hızlı kaydırma, geri dönüş ve pencere boyu: gizli parça kalmaz", async ({ page }) => {
  await hazir(page);
  const son = await page.evaluate(() => document.documentElement.scrollHeight);
  await oneGetir(page, "#tech-title", 100);
  await page.waitForTimeout(150);
  await kaydir(page, son);
  await page.waitForTimeout(100);
  await oneGetir(page, "#projects-title", 100);
  await page.waitForTimeout(200);
  await kaydir(page, 0);
  await page.setViewportSize({ width: 800, height: 600 });
  await gez(page, 30);
  await page.waitForTimeout(5000);
  expect(await gizliParca(page)).toEqual([]);
});

test.describe("şişme", () => {
  test.use({ hasTouch: true });

  test("fare ve dokunma: parça büyür, komşular en çok 11 px açılır, ayrılınca döner; sayfa taşmaz", async ({ page }) => {
    for (const boyut of [page.viewportSize(), { width: 320, height: 533 }]) {
      await page.setViewportSize(boyut);
      await hazir(page);
      const liste = page.locator(".tech .parts").first();
      await oneGetir(page, ".tech .parts", 150);
      await page.waitForTimeout(2500);
      const yuva = liste.locator(".yuva").nth(1);
      const durum = () =>
        liste.evaluate((ul) => ({
          sis: ul.querySelectorAll(".sis").length,
          acilma: [...ul.children].map((n) => Math.hypot(...(n.style.translate || "0px 0px").split(" ").map((v) => parseFloat(v) || 0))),
          tasma: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }));
      await yuva.hover();
      await expect(yuva).toHaveCSS("scale", "1.1");
      let d = await durum();
      expect(d.sis).toBe(1);
      expect(Math.max(...d.acilma)).toBeGreaterThan(0);
      expect(Math.max(...d.acilma)).toBeLessThanOrEqual(11);
      expect(d.tasma).toBeLessThanOrEqual(0);
      await page.mouse.move(2, 2);
      d = await durum();
      expect([d.sis, Math.max(...d.acilma)]).toEqual([0, 0]);
      await yuva.tap();
      await expect(liste.locator(".sis")).toHaveCount(1);
      await page.waitForTimeout(700);
      d = await durum();
      expect([d.sis, Math.max(...d.acilma)]).toEqual([0, 0]);
    }
  });
});

test("dört sahne bir kez oynar ve bitmiş haline varır", async ({ page }) => {
  await page.addInitScript(() => {
    window.__sahne = {};
    const asil = Element.prototype.animate;
    Element.prototype.animate = function (kareler, secenek) {
      const proje = this.closest?.(".project .shot")?.closest(".project");
      if (proje) window.__sahne[proje.dataset.scene] = (window.__sahne[proje.dataset.scene] ?? 0) + 1;
      return asil.call(this, kareler, secenek);
    };
  });
  await hazir(page);
  const sahneler = await page.locator(".project[data-scene]").evaluateAll((l) => l.map((e) => e.dataset.scene));
  expect([...sahneler].sort()).toEqual(["depo", "grafik", "pazaryeri", "silo"]);
  await expect(page.locator(".art .koli").first()).toHaveCSS("opacity", "0");
  for (const ad of sahneler) {
    await oneGetir(page, `.project[data-scene="${ad}"] .shot`, 80);
    await page.waitForTimeout(3200);
  }
  await expect(page.locator(".sayac")).toHaveText("4");
  await expect(page.locator(".siparis circle")).toHaveCount(10);
  await expect(page.locator(".shot .iz")).toHaveCount(0);
  expect(await gizliParca(page, "#projects")).toEqual([]);
  expect(await page.evaluate(() => [...document.querySelectorAll(".shot img")].every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
  const ilk = await page.evaluate(() => ({ ...window.__sahne }));
  await kaydir(page, 0);
  await page.waitForTimeout(500);
  for (const ad of sahneler) await oneGetir(page, `.project[data-scene="${ad}"] .shot`, 80);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__sahne)).toEqual(ilk); // ikinci kez oynamaz
});

test("ekran görüntüsü sahnesi görseli beklemeden başlar", async ({ page }) => {
  await hazir(page);
  for (const ad of ["grafik", "silo"]) {
    await oneGetir(page, `.project[data-scene="${ad}"] .shot`, 80);
    // Tembel görsel yaklaşırken iner: sahnenin geçici katmanı yarım saniyede çizimdedir.
    await expect(page.locator(`.project[data-scene="${ad}"] .iz path`)).toHaveAttribute("d", /^M.{20}/, { timeout: 500 });
  }
});

const noktalar = (page) => page.locator(".siparis circle").evaluateAll((l) => l.map((c) => `${c.getAttribute("cx")},${c.getAttribute("cy")}`).join(" "));
async function akisiAc(page) {
  await hazir(page);
  await oneGetir(page, '.project[data-scene="pazaryeri"] .shot', 80);
  await expect(page.locator(".siparis circle")).toHaveCount(10);
  await page.waitForTimeout(500);
}

test("sipariş akışı ekran dışında ve gizli sekmede çizilmez, geri gelince sürer", async ({ page }) => {
  await akisiAc(page);
  const degisir = async () => {
    const a = await noktalar(page);
    await page.waitForTimeout(700);
    return a !== (await noktalar(page));
  };
  expect(await degisir()).toBe(true);
  await kaydir(page, 0);
  await page.waitForTimeout(200);
  expect(await degisir()).toBe(false);
  await oneGetir(page, '.project[data-scene="pazaryeri"] .shot', 80);
  expect(await degisir()).toBe(true);
  const gizle = (gizli) =>
    page.evaluate((gizli) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => gizli });
      document.dispatchEvent(new Event("visibilitychange"));
    }, gizli);
  await gizle(true);
  expect(await degisir()).toBe(false);
  await gizle(false);
  expect(await degisir()).toBe(true);
});

// Döngü dururken kurulan akış: sekmeden dönünce ilk karenin zamanı döngünün başlangıcından önce olabilir.
test("akış kurulmadan sekme gizlenirse dönünce yine akar", async ({ page }) => {
  const hatalar = [];
  page.on("console", (m) => m.type() === "error" && hatalar.push(m.text()));
  await hazir(page);
  await oneGetir(page, '.project[data-scene="pazaryeri"] .shot', 80);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const gizle = (gizli) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => gizli });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    gizle(true);
    setTimeout(() => {
      requestAnimationFrame(() => {
        const t0 = performance.now();
        while (performance.now() - t0 < 25);
        gizle(false);
      });
    }, 2000);
  });
  await page.waitForTimeout(3000);
  const once = await noktalar(page);
  await page.waitForTimeout(500);
  expect(await noktalar(page)).not.toBe(once);
  expect(hatalar).toEqual([]);
});

// Betikler yavaş inerken yazan ziyaretçi: uygulama yine kurulur, yazılan durur, gönderim açılır (12 açılış).
test("uygulama kurulurken forma yazılınca gönderim düğmeleri açılır", async ({ browser }) => {
  for (let i = 0; i < 12; i += 1) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const hatalar = [];
    page.on("pageerror", (e) => hatalar.push(e.message));
    await page.route(/\.js$/, async (yol) => {
      await new Promise((r) => setTimeout(r, [150, 300, 500][i % 3]));
      await yol.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    const mesaj = page.locator('textarea[name="message"]');
    await mesaj.focus();
    let harf = 0;
    for (; harf < 120; harf += 1) {
      await page.keyboard.type("a");
      await page.waitForTimeout(12);
      if (harf > 8 && (await page.locator(".copy").count())) break;
    }
    expect(hatalar).toEqual([]);
    await expect(page.locator(".form-send button:enabled")).toHaveCount(3);
    expect((await mesaj.inputValue()).length).toBeGreaterThan(8);
    await page.close();
  }
});

test("durdurma düğmesi sipariş akışını durdurur; fareyle basılınca hareketsiz bölümde gizlenir", async ({ page }) => {
  await akisiAc(page);
  const dur = page.getByRole("button", { name: site.ui.motionStop });
  await expect(dur).toBeVisible();
  await dur.click();
  const a = await noktalar(page);
  await page.waitForTimeout(1000);
  expect(await noktalar(page)).toBe(a);
  await page.getByRole("button", { name: site.ui.motionStart }).click();
  await page.waitForTimeout(700);
  expect(await noktalar(page)).not.toBe(a);
  await oneGetir(page, ".tech .parts", 150);
  await expect(page.locator(".motion-toggle")).toBeHidden();
});

test("telefonda durdurma düğmesi yok: kütle ve sipariş akışı 5 sn dolmadan kendiliğinden durur", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const kutle = () => page.locator(".blob-narrow").getAttribute("d");
  const ilk = await kutle();
  await expect.poll(kutle).not.toBe(ilk);
  const basladi = Date.now();
  await expect(page.locator(".motion-toggle")).toBeHidden();
  const durana = async (oku) => {
    for (let once = await oku(); ; ) {
      await page.waitForTimeout(400);
      const simdi = await oku();
      if (simdi === once) return Date.now() - basladi;
      once = simdi;
    }
  };
  expect(await durana(kutle)).toBeLessThan(6000); // ölçüm aralığı ve yavaş makine payı
  await akisiAc(page);
  await expect(page.locator(".motion-toggle")).toBeHidden();
  const akan = await noktalar(page);
  await page.waitForTimeout(400);
  expect(await noktalar(page)).not.toBe(akan);
  await page.waitForTimeout(5000);
  const duran = await noktalar(page);
  await page.waitForTimeout(700);
  expect(await noktalar(page)).toBe(duran);
});

const gitDurumu = (page) =>
  page.evaluate(() => ({
    kirpma: parseFloat(document.querySelector(".git clipPath rect").getAttribute("height")),
    acik: document.querySelectorAll(".history > li.on").length,
    sapma: Math.max(...[...document.querySelectorAll(".git > svg circle")].map((c, i) => Math.abs(c.cy.baseVal.value - (document.querySelectorAll(".history > li")[i].offsetTop + 24)))),
    nokta: [...document.querySelectorAll(".git > svg circle")].map((c) => (c.classList.contains("on") ? 1 : 0)).join(""),
  }));

test("sürüm geçmişi kaydırmayla iner, açılan satır kapanmaz, boyut değişince noktalar oturur, odak görünür", async ({ page }) => {
  await hazir(page);
  const satir = await page.locator(".history > li").count();
  await oneGetir(page, ".git", 400); // çizginin ucu (%74) ilk noktanın altında, sonrakilerin üstünde
  await page.waitForTimeout(300);
  const ilk = await gitDurumu(page);
  expect(ilk.acik).toBeGreaterThan(0);
  expect(ilk.acik).toBeLessThan(satir);
  await oneGetir(page, ".git", 100);
  await page.waitForTimeout(300);
  const sonra = await gitDurumu(page);
  expect(sonra.kirpma).toBeGreaterThan(ilk.kirpma);
  await kaydir(page, 0);
  await page.waitForTimeout(300);
  const geri = await gitDurumu(page);
  expect([geri.kirpma, geri.acik]).toEqual([sonra.kirpma, sonra.acik]);
  for (const boyut of [{ width: 700, height: 800 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(boyut);
    await page.waitForTimeout(400);
    const d = await gitDurumu(page);
    expect(d.sapma).toBeLessThanOrEqual(1);
    expect(d.acik).toBeGreaterThanOrEqual(sonra.acik);
    expect([...d.nokta].filter((n) => n === "1").length).toBe(d.acik);
  }
  // klavye: henüz açılmamış satırdaki bağlantı odaklanınca görünür
  await page.reload();
  await acilisiAtla(page);
  await kaydir(page, 0);
  const bag = page.locator(".history-projects a").last();
  const li = bag.locator("xpath=ancestor::li");
  await expect(li).toHaveCSS("opacity", "0");
  await bag.evaluate((e) => e.focus({ preventScroll: true }));
  await expect(li).toHaveCSS("opacity", "1");
});

test("son satırlar stajsa yan dal ana daldan ayrılır", async () => {
  const { default: gitPaths } = await import("../../src/components/gitPaths.js");
  const { ana, yan } = gitPaths(100, [24, 224, 424], [false, false, true]);
  expect(ana.endsWith("L26 282")).toBe(true);
  expect(yan.startsWith("M26 282C")).toBe(true);
  expect(gitPaths(100, [24, 224, 424], [false, true, false]).ana).not.toContain("L");
});

test("paket uçar, sonra seçilen adres açılır; çift basışta tek açılış", async ({ page }) => {
  await page.addInitScript(() => {
    window.__acilan = [];
    window.open = (adres) => window.__acilan.push({ adres, t: performance.now(), izin: navigator.userActivation.isActive, paket: document.querySelectorAll(".packet").length });
  });
  await hazir(page);
  await oneGetir(page, ".contact-form", 100);
  await page.locator('input[name="subject"]').fill("Konu");
  await page.locator('textarea[name="message"]').fill("Uzun bir mesaj, yirmi dört harften fazla olan");
  await expect(page.locator(".code-message b").nth(0)).toHaveText('"Konu"');
  await expect(page.locator(".code-message b").nth(1)).toHaveText('"Uzun bir mesaj, yirmi dö…"');
  const gmail = page.getByRole("button", { name: site.ui.sendGmail, exact: true });
  const t0 = await page.evaluate(() => performance.now());
  await gmail.dblclick();
  await expect(page.locator(".packet")).toHaveCount(1);
  await expect(page.locator(".code-message span").last()).toHaveText(`// ${site.ui.sendGmail} ${site.ui.mailOpening}`);
  expect(await page.evaluate(() => window.__acilan.length)).toBe(0);
  await page.waitForTimeout(1600);
  const acilan = await page.evaluate(() => window.__acilan);
  expect(acilan.length).toBe(1);
  expect(acilan[0].adres).toContain("mail.google.com");
  expect(acilan[0].izin).toBe(true); // tıklamanın izni sürüyor: yeni sekme engellenmez
  expect(acilan[0].paket).toBe(0);
  expect(acilan[0].t - t0).toBeGreaterThanOrEqual(850);
  await expect(page.locator(".packet")).toHaveCount(0);

  // Hareket azaltmada hemen açılır
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#cursor")).toHaveCount(0);
  await gmail.click();
  expect(await page.evaluate(() => window.__acilan.length)).toBe(2);
  await expect(page.locator(".packet")).toHaveCount(0);
});

test("bütün sayfa gezildikten sonra kare başına tek çizim çağrısı; bırakınca kalıntı yok", async ({ page }) => {
  await page.addInitScript(() => {
    const asil = window.requestAnimationFrame.bind(window);
    window.__kareler = [];
    window.requestAnimationFrame = (fn) =>
      asil((t) => {
        window.__kareler.push(t);
        fn(t);
      });
  });
  await hazir(page);
  await gez(page, 700);
  await oneGetir(page, '.project[data-scene="pazaryeri"] .shot', 80);
  await page.waitForTimeout(3000);
  await page.evaluate(() => (window.__kareler = []));
  await page.waitForTimeout(1000);
  const { cagri, kare } = await page.evaluate(() => ({ cagri: window.__kareler.length, kare: new Set(window.__kareler).size }));
  expect(cagri).toBeGreaterThan(20);
  expect(cagri).toBe(kare);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#cursor, .motion-toggle, .siparis circle, .shot .iz, .pending, .yuva.oturdu, .history > li.on, .git[data-live]")).toHaveCount(0);
  await page.evaluate(() => (window.__kareler = []));
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__kareler.length)).toBe(0);
  expect(await gizliParca(page)).toEqual([]);
});

test("çapalı adreste ve kaydırılmış yenilemede ekrandaki içerik gizli kalmaz", async ({ page }) => {
  await page.goto("/#projects");
  await page.waitForTimeout(4000);
  await oneGetir(page, ".git", 200);
  await page.reload();
  await page.waitForTimeout(3500);
  await gez(page, 150);
  await page.waitForTimeout(4000);
  expect(await gizliParca(page)).toEqual([]);
});

test.describe("JS kapalıyken form", () => {
  test.use({ javaScriptEnabled: false });

  test("JS kapalıyken formda Enter adresi değiştirmez", async ({ page }) => {
    await page.goto("/");
    const konu = page.locator('input[name="subject"]');
    await konu.fill("gizli kalsın");
    await konu.press("Enter");
    await page.waitForTimeout(800);
    expect(new URL(page.url()).search).toBe("");
    await expect(konu).toHaveValue("gizli kalsın");
  });
});
