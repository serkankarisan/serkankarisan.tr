import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

// Görünüm: hareketsiz tam hal. Metinler içerikten okunur.
const site = JSON.parse(readFileSync(new URL("../../content/site.json", import.meta.url), "utf8"));
const BOLUMLER = ["about", "tech", "projects", "experiences", "contact"];

async function ac(page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

// Sona kadar kaydırır: tembel görseller iner, kaydırmaya bağlı öğeler son halini alır.
async function gez(page) {
  const boy = page.viewportSize().height;
  const toplam = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= toplam; y += boy) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(50);
  }
  await page.waitForLoadState("networkidle");
}

test.describe("hareket azaltma", () => {
  test.use({ reducedMotion: "reduce" });

  test("animasyon yok, bütün metin görünür, çalışma alanlarının açıklaması açık", async ({ page }) => {
    await ac(page);
    await gez(page);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    for (const alan of site.about.areas) await expect(page.getByText(alan.text, { exact: true })).toBeVisible();
    for (const bolum of BOLUMLER) await expect(page.locator(`#${bolum}-title`)).toBeVisible();
    const gizli = await page.evaluate(() =>
      [...document.querySelectorAll("main h1, main h2, main h3, main p, main li, main dt, main dd")]
        .filter((e) => {
          for (let n = e; n; n = n.parentElement) if (getComputedStyle(n).opacity === "0") return true;
          return getComputedStyle(e).visibility === "hidden";
        })
        .map((e) => e.textContent.slice(0, 40))
    );
    expect(gizli).toEqual([]);
  });

  test("görüntü tabanı: giriş ve bölümler", async ({ page }) => {
    await ac(page);
    await gez(page);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page).toHaveScreenshot("giris.png");
    await page.addStyleTag({ content: ".site-header,.to-top,.skip-link{visibility:hidden!important}" });
    for (const bolum of BOLUMLER) await expect(page.locator(`#${bolum}`)).toHaveScreenshot(`${bolum}.png`);
  });

  test("görüntü tabanı: telefon menüsü", async ({ page }) => {
    test.skip(page.viewportSize().width >= 900, "telefon menüsü yalnız < 900 px");
    await ac(page);
    await page.getByRole("button", { name: site.ui.menuOpen }).click();
    await expect(page.locator(".sheet nav a.selected")).toHaveCount(0);
    await expect(page).toHaveScreenshot("menu.png");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test.describe("JS kapalı", () => {
  test.use({ javaScriptEnabled: false });

  test("çalışmayan düğme yok; menü bağlantıları görünür ve çapaya gider; giriş başlığı örtülmez", async ({ page }) => {
    for (const boyut of [
      page.viewportSize(),
      { width: 360, height: 640 },
      { width: 899, height: 700 },
    ]) {
      await page.setViewportSize(boyut);
      await page.goto("/");
      await expect(page.locator("button:visible")).toHaveCount(0);
      const baglantilar = page.locator(".site-nav a");
      await expect(baglantilar).toHaveCount(site.nav.length);
      for (const bag of await baglantilar.all()) await expect(bag).toBeVisible();
      const ust = await page.locator(".site-header").boundingBox();
      const baslik = await page.locator("h1").boundingBox();
      expect(baslik.y, `${boyut.width}x${boyut.height}`).toBeGreaterThanOrEqual(ust.y + ust.height);
    }
    await page.locator(".site-nav a").nth(2).click();
    await expect(page).toHaveURL(new RegExp(`#${site.nav[2].id}$`));
    await expect(page.locator(`#${site.nav[2].id}-title`)).toBeInViewport();
  });
});

test("Tab ile bütün bağlantı ve düğmelere ulaşılır, odak görünür", async ({ page }) => {
  await ac(page);
  const beklenen = await page.evaluate(
    () =>
      [...document.querySelectorAll("a[href], button, input, textarea")].filter((e) => {
        if (e.closest(".to-top, .sheet, dialog")) return false;
        return e.checkVisibility({ visibilityProperty: true });
      }).length
  );
  const gorulen = new Set();
  let ilk = "";
  for (let i = 0; i < beklenen + 5 && gorulen.size < beklenen; i += 1) {
    await page.keyboard.press("Tab");
    const odak = await page.evaluate(() => {
      const e = document.activeElement;
      if (e === document.body || e.closest(".to-top")) return null;
      const s = getComputedStyle(e);
      return {
        no: [...document.querySelectorAll("*")].indexOf(e),
        metin: e.textContent.trim(),
        halka: e.matches(":focus-visible") && s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 3,
      };
    });
    if (!odak) continue;
    ilk ||= odak.metin;
    expect(odak.halka, odak.metin).toBe(true);
    gorulen.add(odak.no);
  }
  expect(ilk).toBe(site.ui.skipToContent);
  expect(gorulen.size).toBe(beklenen);
});

test("odaklanan İçeriğe geç'in alt çizgisi koyu", async ({ page }) => {
  await ac(page);
  await page.keyboard.press("Tab");
  const bag = page.locator(".skip-link");
  await expect(bag).toBeFocused();
  await expect(bag).toHaveCSS("text-decoration-line", "underline");
  await expect(bag).toHaveCSS("text-decoration-color", "rgb(4, 25, 27)");
});

test("telefon menüsündeki sosyal bağlantının alt çizgisi turkuaz", async ({ page }) => {
  test.skip(page.viewportSize().width >= 900, "telefon menüsü yalnız < 900 px");
  await ac(page);
  await page.getByRole("button", { name: site.ui.menuOpen }).click();
  for (const bag of await page.locator(".sheet-social").all())
    await expect(bag).toHaveCSS("text-decoration-color", "rgb(25, 194, 196)");
});

// WCAG 2 kontrast oranı; renkler tarayıcının `rgb(...)` yazımıyla.
function kontrast(a, b) {
  const parlaklik = (renk) => {
    const [r, g, bl] = renk.match(/\d+/g).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [acik, koyu] = [parlaklik(a), parlaklik(b)].sort((x, y) => y - x);
  return (acik + 0.05) / (koyu + 0.05);
}

test("form alanının kenarı kap ve alan zemini üstünde en az 3:1", async ({ page }) => {
  await ac(page);
  const kap = await page.locator(".contact-form").evaluate((e) => getComputedStyle(e).backgroundColor);
  for (const alan of await page.locator(".contact-form input, .contact-form textarea").all()) {
    const stil = await alan.evaluate((e) => {
      const s = getComputedStyle(e);
      return { kenar: s.borderTopColor, en: s.borderTopWidth, bicim: s.borderTopStyle, zemin: s.backgroundColor };
    });
    expect([stil.en, stil.bicim]).toEqual(["1px", "solid"]);
    expect(kontrast(stil.kenar, kap)).toBeGreaterThanOrEqual(3);
    expect(kontrast(stil.kenar, stil.zemin)).toBeGreaterThanOrEqual(3);
  }
});

test("form: boşken gönderim yok, hata metni ve odak; doluyken üç düğme adres açar", async ({ page }) => {
  await page.addInitScript(() => {
    window.__acilan = [];
    window.open = (adres) => window.__acilan.push(adres);
  });
  // Adresler denenir: hareket açıkken gönderim paketi bekler.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ac(page);
  const konu = page.locator('input[name="subject"]');
  const mesaj = page.locator('textarea[name="message"]');
  const gmail = page.getByRole("button", { name: site.ui.sendGmail, exact: true });
  await gmail.click();
  await expect(page.getByRole("alert")).toHaveText(site.ui.formRequired);
  await expect(konu).toBeFocused();
  await expect(konu).toHaveAttribute("aria-invalid", "true");
  await expect(mesaj).toHaveAttribute("aria-invalid", "true");

  await konu.fill("Konu & başlık");
  await gmail.click();
  await expect(mesaj).toBeFocused();
  await expect(konu).toHaveAttribute("aria-invalid", "false");
  expect(await page.evaluate(() => window.__acilan)).toEqual([]);

  await mesaj.fill("İlk satır\nşğı");
  for (const ad of [site.ui.sendGmail, site.ui.sendOutlook, site.ui.sendMail]) {
    await page.getByRole("button", { name: ad, exact: true }).click();
  }
  await expect(page.getByRole("alert")).toHaveText("");
  const k = encodeURIComponent("Konu & başlık");
  const m = encodeURIComponent("İlk satır\nşğı");
  const e = site.contact.email;
  expect(await page.evaluate(() => window.__acilan)).toEqual([
    `https://mail.google.com/mail/?view=cm&fs=1&to=${e}&su=${k}&body=${m}`,
    `https://outlook.live.com/owa/?path=/mail/action/compose&to=${e}&subject=${k}&body=${m}`,
    `mailto:${e}?subject=${k}&body=${m}`,
  ]);
});

test("adresi kopyala panoya yazar ve sonucu söyler", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await ac(page);
  await page.getByRole("button", { name: site.ui.copyEmail }).click();
  await expect(page.getByRole("button", { name: site.ui.copied })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(site.contact.email);
  await expect(page.getByRole("button", { name: site.ui.copyEmail })).toBeVisible({ timeout: 5000 });
});

test("görseli büyüt: pencere açılır, Esc ve Kapat kapatır", async ({ page }) => {
  await ac(page);
  const dugme = page.locator(".zoom-btn").first();
  await dugme.click();
  await expect(page.locator("dialog.zoom img")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.zoom")).toBeHidden();
  await expect(dugme).toBeFocused();
  await dugme.click();
  await page.getByRole("button", { name: site.ui.close, exact: true }).click();
  await expect(page.locator("dialog.zoom")).toBeHidden();
});

test("yalnız Geist dosyaları iner; 400, 500, 600 gerçek ağırlık", async ({ page }) => {
  const dosyalar = [];
  page.on("request", (istek) => {
    if (/\.(woff2?|ttf|otf)(\?|$)/.test(istek.url())) dosyalar.push(new URL(istek.url()).pathname.split("/").pop());
  });
  await ac(page);
  await gez(page);
  expect(dosyalar.length).toBeGreaterThan(0);
  for (const ad of dosyalar) expect(ad).toMatch(/^geist-(mono-)?latin(-ext)?-/);
  const yuzler = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family.replaceAll('"', "")} ${f.weight}`)
  );
  expect(yuzler).toContain("Geist 100 900");
  // Geist Mono yalnız 400: mono öğede başka ağırlık sentetik çizilirdi.
  const kalinMono = await page.evaluate(() =>
    [...document.querySelectorAll("body *")].filter((e) => {
      const s = getComputedStyle(e);
      return s.fontFamily.startsWith('"Geist Mono"') && s.fontWeight !== "400";
    }).length
  );
  expect(kalinMono).toBe(0);
});

test("390x844: yatay taşma yok, menü açık ve kapalı", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ac(page);
  await gez(page);
  const tasma = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await tasma()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: site.ui.menuOpen }).click();
  expect(await tasma()).toBeLessThanOrEqual(0);
});
