import { index, layout, route } from "@react-router/dev/routes";

export default [
  // Ortak kabuk: detay açıkken ana sayfayı altta kurulu tutar.
  layout("routes/shell.jsx", [
    // Ana sayfa ve proje detayları derlemede ön üretilir.
    index("routes/home.jsx"),
    route("projeler/:ad", "routes/project.jsx"),
  ]),
  // Derlemede dosyaya yazılan arama motoru adresleri.
  route("robots.txt", "routes/robots.js"),
  route("sitemap.xml", "routes/sitemap.js"),
  // Bilinmeyen yollar ana sayfaya yönlenir.
  route("*", "routes/not-found.jsx"),
];
