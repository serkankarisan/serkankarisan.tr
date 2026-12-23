// Sayfanın tek çizim döngüsü ve sürekli hareketlerin ortak durumu.
// Döngü yalnız iş varken ve sekme görünürken döner; hareket azaltmada hiç iş eklenmez.
const tasks = new Set();
let frame = 0;
let previous = 0;

function tick(now) {
  frame = window.requestAnimationFrame(tick);
  // Karenin zamanı, döngünün başladığı andan önce olabilir: süre eksiye düşmez.
  const dt = Math.max(0, Math.min(0.05, (now - previous) / 1000));
  previous = now;
  for (const task of [...tasks]) {
    try {
      task(now, dt);
    } catch (error) {
      tasks.delete(task); // bozulan iş döngüden çıkar, diğerleri sürer
      console.error(error);
    }
  }
}

// Detay ana sayfayı örterken arkada çizilmez; işler yerinde kalır, dönünce sürer.
let suspended = false;

export function suspendLoop(value) {
  suspended = value;
  sync();
}

function sync() {
  const run = tasks.size > 0 && !document.hidden && !suspended;
  if (run && !frame) {
    previous = performance.now();
    frame = window.requestAnimationFrame(tick);
  } else if (!run && frame) {
    window.cancelAnimationFrame(frame);
    frame = 0;
  }
}

// `task(now, dt)` her karede çağrılır: `now` ms (performance.now), `dt` saniye. Dönen işlev işi çıkarır.
export function onFrame(task) {
  if (tasks.size === 0) document.addEventListener("visibilitychange", sync);
  tasks.add(task);
  sync();
  return () => {
    tasks.delete(task);
    if (tasks.size === 0) document.removeEventListener("visibilitychange", sync);
    sync();
  };
}

// 5 sn'yi aşan sürekli hareketler (WCAG 2.2.2): her biri alanını buraya yazar, durdurma düğmesi buradan okur.
// Seçim sayfa yenilenene kadar sürer.
const areas = new Set();
const watchers = new Set();
let paused = false;

export const isPaused = () => paused;

export function setPaused(value) {
  paused = value;
  document.documentElement.toggleAttribute("data-paused", value); // CSS animasyonları
}

// Sürekli hareketin saati: her karede ilerlenecek süreyi (sn) verir, durdurulmuşken 0.
// Telefonda (< 900 px) düğme yoktur: hareket 5 sn dolmadan yavaşlayıp kendiliğinden durur.
const NARROW_LIMIT_S = 4.6;
const SLOWDOWN_S = 1.4;

export function continuousClock() {
  let played = 0;
  return (dt) => {
    if (paused) return 0;
    if (window.innerWidth >= 900) return dt;
    played += dt;
    return dt * Math.max(0, Math.min(1, (NARROW_LIMIT_S - played) / SLOWDOWN_S));
  };
}

export function addContinuous(element) {
  areas.add(element);
  watchers.forEach((watch) => watch(areas));
  return () => {
    areas.delete(element);
    watchers.forEach((watch) => watch(areas));
  };
}

export function watchContinuous(watch) {
  watchers.add(watch);
  watch(areas);
  return () => watchers.delete(watch);
}
