import { readFileSync, readdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { bolumBasliklari } from "./sections.js";

// İçerik `content/` dosyalarından gelir ve ilk HTML'e yapıya uygun yazılır.
// Beklenen adetler ve sıra içerik dosyalarından okunur; böylece içerik koda dokunmadan çoğaldığında
// test değişmez.

const icerikYolu = (ad) => new URL(`../../content/${ad}`, import.meta.url);
const jsonOku = (ad) => JSON.parse(readFileSync(icerikYolu(ad), "utf8"));
const klasorOku = (klasor) =>
  readdirSync(icerikYolu(`${klasor}/`))
    .filter((ad) => ad.endsWith(".json"))
    .map((ad) => ({ ...jsonOku(`${klasor}/${ad}`), slug: ad.slice(0, -".json".length) }))
    .sort((a, b) => a.order - b.order);

const site = jsonOku("site.json");
site.sections = bolumBasliklari(site);
const gruplar = jsonOku("technologies.json").sort((a, b) => a.order - b.order);
const projeler = klasorOku("projects");
const deneyimler = klasorOku("experiences");
const teknolojiler = gruplar.flatMap((g) => g.items);

test.describe("JS kapalı", () => {
  test.use({ javaScriptEnabled: false });

  test("adetler, yapı ve bütün metin ilk HTML'de", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.locator("h2").allTextContents()).toEqual(
      ["about", "tech", "projects", "experiences", "contact"].map((b) => site.sections[b].heading)
    );
    expect(await page.locator("h3").allTextContents()).toEqual([
      ...projeler.map((p) => p.name),
      ...deneyimler.map((d) => d.title),
    ]);
    for (const id of ["hero", "about", "tech", "projects", "experiences", "contact"]) {
      await expect(page.locator(`section#${id}`), id).toHaveCount(1);
    }

    expect(await page.locator("header nav a").allTextContents()).toEqual(site.nav.map((n) => n.title));
    await expect(page.locator(".about-lead, .about-more")).toHaveText(site.about.paragraphs);
    await expect(page.locator(".areas dt")).toHaveText(site.about.areas.map((a) => a.name));
    await expect(page.locator(".areas dd")).toHaveText(site.about.areas.map((a) => a.text));
    await expect(page.locator(".tech-group-name")).toHaveText(gruplar.map((g) => g.name));
    await expect(page.locator("#tech li")).toHaveText(teknolojiler.map((t) => t.name));
    await expect(page.locator("#tech li img")).toHaveCount(teknolojiler.filter((t) => t.icon).length);

    const kartlar = page.locator("#projects article");
    await expect(kartlar).toHaveCount(projeler.length);
    for (const [i, proje] of projeler.entries()) {
      const kart = kartlar.nth(i);
      for (const metin of [`${proje.company}, ${proje.period}`, proje.text, proje.mine]) {
        await expect(kart, proje.name).toContainText(metin);
      }
      await expect(kart.locator("li")).toHaveText(proje.tags);
      await expect(kart.locator(".shot img")).toHaveCount(proje.image ? 1 : 0);
    }

    const satirlar = page.locator("#experiences .history > li");
    await expect(satirlar).toHaveCount(deneyimler.length);
    for (const [i, is] of deneyimler.entries()) {
      for (const metin of [is.period, is.title, is.company, is.text ?? ""]) {
        await expect(satirlar.nth(i), is.company).toContainText(metin);
      }
    }

    await expect(page.locator(`a[href="${site.cv.file}"]`)).toHaveCount(1);
    await expect(page.locator(`#contact a[href="mailto:${site.contact.email}"]`)).toHaveCount(1);
    await expect(page.locator(".contact-links a")).toHaveCount(site.contact.links.length + 1);
    // Çalışmayan düğme gösterilmez.
    await expect(page.locator("button:visible")).toHaveCount(0);

    console.log(
      `Adetler: menü ${site.nav.length}, paragraf ${site.about.paragraphs.length}, alan ${site.about.areas.length}, ` +
        `grup ${gruplar.length}, teknoloji ${teknolojiler.length}, proje ${projeler.length}, ` +
        `iş ya da staj ${deneyimler.filter((d) => d.kind !== "school").length}, okul ${deneyimler.filter((d) => d.kind === "school").length}, ` +
        `iletişim bağlantısı ${site.contact.links.length + 1}`
    );
  });
});

test("ilk HTML'de detay metni ve gömülü görsel yok", async ({ request }) => {
  const govde = await (await request.get("/")).text();
  for (const proje of projeler) {
    if (!proje.detail) continue;
    for (const metin of [proje.detail.partsNote, proje.detail.share, proje.detail.route.stops[0].text]) {
      expect(govde, proje.name).not.toContain(metin);
    }
  }
  expect(govde).not.toContain("data:image/");
});

test("1 CV bağlantısı sabit adresi gösterir; PDF 200 ve application/pdf; eski adres 301", async ({ page, request }) => {
  await page.goto("/");
  // Telefon menüsünde ikinci bir CV bağlantısı var; burada girişteki denetlenir.
  const baglanti = page.locator("#hero a[href]", { hasText: site.cv.label });
  await expect(baglanti).toHaveCount(1);
  await expect(baglanti).toHaveAttribute("href", "/serkan-karisan-cv.pdf");

  const pdf = await request.get("/serkan-karisan-cv.pdf");
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect(pdf.headers()["cache-control"]).toBe("no-cache");
  // HTML de her seferinde doğrulatılır (içerik güncellenince eski sayfa kalmasın).
  for (const adres of ["/", `/projeler/${projeler.find((p) => p.detail).slug}/`, "/olmayan-yol"]) {
    expect((await request.get(adres)).headers()["cache-control"], adres).toBe("no-cache");
  }

  const eski = await request.get("/assets/serkankarisan_full_stack_developer-AbC123_x.pdf", { maxRedirects: 0 });
  expect(eski.status()).toBe(301);
  expect(eski.headers()["location"]).toBe("/serkan-karisan-cv.pdf");
});

test("3 gönderim düğmesi tek iletişim adresini içerik kaynağından alır", async ({ page }) => {
  await page.addInitScript(() => {
    window.__acilan = [];
    window.open = (adres) => {
      window.__acilan.push(adres);
      return null;
    };
  });
  // Adresler denenir: hareket açıkken gönderim paketi bekler.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="subject"]').fill("Deneme başlığı");
  await page.locator('textarea[name="message"]').fill("Deneme mesajı");
  for (const ad of [site.ui.sendGmail, site.ui.sendOutlook, site.ui.sendMail]) {
    await page.getByRole("button", { name: ad, exact: true }).click();
  }
  const acilan = await page.evaluate(() => window.__acilan);
  expect(acilan).toHaveLength(3);
  const konu = encodeURIComponent("Deneme başlığı");
  for (const adres of acilan) {
    expect(adres).toContain(site.contact.email);
    expect(adres).toContain(konu);
  }
  expect(acilan[0]).toMatch(/^https:\/\/mail\.google\.com\//);
  expect(acilan[1]).toMatch(/^https:\/\/outlook\.live\.com\//);
  expect(acilan[2]).toMatch(/^mailto:/);
});

test("meta içerikten; anahtar sözcükler teknoloji adlarından", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(site.meta.title);
  await expect(page.locator('meta[name="author"]')).toHaveAttribute("content", site.meta.author);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", site.meta.description);
  await expect(page.locator('meta[name="keywords"]')).toHaveAttribute(
    "content",
    teknolojiler.map((t) => t.name).join(",")
  );
});

test("çalışma anında içerik isteği yok (dış servis, .data, .json)", async ({ page, baseURL }) => {
  const istekler = [];
  page.on("request", (istek) => istekler.push(istek.url()));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.waitForTimeout(1500);

  const kendiAlan = new URL(baseURL).host;
  const icerikIstegi = istekler.filter((adres) => {
    const url = new URL(adres);
    return url.host === kendiAlan && /\.(data|json)$/.test(url.pathname);
  });
  const disServis = istekler.filter((adres) => {
    const url = new URL(adres);
    return url.protocol.startsWith("http") && url.host !== kendiAlan;
  });
  console.log(`Toplam istek: ${istekler.length}; içerik isteği: ${icerikIstegi.length}; dış istek: ${disServis.length}`);
  expect(icerikIstegi).toEqual([]);
  expect(disServis).toEqual([]);
});
