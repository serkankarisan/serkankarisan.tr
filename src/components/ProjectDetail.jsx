// Proje detayı: başlık ve görsel, dört duraklı yol, parçalar, benim payım. İki halde çizilir:
// ana sayfanın üstünde (`overlay`, kendi kaydırmasıyla) ya da doğrudan açılınca sıradan sayfa olarak.
// Geçiş ve yol hesabı motion/detail.js'te.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { animate, reduced } from "../motion/dom";
import { copyArt, createTransition, drawRoute } from "../motion/detail";
import Part from "./Part";
import ProjectArt, { DRAWN_SCENES } from "./ProjectArt";
import useMounted from "./useMounted";
import ZoomDialog from "./ZoomDialog";

// Yolda taşınan: her projenin kendi konusu; son durakta etiketi belirir.
const CARGO = {
  koli: '<rect x="3" y="5" width="40" height="36" rx="9" fill="#17a3a6"/><path d="M23 5v12" stroke="#dffaf6" stroke-width="4" stroke-linecap="round"/><g class="tag"><rect x="10" y="23" width="26" height="12" rx="3" fill="#e0a06a"/><path d="M15 26v6M19 26v6M24 26v6M30 26v6" stroke="#3a2410" stroke-width="2"/></g>',
  siparis: '<path d="M15 15c0-13 16-13 16 0" fill="none" stroke="#dffaf6" stroke-width="4" stroke-linecap="round"/><path d="M7 14h32l3 23a5 5 0 0 1-5 6H9a5 5 0 0 1-5-6Z" fill="#17a3a6"/><g class="tag"><circle cx="23" cy="29" r="9" fill="#e0a06a"/><path d="m19 29 3 3 5-6" fill="none" stroke="#3a2410" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>',
  veri: '<circle cx="23" cy="23" r="21" fill="#17a3a6"/><path d="M9 24h7l4-9 6 17 4-8h7" fill="none" stroke="#dffaf6" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><g class="tag"><circle cx="38" cy="8" r="7" fill="#e0a06a"/></g>',
  beton: '<path d="M8 15 23 4l15 11v17L23 43 8 32Z" fill="#17a3a6" stroke="#17a3a6" stroke-width="5" stroke-linejoin="round"/><path d="M15 17v13M23 13v21M31 17v13" stroke="#dffaf6" stroke-width="3.6" stroke-linecap="round"/><g class="tag"><rect x="24" y="23" width="20" height="22" rx="4" fill="#e0a06a"/><path d="M29 30h10M29 35h10M29 40h6" stroke="#3a2410" stroke-width="2" stroke-linecap="round"/></g>',
};

const BACK = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

const partsOfGrid = (grid) => [...grid.querySelectorAll(".piece")];

function Pieces({ parts }) {
  return (
    <div className="pieces" style={{ "--n": Math.min(3, parts.length) }}>
      {parts.map((part) => (
        <div key={part.name} className={`piece piece-${part.kind}`} data-name={part.name}>
          <b>{part.name}</b>
          <span>{part.tech}</span>
          <p>{part.text}</p>
        </div>
      ))}
    </div>
  );
}

// Sürümler: canlıda seçici ve seçili sürüm; JS kapalıyken (ve kurulmadan) hepsi alt alta. Sürüm değişince iki
// sürümde de olan parça yerinden yerine kayar, yenisi belirir.
function Versions({ versions, storage, live, label }) {
  const [selected, setSelected] = useState(0);
  const root = useRef(null);
  const before = useRef(null);
  const several = versions.length > 1;

  const choose = (index) => {
    if (index === selected) return;
    const storageBox = root.current.querySelector(".storage");
    const parts = partsOfGrid(root.current);
    const below = [storageBox, root.current.closest("section").nextElementSibling];
    before.current = {
      top: storageBox.getBoundingClientRect().top,
      parts: new Map(parts.map((part) => [part.dataset.name, part.getBoundingClientRect()])),
    };
    // Hızlı basışta süren hareket yeni yerin ölçüsüne karışmaz.
    [...below, ...parts, ...parts.map((part) => part.querySelector("span"))].forEach((element) =>
      element.getAnimations().forEach((animation) => animation.cancel())
    );
    setSelected(index);
  };

  useLayoutEffect(() => {
    const old = before.current;
    before.current = null;
    if (!old || reduced()) return;
    const storageBox = root.current.querySelector(".storage");
    const moved = old.top - storageBox.getBoundingClientRect().top; // taban ve altındaki bölüm birlikte kayar
    if (moved) {
      [storageBox, root.current.closest("section").nextElementSibling].forEach((element) =>
        animate(element, [{ transform: `translateY(${moved}px)` }, { transform: "none" }], { duration: 620 })
      );
    }
    partsOfGrid(root.current).forEach((part, k) => {
      const a = old.parts.get(part.dataset.name);
      const b = part.getBoundingClientRect();
      if (a) {
        animate(part, [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 620 });
        animate(part.querySelector("span"), [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 160 });
      } else {
        animate(part, [{ opacity: 0, transform: "translateY(26px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: 60 + k * 55 });
      }
    });
  }, [selected]);

  return (
    <div ref={root}>
      {several && live && (
        <div className="versions" role="group" aria-label={label}>
          {versions.map((version, i) => (
            <button key={version.name} type="button" aria-pressed={i === selected} onClick={() => choose(i)}>
              {version.name}
            </button>
          ))}
        </div>
      )}
      {live ? (
        <Pieces parts={versions[selected].parts} />
      ) : (
        versions.map((version, i) => (
          <div key={version.name ?? i}>
            {several && <h3>{version.name}</h3>}
            <Pieces parts={version.parts} />
          </div>
        ))
      )}
      <div className="storage">
        <b>{storage}</b>
      </div>
    </div>
  );
}

export default function ProjectDetail({ data, overlay = false, closing = false, still, onClosed }) {
  const { project, tags, ui } = data;
  const { detail, slug } = project;
  const mounted = useMounted();
  // Üstte açılan yalnız istemcide kurulur; doğrudan açılan sayfa ön üretilmiş HTML ile aynı başlar.
  const live = overlay || mounted;
  const drawn = DRAWN_SCENES.includes(project.scene);
  const back = `/#project-${slug}`;
  const navigate = useNavigate();
  const root = useRef(null);
  const art = useRef(null);
  const zoom = useRef(null);
  const transition = useRef(null);
  const leaving = useRef(false);
  const closingNow = useRef(closing);
  closingNow.current = closing;

  // Geri tuşuyla aynı yol: adres de geri döner.
  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    navigate(-1);
  }, [navigate]);

  const onBack = (event) => {
    if (!overlay || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    leave();
  };

  // Üstte açılan detay: açılış, kapanış ve araya giren geçiş.
  useLayoutEffect(() => {
    if (!overlay) return;
    transition.current ??= createTransition(root.current);
    if (closing) {
      leaving.current = true;
      zoom.current?.close(); // büyütülmüş görsel detayla birlikte kapanır
      transition.current.hide(slug, !still.current).then((done) => done && onClosed());
    } else {
      leaving.current = false;
      if (drawn) copyArt(slug, art.current);
      transition.current.show(slug, !still.current);
    }
    // Yalnız açılış ve kapanış değişince çalışır: diğer değerler o anda okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlay, closing]);

  useEffect(() => {
    if (!overlay) return undefined;
    const dialog = root.current;
    const cancel = (event) => {
      if (event.target !== dialog) return;
      event.preventDefault();
      leave();
    };
    // Tarayıcı pencereyi kendisi kapattıysa (art arda Esc) yarım iş kalmaz, adres de geri döner.
    const closed = (event) => {
      if (event.target !== dialog || dialog.open || closingNow.current) return;
      transition.current.abort(slug);
      leave();
    };
    dialog.addEventListener("cancel", cancel);
    dialog.addEventListener("close", closed);
    return () => {
      dialog.removeEventListener("cancel", cancel);
      dialog.removeEventListener("close", closed);
    };
  }, [overlay, slug, leave]);

  useEffect(() => {
    if (overlay) return undefined;
    // Doğrudan açılışta Esc de ana sayfadaki projeye götürür.
    const escape = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented && !zoom.current?.open) window.location.assign(back);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [overlay, back]);

  // Üst çubuğun zemini, yol çizimi ve bölümlerin belirmesi.
  useLayoutEffect(() => {
    if (!live) return undefined;
    const box = root.current;
    const scroller = overlay ? box : window;
    const route = box.querySelector(".route");
    const draw = () => {
      box.classList.toggle("scrolled", (overlay ? box.scrollTop : window.scrollY) > 60);
      drawRoute(route);
    };
    route.dataset.live = "";
    draw();
    scroller.addEventListener("scroll", draw, { passive: true });
    window.addEventListener("resize", draw);

    let observer;
    const sections = [...box.querySelectorAll(".detail-section")];
    if (!reduced() && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) =>
          entries.forEach(({ target, isIntersecting }) => {
            if (!isIntersecting) return;
            delete target.dataset.waiting;
            observer.unobserve(target);
          }),
        { root: overlay ? box : null, rootMargin: "0px 0px -12% 0px" }
      );
      sections
        // Doğrudan açılışta ekranda görünen bölüm gizlenmez.
        .filter((section) => overlay || section.getBoundingClientRect().top >= window.innerHeight)
        .forEach((section) => {
          section.dataset.waiting = "";
          observer.observe(section);
        });
    }
    return () => {
      scroller.removeEventListener("scroll", draw);
      window.removeEventListener("resize", draw);
      observer?.disconnect();
      sections.forEach((section) => delete section.dataset.waiting);
    };
  }, [live, overlay]);

  // Kabuk kalkarsa kaydırma kilidi ve durdurulan döngü geri gelir.
  useEffect(() => {
    if (!overlay) return undefined;
    const dialog = root.current;
    return () => {
      if (dialog.isConnected) return; // geliştirme kipinin ikinci kurulumu
      transition.current?.abort(slug);
    };
  }, [overlay, slug]);

  const alt = ui.imageAlt.replace("{name}", project.name);
  const Box = overlay ? "dialog" : "div";
  const Main = overlay ? "div" : "main";

  return (
    <Box ref={root} className={overlay ? "detail detail-overlay" : "detail"} aria-labelledby={overlay ? "detail-title" : undefined}>
      <div className="detail-page">
        <header className="detail-top">
          <div className="wrap">
            <a className="detail-back" href={back} onClick={onBack}>
              {BACK}
              {ui.projectsLink}
            </a>
            <p aria-hidden="true">{project.name}</p>
          </div>
        </header>
        <Main>
          <div className="detail-head">
            <div className="wrap">
              <div>
                <h1 id="detail-title">{project.name}</h1>
                <p className="detail-meta">
                  {project.company}, {project.period}
                </p>
                <p className="detail-summary">{detail.summary}</p>
              </div>
              <div>
                <div ref={art} className="detail-art">
                  {/* Üstte açılan detay, kartla aynı sürümü seçer (uçan görsel aynı kaynakta kalır, yeniden inmez). */}
                  {!drawn && (
                    <img
                      sizes={overlay ? project.cardSizes : project.sizes}
                      srcSet={project.srcSet}
                      src={project.image}
                      alt={alt}
                      width={project.width}
                      height={project.height}
                      decoding="sync"
                      {...(overlay ? {} : { fetchpriority: "high" })}
                    />
                  )}
                  {drawn && !overlay && <ProjectArt scene={project.scene} ui={ui} />}
                </div>
                {!drawn && live && (
                  <button type="button" className="btn soft detail-enlarge" onClick={() => zoom.current.showModal()}>
                    {ui.enlargeImage}
                  </button>
                )}
              </div>
            </div>
          </div>
          <section className="detail-section">
            <div className="wrap">
              <h2>{detail.route.title}</h2>
              <div className="route">
                <div className="belt">
                  <i />
                </div>
                <div className="cargo">
                  <svg viewBox="0 0 46 46" aria-hidden="true" dangerouslySetInnerHTML={{ __html: CARGO[detail.route.cargo] }} />
                </div>
                <ol>
                  {detail.route.stops.map((stop) => (
                    <li key={stop.name}>
                      <b>{stop.name}</b>
                      <p>{stop.text}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>
          <section className="detail-section">
            <div className="wrap">
              <h2>{ui.partsTitle}</h2>
              <p>{detail.partsNote}</p>
              <Versions versions={detail.versions} storage={detail.storage} live={live} label={ui.version} />
            </div>
          </section>
          <section className="detail-section">
            <div className="wrap">
              <h2>{ui.myShare}</h2>
              <p>{detail.share}</p>
              <ul className="detail-tags" aria-label={ui.technologiesUsed}>
                {tags.map((tag) => (
                  <Part key={tag.name} {...tag} />
                ))}
              </ul>
              <a className="btn detail-done" href={back} onClick={onBack}>
                {ui.backToProjects}
              </a>
            </div>
          </section>
        </Main>
      </div>
      {!drawn && live && (
        <ZoomDialog ref={zoom} ui={ui}>
          <img src={project.image} alt={alt} loading="lazy" />
        </ZoomDialog>
      )}
    </Box>
  );
}
