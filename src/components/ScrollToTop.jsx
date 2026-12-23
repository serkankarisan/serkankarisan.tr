import { useEffect, useRef, useState } from "react";

// 300 px kaydırmadan sonra görünür; gizliyken odaklanamaz; halkası sayfadaki ilerlemeyi gösterir;
// basınca odak logoya gider. Telefon menüsü açıkken gizli (site.css). Yumuşaklık sayfanın `scroll-behavior`
// kuralından gelir (hareket azaltmada anında).
const ESIK = 300;

export default function ScrollToTop({ ui }) {
  const [gorunur, setGorunur] = useState(false);
  const halka = useRef(null);

  useEffect(() => {
    let bekliyor = false;
    const hesapla = () => {
      bekliyor = false;
      setGorunur(window.scrollY > ESIK);
      const yol = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      halka.current.style.strokeDashoffset = 1 - Math.min(1, window.scrollY / yol);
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
  }, []);

  const yukari = () => {
    window.scrollTo({ top: 0 });
    document.querySelector(".site-header .brand")?.focus({ preventScroll: true });
  };

  return (
    <button type="button" className="to-top" data-visible={gorunur} aria-label={ui.backToTop} onClick={yukari}>
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r="25" />
        <circle ref={halka} className="to-top-bar" cx="28" cy="28" r="25" pathLength="1" />
        <path d="M28 38V19M20 26l8-8 8 8" />
      </svg>
    </button>
  );
}
