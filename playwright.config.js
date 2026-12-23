import { defineConfig } from "@playwright/test";

// Tarayıcı testi. Çalıştırma: `npm run test:e2e`.
//
// Varsayılan: ortam değeri vermeden derler (site ortam değeri istemez), `npm run preview`'ı açar, testleri koşar.
// Port: PORT ortam değişkeni, yoksa 4173.
// Sunucu zaten çalışıyorsa (ör. ayarsız derleme denemesi ya da eski site):
//   E2E_SUNUCU_HAZIR=1  → derleme ve sunucu açılmaz, PORT'taki sunucu kullanılır.
//   E2E_TEMEL_ADRES=http://127.0.0.1:<port> → aynı, adres doğrudan verilir.
const port = Number(process.env.PORT) || 4173;
const temelAdres = process.env.E2E_TEMEL_ADRES || `http://127.0.0.1:${port}`;
const sunucuHazir =
  process.env.E2E_SUNUCU_HAZIR === "1" || Boolean(process.env.E2E_TEMEL_ADRES);

// Taban boyutları.
const BOYUTLAR = [
  { name: "320x533", viewport: { width: 320, height: 533 } },
  { name: "1280x672", viewport: { width: 1280, height: 672 } },
  { name: "1920x1080", viewport: { width: 1920, height: 1080 } },
];

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  // Zamana duyarlı deneme takılırsa yalnız o yinelenir: npx playwright test <dosya> --workers=1
  fullyParallel: true,
  workers: 6,
  reporter: [["list"]],
  expect: {
    toHaveScreenshot: { maxDiffPixels: 50 },
  },
  use: {
    baseURL: temelAdres,
    // Safari ve Firefox motoru denemesi: TARAYICI=webkit | firefox.
    browserName: process.env.TARAYICI || "chromium",
    colorScheme: "dark",
    deviceScaleFactor: 1,
  },
  projects: BOYUTLAR.map(({ name, viewport }) => ({
    name,
    use: { viewport },
    // İşlev testleri yalnız 1280x672'de; taşma ve görünüm testleri üç boyda.
    testMatch: name === "1280x672" ? /.*\.spec\.js/ : /(tasma|gorunum)\.spec\.js/,
  })),
  webServer: sunucuHazir
    ? undefined
    : {
        command: "npm run build && npm run preview",
        url: temelAdres,
        reuseExistingServer: false,
        timeout: 240_000,
        env: {
          PORT: String(port),
        },
      },
});
