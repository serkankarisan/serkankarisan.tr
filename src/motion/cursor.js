// İmleç: sayfayı çalıştıran gösterge. Yazarken harfin ucunda, bölümde o an çalışan yerin
// yanında durur; form yazılırken gizlenir.
import { $, caret, clamp, lerp, pointed } from "./dom";
import { tip } from "./history";
import { onFrame } from "./loop";
import { building } from "./tech";

const rectOf = (element) => element.getBoundingClientRect();

// Ekranın `line` yüksekliğine en yakın öğenin dikdörtgeni (yoksa undefined).
function nearest(selector, line) {
  return [...document.querySelectorAll(selector)]
    .map((element) => ({ element, rect: rectOf(element) }))
    .sort((a, b) => Math.abs(a.rect.top + a.rect.height / 2 - line) - Math.abs(b.rect.top + b.rect.height / 2 - line))[0];
}

const dot = (x, y, size = 12) => ({ x, y, w: size, h: size });
const afterHeading = (id) => {
  const r = rectOf($(`#${id}-title`));
  return { x: r.right + 16, y: r.top + r.height / 2, w: 6, h: r.height * 0.7 };
};

const STOPS = {
  contact() {
    const r = rectOf($(".contact-form input"));
    return { x: r.left + 15, y: r.top + r.height / 2, w: 3, h: 26 };
  },
  experiences() {
    if (!tip.on) return afterHeading("experiences");
    return { ...dot(tip.x, tip.y, 20), fast: 22 };
  },
  projects(line) {
    const { rect } = nearest(".project-meta", line);
    return dot(rect.left + 6, rect.top + rect.height / 2);
  },
  tech(line) {
    const name = building.group?.querySelector(".tech-group-name");
    const rect = name ? rectOf(name) : nearest(".tech-group-name", line).rect;
    return dot(rect.left + 6, rect.top + rect.height / 2);
  },
  about() {
    const name = $('.area[aria-pressed="true"] b');
    const r = name && rectOf(name);
    if (r && r.top < window.innerHeight * 0.95) return dot(r.left - 24, r.top + r.height / 2);
    return afterHeading("about");
  },
};

// Sunan imleç: sözün üstünde çizginin ucunda, teknoloji parçasının altında nokta.
function showing(now, { el, t0 }) {
  if (el.matches(".el")) {
    const r = rectOf(el);
    return { ...dot(r.left + r.width / 2, r.bottom + 13), fast: 12 };
  }
  const lines = [...el.getClientRects()];
  const q = clamp((now - t0) / 600);
  let left = lines.reduce((sum, r) => sum + r.width, 0) * q * q * (3 - 2 * q);
  let r = lines[0];
  for (r of lines) {
    if (left <= r.width) break;
    left -= r.width;
  }
  return { x: r.left + Math.min(left, r.width) + 4, y: r.top + r.height / 2, w: 3, h: r.height * 0.95, fast: q < 1 ? 26 : 12 };
}

function target(now) {
  const typed = caret.now;
  if (typed?.el.isConnected) {
    const r = rectOf(typed.el);
    const k = clamp((now - typed.t0) / typed.ms);
    const h = Math.min(r.height * 0.72, 90);
    return { x: r.left + r.width * k + h * 0.22, y: r.top + r.height / 2, w: Math.max(4, h * 0.09), h, fast: 70 };
  }
  if (pointed.now) return showing(now, pointed.now);
  const line = window.innerHeight * 0.55;
  for (const [id, stop] of Object.entries(STOPS)) {
    const r = document.getElementById(id)?.getBoundingClientRect();
    if (r && r.top <= line && r.bottom > line) return stop(line);
  }
  const r = rectOf($('[data-value="name"]'));
  return { x: r.right + r.height * 0.16, y: r.top + r.height * 0.54, w: Math.max(6, r.height * 0.06), h: r.height * 0.72 };
}

export function startCursor(scope) {
  const node = document.createElement("div");
  node.id = "cursor";
  node.setAttribute("aria-hidden", "true");
  document.body.append(node);
  const at = { x: 0, y: 0, w: 6, h: 40, rest: 0, on: false, css: "" };
  const stop = onFrame((now, dt) => {
    const goal = target(now);
    const k = 1 - Math.exp(-dt * (goal.fast || 7)); // yazarken imleç harfin ucundan ayrılmaz
    if (!at.on) Object.assign(at, goal, { on: true });
    else {
      at.x = lerp(at.x, goal.x, k);
      at.y = lerp(at.y, goal.y, k);
      at.w = lerp(at.w, goal.w, k);
      at.h = lerp(at.h, goal.h, k);
    }
    const seconds = now / 1000;
    const still = Math.hypot(at.x - goal.x, at.y - goal.y) < 2;
    if (!still) at.rest = seconds;
    // İnce imleç durunca en çok 4,5 sn yanıp söner, sonra sabit kalır.
    const blinking = goal.h > goal.w * 1.6 && still && seconds - at.rest < 4.5;
    const opacity = document.activeElement?.closest?.(".contact-form") ? 0 : blinking ? 0.35 + 0.65 * (Math.sin(seconds * 5) > -0.2 ? 1 : 0) : 1;
    const css = `width:${at.w.toFixed(1)}px;height:${at.h.toFixed(1)}px;opacity:${opacity};transform:translate(${(at.x - at.w / 2).toFixed(1)}px,${(at.y - at.h / 2).toFixed(1)}px)`;
    if (css !== at.css) node.style.cssText = at.css = css;
  });
  scope.defer(() => {
    stop();
    node.remove();
  });
}
