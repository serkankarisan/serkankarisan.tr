// `/sitemap.xml`: derlemede ön üretilir; ana sayfa ve detayı olan her proje.
import { icerikOku } from "../content.server";
import { absolute, detailPath } from "../seo";

export function loader() {
  const { site, projects } = icerikOku();
  const paths = ["/", ...projects.filter((project) => project.hasDetail).map((project) => detailPath(project.slug))];
  const urls = paths.map((path) => `  <url><loc>${absolute(path, site.meta)}</loc></url>`).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } }
  );
}
