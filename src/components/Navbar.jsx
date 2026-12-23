import { useCallback, useEffect, useRef, useState } from "react";
import logo from "../assets/logo/sk.svg";
import PhoneMenu from "./PhoneMenu";
import useMounted from "./useMounted";

// Üst menü, telefon menüsü (< 900 px), atlama bağlantısı. Metinler içerikten (site.json).
// Telefon menüsünün görünümü PhoneMenu'de; davranışı (odak, Esc, kaydırma kilidi) burada.
const KAYDIRILDI_ESIGI = 24;

// Menü satırlarının açıklaması içerikten: `hint` içindeki yer tutucular sayılır ve şirketler yazılır.
function menuHints({ nav, ui, tech, projects, experiences }) {
  const degerler = {
    "{technologies}": tech.reduce((n, grup) => n + grup.items.length, 0),
    "{projects}": projects.length,
    "{companies}": experiences
      .filter((is) => is.kind === "job")
      .map((is) => is.companyShort || is.company)
      .join(ui.listJoin),
  };
  return Object.fromEntries(
    nav.map((bag) => [bag.id, bag.hint.replace(/\{(technologies|projects|companies)\}/g, (tutucu) => degerler[tutucu])])
  );
}

export default function Navbar({ nav, author, ui, cv, links, tech, projects, experiences }) {
  const mounted = useMounted();
  const [acik, setAcik] = useState(false);
  const [kaydirildi, setKaydirildi] = useState(false);
  const [etkin, setEtkin] = useState("");
  const menuDugmesi = useRef(null);
  const menu = useRef(null);

  // Kaydırma durumu ve etkin bölüm: tek dinleyici, kare başına bir okuma (rAF).
  useEffect(() => {
    let bekliyor = false;
    const hesapla = () => {
      bekliyor = false;
      setKaydirildi(window.scrollY > KAYDIRILDI_ESIGI);
      const cizgi = window.innerHeight * 0.4;
      let bulunan = "";
      for (const { id } of nav) {
        const bolum = document.getElementById(id);
        if (bolum && bolum.getBoundingClientRect().top <= cizgi) bulunan = id;
      }
      setEtkin(document.documentElement.dataset.tourSection ?? bulunan); // sunumda durağın bölümü
    };
    const dinle = () => {
      if (bekliyor) return;
      bekliyor = true;
      window.requestAnimationFrame(hesapla);
    };
    hesapla();
    window.addEventListener("scroll", dinle, { passive: true });
    window.addEventListener("resize", dinle);
    return () => {
      window.removeEventListener("scroll", dinle);
      window.removeEventListener("resize", dinle);
    };
  }, [nav]);

  const kapat = useCallback(() => {
    setAcik(false);
    menuDugmesi.current?.focus();
  }, []);

  // Telefon menüsünde bağlantı seçilince menü kapanır ve odak gidilen bölümün başlığına gider.
  const baslikaGit = useCallback((id) => {
    setAcik(false);
    const baslik = document.getElementById(`${id}-title`);
    // Bağlantının varsayılan eylemi (#çapa gezinmesi) tıklama işleyicisinden sonra çalışır ve odaklanamayan
    // çapa hedefi odağı siler; odak bundan sonra verilir.
    window.setTimeout(() => baslik?.focus({ preventScroll: true }), 0);
  }, []);

  // Kurulumdan önceki dokunuş (root.jsx) boşa gitmez.
  useEffect(() => {
    if (window.menuTapped) setAcik(true);
  }, []);

  // Açıkken: kaydırma kilidi, ilk odak "Kapat", Esc ve odak tuzağı; masaüstü genişliğine geçilirse kapanır.
  // Düğmeye uygulama kurulurken basılırsa panel henüz yoktur (mounted); kurulunca açılır.
  useEffect(() => {
    if (!acik || !mounted) return undefined;
    const kok = document.documentElement;
    kok.style.overflowY = "hidden";
    kok.dataset.menuOpen = "1";
    menu.current.closeButton.focus();

    const tusa = (olay) => {
      if (olay.key === "Escape") {
        olay.preventDefault();
        kapat();
        return;
      }
      if (olay.key !== "Tab") return;
      const odaklanabilirler = menu.current.root.querySelectorAll("a[href], button");
      const ilk = odaklanabilirler[0];
      const son = odaklanabilirler[odaklanabilirler.length - 1];
      if (olay.shiftKey && document.activeElement === ilk) {
        olay.preventDefault();
        son.focus();
      } else if (!olay.shiftKey && document.activeElement === son) {
        olay.preventDefault();
        ilk.focus();
      } else if (!menu.current.root.contains(document.activeElement)) {
        olay.preventDefault();
        ilk.focus();
      }
    };
    const genislik = window.matchMedia("(min-width: 900px)");
    const genisledi = (olay) => {
      if (olay.matches) setAcik(false);
    };
    // Tarayıcının ileri tuşuyla detay açılırsa menü kapanır: Esc ve kaydırma kilidi detayındır.
    const gezinildi = () => {
      if (window.location.pathname !== "/") setAcik(false);
    };
    document.addEventListener("keydown", tusa);
    genislik.addEventListener("change", genisledi);
    window.addEventListener("popstate", gezinildi);
    return () => {
      window.removeEventListener("popstate", gezinildi);
      document.removeEventListener("keydown", tusa);
      genislik.removeEventListener("change", genisledi);
      kok.style.overflowY = "";
      delete kok.dataset.menuOpen;
    };
  }, [acik, mounted, kapat]);

  return (
    <>
      <a className="skip-link" href="#about">
        {ui.skipToContent}
      </a>
      <header className="site-header" data-scrolled={kaydirildi}>
        <div className="wrap header-row">
          <a className="brand" href="#hero">
            <img src={logo} alt="" width="38" height="26" />
            <span>{author}</span>
          </a>
          <nav className="site-nav" aria-label={ui.mainNav}>
            <ul>
              {nav.map((bag) => (
                <li key={bag.id}>
                  <a href={`#${bag.id}`} aria-current={etkin === bag.id ? "true" : undefined}>
                    {bag.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <button
            ref={menuDugmesi}
            type="button"
            className="menu-button"
            aria-expanded={acik}
            aria-controls="phone-menu"
            aria-haspopup="dialog"
            aria-label={ui.menuOpen}
            onClick={() => setAcik(true)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 9h14M5 15h9" />
            </svg>
          </button>
        </div>
      </header>

      {mounted && (
        <PhoneMenu
          ref={menu}
          open={acik}
          nav={nav}
          current={etkin}
          hints={menuHints({ nav, ui, tech, projects, experiences })}
          cv={cv}
          links={links}
          ui={ui}
          onClose={kapat}
          onSelect={baslikaGit}
        />
      )}
    </>
  );
}
