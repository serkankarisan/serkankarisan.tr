import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { ascii, reduced } from "../motion/dom";
import TourButton from "./TourButton";

// Telefon menüsü: panel, "ben." çağrısı, simgeli ve açıklamalı satırlar, alt eylemler.
// Açma, kapama ve klavye davranışı Navbar'da.

// Satır simgeleri; şekiller bölümlerin kendi parçalarından gelir.
const ICONS = {
  about: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6" />
    </>
  ),
  tech: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="3" />
      <path className="copper" d="M9.500 2.500v3M14.500 2.500v3M9.500 18.500v3M14.500 18.500v3M2.500 9.500h3M2.500 14.500h3M18.500 9.500h3M18.500 14.500h3" />
    </>
  ),
  projects: (
    <>
      <rect x="3.500" y="4.500" width="17" height="15.500" rx="4" />
      <path className="copper" d="M12 4.500v5" />
      <path d="M7.500 16h3.500" />
    </>
  ),
  experiences: (
    <>
      <path d="M7 5.500v13" />
      <path className="copper" d="M7 14c0-4 9-1.500 9-6.500" />
      <circle cx="7" cy="4.500" r="2" />
      <circle cx="7" cy="19.500" r="2" />
      <circle className="copper" cx="16" cy="5.500" r="2" />
    </>
  ),
  contact: (
    <>
      <path d="M20.500 3.500 3.500 10.500l6.500 3 3 6.500Z" />
      <path className="copper" d="m10 13.500 4-4" />
    </>
  ),
};

const SECIM_GECIKMESI = 300; // panel inince o anki bölüm seçilir
const YAZMA_MS = 280;

const PhoneMenu = forwardRef(function PhoneMenu({ open, nav, current, hints, cv, links, ui, onClose, onSelect }, ref) {
  const [secili, setSecili] = useState("");
  const kok = useRef(null);
  const kapatDugmesi = useRef(null);
  const liste = useRef(null);
  const isaret = useRef(null);
  const kod = useRef(null);
  const imlec = useRef(null);
  const etkin = useRef(current);
  etkin.current = current;

  useImperativeHandle(ref, () => ({ root: kok.current, closeButton: kapatDugmesi.current }));

  useEffect(() => {
    if (!open) return undefined;
    setSecili("");
    const sayac = window.setTimeout(() => setSecili(etkin.current), reduced() ? 0 : SECIM_GECIKMESI);
    return () => window.clearTimeout(sayac);
  }, [open]);

  // Seçili satırın zemini listede gezer.
  const yerlestir = useCallback(() => {
    const satir = liste.current.querySelector(".selected");
    isaret.current.style.opacity = satir ? 1 : 0;
    if (!satir) return;
    isaret.current.style.transform = `translate(${satir.offsetLeft}px, ${satir.offsetTop}px)`;
    isaret.current.style.height = `${satir.offsetHeight}px`;
  }, []);

  useEffect(() => {
    window.addEventListener("resize", yerlestir);
    return () => window.removeEventListener("resize", yerlestir);
  }, [yerlestir]);

  const baslik = nav.find((bag) => bag.id === secili)?.title;
  const cagri = baslik ? `${ascii(baslik)}();` : "";

  useLayoutEffect(() => {
    yerlestir();
    if (!cagri || reduced()) return;
    const yazim = { duration: YAZMA_MS, easing: "linear" };
    kod.current.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], yazim);
    imlec.current.animate([{ transform: `translateX(-${kod.current.offsetWidth}px)` }, { transform: "none" }], yazim);
  }, [cagri, yerlestir]);

  const sec = (id) => {
    setSecili(id);
    onSelect(id);
  };

  return (
    // Panelin dışına (arka plana) dokunmak kapatır; klavyede Esc ve "Menüyü kapat" var.
    <div
      ref={kok}
      id="phone-menu"
      className={open ? "sheet open" : "sheet"}
      role="dialog"
      aria-modal="true"
      aria-label={ui.mainNav}
      onClick={(e) => e.target === kok.current && onClose()}
    >
      <button ref={kapatDugmesi} type="button" className="menu-close" aria-label={ui.menuClose} onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m7 7 10 10M17 7 7 17" />
        </svg>
      </button>
      <div className="sheet-panel">
        <p className="sheet-code" aria-hidden="true">
          ben.<b ref={kod}>{cagri}</b>
          <i ref={imlec} />
        </p>
        <nav ref={liste} aria-label={ui.sections}>
          <span ref={isaret} className="sheet-mark" aria-hidden="true" />
          {nav.map((bag, i) => (
            <a
              key={bag.id}
              href={`#${bag.id}`}
              className={secili === bag.id ? "selected" : undefined}
              aria-current={current === bag.id ? "true" : undefined}
              style={{ "--i": i }}
              onClick={() => sec(bag.id)}
              onFocus={(e) => e.target.matches(":focus-visible") && setSecili(bag.id)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {ICONS[bag.id]}
              </svg>
              <span>
                {bag.title} <small>{hints[bag.id]}</small>
              </span>
            </a>
          ))}
        </nav>
        <div className="sheet-foot" style={{ "--i": nav.length }}>
          <TourButton ui={ui} className="btn tour-start" beforeOpen={onClose} />
          <a className="btn soft" href={cv.file} target="_blank" rel="noopener noreferrer">
            {cv.label}
            <span className="sr-only"> ({ui.newTab})</span>
          </a>
          {links.map((bag) => (
            <a key={bag.url} className="sheet-social" href={bag.url} target="_blank" rel="noopener noreferrer">
              {bag.label}
              <span className="sr-only"> ({ui.newTab})</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
});

export default PhoneMenu;
