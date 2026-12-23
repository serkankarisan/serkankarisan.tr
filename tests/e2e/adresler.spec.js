import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { bolumBasliklari } from "./sections.js";

// Adresler bugünkü gibi çalışır; ana sayfa konsolu temiz.

const site = JSON.parse(readFileSync(new URL("../../content/site.json", import.meta.url), "utf8"));
site.sections = bolumBasliklari(site);
const GIRIS = site.hero.lines.join(" ");
const CAPALAR = ["hero", "about", "tech", "projects", "experiences", "contact"];

test("/ açılır, 200 döner, giriş metni görünür", async ({ page }) => {
  const yanit = await page.goto("/");
  expect(yanit.status()).toBe(200);
  await expect(page).toHaveTitle(site.meta.title);
  await expect(page.getByRole("heading", { level: 1, name: GIRIS })).toBeVisible();
});

test("6 bölüm çapası sayfada", async ({ page }) => {
  await page.goto("/");
  for (const kimlik of CAPALAR) {
    await expect(page.locator(`#${kimlik}`), `#${kimlik}`).toHaveCount(1);
  }
});

test("ana sayfa konsolu temiz (ayarsız derlemede de)", async ({ page }) => {
  const hatalar = [];
  page.on("console", (mesaj) => {
    if (mesaj.type() !== "error") return;
    hatalar.push(mesaj.text());
  });
  page.on("pageerror", (hata) => hatalar.push(`pageerror: ${hata.message}`));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // Sona kadar kaydır: bölümler görünüme girince oluşan hatalar da yakalansın.
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" })
  );
  await page.waitForTimeout(1500);
  expect(hatalar).toEqual([]);
});

test("/gold-calculator ve /gold-calculator/ kalıcı olarak (301) ana sayfaya yönlenir", async ({
  page,
  request,
}) => {
  for (const yol of ["/gold-calculator", "/gold-calculator/"]) {
    // Yönlendirme izlenmeden: durum ve Location üstbilgisi.
    const yanit = await request.get(yol, { maxRedirects: 0 });
    expect(yanit.status(), yol).toBe(301);
    expect(yanit.headers()["location"], yol).toBe("/");
    // İzlenince ana sayfa açılır.
    const izlenen = await page.goto(yol);
    expect(izlenen.status(), yol).toBe(200);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: GIRIS })).toBeVisible();
  }
});

test("/olmayan-yol ana sayfaya yönlenir", async ({ page }) => {
  const yanit = await page.goto("/olmayan-yol");
  expect(yanit.status()).toBe(200);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: GIRIS })).toBeVisible();
});

test("ön üretilmiş ilk HTML'de giriş ve hakkımda başlığı var (JS çalışmadan)", async ({ request }) => {
  const yanit = await request.get("/");
  expect(yanit.status()).toBe(200);
  const govde = await yanit.text();
  expect(govde).toContain(site.hero.lines[0]);
  expect(govde).toContain(site.sections.about.heading);
});

test("derlenmiş sitede içerik yazan uç ya da ekran yok", async ({ request }) => {
  for (const yol of ["/admin", "/api", "/wp-admin", "/giris"]) {
    const yanit = await request.get(yol);
    // Yedek sayfa 200 döner; içinde yönetim ekranı değil, yalnız boş kabuk olmalı.
    const govde = await yanit.text();
    expect(govde, yol).not.toMatch(/<form|type="password"/i);
  }
});
