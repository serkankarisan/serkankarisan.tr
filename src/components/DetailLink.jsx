import { useRef } from "react";
import { useNavigate } from "react-router";
import { reduced } from "../motion/dom";

// Detayın parçasını React Router'ın kendisinin isteyeceği adresten alır. Kendi ön getirmesi
// (`PrefetchPageLinks`) kullanılmaz: parça gelmezse bulunulan sayfayı yeniden açıyor.
const loadDetail = () => import(/* @vite-ignore */ window.__reactRouterManifest.routes["routes/project"].module);

const overlayAllowed = () => !reduced() && "animate" in Element.prototype && Boolean(window.HTMLDialogElement);

// Karttaki "Detayları gör". Düz bağlantıdır: JS kapalıyken, kurulmadan basılınca, hareket azaltmada ve detay
// parçası gelmezse sayfa normal açılışla gider. Hareket açıkken detay ana sayfanın üstünde açılır.
// Parça bağlantıya yaklaşınca iner.
export default function DetailLink({ slug, name, label }) {
  const navigate = useNavigate();
  const pending = useRef(false);
  const href = `/projeler/${slug}/`;
  // Gelmezse sessiz kalır: basınca yine denenir, olmazsa sayfa normal açılışla gider.
  const approach = () => overlayAllowed() && loadDetail().catch(() => {});

  const open = async (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!overlayAllowed()) return;
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    const { hash } = window.location;
    // Yavaş ağda basıldığı görünsün (styles/detail.css).
    const link = event.currentTarget;
    const done = () => link.removeAttribute("aria-busy");
    link.setAttribute("aria-busy", "true");
    try {
      // Yolun parçası önceden alınır: gezinme sırasında inmezse React Router bulunulan sayfayı yeniden açardı.
      await loadDetail();
    } catch {
      window.location.assign(href);
      return;
    } finally {
      pending.current = false;
    }
    // Beklerken başka yere gidildiyse detay açılmaz.
    if (window.location.pathname !== "/" || window.location.hash !== hash) return done();
    Promise.resolve(navigate(href)).finally(done);
  };

  return (
    <a
      className="detail-link"
      href={href}
      aria-label={`${name}: ${label}`}
      onClick={open}
      onPointerEnter={approach}
      onPointerDown={approach}
      onFocus={approach}
    >
      {label}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </a>
  );
}
