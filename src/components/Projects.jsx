import { useRef, useState } from "react";
import DetailLink from "./DetailLink";
import Highlighted from "./Highlighted";
import Part from "./Part";
import partMap from "./partMap";
import ProjectArt, { DRAWN_SCENES } from "./ProjectArt";
import useMounted from "./useMounted";
import ZoomDialog from "./ZoomDialog";

// Projeler: görsel ve metin yan yana, sırayla yer değiştirir. Sahne hareketleri
// motion/projects.js'te.
export default function Projects({ section, projects, tech, ui }) {
  const mounted = useMounted();
  const parts = partMap(tech);
  const dialog = useRef(null);
  const [zoomed, setZoomed] = useState(null);

  const buyut = (image, alt) => {
    setZoomed({ image, alt });
    dialog.current.showModal();
  };

  const gorsel = (proje) => {
    const alt = ui.imageAlt.replace("{name}", proje.name);
    // `loading` `src`'den önce yazılır: React istemcide kurulan öğede sırayla atar, tersi görseli hemen indirir.
    const img = <img loading="lazy" sizes={proje.sizes} srcSet={proje.srcSet} src={proje.image} alt={alt} width={proje.width} height={proje.height} />;
    if (!mounted) return img;
    return (
      <button type="button" className="zoom-btn" aria-label={`${alt}: ${ui.enlargeImage}`} onClick={() => buyut(proje.image, alt)}>
        {img}
        <span>{ui.enlargeImage}</span>
      </button>
    );
  };

  return (
    <section id="projects" className="projects" aria-labelledby="projects-title">
      <div className="wrap">
        <h2 id="projects-title" tabIndex={-1}>
          <span>{section.heading}</span>
        </h2>
      </div>
      {projects.map((proje) => (
        // Detaydan `/#project-<ad>` ile gelinince odak projeye gider (Tab sırasına girmez).
        <article key={proje.slug} id={`project-${proje.slug}`} className="project" data-scene={proje.scene} tabIndex={-1}>
          <div className="wrap">
            <div className="shot">
              {DRAWN_SCENES.includes(proje.scene) ? <ProjectArt scene={proje.scene} ui={ui} /> : gorsel(proje)}
            </div>
            <div>
              <h3>{proje.name}</h3>
              <p className="project-meta">
                {proje.company}, {proje.period}
              </p>
              <p className="project-text">
                <Highlighted text={proje.text} highlights={proje.highlights} />
              </p>
              <p className="project-mine">{proje.mine}</p>
              <ul className="parts" aria-label={ui.technologiesUsed}>
                {proje.tags.map((etiket) => (
                  <Part key={etiket} name={etiket} kind="cip" {...parts.get(etiket)} />
                ))}
              </ul>
              {proje.hasDetail && <DetailLink slug={proje.slug} name={proje.name} label={ui.viewDetails} />}
            </div>
          </div>
        </article>
      ))}
      {mounted && (
        <ZoomDialog ref={dialog} ui={ui}>
          {zoomed && <img src={zoomed.image} alt={zoomed.alt} />}
        </ZoomDialog>
      )}
    </section>
  );
}
