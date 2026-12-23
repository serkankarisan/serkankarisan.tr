import { useEffect, useState } from "react";
import { isPaused, setPaused, watchContinuous } from "../motion/loop";
import { useMotionAllowed } from "../motion/useMotion";

// Durdurma düğmesi (WCAG 2.2.2): 5 sn'yi aşan hareketlerden biri ekrandayken görünür,
// hepsini birden durdurur. Seçim sayfa yenilenene kadar sürer.
export default function MotionToggle({ ui }) {
  const motion = useMotionAllowed();
  const [visible, setVisible] = useState(false);
  const [paused, setState] = useState(isPaused);

  useEffect(() => {
    if (!motion) return undefined;
    let observer;
    const unwatch = watchContinuous((areas) => {
      observer?.disconnect();
      const onScreen = new Map();
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => onScreen.set(entry.target, entry.isIntersecting));
        setVisible([...onScreen.values()].some(Boolean));
      });
      areas.forEach((area) => observer.observe(area));
      if (areas.size === 0) setVisible(false);
    });
    return () => {
      unwatch();
      observer?.disconnect();
    };
  }, [motion]);

  if (!motion) return null;
  const toggle = () => {
    setPaused(!paused);
    setState(!paused);
  };
  return (
    <button type="button" className="motion-toggle" data-visible={visible} aria-label={paused ? ui.motionStart : ui.motionStop} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {paused ? <path className="fill" d="M8 6.2c0-1 1.1-1.6 1.9-1l8 5.8c.7.5.7 1.5 0 2l-8 5.8c-.8.6-1.9 0-1.9-1Z" /> : <path d="M8.5 6.5v11M15.5 6.5v11" />}
      </svg>
    </button>
  );
}
