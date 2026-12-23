import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

// Üç boyda (playwright.config.js projeleri) yatay taşma yok; telefon menüsü (< 900) açık ve kapalı.
const site = JSON.parse(readFileSync(new URL("../../content/site.json", import.meta.url), "utf8"));

async function tasmaYok(page, ad) {
  const olcu = await page.evaluate(() => ({
    belge: document.documentElement.scrollWidth,
    govde: document.body.scrollWidth,
    pencere: document.documentElement.clientWidth,
    // `overflow-x: clip` taşmayı gizler: kabından sağa çıkan öğe ayrıca aranır.
    cikan: [...document.querySelectorAll("body *:not(.sr-only)")]
      .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .map((e) => `${e.tagName}.${e.className}`),
  }));
  expect(olcu.belge, `${ad}: documentElement.scrollWidth`).toBeLessThanOrEqual(olcu.pencere);
  expect(olcu.govde, `${ad}: body.scrollWidth`).toBeLessThanOrEqual(olcu.pencere);
  expect(olcu.cikan, `${ad}: sağa çıkan öğe`).toEqual([]);
}

test("sayfa boyunca yatay taşma yok", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await tasmaYok(page, "açılış");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.waitForLoadState("networkidle");
  await tasmaYok(page, "sayfa sonu");
});

test("telefon menüsü açık: taşma yok, kapatma düğmesi görünür", async ({ page }) => {
  test.skip(page.viewportSize().width >= 900, "telefon menüsü yalnız < 900 px");
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: site.ui.menuOpen }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await tasmaYok(page, "menü açık");
  await expect(page.getByRole("button", { name: site.ui.menuClose })).toBeInViewport();
});
