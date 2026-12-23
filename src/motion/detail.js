// Detaya geçiş ve dönüş, yol çizimi.
import { $, animate, clamp, reduced } from "./dom";
import { suspendLoop } from "./loop";
import { finishScene } from "./projects";

const card = (slug) => document.getElementById(`project-${slug}`);
const cardArt = (slug) => $(".shot :is(.art, img)", card(slug));
const navEnd = () => $(".site-header").getBoundingClientRect().bottom;
const onScreen = (r) => r.bottom > navEnd() + 40 && r.top < window.innerHeight - 40;

// Kartın çiziminin bitmiş kopyası: detaydaki görsel. Sahne yarıda kalmış olabilir, hareket stilleri alınmaz.
export function copyArt(slug, into) {
  const source = cardArt(slug);
  const copy = source.cloneNode(true);
  copy.removeAttribute("style");
  copy.querySelectorAll("[style]").forEach((element) => element.removeAttribute("style"));
  const counter = copy.querySelector(".sayac");
  if (counter) counter.textContent = copy.querySelectorAll(".koli").length;
  into.replaceChildren(copy);
}

// `dialog`: detayın kendi kaydırma alanı. Her geçiş bir sıra numarası alır: araya yenisi girerse eskisi bırakır.
export function createTransition(dialog) {
  let turn = 0;
  let cardTop = 0;
  const page = () => $(".detail-page", dialog);
  const ownArt = (slug) => $(".detail-art > *", dialog) ?? cardArt(slug);

  // Uçan görsel: varacağı yerde ve boyda durur, geldiği yerden kayarak gelir. İki uçtaki asıl görsel bu sırada
  // gizlidir. İki uçta da üst çubuğun altında kalan kısım kırpıktır.
  function fly(from, to, slug, opening, options) {
    const holder = document.createElement("div");
    const k = from.width / to.width;
    holder.className = "flying-art";
    const copy = ownArt(slug).cloneNode(true);
    copy.style.visibility = "";
    if (copy.tagName === "IMG") {
      copy.loading = "eager";
      copy.decoding = "sync";
    }
    holder.append(copy);
    // Ekran görüntüsünün varış yeri, tarayıcının asıl görseli çizdiği tam piksele oturtulur (her kenar en çok
    // yarım piksel kayar): yoksa son karede 1 px atlar. Çizimler kesirli yerde de aynı boyanır.
    let { left, top, width } = to;
    if (copy.tagName === "IMG") {
      left = Math.round(to.left);
      top = Math.round(to.top);
      width = Math.round(to.right) - left;
      copy.style.height = `${Math.round(to.bottom) - top}px`;
    }
    Object.assign(holder.style, { position: opening ? "absolute" : "fixed", left: `${left}px`, top: `${top}px`, width: `${width}px` });
    dialog.append(holder); // açılırken sayfayla birlikte kayar
    cardArt(slug).style.visibility = ownArt(slug).style.visibility = "hidden";
    const label = $(".shot .zoom-btn span", card(slug));
    if (label) label.style.opacity = 0;
    const clip = (r, scale, isCard) => {
      const bar = isCard ? navEnd() : dialog.classList.contains("scrolled") ? $(".detail-top", dialog).offsetHeight : 0;
      return `inset(${(bar - r.top) / scale}px -300px -300px -300px)`;
    };
    // Ayrı hareket: uçuş ekran kartında akmaya devam eder.
    copy.animate([{ clipPath: clip(from, k, opening) }, { clipPath: clip(to, 1, !opening) }], options);
    return holder.animate(
      [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${k})` }, { transform: "none" }],
      options
    );
  }

  function settle(slug) {
    $(".flying-art", dialog)?.remove();
    const own = $(".detail-art > *", dialog);
    if (own) own.style.visibility = "";
    const project = card(slug);
    if (!project) return;
    cardArt(slug).style.visibility = "";
    const label = $(".shot .zoom-btn span", project);
    if (label) label.style.opacity = "";
  }

  // Süren geçişin o anki hali: araya giren geçiş oradan sürer, görsel ve sayfa sıçramaz.
  function interrupted() {
    const flying = $(".flying-art > *", dialog);
    return { rect: flying?.getBoundingClientRect(), opacity: dialog.open ? Number(window.getComputedStyle(page()).opacity) : 0 };
  }

  // Sayfanın kaydırma çubuğu ancak detay örtünce kalkar: altta kayma görünmez. Çubuğun yeri boş tutulur,
  // dönüşte kart yerinden oynamaz.
  function lock(on) {
    const root = document.documentElement;
    root.style.paddingRight = on ? `${window.innerWidth - root.clientWidth}px` : "";
    root.style.overflow = on ? "hidden" : "";
    dialog.style.background = on ? "var(--bg)" : ""; // iPhone'da sayfa esneyince arkası görünmez
  }

  const stopAnimations = () => page().getAnimations().forEach((animation) => animation.cancel());

  return {
    async show(slug, moving) {
      const mine = ++turn;
      const was = interrupted();
      const fresh = !dialog.open;
      settle(slug);
      stopAnimations();
      page().inert = false;
      finishScene(card(slug));
      suspendLoop(true);
      const from = was.rect ?? cardArt(slug).getBoundingClientRect();
      if (fresh) {
        cardTop = card(slug).getBoundingClientRect().top;
        dialog.showModal();
        dialog.scrollTop = 0;
        dialog.classList.remove("scrolled");
      } else {
        $(".detail-back", dialog).focus({ preventScroll: true });
      }
      if (moving && !reduced()) {
        const fade = page().animate([{ opacity: was.opacity }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
        [[".detail-back", 260], ["h1", 160], [".detail-meta", 230], [".detail-summary", 290]].forEach(([selector, delay]) =>
          animate($(selector, dialog), [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 520, delay })
        );
        const to = ownArt(slug).getBoundingClientRect();
        const flight = onScreen(from) && fly(from, to, slug, true, { duration: 680, easing: "cubic-bezier(.3, .1, .15, 1)" });
        await Promise.allSettled([fade.finished, flight && flight.finished]);
        if (mine !== turn) return;
        settle(slug);
      }
      lock(true);
    },

    // Dönen: kapanış tamamlandı mı (kapanırken yeniden açıldıysa hayır).
    async hide(slug, moving) {
      const mine = ++turn;
      const was = interrupted();
      settle(slug);
      stopAnimations();
      lock(false);
      // Kart ekranda açıldığı yere getirilir: detay açıkken pencere boyu değiştiyse ana sayfa yeniden dizilmiştir;
      // `auto` kayıtta geri tuşu sayfayı adresteki çapaya kaydırmış olabilir.
      const delta = card(slug).getBoundingClientRect().top - cardTop;
      if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: "instant" });
      // Ana sayfaya dönüldü: tarayıcının geri, ileri ve yenilede yeri kendisi koyması geri gelir. Geri işlemi
      // bittikten sonra yazılır; kapanışın sonu beklenmez (o sırada bir geri daha basılabilir).
      window.setTimeout(() => (window.history.scrollRestoration = "auto"));
      const from = was.rect ?? ownArt(slug).getBoundingClientRect();
      const to = cardArt(slug).getBoundingClientRect();
      if (moving && !reduced()) {
        const flying = onScreen(from) && onScreen(to);
        page().inert = true;
        const fade = page().animate(
          [{ opacity: was.opacity, transform: "none" }, { opacity: 0, transform: flying ? "none" : "translateY(26px)" }],
          { duration: flying ? 420 : 360, easing: "ease-in-out", fill: "forwards" }
        );
        const flight = flying && fly(from, to, slug, false, { duration: 620, easing: "cubic-bezier(.4, 0, .15, 1)" });
        await Promise.allSettled([fade.finished, flight && flight.finished]);
        if (mine !== turn) return false;
      }
      settle(slug);
      dialog.close();
      suspendLoop(false);
      card(slug).querySelector(".detail-link")?.focus({ preventScroll: true });
      return true;
    },

    // Kabuk kalkarken ya da tarayıcı pencereyi kendisi kapatınca yarım iş kalmaz.
    abort(slug) {
      turn += 1;
      settle(slug);
      lock(false);
      suspendLoop(false);
    },
  };
}

// Projenin yolu: taşınan parça, bölüm ekranda yükseldikçe ilk duraktan son durağa gider.
export function drawRoute(route) {
  const stops = [...route.querySelectorAll("li")];
  const belt = route.querySelector(".belt");
  const fill = belt.firstElementChild;
  const load = route.querySelector(".cargo");
  const wide = window.innerWidth >= 900;
  const at = stops.map((stop) => (wide ? stop.offsetLeft : stop.offsetTop));
  const end = at[at.length - 1] - at[0];
  const r = route.getBoundingClientRect();
  const k = reduced() ? 1 : clamp((window.innerHeight * 0.78 - r.top) / (window.innerHeight * 0.38 + (wide ? 0 : r.height * 0.7)));
  const position = k * end;
  belt.style.width = wide ? `${end}px` : "";
  belt.style.height = wide ? "" : `${end}px`;
  fill.style.transform = wide ? `scaleX(${k})` : `scaleY(${k})`;
  load.style.transform = wide ? `translateX(${position}px)` : `translateY(${position}px)`;
  stops.forEach((stop, i) => stop.classList.toggle("passed", position >= at[i] - at[0] - 2));
  load.classList.toggle("ready", k === 1);
}
