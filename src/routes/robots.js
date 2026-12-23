// `/robots.txt`: derlemede ön üretilir; alan adı içerikten gelir.
import { icerikOku } from "../content.server";
import { absolute } from "../seo";

export function loader() {
  const { meta } = icerikOku().site;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absolute("/sitemap.xml", meta)}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
