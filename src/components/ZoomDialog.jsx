import { forwardRef } from "react";

// Görsel büyütme penceresi (kart ve proje detayı). `ref.current.showModal()` ile açılır; arka plana (pencerenin
// kendisine) tıklamak da kapatır, klavyede Esc ve "Kapat" var.
const ZoomDialog = forwardRef(function ZoomDialog({ ui, children }, ref) {
  return (
    <dialog ref={ref} className="zoom" aria-label={ui.imageDialog} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <button type="button" onClick={(e) => e.currentTarget.closest("dialog").close()}>
        {ui.close}
      </button>
      {children}
    </dialog>
  );
});

export default ZoomDialog;
