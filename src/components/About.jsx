import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createScope, onceInView } from "../motion/dom";
import { addContinuous, continuousClock, onFrame } from "../motion/loop";
import { useMotionAllowed } from "../motion/useMotion";
import Highlighted from "./Highlighted";
import Scene from "./Scene";
import useMounted from "./useMounted";

const TOUR_STEP_MS = 1700;
const MORPH_MS = 900; // sahnenin biçim değiştirme süresi (.8 sn) ve çizgilerinki (.9 sn)

// Hakkımda: iki paragraf, dört çalışma alanı ve sahne. JS kapalıyken alanlar liste olarak durur
// (çalışmayan düğme gösterilmez); açıkken her alan düğmedir ve sahne o biçimi alır.
export default function About({ section, about }) {
  const mounted = useMounted();
  const motion = useMotionAllowed();
  const [mode, setMode] = useState(0);
  const scene = useRef(null);
  const touched = useRef(false); // ziyaretçi seçince kendiliğinden tur durur
  const shown = useRef(0);

  const select = (i) => {
    touched.current = true;
    setMode(i);
  };

  // Ekrana girince dört biçim sırayla bir tur döner.
  useEffect(() => {
    if (!motion) return undefined;
    const scope = createScope();
    onceInView(scope, [scene.current], 25, async (_, passed) => {
      if (passed) return;
      for (let i = 1; i <= about.areas.length; i += 1) {
        await scope.wait(TOUR_STEP_MS);
        if (touched.current) return;
        setMode(i % about.areas.length);
      }
    });
    return scope.end;
  }, [motion, about]);

  // Geçiş yalnız biçim değişirken açıktır: pencere boyu değişince parçalar süzülmez, yerinde ölçeklenir.
  useLayoutEffect(() => {
    if (shown.current === mode) return undefined;
    shown.current = mode;
    const node = scene.current;
    node.dataset.moving = "";
    const timer = window.setTimeout(() => delete node.dataset.moving, MORPH_MS);
    return () => window.clearTimeout(timer);
  }, [mode]);

  // Entegrasyon biçiminde dört sisteme giden noktalar; hareket açıkken ve ekrandayken akar.
  useEffect(() => {
    if (mode !== 3 || !motion) return undefined;
    const node = scene.current;
    const circles = node.querySelectorAll(".cizgi circle");
    const lines = [...node.querySelectorAll(".cizgi path")].map((path, i) => ({ path, length: path.getTotalLength(), circle: circles[i] }));
    let clock = 0;
    const advance = continuousClock();
    const stop = onFrame((now, dt) => {
      const r = node.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight) return;
      const step = advance(dt);
      if (!step) return;
      clock += step;
      lines.forEach(({ path, length, circle }, i) => {
        const u = (clock * 0.42 + i * 0.25) % 1;
        const point = path.getPointAtLength(length * (i < 2 ? u : 1 - u));
        circle.setAttribute("cx", point.x);
        circle.setAttribute("cy", point.y);
      });
    });
    const removeArea = addContinuous(node);
    return () => {
      stop();
      removeArea();
    };
  }, [mode, motion]);

  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className="wrap">
        <div className="about-top">
          <h2 id="about-title" tabIndex={-1}>
            <span>{section.heading}</span>
          </h2>
          <div>
            {about.paragraphs.map((paragraf, i) => (
              <p key={paragraf} className={i === 0 ? "about-lead" : "about-more"}>
                <Highlighted text={paragraf} highlights={about.highlights} />
              </p>
            ))}
          </div>
        </div>
        <div className="layers">
          {mounted ? (
            <div className="areas">
              {about.areas.map((alan, i) => (
                <button
                  key={alan.name}
                  type="button"
                  className="area"
                  aria-pressed={mode === i}
                  onClick={() => select(i)}
                  onFocus={(e) => e.target.matches(":focus-visible") && select(i)}
                  onPointerMove={(e) => e.pointerType === "mouse" && (e.movementX || e.movementY) && mode !== i && select(i)}
                >
                  <b>{alan.name}</b> <span>{alan.text}</span>
                </button>
              ))}
            </div>
          ) : (
            <dl className="areas">
              {about.areas.map((alan, i) => (
                <div key={alan.name} data-active={i === 0 || undefined}>
                  <dt>{alan.name}</dt>
                  <dd>{alan.text}</dd>
                </div>
              ))}
            </dl>
          )}
          <Scene ref={scene} scene={about.scene} mode={mode} />
        </div>
      </div>
    </section>
  );
}
