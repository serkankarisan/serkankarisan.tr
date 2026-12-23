import { Links, Meta, Outlet, Scripts } from "react-router";
import "./index.css";
import geistLatin from "./fonts/geist-latin.woff2?url";
import { MOTION_GATE } from "./motion/useMotion";

// JS kapalıyken: menü düğmesi yerine bağlantılar sayfanın başında liste olarak durur;
// çalışmayan düğme (menü, gönderim) gösterilmez.
// <noscript> yalnız JS kapalıyken işlenir; JS açıkken tarayıcı içeriği metin sayar (görünmez).
// Üst menü kaymaz (metnin üstünde zeminsiz kalmasın); dar ekranda akışta durur, giriş başlığını örtmez.
const JS_YOK_STILI =
  "<style>.menu-button,.form-send,.tour-start{display:none!important}" +
  ".project-meta{padding-left:0!important}" + // imleç yok, yeri boş kalmaz
  ".site-header{position:absolute!important}" +
  "@media (max-width:899px){" +
  ".site-header{position:static!important;background:var(--nav-bg)}" +
  ".site-header .header-row{flex-wrap:wrap;height:auto!important;padding-block:12px}" +
  ".site-nav{display:block!important;width:100%}" +
  ".site-nav ul{flex-wrap:wrap;gap:0 24px}" +
  ".hero-copy{padding-top:24px!important}" +
  "}</style>";

// Proje çapasıyla açılan sayfa (detaydan dönüş) o projede açılır: yumuşak kaydırma yüklemede baştan gezdirirdi.
// Yükleme bitince sayfa içi bağlantılar yine yumuşak kayar.
const PROJE_CAPASI = `if(location.hash.indexOf("#project-")===0){var s=document.documentElement.style;s.scrollBehavior="auto";addEventListener("load",function(){s.scrollBehavior=""})}`;

// Uygulama kurulmadan menü düğmesine dokunuş hatırlanır: kurulunca menü açılır (components/Navbar.jsx).
const MENU_TAP = `addEventListener("click",function(e){if(e.target.closest&&e.target.closest(".menu-button"))window.menuTapped=true},true)`;

// HTML kabuğu (lang, simge, görünüm alanı).
// Sayfa başlığı ve metalar yolun `meta` dışa aktarımından (içerik: content/site.json) gelir.
export function Layout({ children }) {
  return (
    // `data-motion` ilk boyamadan önce yazılır; React onu uyumsuzluk saymasın.
    <html lang="tr" suppressHydrationWarning>
      <head>
        <meta charSet="UTF-8" />
        <link rel="icon" type="image/png" href="/logo.png" />
        <link rel="apple-touch-icon" href="/logo.png" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        {/* Hareket açıksa metin ilk boyamadan önce gizlenir, uygulama gelmezse açılır */}
        <script dangerouslySetInnerHTML={{ __html: MOTION_GATE }} />
        <script dangerouslySetInnerHTML={{ __html: PROJE_CAPASI }} />
        <script dangerouslySetInnerHTML={{ __html: MENU_TAP }} />
        {/* Giriş başlığının kullandığı sans dosyası (latin) önceden yüklenir */}
        <link rel="preload" href={geistLatin} as="font" type="font/woff2" crossOrigin="anonymous" />
        <Meta />
        <Links />
        <noscript dangerouslySetInnerHTML={{ __html: JS_YOK_STILI }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  return <Outlet />;
}

// Ön üretilmeyen adreslerde (ör. `/olmayan-yol`) yedek sayfa (__spa-fallback.html) önce boş açılır,
// sonra yönlendirici `/`'e götürür.
export function HydrateFallback() {
  return null;
}
