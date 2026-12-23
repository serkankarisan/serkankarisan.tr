// İletişim hareketi: kod bloğu satır satır yazılır; dolu form gönderilince mesaj paket olup
// düğmeye uçar.
import { caret, typeLine } from "./dom";

const PACKET_MS = 850;

export function typeCode(scope, block, done) {
  let at = 0;
  for (const line of block.children) {
    const ms = Math.max(40, line.textContent.trim().length * 13);
    typeLine(scope, line, ms, at + 1);
    at += ms;
  }
  scope.later(at + 120, () => {
    if (caret.now && block.contains(caret.now.el)) caret.now = null;
    done();
  });
}

// `from`: mesaj alanı, `to`: basılan düğme. Söz paket gidince çözülür; çağıran adresi o zaman açar.
// Kısa zamanlayıcı tıklamadan kurulur: tarayıcı yeni sekmeye izin verir.
export function sendPacket(from, to) {
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const x = b.left + b.width / 2;
  const y = b.top + b.height / 2;
  const packet = document.createElement("div");
  packet.className = "packet";
  packet.setAttribute("aria-hidden", "true");
  const full = { width: `${a.width}px`, height: `${a.height}px`, transform: `translate(${a.left}px,${a.top}px)` };
  const small = { width: "54px", height: "40px", borderRadius: "14px" };
  packet.animate(
    [
      { ...full, opacity: 0 },
      { ...full, opacity: 0.55, offset: 0.2 },
      { ...small, transform: `translate(${x - 27}px,${y - 20}px)`, opacity: 1, offset: 0.55 },
      { ...small, transform: `translate(${window.innerWidth + 90}px,${y - window.innerHeight * 0.45}px) rotate(-14deg)`, opacity: 1 },
    ],
    { duration: PACKET_MS, easing: "cubic-bezier(.4,0,.3,1)" }
  );
  document.body.append(packet); // animasyon kurulamazsa sayfada kalıntı olmaz
  return new Promise((resolve) =>
    window.setTimeout(() => {
      packet.remove();
      resolve();
    }, PACKET_MS)
  );
}
