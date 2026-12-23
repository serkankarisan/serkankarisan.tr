import { useEffect, useState } from "react";

// Yalnız JS çalışınca iş gören öğeler (menü paneli, büyüt, kopyala) kurulumdan sonra eklenir;
// ön üretilmiş HTML'de ve JS kapalıyken yokturlar.
export default function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
