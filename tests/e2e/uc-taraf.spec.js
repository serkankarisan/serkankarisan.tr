import { test, expect } from "@playwright/test";

// Ana sayfa açılışında sitenin kendi alan adı dışındaki istek sayısı = 0.
// F3'te yazı tipleri siteden sunuldu (Google Fonts kalktı); F1-F2'deki taban kaydı çıta oldu.
test("ana sayfa üçüncü taraf istekleri = 0", async ({ page, baseURL }) => {
  const kendiAlan = new URL(baseURL).host;
  const dis = new Map();
  page.on("request", (istek) => {
    const adres = new URL(istek.url());
    // data: ve blob: adresleri ağa gitmez.
    if (!/^https?:$/.test(adres.protocol)) return;
    if (adres.host !== kendiAlan) dis.set(adres.host, (dis.get(adres.host) || 0) + 1);
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" })
  );
  await page.waitForTimeout(1500);

  const ozet = [...dis].map(([alan, adet]) => `${alan}: ${adet}`).join("; ") || "yok";
  console.log(`Üçüncü taraf istekler: ${ozet}`);
  expect([...dis.keys()]).toEqual([]);
});
