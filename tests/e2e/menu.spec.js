import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { bolumBasliklari } from "./sections.js";

// Üst menü ve telefon menüsü davranışı. Metinler içerikten okunur.
const site = JSON.parse(readFileSync(new URL("../../content/site.json", import.meta.url), "utf8"));
site.sections = bolumBasliklari(site);

const odak = (page) =>
  page.evaluate(() => {
    const e = document.activeElement;
    return { etiket: e.tagName, metin: e.textContent.trim(), gorunur: e.matches(":focus-visible") };
  });

test("Tab sırası: atlama, marka, 5 bağlantı; odak görünür", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  for (const beklenen of [site.ui.skipToContent, site.meta.author, ...site.nav.map((n) => n.title)]) {
    await page.keyboard.press("Tab");
    const o = await odak(page);
    expect(o.metin).toBe(beklenen);
    expect(o.gorunur).toBe(true);
  }
});

test("etkin bölüm aria-current alır; yukarı çık en üste döner", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const yukari = page.getByRole("button", { name: site.ui.backToTop });
  await expect(yukari).toBeHidden();
  const hedef = site.nav[2];
  await page.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: "instant" }), hedef.id);
  await expect(page.locator('header nav a[aria-current="true"]')).toHaveText(hedef.title);
  await yukari.click();
  await page.waitForFunction(() => window.scrollY < 5);
});

test.describe("telefon menüsü (320×533)", () => {
  test.use({ viewport: { width: 320, height: 533 } });

  test("odak içeride döner; Esc açma düğmesine, seçim bölüm başlığına döner", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const dugme = page.getByRole("button", { name: site.ui.menuOpen });
    await dugme.click();
    const menu = page.getByRole("dialog");
    await expect(page.getByRole("button", { name: site.ui.menuClose })).toBeFocused();
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement.closest("[role=dialog]"))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(dugme).toBeFocused();

    await dugme.click();
    await menu.getByRole("link", { name: site.nav[1].title }).click();
    await expect(menu).toHaveCount(0);
    await expect.poll(async () => (await odak(page)).etiket).toBe("H2");
    // Ekran okuyucunun okuduğu ad yalnız başlıktır; bölüm çağrısının kodu `aria-hidden`.
    await expect(page.locator(":focus")).toHaveAccessibleName(site.sections.tech.heading);
    expect(await page.evaluate(() => document.documentElement.style.overflowY)).toBe("");
  });

  // Kurulum korumasının kalktığı anda basılır; panel o an henüz kurulmamış olabilir (zamanlama değişken, 12 deneme).
  test("uygulama kurulurken düğmeye basınca sayfa düşmez, menü açılır", async ({ browser }) => {
    for (let deneme = 0; deneme < 12; deneme += 1) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const hatalar = [];
      page.on("pageerror", (hata) => hatalar.push(hata.message));
      await page.addInitScript(() => {
        const birak = window.removeEventListener.bind(window);
        let basildi = false;
        window.removeEventListener = (tur, islev, secenek) => {
          birak(tur, islev, secenek);
          if (tur !== "select" || basildi) return;
          basildi = true;
          queueMicrotask(() => document.querySelector(".menu-button").click());
        };
      });
      await page.goto("/");
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByRole("button", { name: site.ui.menuClose })).toBeFocused();
      await expect(page.locator("main")).toHaveCount(1);
      expect(hatalar).toEqual([]);
      await page.close();
    }
  });

  test("uygulama kurulmadan düğmeye dokunuş boşa gitmez: kurulunca menü açılır", async ({ page }) => {
    let birak;
    const bekle = new Promise((coz) => (birak = coz));
    await page.route("**/*.js", async (yol) => {
      await bekle;
      await yol.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    await page.locator(".menu-button").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    birak();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("button", { name: site.ui.menuClose })).toBeFocused();
  });

  test("satırlar simgeli ve açıklamalı; bulunulan bölüm seçili gelir;dışına dokunmak kapatır", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); // 533'te panel ekranı doldurur, dışı kalmaz
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: "instant" }), site.nav[2].id);
    await expect(page.locator('header nav a[aria-current="true"]')).toHaveText(site.nav[2].title);
    await page.getByRole("button", { name: site.ui.menuOpen }).click();
    const menu = page.getByRole("dialog");
    await expect(menu.locator("nav a svg")).toHaveCount(site.nav.length);
    for (const ipucu of await menu.locator("nav small").allTextContents()) {
      expect(ipucu.trim()).not.toBe("");
      expect(ipucu).not.toContain("{");
    }
    await expect(menu.locator("nav a.selected")).toContainText(site.nav[2].title);
    await expect(menu.locator(".sheet-code b")).toHaveText(`${site.nav[2].title}();`);
    await expect(menu.getByRole("link", { name: site.cv.label })).toHaveAttribute("href", site.cv.file);
    for (const bag of site.contact.links) {
      await expect(menu.getByRole("link", { name: bag.label })).toHaveAttribute("href", bag.url);
    }
    await page.mouse.click(195, 820);
    await expect(menu).toHaveCount(0);
    await expect(page.getByRole("button", { name: site.ui.menuOpen })).toBeFocused();
  });
});
