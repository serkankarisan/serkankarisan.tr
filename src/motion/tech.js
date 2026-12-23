// Teknoloji parçaları: her tür kendi gibi gelir, gruplar sırayla kurulur, üstüne gelinen
// parça şişer.
import { animate, clamp, gate } from "./dom";

const STEP_MS = 85; // parçalar arası
const TOUCH_PUFF_MS = 450;
const PUSH_PX = 11; // komşuların en çok açıldığı pay
const PUSH_RADIUS_PX = 260;

const ARRIVE = {
  // yuvaya bastırılır
  cip: { ms: 760, frames: [{ transform: "translateY(-190px) rotate(-14deg) scale(1.2)", opacity: 0 }, { transform: "translateY(-26px) scale(1.06)", opacity: 1, offset: 0.6 }, { transform: "translateY(4px) scale(.985)", offset: 0.82 }, { transform: "none" }] },
  // pencere açılır
  pencere: { ms: 720, frames: [{ transform: "scale(.15,.12)", opacity: 0 }, { transform: "scale(1,.24)", opacity: 1, offset: 0.5 }, { transform: "none" }], origin: "50% 0" },
  // sekme sekmenin yanına eklenir
  sekme: { ms: 620, frames: [{ transform: "translateX(-46px) scaleX(.6)", opacity: 0 }, { transform: "none", opacity: 1 }], origin: "0 100%" },
  // disk üst üste düşer
  disk: { ms: 860, frames: [{ transform: "translateY(-240px)", opacity: 0 }, { transform: "translateY(0) scale(1.05,.86)", opacity: 1, offset: 0.55 }, { transform: "translateY(-20px)", offset: 0.76 }, { transform: "none" }], origin: "50% 100%" },
  // koli banttan gelir
  kutu: { ms: 1050, frames: [{ transform: "translateX(-480px)", opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: "translateX(9px)", offset: 0.9 }, { transform: "none" }], easing: "cubic-bezier(.3,.2,.3,1)" },
  // klemens yandan takılır
  klemens: { ms: 640, frames: [{ transform: "translateX(130px) rotate(7deg)", opacity: 0 }, { transform: "translateX(26px)", opacity: 1, offset: 0.55 }, { transform: "translateX(-6px)", offset: 0.8 }, { transform: "none" }] },
  // çubuk gibi yükselir
  grafik: { ms: 760, frames: [{ transform: "scaleY(0)", opacity: 0 }, { transform: "scaleY(1.16)", opacity: 1, offset: 0.6 }, { transform: "none" }], origin: "50% 100%" },
  // tuşa basılır
  tus: { ms: 560, frames: [{ transform: "translateY(-14px)", opacity: 0 }, { transform: "translateY(8px)", opacity: 1, offset: 0.55 }, { transform: "none" }] },
};

export const partsOf = (element) => [...element.querySelectorAll(".el")];

// Parçayı sırasıyla getirir; oturunca yuvasında halka yayılır. Dönen değer oturma anı (ms).
export function seat(scope, part, index) {
  const kind = [...part.classList].find((name) => name.startsWith("t-")).slice(2);
  const { ms, frames, origin, easing } = ARRIVE[kind];
  const delay = index * STEP_MS;
  part.style.transformOrigin = origin ?? "50% 50%";
  part.classList.remove("pending"); // gecikme süresince parçayı animasyonun ilk karesi gizler
  animate(part, frames, { duration: ms, delay, easing: easing ?? "cubic-bezier(.3,.7,.3,1)" });
  scope.later(delay + ms * 0.62, () => part.parentElement.classList.add("oturdu"));
  return delay + ms * 0.62;
}

// O an kurulan grup: imleç yanında durur.
export const building = { group: null };

// Gruplar sırayla kurulur; ekrandan çıkmış grup sıradakini bekletmez.
export function groupBuilder(scope) {
  const queue = [];
  let busy = false;
  scope.defer(() => {
    building.group = null;
    document.querySelectorAll(".parts .el").forEach((part) => {
      part.style.transformOrigin = "";
      part.parentElement.classList.remove("oturdu");
    });
  });
  return async (group) => {
    queue.push(group);
    if (busy) return;
    busy = true;
    while (queue.length) {
      const now = queue.shift();
      building.group = now;
      const parts = partsOf(now);
      try {
        parts.forEach((part, i) => seat(scope, part, i));
      } catch (error) {
        parts.forEach((part) => part.classList.remove("pending")); // hata olsa da parça gizli kalmaz
        console.error(error);
      }
      const r = now.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) await scope.wait(300 + parts.length * 34);
    }
    busy = false;
    await scope.wait(700);
    if (!busy) building.group = null;
  };
}

// Şişme: üstüne gelinen parça büyür, aynı listedeki komşuları yer açar, ayrılınca hepsi yerine döner.
// `puff` sunumun da kullandığı şişirmedir; kurulu değilken hiçbir şey yapmaz. Sunum oynarken fare karışmaz.
export let puff = () => {};

export function startPuff(scope) {
  let puffed = null;
  let calm = 0;
  const centre = (node) => [node.offsetLeft + node.offsetWidth / 2, node.offsetTop + node.offsetHeight / 2];
  puff = (slot) => {
    if (slot === puffed) return;
    if (puffed) {
      [...puffed.parentElement.children].forEach((node) => {
        node.classList.remove("sis");
        node.style.translate = "";
      });
    }
    puffed = slot;
    if (!slot) return;
    const [x0, y0] = centre(slot);
    slot.classList.add("sis");
    [...slot.parentElement.children].forEach((node) => {
      if (node === slot) return;
      const [x, y] = centre(node);
      const distance = Math.hypot(x - x0, y - y0);
      const push = PUSH_PX * clamp(1 - distance / PUSH_RADIUS_PX);
      node.style.translate = `${(((x - x0) / distance) * push).toFixed(1)}px ${(((y - y0) / distance) * push).toFixed(1)}px`;
    });
  };
  // Henüz gelmemiş parça şişmez.
  const slotAt = (event) => {
    const slot = event.target.closest?.(".yuva");
    return slot && !slot.querySelector(".pending") ? slot : null;
  };
  scope.listen(window, "pointerover", (e) => e.pointerType === "mouse" && !gate.held && puff(slotAt(e)));
  scope.listen(document.documentElement, "pointerleave", (e) => e.pointerType === "mouse" && !gate.held && puff(null));
  scope.listen(window, "pointerup", (e) => {
    const slot = e.pointerType === "mouse" || gate.held ? null : slotAt(e);
    if (!slot) return;
    puff(null);
    puff(slot);
    window.clearTimeout(calm);
    calm = window.setTimeout(() => puff(null), TOUCH_PUFF_MS);
  });
  scope.defer(() => {
    window.clearTimeout(calm);
    puff(null);
    puff = () => {};
  });
}
