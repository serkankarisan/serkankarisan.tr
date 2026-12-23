// Sunum ve ses. Düğmeyle başlar. Her durak ekrana tam oturur: parçaları sığmazsa bütün parçalardan
// oluşan sayfalara bölünür, o sırada diğer bölümler söner. Ziyaretçi sayfaya dokunduğu anda durur, "Devam et"
// bulunduğu yerden sürdürür.
import "../styles/tour.css";
import { $, $$, clamp, createScope, gate, lerp, pointed, reduced, waiting } from "./dom";
import { lead } from "./history";
import { onFrame } from "./loop";
import { building, partsOf, puff, seat } from "./tech";
import { audio } from "./tourStart";

const TEMPO = 0.84; // durakların süresi: küçüldükçe sunum hızlanır
const TOP = 64 + 14; // üstte menü için bırakılan yer
const BOTTOM = 80 + 14; // altta kumanda için
const POINT = ".highlight, .project .el"; // imlecin sırayla gösterdiği yerler

/* ---------- Ses: yalnız sunumda, imleç bir sözü işaretlerken tuş, teknolojiye gelince Enter sesi. Dosya yok ---------- */
let soundOn = true; // seçim sayfa yenilenene kadar sürer
const audible = () => soundOn && audio.ctx?.state === "running";

function prepareSound() {
  if (audio.out) return;
  const { ctx } = audio;
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(ctx.destination);
  Object.assign(audio, { noise, out });
}

function hit(at, freq, level, ms) {
  // kısa hışırtı
  const { ctx, out, noise } = audio;
  const source = ctx.createBufferSource();
  const band = ctx.createBiquadFilter();
  const volume = ctx.createGain();
  const t0 = ctx.currentTime + at;
  source.buffer = noise;
  band.type = "bandpass";
  band.frequency.value = freq;
  band.Q.value = 1.1;
  volume.gain.setValueAtTime(level, t0);
  volume.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  source.connect(band).connect(volume).connect(out);
  source.start(t0, Math.random() * 0.1, ms / 1000);
}

// tuşun tıkı ve dibe vuruşu
function keyHit(at) {
  const v = 0.75 + Math.random() * 0.5;
  hit(at, 1900 + Math.random() * 900, 0.3 * v, 26);
  hit(at, 260 + Math.random() * 80, 0.5 * v, 42);
}

// Enter: tuştan daha tok ve uzun, sonunda bırakma tıkı
function enterSound() {
  if (!audible()) return;
  hit(0, 1450, 0.42, 34);
  hit(0, 175, 1, 95);
  hit(0.1, 2300, 0.15, 20);
}

// gerçek yazma sıklığında, aralıkları eşit olmadan
function keySounds(letters, ms) {
  if (!audible()) return;
  const n = Math.max(1, Math.min(letters, Math.round(ms / 72)));
  for (let i = 0; i < n; i += 1) keyHit((ms * (i + Math.random() * 0.45)) / n / 1000);
}

const volume = (open) => audio.out?.gain.setTargetAtTime(open ? 0.8 : 0, audio.ctx.currentTime, 0.012); // durunca sıradaki sesler de susar

/* ---------- Kumanda ---------- */
const svg = (body, width) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const PAUSE_ICON = svg('<path d="M8.5 6.5v11M15.5 6.5v11"/>', 3.4);
const PLAY_ICON = svg('<path fill="currentColor" stroke="none" d="M8 6.200c0-1 1.100-1.600 1.900-1l8 5.800c.700.500.700 1.500 0 2l-8 5.800c-.800.600-1.900 0-1.900-1Z"/>', 0);

function createBar(ui) {
  const bar = document.createElement("div");
  bar.className = "tour-bar";
  bar.setAttribute("role", "group");
  bar.innerHTML = [
    `<button type="button" class="tour-prev">${svg('<path d="M14.5 6 8.5 12l6 6"/>', 2.4)}</button>`,
    '<button type="button" class="tour-play"></button>',
    `<button type="button" class="tour-next">${svg('<path d="m9.5 6 6 6-6 6"/>', 2.4)}</button>`,
    '<p aria-live="polite"></p>',
    `<button type="button" class="tour-sound">${svg('<path fill="currentColor" d="M4.500 9.800v4.400h3l4 3.300V6.500l-4 3.300Z"/><path class="on" d="M15 9.300a4 4 0 0 1 0 5.400M17.600 7a7.200 7.200 0 0 1 0 10"/><path class="off" d="m15.500 9.800 4.400 4.400m0-4.400-4.400 4.400"/>', 2)}</button>`,
    `<button type="button" class="tour-close">${svg('<path d="m7 7 10 10M17 7 7 17"/>', 2.4)}</button>`,
    "<i></i>",
  ].join("");
  bar.setAttribute("aria-label", ui.tour);
  const label = { prev: ui.tourPrevious, next: ui.tourNext, sound: ui.tourSound, close: ui.tourClose };
  for (const [name, text] of Object.entries(label)) $(`.tour-${name}`, bar).setAttribute("aria-label", text);
  $(".tour-sound", bar).title = ui.tourSound;
  document.body.append(bar);
  return bar;
}

function createStops(ui) {
  const heading = (id) => $(`#${id}-title > span`).textContent;
  const section = (id, els, rest) => ({ name: () => heading(id), section: id, els, ...rest });
  return [
    { name: () => ui.home, section: "hero", els: ["#hero"], whole: true, ms: 2500 },
    section("about", ["#about-title", ".about-lead", ".about-more"], { ms: 6400 }),
    {
      name: () => $('.area[aria-pressed="true"] b').textContent,
      section: "about",
      els: [".areas", ".sahne"],
      only: ".sahne",
      ms: 6800,
      // aynı kayıt dört biçimi sırayla alır
      step(k) {
        const areas = $$(".area");
        const area = areas[Math.min(areas.length - 1, Math.floor(k * areas.length))];
        if (area && area.getAttribute("aria-pressed") !== "true") area.click();
      },
    },
    section("tech", ["#tech-title", ".tech-groups > div"]),
    ...$$(".project").map((project, i) => ({
      name: () => $("h3", project).textContent,
      section: "projects",
      els: [...(i ? [] : ["#projects-title"]), `#${project.id} .shot`, `#${project.id} .shot + div > :not(.detail-link)`],
    })),
    section("experiences", ["#experiences-title", ".history > li"]),
    section("contact", [".code-message", "#contact-title", ".contact-links", ".contact-form"]),
  ]
    .map((stop) => ({ ...stop, els: stop.els.flatMap((selector) => $$(selector)) }))
    .filter((stop) => stop.els.some((el) => el.offsetParent));
}

const holds = (els, el) => els.some((e) => e === el || e.contains(el) || el.contains(e));
const seen = (el) => {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight;
};
// Başlangıç ve bitiş hızı belli, ivmesi yumuşak yol
const path = (e, a, b, va, vb) => {
  const D = b - a;
  return a + va * e + e ** 3 * (10 * D - 6 * va - 4 * vb + e * (-15 * D + 8 * va + 7 * vb + e * (6 * D - 3 * va - 3 * vb)));
};

function createTour(ui, onClose) {
  const root = document.documentElement;
  const main = $("main");
  const reduce = reduced();
  const scope = createScope();
  const stops = createStops(ui);
  const parts = stops.flatMap((stop) => stop.els);
  const git = $(".git > svg");
  const bar = createBar(ui);
  const playButton = $(".tour-play", bar);
  const soundButton = $(".tour-sound", bar);
  const title = $("p", bar);
  const progress = $("i", bar);
  const hidden = new Set(); // yeniden oturacak teknoloji parçaları
  let stopFrame = null;
  // since: durağa varalı geçen süre (ms), count: gösterilen söz sayısı
  const s = { on: false, i: 0, p: 0, t: 0, phase: "go", y: 0, shift: 0, drifted: 0, speed: 0, since: 0, count: 0, pages: [], out: [] };

  root.classList.add("tour");
  parts.forEach((el) => el.classList.add("tour-part"));

  // Durağın parçalarını, her biri ekrana tam sığan sayfalara böler.
  function pagesOf(stop) {
    const height = window.innerHeight;
    const room = height - TOP - BOTTOM;
    const last = root.scrollHeight - height;
    if (stop.whole) return [{ els: stop.els, y0: 0, pan: 0, drift: 0, ms: stop.ms }];
    const make = (els) => {
      const rows = []; // yan yana duran parçalar tek satır sayılır
      els
        .filter((el) => el.offsetParent)
        .map((el) => {
          const r = el.getBoundingClientRect();
          const end = el.matches(".history > li") ? Math.max(...[...el.children].map((c) => c.getBoundingClientRect().bottom)) : r.bottom;
          return { els: [el], top: r.top + window.scrollY, end: end + window.scrollY };
        })
        .sort((a, b) => a.top - b.top)
        .forEach((x) => {
          const row = rows.at(-1);
          if (row && x.top < row.end - 1) {
            row.els.push(...x.els);
            row.end = Math.max(row.end, x.end);
          } else rows.push(x);
        });
      const list = rows.reduce((pages, x) => {
        const page = pages.at(-1);
        if (page && x.end - page[0].top <= room) page.push(x);
        else pages.push([x]);
        return pages;
      }, []);
      const tall = (page) => page.at(-1).end - page[0].top;
      const a = list.at(-2); // son sayfada tek tük parça kalmasın
      const b = list.at(-1);
      while (a?.length > 1 && !a.at(-2).els[0].matches("h2") && !a.at(-1).els[0].matches(".project-meta") && b.at(-1).end - a.at(-1).top <= Math.min(room, tall(a))) b.unshift(a.pop());
      return list.map((page) => ({ els: page.flatMap((x) => x.els), top: page[0].top, end: page.at(-1).end }));
    };
    let list = make(stop.els);
    if (list.length > 1 && stop.only) list = make([$(stop.only)]);
    if (list.length > 1 && list[0].els.every((el) => el.matches("h2"))) list.shift(); // tek başına başlık için durulmaz
    return list.map(({ els, top, end }) => {
      const h = end - top;
      const pan = h - room > 20 ? h - room : 0;
      const words = els.map((el) => el.innerText).join(" ").trim().split(/\s+/).length;
      const read = stop.ms && list.length < 2 ? stop.ms : clamp(words * 90 + 2200, 3600, 7000);
      const ms = Math.max(TEMPO * read, pan ? pan * 5 + 2000 : 0);
      // Durakta sayfa saniyede en çok 24 piksel süzülür; pay ekrandaki boşluk kadardır, parça kesilmez
      const middle = top - TOP - (pan ? 0 : (room - h) / 2);
      const drift = pan || reduce ? 0 : clamp(Math.min(Math.max(0, room - h) + 16, ms * 0.024), 0, Math.max(0, last - middle) * 2);
      return { els, pan, drift, ms, y0: clamp(middle - drift / 2, 0, last) };
    });
  }

  // els: görünen parçalar; null: hepsi
  function show(els) {
    parts.forEach((el) => el.classList.toggle("tour-faded", !!els && !els.includes(el)));
    git.classList.toggle("tour-faded", !!els && !els.some((el) => el.matches(".history > li")));
    $$(".history > li").forEach((row, i) => {
      const dot = git.querySelectorAll("circle")[i];
      if (dot) dot.style.opacity = row.classList.contains("tour-faded") ? 0 : "";
    });
  }

  const slide = (d) => {
    s.shift = d;
    main.style.transform = Math.abs(d) < 0.01 ? "" : `translate3d(0,${(-d).toFixed(2)}px,0)`;
  };
  const moveTo = (y) => {
    window.scrollTo({ top: y, behavior: "instant" });
    s.y = window.scrollY;
  };
  // tam sayı kısmı kaydırma, kalanı transform: yavaşlarken de piksel piksel atlamaz
  function place(y) {
    const top = clamp(Math.round(y), 0, s.last);
    if (top !== window.scrollY) moveTo(top);
    s.y = window.scrollY;
    slide(y - s.y);
  }
  // sayfa yerinden oynamadan gerçek kaydırmaya geçilir
  function settle() {
    const y = window.scrollY + s.shift;
    slide(0);
    if (y !== window.scrollY) moveTo(Math.round(y));
  }

  const unpoint = () => {
    puff(null);
    pointed.now = null;
    $$(".lit").forEach((el) => el.classList.remove("lit"));
  };
  const unhide = () => {
    hidden.forEach((part) => part.classList.remove("pending"));
    hidden.clear();
    building.group = null;
  };

  function setOn(on) {
    const was = s.on;
    s.on = gate.held = on;
    bar.classList.toggle("stopped", !on);
    root.classList.toggle("tour-playing", on);
    if (was !== on || !playButton.firstChild) {
      playButton.innerHTML = `${on ? PAUSE_ICON : PLAY_ICON}<span></span>`;
      playButton.lastChild.textContent = ui.tourResume;
    }
    playButton.setAttribute("aria-label", on ? ui.tourPause : ui.tourResume);
    if (!on) {
      stopFrame?.();
      stopFrame = null;
      settle();
      s.speed = 0;
    }
    if (on) sound();
    else volume(false);
    if (was !== on) puff(null);
    if (on) {
      root.dataset.tourSection = s.i ? stops[s.i].section : "";
      show(s.since ? s.pages[s.p].els : [...s.out, ...s.pages[s.p].els]);
      stopFrame ??= onFrame(tick);
    } else {
      delete root.dataset.tourSection;
      show(null);
      unhide();
      pointed.now = lead.y = null;
      if (was) [...waiting.values()].forEach((entry) => entry.again()); // ekrandaki bekleyen hareketler şimdi oynar
    }
  }

  // Sunum başlarken ya da sürerken çağrılır.
  function sound() {
    if (!audio.ctx) return;
    if (soundOn) audio.ctx.resume();
    volume(soundOn);
  }

  const label = () => {
    const name = stops[s.i].name();
    if (title.textContent !== name) title.textContent = name;
  };
  const rowY = (row) => row.offsetTop + 24; // sürüm geçmişinde satırın noktası (Experience.jsx)

  // Durağa geçiş; p = -1 son sayfa. Hareket kesilmez: bir önceki süzülme hızından başlar, yeni durağın hızına bağlanır.
  function goTo(i, p = 0) {
    s.i = clamp(i, 0, stops.length - 1);
    const stop = stops[s.i];
    if (!s.on) moveTo(window.scrollY); // süren yumuşak kaydırma kesilir
    s.out = parts.filter(s.on ? (el) => !el.classList.contains("tour-faded") : seen);
    const y = window.scrollY + s.shift;
    slide(0);
    unhide();
    s.pages = pagesOf(stop);
    s.last = root.scrollHeight - window.innerHeight;
    s.p = p < 0 ? s.pages.length - 1 : Math.min(p, s.pages.length - 1);
    s.t = s.drifted = s.since = s.count = 0;
    pointed.now = null;
    s.phase = "go";
    s.from = y;
    const page = s.pages[s.p];
    const dist = page.y0 - y;
    s.go = reduce ? 0 : clamp(Math.abs(dist) / 0.74, 950, 1600);
    const top = s.go ? (1.5 * Math.abs(dist)) / s.go : 0;
    s.v0 = dist * s.speed > 0 ? clamp(s.speed, -top, top) : Math.abs(s.speed) < 0.02 ? s.speed : 0;
    place(y);
    const first = page.els.find((el) => el.matches(".history > li"));
    lead.y = first && !reduce ? rowY(first) - 20 : null;
    title.ariaLive = stop.step ? "off" : "polite";
    stop.step?.(0);
    label();
    setOn(true);
  }

  // yeri ya da boyutu değişince: ziyaretçinin baktığı durak ve sayfa
  function here() {
    let i = 0;
    stops.forEach((stop, k) => {
      const first = stop.els.find((el) => el.offsetParent);
      if (first && first.getBoundingClientRect().top < window.innerHeight * 0.6) i = k;
    });
    const far = pagesOf(stops[i]).map((page) => Math.abs(page.y0 - window.scrollY));
    return { i, p: far.indexOf(Math.min(...far)) };
  }

  function step(n) {
    if (!s.on) {
      const at = here();
      Object.assign(s, at, { pages: pagesOf(stops[at.i]) });
    }
    const q = s.p + n;
    if (n > 0 && s.i === stops.length - 1 && q >= s.pages.length) close();
    else if (q >= 0 && q < s.pages.length) goTo(s.i, q);
    else goTo(s.i + n, n < 0 && s.i > 0 ? -1 : 0);
  }

  function resume() {
    if (Math.abs(window.scrollY - s.y) <= 3) {
      if (s.phase === "go") goTo(s.i, s.p);
      else setOn(true);
      return;
    }
    const at = here();
    goTo(at.i, at.p);
  }

  // durağın önemli yerleri, bekleme süresine yayılarak sırayla gösterilir
  function pointAt(page) {
    const list = (page.points ??= page.els.flatMap((el) => $$(POINT, el).filter((x) => x.offsetParent)));
    const first = 1050;
    const gap = (page.ms - first - 300) / list.length;
    if (s.count >= list.length || s.since < first + gap * s.count) return;
    const el = list[s.count++];
    const tag = el.matches(".el");
    pointed.now = { el, t0: performance.now() };
    el.classList.add("lit");
    if (!tag) keySounds(el.textContent.length, 620);
    puff(tag ? el.parentNode : null); // teknoloji şişer, yanındakiler yer açar
    if (tag) enterSound();
  }

  // Teknoloji grupları sırayla yerine oturur; her grubun son parçası oturunca Enter sesi.
  function buildGroups(page) {
    const groups = page.els.filter((el) => el.matches(".tech-groups > div") && (waiting.has(el) || !s.out.includes(el)));
    if (reduce || !groups.length) return;
    groups.forEach((group) => partsOf(group).forEach((part) => hidden.add(part)));
    hidden.forEach((part) => part.classList.add("pending"));
    const gap = (page.ms * 0.6) / Math.max(3, groups.length);
    const current = () => s.on && s.pages[s.p] === page;
    groups.forEach((group, i) =>
      scope.later(i * gap, () => {
        if (!current()) return;
        waiting.get(group)?.drop();
        building.group = group;
        let settled = 0;
        partsOf(group).forEach((part, k) => {
          hidden.delete(part);
          settled = seat(scope, part, k);
        });
        scope.later(settled, () => current() && enterSound());
      })
    );
  }

  // durağa varıldı: buradaki parçaların bekleyen hareketleri başlar
  function landed(page) {
    buildGroups(page);
    [...waiting].forEach(([el, entry]) => holds(page.els, el) && !el.matches(".tech-groups > div") && entry.run(false));
  }

  function tick(_, seconds) {
    if (root.dataset.menuOpen) return; // telefon menüsü açıkken bekler
    const stop = stops[s.i];
    const page = s.pages[s.p];
    const n = s.pages.length;
    if (Math.abs(window.scrollY - s.y) > 3) {
      setOn(false); // sayfayı ziyaretçi kaydırdı
      return;
    }
    const dt = seconds * 1000;
    const v = page.drift / page.ms;
    s.t += dt;
    let k = 0;
    if (s.phase === "go") {
      const e = s.go ? clamp(s.t / s.go) : 1;
      const y = path(e, s.from, page.y0, s.v0 * s.go, v * s.go);
      if (dt) s.speed = (y - window.scrollY - s.shift) / dt;
      place(y);
      // yazılar ve parçalar yoldayken başlar
      if (!s.since && (e === 1 || (e > 0.35 && Math.abs(page.y0 - y) < window.innerHeight * 0.5))) {
        s.since = 1;
        show(page.els);
        unpoint();
        landed(page);
      }
      if (e === 1) {
        s.phase = "hold";
        s.t = 0;
        s.speed = v;
      }
    } else {
      k = clamp(s.t / page.ms);
      if (page.pan) {
        // tek başına ekrandan uzun parça (kısa ekranda proje)
        let e = clamp((s.t - 1200) / (page.ms - 2000));
        e = reduce ? Math.round(e * 3) / 3 : e * e * (3 - 2 * e);
        place(page.y0 + page.pan * e);
      }
      if (s.drifted < page.drift) {
        // durakta aynı hızla süzülür; durdurulup sürdürülünce yumuşak kalkar
        s.speed = lerp(s.speed, v, 1 - Math.exp(-dt / 400));
        const m = Math.min(s.speed * dt, page.drift - s.drifted);
        s.drifted += m;
        slide(s.shift + m);
      }
      stop.step?.((s.p + k) / n);
      label();
      if (k === 1) {
        if (s.p < n - 1) goTo(s.i, s.p + 1);
        else if (s.i === stops.length - 1) close();
        else goTo(s.i + 1);
        return;
      }
    }
    if (s.since) {
      s.since += dt;
      pointAt(page);
      if (lead.y !== null) {
        const rows = page.els.filter((el) => el.matches(".history > li"));
        if (rows.length) lead.y = lerp(rowY(rows[0]) - 20, rowY(rows.at(-1)), clamp(s.since / (page.ms * 0.42)));
      }
    }
    progress.style.transform = `scaleX(${((s.i + (s.p + k) / n) / stops.length).toFixed(4)})`;
  }

  function close() {
    const inside = bar.contains(document.activeElement);
    const at = inside ? stops[here().i] : null;
    setOn(false);
    unpoint();
    scope.end();
    bar.remove();
    onClose();
    if (!at) return;
    const el = at.els.find((e) => e.offsetParent); // klavye, kalınan bölümden sürer
    if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }
  // Sönen bölümler yumuşakça geri gelsin diye sınıflar ve ses bağlamı biraz sonra bırakılır.
  const leave = () => {
    root.classList.remove("tour");
    parts.forEach((el) => el.classList.remove("tour-part"));
    audio.ctx?.suspend();
  };

  /* ---------- Olaylar; hepsi sunum kapanınca bırakılır ---------- */
  if (audio.ctx) {
    try {
      prepareSound();
    } catch (error) {
      console.error(error);
      audio.ctx = null;
    }
  }
  soundButton.hidden = !audio.ctx;
  soundButton.setAttribute("aria-pressed", soundOn);

  playButton.onclick = () => (s.on ? setOn(false) : resume());
  $(".tour-prev", bar).onclick = () => step(-1);
  $(".tour-next", bar).onclick = () => step(1);
  $(".tour-close", bar).onclick = close;
  soundButton.onclick = () => {
    soundOn = !soundOn;
    soundButton.setAttribute("aria-pressed", soundOn);
    if (soundOn && s.on) sound();
    else volume(false);
  };
  // Sunum sürerken menüden seçilen bölüme geçilir, sunum oradan devam eder
  scope.listen(
    document,
    "click",
    (e) => {
      const link = e.target.closest?.(".site-nav a, .brand, .sheet nav a");
      if (!link || !s.on || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      goTo(stops.findIndex((stop) => `#${stop.section}` === link.hash));
    },
    true
  );
  const outside = (e) => {
    if (!s.on || e.target.closest?.(".tour-bar, .site-nav a, .brand, .menu-button, .sheet")) return;
    if (e.type === "focusin" && e.target.matches("h2")) return; // menü seçimi odağı bölüm başlığına verir
    setOn(false);
  };
  ["wheel", "touchstart", "pointerdown", "focusin"].forEach((type) => scope.listen(window, type, outside, { passive: true }));
  scope.listen(window, "keydown", (e) => {
    if (s.on && /^(Page|Home|End|ArrowUp|ArrowDown)/.test(e.key)) {
      setOn(false);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea") || $("dialog[open], .sheet.open")) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === " " && !e.target.closest?.("a, button, summary")) {
      e.preventDefault();
      playButton.click();
    }
  });
  scope.listen(window, "beforeprint", () => s.on && setOn(false));
  scope.listen(window, "tour:end", close);
  let width = window.innerWidth;
  let height = window.innerHeight;
  scope.listen(window, "resize", () => {
    // telefonda adres çubuğu oynadı
    if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 130 && window.matchMedia("(pointer: coarse)").matches) return;
    width = window.innerWidth;
    height = window.innerHeight;
    if (s.on) goTo(s.i, s.p);
    else s.y = NaN;
  });

  return {
    start() {
      goTo(1); // Hakkımda'dan başlar
      playButton.focus({ preventScroll: true });
    },
    leave,
  };
}

let tour = null;
let leaving = 0;

export function openTour(ui) {
  if (!tour) {
    window.clearTimeout(leaving);
    const created = createTour(ui, () => {
      tour = null;
      leaving = window.setTimeout(created.leave, 700);
    });
    tour = created;
  }
  tour.start();
}
