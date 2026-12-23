import { useEffect, useRef, useState } from "react";
import gitPaths from "./gitPaths";

// Deneyim: dönem, unvan, şirket, açıklama, o işteki projelere bağlantı ve sürüm geçmişi çizgisi.
// Çizgi burada tam çizilidir; kaydırdıkça inmesi hareketindir (motion/history.js, kırpma dikdörtgeni).
// `data-kind` (job, internship, school) ana ve yan dalı ayırır.
export default function Experience({ section, experiences, projects }) {
  const svg = useRef(null);
  const list = useRef(null);
  const [git, setGit] = useState(null);

  // Noktalar satırların yerinden hesaplanır; satır yüksekliği değişince (boyut, yazı tipi) yeniden çizilir.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const y = [...list.current.children].map((satir) => satir.offsetTop + 24);
      const side = experiences.map((is) => is.kind === "internship");
      setGit(gitPaths(svg.current.clientWidth, y, side));
    });
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [experiences]);

  return (
    <section id="experiences" className="experiences" aria-labelledby="experiences-title">
      <div className="wrap">
        <h2 id="experiences-title" tabIndex={-1}>
          <span>{section.heading}</span>
        </h2>
        <div className="git" data-drawn={git ? "" : undefined}>
          <svg ref={svg} aria-hidden="true">
            {git && (
              <>
                <clipPath id="git-clip">
                  <rect x="-40" y="-20" width="400" height="100000" />
                </clipPath>
                <g clipPath="url(#git-clip)">
                  <path className="git-side" d={git.yan} stroke="#e0a06a" />
                  <path className="git-main" d={git.ana} stroke="#19c2c4" />
                </g>
                {git.dots.map((dot, i) => (
                  // Anahtar sıra numarasıdır: boyut değişince nokta yerinde kalır, açık hali korunur.
                  <circle key={i} cx={dot.cx} cy={dot.cy} r="13" fill="#0c1418" stroke={dot.side ? "#e0a06a" : "#7ff0e6"} />
                ))}
              </>
            )}
          </svg>
          <ol ref={list} className="history">
            {experiences.map((is) => {
              const isProjeleri = projects.filter((proje) => proje.experience === is.slug);
              return (
                <li key={is.slug} data-kind={is.kind}>
                  <div>
                    <p className="history-period">{is.period}</p>
                    <h3>{is.title}</h3>
                    <p className="history-company">{is.company}</p>
                  </div>
                  {(is.text || isProjeleri.length > 0) && (
                    <div>
                      {is.text && <p>{is.text}</p>}
                      {isProjeleri.length > 0 && (
                        <p className="history-projects">
                          {isProjeleri.map((proje) => (
                            <a key={proje.slug} href={`#project-${proje.slug}`}>
                              {proje.name}
                            </a>
                          ))}
                        </p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
