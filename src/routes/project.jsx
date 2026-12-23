import { redirect, useLoaderData, useOutletContext } from "react-router";
import { homeData } from "../components/homeData";
import ProjectDetail from "../components/ProjectDetail";
import { projeOku } from "../content.server";
import { absolute, detailPath, jsonLd, pageMeta, shorten } from "../seo";

export function loader({ params }) {
  return projeOku(params.ad);
}

const cache = new Map();

// Veri bir kez alınır. Vazgeçilen istek (beklerken başka yere gidildi) hata değildir. Alınamazsa sayfa normal
// açılışla gider; ekranda henüz sayfa yoksa (yedek sayfadan açılmış olmayan proje) ana sayfaya dönülür.
export async function clientLoader({ params, request, serverLoader }) {
  let data = cache.get(params.ad);
  if (!data) {
    try {
      data = await serverLoader();
      cache.set(params.ad, data);
    } catch (error) {
      if (request.signal.aborted) throw error;
      if (!document.querySelector("main")) throw redirect("/");
      window.location.assign(request.url);
      return new Promise(() => {});
    }
  }
  // Ana sayfanın üstünde açılacaksa, adres değişmeden hemen önce: dönüşte tarayıcı sayfayı kaydırmasın. Veri
  // beklenirken vazgeçilince yazılmaz; dönüşte `auto` olur (motion/detail.js).
  if (homeData.current && !request.signal.aborted) window.history.scrollRestoration = "manual";
  return data;
}

export function meta({ data }) {
  if (!data) return [];
  const { project, ui, seo } = data;
  const { name, detail } = project;
  const path = detailPath(project.slug);
  const description = shorten(detail.summary);
  return [
    ...pageMeta({ meta: seo, title: `${name} | ${seo.author}`, description, path, type: "article" }),
    jsonLd(
      {
        "@type": "CreativeWork",
        name,
        description,
        url: absolute(path, seo),
        creator: { "@type": "Person", name: seo.author, url: absolute("/", seo) },
        keywords: detail.tags,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: ui.home, item: absolute("/", seo) },
          { "@type": "ListItem", position: 2, name, item: absolute(path, seo) },
        ],
      }
    ),
  ];
}

export const handle = { View: ProjectDetail };

export default function Project() {
  const data = useLoaderData();
  const { covered } = useOutletContext();
  // Ana sayfa altta kuruluysa detayı kabuk üstte çizer.
  return covered ? null : <ProjectDetail key={data.project.slug} data={data} />;
}
