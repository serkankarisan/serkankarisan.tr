// Sürüm geçmişi: çizgi kaydırdıkça iner, ucu ekranın %74'ündedir; satıra gelince noktası
// açılır ve satır kayarak gelir. Açılan satır geri kaydırınca kapanmaz.
import { clamp } from "./dom";
import { onFrame } from "./loop";

const TIP = 0.74;
const OPEN_ALL = 100000; // hareketsiz halde kırpma dikdörtgeninin boyu (Experience.jsx)

// Çizginin ucu (ekran koordinatı): imleç onunla iner.
export const tip = { on: false, x: 0, y: 0 };
// Sunumda ucu kaydırma değil durak sürer (çizginin kendi koordinatı).
export const lead = { y: null };

export function startHistory(scope, late) {
  const git = document.querySelector(".git");
  const svg = git.querySelector(":scope > svg");
  const rows = [...git.querySelectorAll(".history > li")];
  // Metin çoktan göründüyse ekrandaki satır yeniden gizlenmez.
  if (late) rows.forEach((row) => row.getBoundingClientRect().top < window.innerHeight && row.classList.add("on"));
  git.dataset.live = "";

  let drawn = null; // yolların son hali: satır yerleri değişince (boyut, yazı tipi) yeniden hesaplanır
  let at = null;
  let reached = -20; // çizginin indiği en alt nokta
  let ys = [];
  let length = 0;
  let px = 0;
  let early = late;
  const stop = onFrame(() => {
    const dots = svg.querySelectorAll("circle");
    if (dots.length === 0) return; // yollar henüz çizilmedi
    const main = svg.querySelector(".git-main");
    const paths = main.getAttribute("d") + svg.querySelector(".git-side").getAttribute("d");
    const rect = svg.getBoundingClientRect();
    if (paths !== drawn) {
      drawn = paths;
      at = null;
      ys = [...dots].map((dot) => dot.cy.baseVal.value);
      length = main.getAttribute("d") ? main.getTotalLength() : 0;
      px = dots[0].cx.baseVal.value;
      reached = Math.max(-20, ...ys.filter((_, i) => rows[i].classList.contains("on")));
      if (early) reached = Math.max(reached, window.innerHeight - rect.top);
      early = false;
      dots.forEach((dot, i) => dot.classList.toggle("on", rows[i].classList.contains("on")));
      svg.querySelector("clipPath rect").setAttribute("height", Math.max(0, reached + 20));
    }
    const end = ys[ys.length - 1];
    const y = clamp(lead.y ?? window.innerHeight * TIP - rect.top, -20, end + 40);
    if (y !== at) {
      at = y; // yalnız kaydırınca hesaplanır
      reached = Math.max(reached, y);
      svg.querySelector("clipPath rect").setAttribute("height", Math.max(0, reached + 20));
      rows.forEach((row, i) => {
        if (reached < ys[i] - 8 || row.classList.contains("on")) return;
        row.classList.add("on");
        dots[i].classList.add("on");
      });
      if (length) {
        let low = 0;
        let high = length;
        for (let i = 0; i < 12; i += 1) {
          const middle = (low + high) / 2;
          if (main.getPointAtLength(middle).y < y) low = middle;
          else high = middle;
        }
        px = main.getPointAtLength(low).x;
      }
    }
    tip.on = true;
    tip.x = rect.left + px;
    tip.y = rect.top + clamp(y, ys[0], end);
  });

  scope.defer(() => {
    stop();
    tip.on = false;
    delete git.dataset.live;
    rows.forEach((row) => row.classList.remove("on"));
    svg.querySelectorAll("circle").forEach((dot) => dot.classList.remove("on"));
    svg.querySelector("clipPath rect")?.setAttribute("height", OPEN_ALL);
  });
}
