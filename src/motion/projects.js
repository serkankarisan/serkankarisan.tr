// Proje sahneleri: her görsel kendi işiyle bir kez gelir; pazaryeri sahnesinde siparişler
// akmayı sürdürür.
import { $, $$, animate, clamp, lerp, onceInView } from "./dom";
import { addContinuous, continuousClock, onFrame } from "./loop";

const NS = "http://www.w3.org/2000/svg";
const PARTS_DELAY_MS = 600; // sahne başladıktan sonra proje teknolojileri oturur
const IMAGE_WAIT_MS = 1500; // görsel henüz inmediyse sahne en çok bu kadar bekler

function svgNode(name, attributes, parent) {
  const node = document.createElementNS(NS, name);
  for (const key in attributes) node.setAttribute(key, attributes[key]);
  parent.append(node);
  return node;
}

// Detaya geçilirken kartın sahnesi hemen bitmiş haline getirilir: uçan görselle karttaki aynı olur,
// dönüşte sahne yeniden oynamaz. `shot` → bitirici; `done` bitirilenler; `running` süren çizimler.
const finishers = new WeakMap();
const done = new WeakSet();
const running = new WeakMap();

export function finishScene(project) {
  finishers.get($(".shot", project))?.();
}

// `ms` boyunca her karede `draw(k)`, k 0'dan 1'e; sayfanın tek döngüsünde.
function tween(scope, shot, ms, draw) {
  return new Promise((resolve, reject) => {
    if (done.has(shot)) {
      draw(1);
      resolve();
      return;
    }
    const t0 = performance.now();
    running.set(shot, () => {
      stop();
      draw(1);
      resolve();
    });
    const stop = onFrame((now) => {
      const k = clamp((now - t0) / ms);
      try {
        draw(k);
      } catch (error) {
        stop();
        reject(error);
        return;
      }
      if (k < 1) return;
      stop();
      resolve();
    });
    scope.defer(stop);
  });
}

// Görsel üstüne çizilen geçici katman.
function overlay(scope, shot, viewBox) {
  const svg = svgNode("svg", { class: "iz", viewBox, preserveAspectRatio: "none", "aria-hidden": "true" }, shot);
  scope.defer(() => svg.remove());
  return svg;
}

// Ekran görüntüsü sahne öncesi saydamdır: kırpılmış (`clip-path`) tembel görseli tarayıcı indirmez.
const hideImage = (shot) => ($("img", shot).style.opacity = 0);
const showImage = (shot) => {
  const style = $("img", shot).style;
  style.clipPath = style.opacity = "";
};

// İnmiş görsel, tamamı kırpılmış halde: sahne buradan açar.
async function loadedImage(scope, shot) {
  const image = $("img", shot);
  await Promise.race([image.decode().catch(() => {}), scope.wait(IMAGE_WAIT_MS)]);
  image.style.clipPath = "inset(100% 0 0 0)";
  image.style.opacity = "";
  return image;
}

// Sipariş akışı: yollar bağlanınca noktalar yollar boyunca akar; yalnız ekrandayken çizilir.
function startFlow(scope, shot) {
  const layer = $(".siparis", shot);
  const dots = $$(".yol path", shot).flatMap((path, i) => {
    const length = path.getTotalLength();
    const points = Array.from({ length: 49 }, (_, n) => path.getPointAtLength((length * n) / 48));
    return [0, 0.5].map((o) => ({ points, o: o + i * 0.17, node: svgNode("circle", { r: 7, fill: i === 3 ? "#e0a06a" : "#7ff0e6", opacity: 0 }, layer) }));
  });
  let clock = 0; // durunca ve ekran dışında ilerlemez: kaldığı yerden sürer
  const advance = continuousClock();
  const stop = onFrame((now, dt) => {
    const r = shot.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= window.innerHeight) return;
    const step = advance(dt);
    if (!step) return;
    clock += step;
    dots.forEach(({ points, o, node }) => {
      const u = (clock * 0.24 + o) % 1;
      const k = Math.floor(u * 48);
      const f = u * 48 - k;
      node.setAttribute("cx", lerp(points[k].x, points[k + 1].x, f));
      node.setAttribute("cy", lerp(points[k].y, points[k + 1].y, f));
      node.setAttribute("opacity", Math.min(1, Math.sin(Math.PI * u) * 2.4).toFixed(2));
    });
  });
  const removeArea = addContinuous(shot);
  scope.defer(() => {
    stop();
    removeArea();
    layer.replaceChildren();
  });
}

const counter = (shot, value) => {
  $(".sayac", shot).firstChild.data = String(value); // React'in metin düğümü korunur
};

// Her sahne: `prepare` başlangıç haline getirir, `play` oynatır, `restore` tam hale döndürür.
const SCENES = {
  depo: {
    prepare(scope, shot) {
      $$(".koli, .terminal", shot).forEach((node) => (node.style.opacity = 0));
      counter(shot, 0);
    },
    // terminal gelir; her okutmada bir koli rafa yerleşir
    async play(scope, shot) {
      const terminal = $(".terminal", shot);
      terminal.style.opacity = 1;
      animate(terminal, [{ opacity: 0, translate: "-90px 40px" }, { opacity: 1, translate: "0 0" }], { duration: 700 });
      await scope.wait(560);
      for (const [i, box] of $$(".koli", shot).entries()) {
        if (done.has(shot)) return;
        $(".tarama", shot).animate([{ transform: "translateY(0)" }, { transform: "translateY(58px)" }, { transform: "translateY(0)" }], { duration: 380 });
        $(".isin", shot).animate([{ opacity: 0 }, { opacity: 0.5, offset: 0.35 }, { opacity: 0 }], { duration: 420 });
        await scope.wait(230);
        if (done.has(shot)) return;
        box.style.opacity = 1;
        box.animate([{ transform: "translate(-210px,40px) scale(.5)", opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "translate(0,-16px)", offset: 0.78 }, { transform: "none" }], { duration: 640, easing: "cubic-bezier(.3,.6,.3,1)" });
        scope.later(420, () => done.has(shot) || counter(shot, i + 1));
        await scope.wait(300);
      }
    },
    restore(shot) {
      $$(".koli, .terminal", shot).forEach((node) => (node.style.opacity = ""));
      counter(shot, $$(".koli", shot).length);
    },
  },
  pazaryeri: {
    prepare(scope, shot) {
      $$(".kaynak > g, .merkez", shot).forEach((node) => (node.style.opacity = 0));
      $$(".yol path", shot).forEach((path) => {
        path.style.strokeDasharray = "1 2";
        path.style.strokeDashoffset = 1.05;
      });
    },
    // kanallar açılır, yollar merkeze bağlanır, siparişler akar
    async play(scope, shot) {
      const pop = (node, delay) => {
        node.style.opacity = 1;
        node.style.transformBox = "fill-box";
        node.style.transformOrigin = "center";
        animate(node, [{ transform: "scale(.3)", opacity: 0 }, { transform: "scale(1.08)", opacity: 1, offset: 0.65 }, { transform: "none" }], { duration: 560, delay });
      };
      const road = (path, delay) => {
        path.style.strokeDashoffset = 0;
        animate(path, [{ strokeDashoffset: 1.05 }, { strokeDashoffset: 0 }], { duration: 620, delay });
      };
      const roads = $$(".yol path", shot);
      const sources = $$(".kaynak > g", shot);
      sources.slice(0, 3).forEach((node, i) => pop(node, i * 110));
      roads.slice(0, 3).forEach((path, i) => road(path, 260 + i * 110));
      pop($(".merkez", shot), 720);
      roads.slice(3).forEach((path, i) => road(path, 1000 + i * 120));
      sources.slice(3).forEach((node, i) => pop(node, 1320 + i * 120));
      await scope.wait(1500);
      startFlow(scope, shot);
    },
    restore(shot) {
      $$(".kaynak > g, .merkez, .yol path", shot).forEach((node) => node.removeAttribute("style"));
    },
  },
  grafik: {
    prepare(scope, shot) {
      hideImage(shot);
    },
    // canlı veri çizgisi akar, görsel grafik çubukları gibi yükselir
    async play(scope, shot) {
      const image = await loadedImage(scope, shot);
      const bars = 16;
      const svg = overlay(scope, shot, "0 0 1 1");
      const value = (x) => 0.5 + Math.sin(x * 9) * 0.16 + Math.sin(x * 23 + 1) * 0.09;
      const line = svgNode("path", { fill: "none", stroke: "#7ff0e6", "stroke-width": 3, "vector-effect": "non-scaling-stroke", "stroke-linecap": "round" }, svg);
      await tween(scope, shot, 1700, (k) => {
        const drawn = clamp(k / 0.62);
        let d = "";
        for (let i = 0; i <= 60 * drawn; i += 1) d += `${i ? "L" : "M"}${(i / 60).toFixed(3)} ${value(i / 60).toFixed(3)}`;
        line.setAttribute("d", d || "M0 .5");
        line.style.opacity = clamp((1 - k) * 4);
        let polygon = "polygon(0% 100%"; // her çubuk çizginin geçtiği yerden yükselir
        for (let i = 0; i < bars; i += 1) {
          const rise = clamp((drawn - i / bars) * 6);
          const fill = clamp((k - 0.55 - i * 0.008) / 0.32);
          const top = (lerp(lerp(1, value((i + 0.5) / bars), 1 - (1 - rise) ** 3), 0, fill * fill * (3 - 2 * fill)) * 100).toFixed(2);
          polygon += `,${(i / bars) * 100}% ${top}%,${((i + 1) / bars) * 100}% ${top}%`;
        }
        image.style.clipPath = `${polygon},100% 100%)`;
      });
      image.style.clipPath = "";
      svg.remove();
    },
    restore(shot) {
      showImage(shot);
      $(".iz", shot)?.remove();
    },
  },
  silo: {
    prepare(scope, shot) {
      hideImage(shot);
    },
    // silo dolar gibi alttan yukarı dolar
    async play(scope, shot) {
      const image = await loadedImage(scope, shot);
      const svg = overlay(scope, shot, "0 0 100 100");
      const edge = svgNode("path", { fill: "none", stroke: "#e0a06a", "stroke-width": 4, "vector-effect": "non-scaling-stroke", "stroke-linecap": "round" }, svg);
      await tween(scope, shot, 1900, (k) => {
        const eased = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2;
        const level = lerp(1.04, -0.06, eased);
        const wave = 0.022 * Math.sin(Math.PI * k);
        const points = Array.from({ length: 25 }, (_, i) => [(i / 24) * 100, (level + Math.sin((i / 24) * 11 + k * 15) * wave) * 100]);
        image.style.clipPath = `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(",")},100% 101%,0% 101%)`;
        edge.setAttribute("d", points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(""));
        edge.style.opacity = clamp((1 - k) * 5);
      });
      image.style.clipPath = "";
      svg.remove();
    },
    restore(shot) {
      showImage(shot);
      $(".iz", shot)?.remove();
    },
  },
};

// Sahneleri kurar: ekranın altındaki sahne hazırlanır ve girince bir kez oynar; sahnesi olmayan proje
// görseliyle durur. `late`: ekrandaki içerik çoktan göründü, ona dokunulmaz.
// Dönen işlev projenin parçalarını sahnesi başladıktan sonraya bıraktıran sözü verir.
export function startScenes(scope, late) {
  const started = new Map(); // article → sahnesi başlayınca çözülen söz
  const scenes = new Map(); // shot → { scene, go }
  document.querySelectorAll(".project").forEach((project) => {
    const scene = SCENES[project.dataset.scene];
    const shot = $(".shot", project);
    if (!scene) return;
    if (late && shot.getBoundingClientRect().top < window.innerHeight) {
      if (project.dataset.scene === "pazaryeri") startFlow(scope, shot);
      return;
    }
    let go;
    started.set(project, new Promise((resolve) => (go = resolve)));
    scenes.set(shot, { scene, go });
    scope.defer(() => scene.restore(shot));
    scene.prepare(scope, shot);
    finishers.set(shot, () => {
      finishers.delete(shot);
      done.add(shot);
      go();
      shot.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
      running.get(shot)?.();
      scene.restore(shot);
    });
  });
  onceInView(scope, [...scenes.keys()], 30, (shot) => {
    const { scene, go } = scenes.get(shot);
    if (done.has(shot)) return;
    scope.later(PARTS_DELAY_MS, go);
    Promise.resolve()
      .then(() => scene.play(scope, shot))
      .catch((error) => {
        scene.restore(shot);
        console.error(error);
      });
  });
  return (project) => started.get(project);
}
