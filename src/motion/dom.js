// Hareketin ortak yardımcıları: temizlenebilir kapsam, ekrana girince bir kez oynatma, satır yazımı,
// bölüm çağrısı.
export const EASE = "cubic-bezier(.22,1,.36,1)";
export const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const reduced = () => window.matchMedia(REDUCED_QUERY).matches;

// Bir kez oynayan parça hareketi: gecikme süresince ilk karede bekler. Varsayılan eğri `--ease`.
export const animate = (element, frames, options) => element.animate(frames, { fill: "backwards", easing: EASE, ...options });

// Kod çağrısında Türkçe harf kullanılmaz.
export const ascii = (s) => s.replace(/[çğıöşüİ]/g, (c) => "cgiosuI"["çğıöşüİ".indexOf(c)]);

// Bir kurulumun zamanlayıcı, dinleyici ve gözlemcileri; `end()` hepsini bırakır.
export function createScope() {
  const timers = new Set();
  const cleanups = [];
  const scope = {
    later(ms, fn) {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    },
    wait: (ms) => new Promise((resolve) => scope.later(ms, resolve)),
    listen(target, type, fn, options) {
      target.addEventListener(type, fn, options);
      cleanups.push(() => target.removeEventListener(type, fn, options));
    },
    defer: (fn) => cleanups.push(fn),
    end() {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      cleanups.splice(0).reverse().forEach((fn) => fn());
    },
  };
  return scope;
}

// Sunum oynarken ekrana girmek hareketi başlatmaz (`gate.held`): sunum durağa varınca `waiting`'den kendisi
// çağırır; durunca `again` ile ekrandakiler oynar.
export const gate = { held: false };
export const waiting = new Map(); // henüz oynamamış öğe → { run(passed), again(), drop() }

// Öğe ekranın alt kenarından `margin`% içeri girince bir kez çağrılır. `passed`: öğe yukarıda kalmış.
// Üst pay çok büyüktür: hızlı kaydırmada atlanan öğe de "girdi" sayılır, gizli kalmaz.
export function onceInView(scope, elements, margin, fn) {
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ target, isIntersecting, boundingClientRect }) => {
        if (isIntersecting && !gate.held) waiting.get(target)?.run(boundingClientRect.bottom < 0);
      }),
    { rootMargin: `100000px 0px -${margin}% 0px` }
  );
  elements.forEach((element) => {
    const drop = () => {
      observer.unobserve(element);
      waiting.delete(element);
    };
    waiting.set(element, {
      drop,
      run(passed) {
        drop();
        fn(element, passed);
      },
      again() {
        observer.unobserve(element);
        observer.observe(element);
      },
    });
    observer.observe(element);
  });
  scope.defer(() => {
    observer.disconnect();
    elements.forEach((element) => waiting.delete(element));
  });
}

// Sunumda imlecin o an gösterdiği söz ya da parça: `{ el, t0 }`.
export const pointed = { now: null };

// İmleç yazılan yerin ucunda durur: `caret.now = { el, t0, ms }`.
export const caret = { now: null };

// Tek satır soldan sağa yazılır.
export function typeLine(scope, el, ms, delay = 0) {
  el.animate([{ clipPath: "inset(-10% 100% -25% 0)" }, { clipPath: "inset(-10% -3% -25% 0)" }], {
    duration: ms,
    delay,
    fill: "backwards",
    easing: "linear",
  });
  const line = { el, t0: performance.now() + delay, ms };
  if (delay) scope.later(delay, () => (caret.now = line));
  else caret.now = line;
  return line;
}

// Çok satırlı metin: satırlar sırayla soldan sağa açılır. Maske satırdan biraz taşar (ş, g kuyrukları).
export function writeLines(el, ms = 110) {
  const lineHeight = parseFloat(window.getComputedStyle(el).lineHeight);
  const count = Math.max(1, Math.round(el.clientHeight / lineHeight));
  const each = (fn) => Array.from({ length: count }, (_, i) => fn(i)).join(",");
  const style = el.style;
  style.maskImage = each(() => "linear-gradient(#000 0 0)");
  style.maskRepeat = "no-repeat";
  style.maskPosition = each((i) => `0 ${(i * lineHeight - lineHeight * 0.12).toFixed(1)}px`);
  style.maskClip = "no-clip";
  const size = (done) => each((i) => `${i < done ? 102 : 0}% ${(lineHeight * 1.26).toFixed(1)}px`);
  const animation = el.animate(
    Array.from({ length: count + 1 }, (_, j) => ({ maskSize: size(j) })),
    { duration: Math.max(420, count * ms), fill: "both" }
  );
  const clear = () => {
    style.maskImage = style.maskRepeat = style.maskPosition = style.maskClip = "";
    animation.cancel();
  };
  animation.finished.then(clear, clear);
}

// Bölüm başlığı: `ben.Hakkimda();` yazılır, başlığa dönüşür. Kod ekran okuyucuya kapalıdır.
export async function callHeading(scope, heading) {
  const text = heading.querySelector(":scope > span");
  const code = document.createElement("div");
  code.className = "call";
  code.setAttribute("aria-hidden", "true");
  const name = document.createElement("b");
  name.textContent = ascii(text.textContent);
  code.append("ben.", name, "();");
  heading.append(code);
  scope.defer(() => code.remove());
  try {
    const typing = code.textContent.length * 20;
    typeLine(scope, code, typing);
    await scope.wait(typing + 170);
    code.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
    text.classList.remove("pending");
    const mine = typeLine(scope, text, 420);
    await scope.wait(560);
    if (caret.now === mine) caret.now = null;
  } finally {
    code.remove(); // hata olsa da kod başlığın üstünde kalmaz
  }
}
