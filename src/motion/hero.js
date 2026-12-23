// Giriş: açılış, portre merceği ve kütlenin yavaş biçim değişimi.
import { blobPath } from "../components/blob";
import { caret, clamp, createScope, EASE, lerp } from "./dom";
import { addContinuous, continuousClock, onFrame } from "./loop";

const OPENING_LIMIT_MS = 6500; // en geç bu sürede biter
// Portrenin arkasındaki süs kodu; karakterlerin parlaklığı fotoğraftan gelir.
const SOURCE =
  "public record Stok(string Barkod, string Raf, int Adet); var satir = await depo.OkutAsync(barkod); if (satir is null) return Results.NotFound(); satir.Adet += miktar; await db.SaveChangesAsync(); foreach (var siparis in kanal.Yeni()) await erp.AktarAsync(siparis); ";

let played = false; // açılış sayfa yüklemesinde bir kez oynar

export const canOpen = () => !played && window.scrollY <= 200 && window.location.hash.length <= 1;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Açılışta yazılan sekiz satır; kişiye özgü değerler content/'ten (`hero.code`).
function codeBlock(values) {
  const node = document.createElement("div");
  node.className = "hero-code";
  node.setAttribute("aria-hidden", "true");
  const value = (key, quote = '"') => `<b data-from="${key}">${quote}${esc(values[key])}${quote}</b>`;
  node.innerHTML = [
    "<em>var</em> ben = <em>new</em> Gelistirici",
    "{",
    `    Ad = ${value("name")},`,
    `    Rol = ${value("role")},`,
    `    Baslangic = ${value("start", "")}`,
    "};",
    "",
    `ben.${value("call", "")}();`,
  ]
    .map((line) => `<div class="pending">${line || " "}</div>`)
    .join("");
  return node;
}

// Sözcüğün sayfadaki yeri; bulunamazsa öğenin kendisi.
function wordRect(element, word) {
  const node = element.firstChild;
  const at = node?.textContent.indexOf(word) ?? -1;
  if (at < 0) return element.getBoundingClientRect();
  const range = document.createRange();
  range.setStart(node, at);
  range.setEnd(node, at + word.length);
  return range.getBoundingClientRect();
}

// Açılış: kod yazılır, değerler sayfadaki yerlerine uçar, portre yukarıdan aşağı açılır, düğmeler gelir.
// Dönen işlevden önce bütün gizlemeler eşzamanlı kurulur (ilk boyama öncesi).
export function startOpening(parent, values) {
  const hero = document.getElementById("hero");
  const copy = hero.querySelector(".hero-copy");
  const portrait = hero.querySelector(".portrait");
  const photo = portrait.querySelector("img");
  const actions = copy.querySelector(".actions");
  const parts = [...copy.querySelectorAll("[data-value]"), actions];
  const scope = createScope();
  const code = codeBlock(values);
  const flying = [];
  let stopSweep = () => {};
  let over = false;

  const finish = () => {
    // bitti, atlandı ya da takıldı: sayfa her durumda tam haline gelir
    if (over) return;
    over = true;
    scope.end();
    stopSweep();
    code.remove();
    flying.forEach((node) => node.remove());
    parts.forEach((part) => {
      part.classList.remove("pending");
      part.getAnimations().forEach((animation) => animation.cancel());
    });
    photo.style.setProperty("--sil", "116%");
    portrait.classList.add("ready");
    caret.now = null;
  };
  parent.defer(finish);

  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) => scope.listen(window, type, finish, { passive: true }));
  scope.listen(window, "scroll", () => window.scrollY > 200 && finish(), { passive: true });
  const width = window.innerWidth; // telefonda adres çubuğu yalnız boyu değiştirir
  scope.listen(window, "resize", () => window.innerWidth !== width && finish()); // uçuş hedefleri eskir
  scope.later(OPENING_LIMIT_MS, finish);

  parts.forEach((part) => part.classList.add("pending"));
  photo.style.setProperty("--sil", "0%");
  portrait.classList.remove("ready");
  copy.append(code);

  const run = async () => {
    await Promise.race([document.fonts.ready, scope.wait(700)]);
    if (over) return;
    played = true;
    let at = 60;
    for (const line of code.children) {
      const ms = Math.max(30, line.textContent.trim().length * 11);
      line.classList.remove("pending");
      line.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: ms, delay: at, fill: "backwards", easing: "linear" });
      scope.later(at, () => (caret.now = { el: line, t0: performance.now(), ms }));
      at += ms;
    }
    await scope.wait(at + 220);
    if (over) return;

    // Çalıştır: portre koddan fotoğrafa döner, değerler sayfadaki yerlerine uçar
    const t0 = performance.now();
    stopSweep = onFrame((now) => {
      const k = clamp((now - t0) / 1400);
      photo.style.setProperty("--sil", `${((1 - (1 - k) ** 2) * 116).toFixed(1)}%`);
      if (k < 1) return;
      stopSweep();
      portrait.classList.add("ready");
    });
    const ORDER = { start: 0, role: 90, name: 180, call: 380 }; // aşağı inenler önce: yolları kesişmez
    for (const value of code.querySelectorAll("b[data-from]")) {
      const key = value.dataset.from;
      const target = copy.querySelector(`[data-value="${key}"]`);
      if (!target.offsetParent) continue; // telefonda gizli satır
      const late = ORDER[key];
      const text = values[key];
      const from = value.getBoundingClientRect();
      const to = wordRect(target, text);
      const size = parseFloat(window.getComputedStyle(value).fontSize);
      const scale = parseFloat(window.getComputedStyle(target).fontSize) / size;
      const node = document.createElement("div");
      node.className = "flying";
      node.setAttribute("aria-hidden", "true");
      node.textContent = text;
      node.style.fontSize = `${size}px`;
      document.body.append(node);
      flying.push(node);
      value.style.opacity = 0;
      node.animate(
        [
          { transform: `translate(${from.left}px,${from.top}px)`, opacity: 1 },
          { opacity: 0.9, offset: 0.45 },
          { opacity: 0, offset: 0.72 },
          { transform: `translate(${to.left}px,${to.top}px) scale(${Math.min(scale, 6)})`, opacity: 0 },
        ],
        { duration: 760, delay: late, easing: "cubic-bezier(.6,0,.2,1)", fill: "both" }
      );
      scope.later(500 + late, () => {
        target.classList.remove("pending");
        target.animate(
          [
            { opacity: 0, clipPath: "inset(-10% 100% -20% 0)" },
            { opacity: 1, clipPath: "inset(-10% -5% -20% 0)" },
          ],
          { duration: 600, easing: EASE }
        );
      });
    }
    code.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: "forwards" });
    scope.later(700, () => (caret.now = null));
    scope.later(1050, () => {
      actions.classList.remove("pending");
      actions.animate(
        [
          { opacity: 0, transform: "translateY(16px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 560, easing: EASE }
      );
    });
    scope.later(1700, finish);
  };
  run().catch((error) => {
    finish();
    console.error(error);
  });
}

// Portrenin karakter haritasını koddan çizer (`content/portrait.json`, `npm run portrait-map`).
// Harfler fotoğrafın sınırında kesilir; yoksa açılışta ve mercekte kenardan taşar.
function drawCode(canvas, portrait, photo, { cols, rows, map }) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = portrait.clientWidth;
  const height = portrait.clientHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const g = canvas.getContext("2d");
  const cw = width / cols;
  const ch = height / rows;
  let n = 0;
  g.scale(dpr, dpr);
  g.font = `${(cw / 0.6).toFixed(2)}px "Geist Mono", monospace`;
  g.textBaseline = "top";
  map.forEach((line, y) => {
    for (let x = 0; x < cols; x += 1) {
      if (line[x] === " ") continue;
      const k = parseInt(line[x], 16) / 15;
      g.fillStyle = `rgba(${Math.round(lerp(120, 236, k))},${Math.round(lerp(228, 255, k))},${Math.round(lerp(222, 250, k))},${(0.16 + k * 0.84).toFixed(2)})`;
      g.fillText(SOURCE[n++ % SOURCE.length], x * cw, y * ch);
    }
  });
  g.globalCompositeOperation = "destination-in";
  g.drawImage(photo, 0, 0, width, height);
}

// Portre (mercek ve koddan çizim) ve giriş kütlesi; ikisi de yalnız giriş ekrandayken çalışır.
export function startHero(scope) {
  const hero = document.getElementById("hero");
  const portrait = hero.querySelector(".portrait");
  const photo = portrait.querySelector("img");
  const blobs = { wide: hero.querySelector(".blob-wide"), narrow: hero.querySelector(".blob-narrow") };
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  portrait.prepend(canvas);
  portrait.classList.add("live", "ready");

  // Harita ilk boyamadan sonra, tarayıcı boşken iner.
  let gone = false;
  const load = async () => {
    const [{ default: map }] = await Promise.all([import("../../content/portrait.json"), document.fonts.load('12px "Geist Mono"'), photo.decode()]);
    if (gone) return;
    drawCode(canvas, portrait, photo, map);
    let width = window.innerWidth; // telefonda adres çubuğu oynayınca yeniden çizilmez
    scope.listen(window, "resize", () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      drawCode(canvas, portrait, photo, map);
    });
  };
  const idle = window.requestIdleCallback ?? ((fn) => window.setTimeout(fn, 200));
  const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
  const handle = idle(() => load().catch(console.error));

  const pointer = { x: 0, y: 0, on: false };
  scope.listen(
    window,
    "pointermove",
    (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY, on: e.pointerType === "mouse" }),
    { passive: true }
  );

  const lens = { x: 0, y: 0, r: 0, css: "" };
  let clock = 0; // durdurulunca kütle olduğu biçimde kalır, sürünce oradan devam eder
  const advance = continuousClock();
  const stop = onFrame((now, dt) => {
    if (window.scrollY >= window.innerHeight) return;
    const step = advance(dt);
    if (step) {
      clock += step;
      const narrow = window.innerWidth < 900;
      blobs[narrow ? "narrow" : "wide"].setAttribute("d", blobPath(clock, narrow));
    }
    const r = portrait.getBoundingClientRect();
    const inside = pointer.on && pointer.x > r.left && pointer.x < r.right && pointer.y > r.top && pointer.y < r.bottom;
    lens.x = lerp(lens.x, pointer.x - r.left, 0.16);
    lens.y = lerp(lens.y, pointer.y - r.top, 0.16);
    lens.r = lerp(lens.r, inside ? r.width * 0.27 : 0, 0.09);
    const radius = lens.r < 2 ? 0 : lens.r;
    const x = `${lens.x.toFixed(1)}px`;
    const y = `${lens.y.toFixed(1)}px`;
    const css = radius ? `${x} ${y} ${radius.toFixed(1)}` : "0";
    if (css === lens.css) return;
    lens.css = css;
    photo.style.setProperty("--mx", x);
    photo.style.setProperty("--my", y);
    photo.style.setProperty("--mr", `${radius.toFixed(1)}px`);
    portrait.style.setProperty("--cx", x);
    portrait.style.setProperty("--cy", y);
    portrait.style.setProperty("--cr", `${radius.toFixed(1)}px`);
  });
  const removeArea = addContinuous(hero);

  scope.defer(() => {
    gone = true;
    cancelIdle(handle);
    stop();
    removeArea();
    canvas.remove();
    portrait.classList.remove("live", "ready");
    portrait.removeAttribute("style");
    ["--sil", "--mx", "--my", "--mr"].forEach((name) => photo.style.removeProperty(name));
    blobs.wide.setAttribute("d", blobPath(0, false));
    blobs.narrow.setAttribute("d", blobPath(0, true));
  });
}
