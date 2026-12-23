import { useState } from "react";
import { startTour } from "../motion/tourStart";
import useMounted from "./useMounted";

// "Sunumu izle": girişte ve telefon menüsünde. Kurulana kadar kapalı; JS kapalıyken gizli
// (root.jsx). Sunum parçası inerken beklediğini gösterir.
export default function TourButton({ ui, className, beforeOpen }) {
  const mounted = useMounted();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    await startTour(ui, beforeOpen);
    setBusy(false);
  };
  return (
    <button type="button" className={className} disabled={!mounted} aria-busy={busy} onClick={open}>
      <svg viewBox="0 0 42 42" aria-hidden="true">
        <path d="M17 13.600c0-1.200 1.300-1.900 2.300-1.300l10.400 7.400c.900.600.900 2 0 2.600l-10.400 7.400c-1 .600-2.300-.100-2.300-1.300Z" />
      </svg>
      {ui.watchTour}
    </button>
  );
}
