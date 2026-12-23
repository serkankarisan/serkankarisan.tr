import { readdirSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

// Arama motoru bilgisi, site haritası, paylaşım görseli ve yavaş ağ davranışı.

const oku = (yol) => JSON.parse(readFileSync(new URL(`../../content/${yol}`, import.meta.url), "utf8").replace(/^\uFEFF/, ""));
const site = oku("site.json");
const projeler = readdirSync(new URL("../../content/projects", import.meta.url))
  .map((ad) => ({ slug: ad.slice(0, -".json".length), ...oku(`projects/${ad}`) }))
  .sort((a, b) => a.order - b.order)
  .filter((proje) => proje.detail);
const adresler = ["/", ...projeler.map((proje) => `/projeler/${proje.slug}/`)];
const tam = (yol) => new URL(yol, site.meta.siteUrl).href;

// Ön üretilmiş HTML'in başlığı: JS çalışmadan okunur.
async function basliklar(page, yol) {
  await page.goto(yol);
  return page.evaluate(() => {
    const oznitelik = (secici, ad) => document.querySelector(secici)?.getAttribute(ad) ?? null;
    const ad = (deger) => oznitelik(`meta[name="${deger}"]`, "content");
    const og = (deger) => oznitelik(`meta[property="og:${deger}"]`, "content");
    return {
      title: document.title,
      description: ad("description"),
      keywords: ad("keywords") ?? "",
      canonical: oznitelik('link[rel="canonical"]', "href"),
      og: { title: og("title"), description: og("description"), url: og("url"), image: og("image"), type: og("type") },
      twitter: [ad("twitter:card"), ad("twitter:title"), ad("twitter:description"), ad("twitter:image")],
      themeColor: ad("theme-color"),
      icon: oznitelik('link[rel="icon"]', "type"),
      h1: document.querySelectorAll("h1").length,
      veri: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => JSON.parse(s.textContent)["@graph"]),
    };
  });
}

test.describe("arama bilgisi (JS kapalı)", () => {
  test.use({ javaScriptEnabled: false });

  test("her adresin ayrı başlığı, açıklaması, canonical ve paylaşım bilgisi var", async ({ page }) => {
    const gorulen = [];
    for (const yol of adresler) {
      const b = await basliklar(page, yol);
      gorulen.push(b);
      expect(b.canonical, yol).toBe(tam(yol));
      expect(b.og, yol).toEqual({
        title: b.title,
        description: b.description,
        url: b.canonical,
        image: tam(site.meta.ogImage),
        type: yol === "/" ? "website" : "article",
      });
      expect(b.twitter, yol).toEqual(["summary_large_image", b.title, b.description, b.og.image]);
      expect(b.description.length, yol).toBeLessThanOrEqual(155);
      expect(b.themeColor).toBe(site.meta.themeColor);
      expect(b.icon).toBe("image/png");
      expect(b.keywords).not.toMatch(/mongodb|graphql|template/i);
      expect(b.h1, yol).toBe(1);
    }
    expect(gorulen[0].title).toBe(site.meta.title);
    expect(gorulen[0].description).toBe(site.meta.description);
    for (const alan of ["title", "description", "canonical"]) {
      expect(new Set(gorulen.map((b) => b[alan])).size, alan).toBe(adresler.length);
    }
  });

  test("yapısal veri: ana sayfa ve detay", async ({ page }) => {
    const ana = (await basliklar(page, "/")).veri;
    expect(ana.map((o) => o["@type"])).toEqual(["Person", "WebSite", "ItemList"]);
    expect(ana[0].worksFor.name).toBeTruthy();
    expect(ana[0]).not.toHaveProperty("email");
    expect(ana[2].itemListElement.map((o) => o.url)).toEqual(adresler.slice(1).map(tam));
    const detay = (await basliklar(page, adresler[1])).veri;
    expect(detay.map((o) => o["@type"])).toEqual(["CreativeWork", "BreadcrumbList"]);
    expect(JSON.stringify([ana, detay])).not.toContain(site.contact.email);
  });
});

test("robots.txt, sitemap.xml ve paylaşım görseli", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(robots.headers()["content-type"]).toContain("text/plain");
  expect(await robots.text()).toContain(`Sitemap: ${tam("/sitemap.xml")}`);

  const harita = await request.get("/sitemap.xml");
  expect(harita.status()).toBe(200);
  expect(harita.headers()["content-type"]).toContain("application/xml");
  const konumlar = [...(await harita.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((e) => e[1]);
  expect(konumlar).toEqual(adresler.map(tam));
  for (const yol of adresler) expect((await request.get(yol)).status(), yol).toBe(200);

  const gorsel = await request.get(site.meta.ogImage);
  expect(gorsel.status()).toBe(200);
  expect(gorsel.headers()["content-type"]).toBe("image/png");
  const veri = await gorsel.body();
  expect([veri.readUInt32BE(16), veri.readUInt32BE(20)]).toEqual([1200, 630]);
  expect(veri.length).toBeLessThanOrEqual(250_000);
});

test.describe("telefonda küçük görsel", () => {
  test.use({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75 });

  test("portre ve detay ekran görüntüsü küçük sürümden gelir, modulepreload düşük öncelikli", async ({ page, request }) => {
    const html = await (await request.get("/")).text();
    const baglantilar = html.match(/<link [^>]*rel="modulepreload"[^>]*>/g);
    expect(baglantilar.filter((b) => !b.includes('fetchpriority="low"'))).toEqual([]);
    await page.goto("/");
    await expect.poll(() => page.locator(".portrait img").evaluate((el) => el.currentSrc)).toContain("-kucuk");
    const gorselli = projeler.find((proje) => proje.image && !["depo", "pazaryeri"].includes(proje.scene));
    await page.goto(`/projeler/${gorselli.slug}/`);
    await expect.poll(() => page.locator(".detail-art img").evaluate((el) => el.currentSrc)).toContain("-kucuk");
  });
});

test("JS inmezse gönderim düğmeleri kapalı görünür", async ({ page }) => {
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/");
  const dugme = page.locator(".form-send .btn").first();
  await expect(dugme).toBeDisabled();
  await expect(dugme).toHaveCSS("opacity", "0.5");
});

test("yavaş ağda 'Detayları gör' basıldığını gösterir, detay açılınca bırakır", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  let birak;
  const bekle = new Promise((coz) => (birak = coz));
  await page.route("**/*.data*", async (route) => {
    await bekle;
    await route.continue();
  });
  const bag = page.locator(".detail-link").first();
  await bag.click();
  await expect(bag).toHaveAttribute("aria-busy", "true");
  birak();
  await expect(page.locator("dialog.detail-overlay")).toBeVisible();
  await expect(bag).not.toHaveAttribute("aria-busy");
});
