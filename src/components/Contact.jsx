import { useEffect, useRef, useState } from "react";
import { sendPacket } from "../motion/contact";
import { useMotionAllowed } from "../motion/useMotion";
import useMounted from "./useMounted";

// İletişim: e-posta, dış bağlantılar, adresi kopyala, form ve yazılanı gösteren kod. Gönderim
// adresleri bugünküdür; sunucuya veri gitmez. Hareket açıkken mesaj önce paket olup uçar.
function gonderimAdresi(istemci, email, konu, mesaj) {
  const k = encodeURIComponent(konu);
  const m = encodeURIComponent(mesaj);
  if (istemci === "gmail") return `https://mail.google.com/mail/?view=cm&fs=1&to=${email}&su=${k}&body=${m}`;
  if (istemci === "outlook") {
    return `https://outlook.live.com/owa/?path=/mail/action/compose&to=${email}&subject=${k}&body=${m}`;
  }
  return `mailto:${email}?subject=${k}&body=${m}`;
}

const COPY_NOTICE_MS = 2500;
const MIRROR_LIMIT = 24; // kod satırında gösterilen en çok harf

// Yazılanın kod satırındaki hali: boşluklar tekleşir, uzunsa harf bölünmeden kesilir.
function mirror(text) {
  const clean = text.slice(0, 200).replace(/\s+/g, " ").trim();
  // Eski tarayıcıda (ör. Firefox 125 öncesi) `Segmenter` yoktur; çizim hata verip sayfayı düşürmesin.
  const letters = Intl.Segmenter ? Array.from(new Intl.Segmenter("tr").segment(clean), (part) => part.segment) : Array.from(clean);
  return `"${letters.length > MIRROR_LIMIT ? `${letters.slice(0, MIRROR_LIMIT).join("")}…` : letters.join("")}"`;
}

// Kod süsü: 900 px ve üstünde; bilgi yalnız burada değildir, ekran okuyucuya kapalıdır.
function CodeMessage({ subject, message, note }) {
  return (
    <div className="code-message" aria-hidden="true">
      <div>
        <em>var</em> mesaj = <em>new</em> Mesaj
      </div>
      <div>{"{"}</div>
      <div>
        {"    Baslik = "}
        <b>{mirror(subject)}</b>,
      </div>
      <div>
        {"    Metin = "}
        <b>{mirror(message)}</b>
      </div>
      <div>{"};"}</div>
      <div>
        <em>await</em> ben.<b>GonderAsync</b>(mesaj); <span>{note}</span>
      </div>
    </div>
  );
}

export default function Contact({ section, contact, ui }) {
  const mounted = useMounted();
  const [bos, setBos] = useState([]);
  const [kopya, setKopya] = useState("");
  const kopyaSayaci = useRef(0);
  const motion = useMotionAllowed();
  const form = useRef(null);
  const ucuyor = useRef(false); // paket yoldayken ikinci basış ikinci pencere açmaz
  const [yazilan, setYazilan] = useState({ subject: "", message: "" });
  const [not, setNot] = useState("");

  const yansit = () => {
    const { subject, message } = form.current.elements;
    setYazilan({ subject: subject.value, message: message.value });
    setNot("");
  };
  // Kurulumdan önce yazılan da kod satırında görünür.
  useEffect(yansit, []);

  const gonder = (e) => {
    e.preventDefault();
    if (ucuyor.current) return;
    const { subject, message } = e.target.elements;
    const bosAlanlar = [subject, message].filter((alan) => !alan.value.trim());
    setBos(bosAlanlar.map((alan) => alan.name));
    if (bosAlanlar.length > 0) {
      bosAlanlar[0].focus();
      return;
    }
    const dugme = e.nativeEvent.submitter;
    const istemci = dugme?.value;
    const adres = gonderimAdresi(istemci, contact.email, subject.value, message.value);
    const ad = { gmail: ui.sendGmail, outlook: ui.sendOutlook }[istemci] ?? ui.sendMail;
    setNot(`// ${ad} ${ui.mailOpening}`);
    const ac = () => window.open(adres, "_blank");
    if (!motion) {
      ac();
      return;
    }
    ucuyor.current = true;
    const bitir = () => {
      ucuyor.current = false;
      ac();
    };
    let paket;
    try {
      paket = sendPacket(message, dugme ?? e.target);
    } catch (hata) {
      console.error(hata); // hareket kurulamazsa adres hemen açılır
      bitir();
      return;
    }
    paket.then(bitir);
  };

  const kopyala = async () => {
    let sonuc = ui.copied;
    try {
      await navigator.clipboard.writeText(contact.email);
    } catch {
      sonuc = ui.copyFailed;
    }
    setKopya(sonuc);
    window.clearTimeout(kopyaSayaci.current);
    kopyaSayaci.current = window.setTimeout(() => setKopya(""), COPY_NOTICE_MS);
  };

  return (
    <section id="contact" className="contact" aria-labelledby="contact-title">
      <div className="wrap contact-grid">
        <div>
          <CodeMessage subject={yazilan.subject} message={yazilan.message} note={not} />
          <h2 id="contact-title" tabIndex={-1}>
            <span>{section.heading}</span>
          </h2>
          <ul className="contact-links">
            <li>
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            </li>
            {mounted && (
              <li>
                <button type="button" className="copy" aria-live="polite" onClick={kopyala}>
                  {kopya || ui.copyEmail}
                </button>
              </li>
            )}
            {contact.links.map((bag) => (
              <li key={bag.url}>
                <a href={bag.url} target="_blank" rel="noopener noreferrer">
                  {bag.label}
                  <span className="sr-only"> ({ui.newTab})</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <form ref={form} className="contact-form" onSubmit={gonder} onInput={yansit} noValidate>
          <label>
            {contact.subjectLabel}
            <input
              required
              name="subject"
              aria-invalid={bos.includes("subject")}
              placeholder={contact.subjectPlaceholder}
              autoComplete="off"
            />
          </label>
          <label>
            {contact.messageLabel}
            <textarea required name="message" aria-invalid={bos.includes("message")} placeholder={contact.messagePlaceholder} />
          </label>
          <p className="form-err" role="alert">
            {bos.length > 0 ? ui.formRequired : ""}
          </p>
          {/* Kurulana kadar (ve JS kapalıyken) kapalı: Enter formu tarayıcıya göndertmez, yazılan adrese düşmez */}
          <div className="form-send">
            <button className="btn" value="gmail" disabled={!mounted}>
              {ui.sendGmail}
            </button>
            <button className="btn soft" value="outlook" disabled={!mounted}>
              {ui.sendOutlook}
            </button>
            <button className="btn soft" value="mail" disabled={!mounted}>
              {ui.sendMail}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
