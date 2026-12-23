// React Router çerçeve modu ayarı.
// "/" ve `detail` alanı olan her projenin adresi ön üretilir (liste `content/projects/` klasöründen);
// bilinmeyen adresler yedek sayfadan `/`'e yönlenir.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

function projeAdresleri() {
  return readdirSync("content/projects")
    .filter((ad) => ad.endsWith(".json"))
    // Windows düzenleyicileri dosyanın başına BOM koyabilir.
    .filter((ad) => JSON.parse(readFileSync(`content/projects/${ad}`, "utf8").replace(/^\uFEFF/, "")).detail)
    .map((ad) => `/projeler/${ad.slice(0, -".json".length)}`);
}

/** @type {import("@react-router/dev/config").Config} */
export default {
  appDirectory: "src",
  ssr: false,
  prerender: () => ["/", "/robots.txt", "/sitemap.xml", ...projeAdresleri()],
  buildDirectory: "dist",
  // Telefonda hız (F11): `modulepreload` parçaları görsel ve yazıyla yarışmasın diye düşük öncelikle iner.
  // Bağlantılar kaldırılmaz: kaldırılınca yavaş ağda uygulama katman katman indiği için geç kuruluyordu.
  buildEnd: () => {
    for (const ad of readdirSync("dist/client", { recursive: true })) {
      if (!ad.endsWith(".html")) continue;
      const yol = `dist/client/${ad}`;
      const html = readFileSync(yol, "utf8");
      writeFileSync(yol, html.replaceAll('<link rel="modulepreload"', '<link fetchpriority="low" rel="modulepreload"'));
    }
  },
};
