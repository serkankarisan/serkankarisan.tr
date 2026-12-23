// Kurulum koruması. `HydratedRouter` ilk çizimde veri akışı çözülene kadar askıya alınır; o sırada React'e
// ulaşan tıklama, tuş ya da odak olayı React 18.3'te kurulumu düşürür (hata #345) ve uygulama hiç açılmaz.
// Bu modül yüklenince olaylar React'e iletilmez, bileşen kurulunca bırakılır; tarayıcının kendi davranışı
// (bağlantıya gitmek, yazmak) sürer.
import { useEffect } from "react";

// React DOM 18.3'ün anında işlediği olaylar (`getEventPriority`, DiscreteEventPriority): biri eksik kalırsa
// kurulum yine düşebilir. Bu sayfada oluşmayanlar (video, pencere) yok.
const HELD = [
  "click", "dblclick", "auxclick", "contextmenu", "mousedown", "mouseup", "pointerdown", "pointerup", "pointercancel",
  "touchstart", "touchend", "touchcancel", "keydown", "keyup", "keypress", "focus", "blur", "focusin", "focusout",
  "beforeinput", "input", "textInput", "compositionstart", "compositionupdate", "compositionend", "change", "submit",
  "reset", "dragstart", "dragend", "drop", "copy", "cut", "paste", "select", "selectionchange",
];
const hold = (event) => event.stopPropagation();
HELD.forEach((type) => window.addEventListener(type, hold, true));

export default function HoldUntilHydrated() {
  useEffect(() => HELD.forEach((type) => window.removeEventListener(type, hold, true)), []);
  return null;
}
