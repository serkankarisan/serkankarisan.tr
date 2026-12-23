// Arama ve paylaşım bilgisi. Değerlerin hepsi `content/`'ten gelir.
export const absolute = (path, meta) => new URL(path, meta.siteUrl).href;
export const detailPath = (slug) => `/projeler/${slug}/`;

const DESCRIPTION_LIMIT = 155; // arama sonucunda sonrası kesilir

export function shorten(text) {
  if (text.length <= DESCRIPTION_LIMIT) return text;
  return `${text.slice(0, text.lastIndexOf(" ", DESCRIPTION_LIMIT - 1))}…`;
}

// Başlık, açıklama, canonical, Open Graph, Twitter ve tema rengi (`meta` dışa aktarımının öğeleri).
export function pageMeta({ meta, title, description, path, type = "website" }) {
  const url = absolute(path, meta);
  const image = absolute(meta.ogImage, meta);
  const og = {
    type,
    locale: meta.locale,
    site_name: meta.author,
    title,
    description,
    url,
    image,
    "image:width": "1200",
    "image:height": "630",
    "image:alt": meta.title,
  };
  const twitter = { card: "summary_large_image", title, description, image };
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    ...Object.entries(og).map(([key, content]) => ({ property: `og:${key}`, content })),
    ...Object.entries(twitter).map(([key, content]) => ({ name: `twitter:${key}`, content })),
    { name: "theme-color", content: meta.themeColor },
  ];
}

export const jsonLd = (...items) => ({ "script:ld+json": { "@context": "https://schema.org", "@graph": items } });
