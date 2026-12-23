// Hareketin kurulumu. Hareket azaltmada ve JS kapalıyken hiçbiri çalışmaz; kurulum hata
// verirse gizleme kalkar ve sayfa hareketsiz tam haliyle durur.
import { useEffect, useState } from "react";
import { typeCode } from "./contact";
import { startCursor } from "./cursor";
import { callHeading, createScope, onceInView, REDUCED_QUERY, writeLines } from "./dom";
import { canOpen, startHero, startOpening } from "./hero";
import { startHistory } from "./history";
import { startScenes } from "./projects";
import { groupBuilder, partsOf, seat, startPuff } from "./tech";

const PARTS_LIMIT_MS = 1200; // sahne başlamasa da proje teknolojileri gelir
const CODE_LIMIT_MS = 2500; // iletişim başlığı kod bloğunu en çok bu kadar bekler

// İlk boyamadan önce çalışır (root.jsx <head>): hareket açıksa metin gizlenir; uygulama gelmezse 4 sn'de,
// ziyaretçi ondan önce dokunursa hemen kalkar. `data-motion`: wait (ilk boyama) · on (kurulu) ·
// idle (kurulum bırakıldı) · yok (süre doldu ya da dokunuldu).
export const MOTION_GATE = `(function(){var d=document.documentElement;if(!window.IntersectionObserver||!Element.prototype.animate||matchMedia("${REDUCED_QUERY}").matches)return;d.setAttribute("data-motion","wait");function ac(){if(d.getAttribute("data-motion")==="wait")d.removeAttribute("data-motion")}setTimeout(ac,4000);["wheel","touchstart","pointerdown","keydown"].forEach(function(t){addEventListener(t,ac,{capture:true,passive:true})})})()`;

// Hareket kurulabilir mi (sunucuda ve ilk çizimde hayır); sistem ayarı değişince güncellenir.
export function useMotionAllowed() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_QUERY);
    const update = () => setAllowed(!query.matches && "IntersectionObserver" in window && "animate" in Element.prototype);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return allowed;
}

export function useMotion(code) {
  const allowed = useMotionAllowed();
  useEffect(() => {
    if (!allowed) return undefined;
    const root = document.documentElement;
    const late = !root.hasAttribute("data-motion"); // metin çoktan göründü: ekrandakine dokunulmaz
    const scope = createScope();
    const release = () => {
      scope.end();
      root.setAttribute("data-motion", "idle");
    };
    try {
      // Sayfa ekrana girince bir kez: öğe gizlenir, girince oynar; yukarıda kalmışsa hareketsiz görünür.
      // `pendingOf`: gizlenecek öğe ya da öğeler. Dönen değer gerçekten kurulan öğelerdir.
      const arm = (selector, margin, play, pendingOf = (el) => el) => {
        const elements = [...document.querySelectorAll(selector)].filter(
          (el) => !late || el.getBoundingClientRect().top >= window.innerHeight
        );
        const mark = (el, pending) => [pendingOf(el)].flat().forEach((node) => node.classList.toggle("pending", pending));
        elements.forEach((el) => mark(el, true));
        scope.defer(() => elements.forEach((el) => mark(el, false)));
        onceInView(scope, elements, margin, (el, passed) => {
          const show = () => mark(el, false);
          if (passed) return show();
          Promise.resolve()
            .then(() => play(el))
            .catch((error) => {
              show();
              console.error(error);
            });
        });
        return elements;
      };
      const written = (selector, ms) =>
        arm(selector, 12, (el) => {
          el.classList.remove("pending");
          writeLines(el, ms);
        });
      startHero(scope);
      if (!late && canOpen()) startOpening(scope, code);
      written(".about-lead, .about-more", 110);
      written(".project h3", 260);
      // İletişim: önce kod bloğu yazılır, başlık çağrısı onu bekler (blok görünmüyorsa beklemez).
      let codeDone;
      const codeTyped = new Promise((resolve) => (codeDone = resolve));
      const blocks = arm(".code-message", 18, (block) => {
        block.classList.remove("pending");
        typeCode(scope, block, codeDone);
      });
      arm(
        "main h2",
        14,
        async (h2) => {
          const waits = blocks.some((block) => block.offsetParent && h2.closest(".contact"));
          if (waits) await Promise.race([codeTyped, scope.wait(CODE_LIMIT_MS)]);
          await callHeading(scope, h2);
        },
        (h2) => h2.firstElementChild
      );
      const build = groupBuilder(scope);
      arm(".tech-groups > div", 14, build, partsOf);
      const sceneStarted = startScenes(scope, late);
      arm(
        ".project .parts",
        6,
        async (list) => {
          await Promise.race([sceneStarted(list.closest(".project")), scope.wait(PARTS_LIMIT_MS)]);
          partsOf(list).forEach((part, i) => seat(scope, part, i));
        },
        partsOf
      );
      startPuff(scope);
      startHistory(scope, late);
      startCursor(scope);
      root.setAttribute("data-motion", "on");
    } catch (error) {
      release();
      console.error(error);
    }
    return release;
  }, [allowed, code]);
}
