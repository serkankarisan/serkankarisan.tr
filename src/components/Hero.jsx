// Giriş: iki satırlık `h1`, unvan, tanıtım cümlesi, eylemler; sağda portre, arkada turkuaz kütle.
// Açılış, mercek ve kütlenin hareketi `motion/hero.js`'te (`data-value`: açılışta yazılan değerin yeri).
import { blobPath } from "./blob";
import TourButton from "./TourButton";

export default function Hero({ hero, author, cv, ui }) {
  return (
    <section id="hero" className="hero" aria-labelledby="hero-title">
      <svg className="hero-backdrop" viewBox="0 0 1440 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="blob-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0aa3a8" />
            <stop offset="1" stopColor="#064c55" />
          </linearGradient>
        </defs>
        <path className="blob-wide" fill="url(#blob-fill)" d={blobPath(0, false)} />
        <path className="blob-narrow" fill="url(#blob-fill)" d={blobPath(0, true)} />
      </svg>
      <div className="portrait">
        {/* React 18.3 `fetchPriority` adını tanımaz; küçük harfli öznitelik uyarısız yazılır. */}
        <img src={hero.photo} srcSet={hero.srcSet} sizes={hero.sizes} alt={author} width="920" height="1001" {...{ fetchpriority: "high" }} />
      </div>
      <div className="wrap">
        <div className="hero-copy">
          <h1 id="hero-title">
            <span data-value="call">{hero.lines[0]}</span> <span data-value="name">{hero.lines[1]}</span>
          </h1>
          <p className="hero-role" data-value="role">
            {hero.role}
          </p>
          <p className="hero-intro" data-value="start">
            {hero.intro}
          </p>
          <div className="actions">
            <a className="btn" href="#projects">
              {ui.projectsLink}
            </a>
            <a className="btn soft" href={cv.file} target="_blank" rel="noopener noreferrer">
              {cv.label}
              <span className="sr-only"> ({ui.newTab})</span>
            </a>
            <TourButton ui={ui} className="tour-start" />
          </div>
        </div>
      </div>
      <a className="scroll-cue" href="#about">
        <i aria-hidden="true" />
        {ui.scrollDown}
      </a>
    </section>
  );
}
