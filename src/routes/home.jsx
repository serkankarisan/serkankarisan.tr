import { homeData } from "../components/homeData";
import { icerikOku } from "../content.server";
import { absolute, detailPath, jsonLd, pageMeta } from "../seo";

// İçerik derlemede okunur (`content/`), ön üretilmiş HTML'e yazılır; çalışma anında istek yok.
export function loader() {
  return icerikOku();
}

// Detaydan dönüş: eldeki veri kullanılır. Doğrudan açılmış detaydan gelip veri alınamazsa sayfa normal açılışla
// gider; geri/ileri tuşunda adres önceden değiştiği için o adres yeniden yüklenir (açılışta veri istenmez, döngü
// olmaz). Vazgeçilen istek hata değildir.
export async function clientLoader({ request, serverLoader }) {
  if (homeData.current) return homeData.current;
  try {
    return await serverLoader();
  } catch (error) {
    if (request.signal.aborted) throw error;
    if (new URL(request.url).pathname === window.location.pathname) window.location.reload();
    else window.location.assign(request.url);
    return new Promise(() => {});
  }
}

// Sayfa başlığı ve metalar içerik kaynağından; anahtar sözcükler teknoloji adlarından üretilir.
export function meta({ data }) {
  if (!data) return [];
  const { meta: site, hero } = data.site;
  const { title, author, description } = site;
  const anahtarlar = data.tech.flatMap((grup) => grup.items.map((oge) => oge.name));
  return [
    ...pageMeta({ meta: site, title, description, path: "/" }),
    { name: "author", content: author },
    { name: "keywords", content: anahtarlar.join(",") },
    // Profil fotoğrafı (LCP öğesi) önceden yüklenir; seçilen boy `img` ile aynıdır.
    { tagName: "link", rel: "preload", as: "image", href: hero.photo, imageSrcSet: hero.srcSet, imageSizes: hero.sizes, fetchpriority: "high" },
    structuredData(data, anahtarlar),
  ];
}

// Yapısal veri: süren iş deneyim listesinin ilk işi; e-posta yazılmaz.
function structuredData({ site, experiences, projects }, knowsAbout) {
  const { meta, hero } = site;
  const home = absolute("/", meta);
  const job = experiences.find((item) => item.kind === "job");
  const school = experiences.find((item) => item.kind === "school");
  return jsonLd(
    {
      "@type": "Person",
      name: meta.author,
      jobTitle: job?.title,
      url: home,
      image: absolute(hero.photo, meta),
      worksFor: job && { "@type": "Organization", name: job.company },
      alumniOf: school && { "@type": "CollegeOrUniversity", name: school.company },
      knowsAbout,
      sameAs: site.contact.links.map((link) => link.url),
    },
    { "@type": "WebSite", name: meta.author, url: home, inLanguage: "tr-TR", description: meta.description },
    {
      "@type": "ItemList",
      itemListElement: projects
        .filter((project) => project.hasDetail)
        .map((project, i) => ({ "@type": "ListItem", position: i + 1, name: project.name, url: absolute(detailPath(project.slug), meta) })),
    }
  );
}

// Sayfayı kabuk çizer (routes/shell.jsx): detay açılınca da kurulu kalsın.
export default function Home() {
  return null;
}
