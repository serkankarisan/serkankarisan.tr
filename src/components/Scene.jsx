// Hakkımda sahnesi: aynı stok kaydı dört biçimde (`mode`): 0 masaüstü penceresi, 1 el terminali,
// 2 JSON, 3 entegrasyon. Parçalar aynıdır, yerleri ve görünürlükleri CSS'te (`data-mod`) değişir.
import { forwardRef } from "react";

// Barkod çubukları süstür: [başlangıç, en].
const BARS = [[0, 4], [8, 2], [13, 6], [23, 3], [30, 5], [39, 2], [45, 6], [55, 3], [62, 2], [68, 5]];
// Entegrasyon çizgileri ve her birinin orta noktası (hareketsiz halde nokta orada durur).
const LINKS = [
  { d: "M208 180C170 160 150 100 96 82", at: [156, 130] },
  { d: "M392 180C430 160 450 100 504 82", at: [444, 130] },
  { d: "M208 290C170 310 150 380 96 396", at: [158, 344] },
  { d: "M392 290C430 310 450 380 504 396", at: [442, 344] },
];

const Scene = forwardRef(function Scene({ scene, mode }, ref) {
  const [code, ...fields] = scene.fields; // ilk alan barkod: ekranda çubuk, JSON'da metin
  return (
    <div ref={ref} className="sahne" data-mod={mode} role="img" aria-label={scene.label}>
      <svg className="cizgi" viewBox="0 0 600 470">
        {LINKS.map(({ d }) => (
          <path key={d} pathLength="1" d={d} />
        ))}
        {LINKS.map(({ d, at }) => (
          <circle key={d} r="6" cx={at[0]} cy={at[1]} />
        ))}
      </svg>
      <div className="cerceve" />
      <div className="tablo">
        <i />
        <i />
        <i />
      </div>
      <div className="tus">{scene.action}</div>
      <div className="pencere-ad">{scene.title}</div>
      <div className="lazer" />
      <div className="suslu s1">{"{"}</div>
      <div className="suslu s2">{"}"}</div>
      <div className="alan a1">
        <i className="no">{`"${code.key}":`}</i>
        <svg className="cubuk" viewBox="0 0 74 26" fill="#eafffb">
          {BARS.map(([x, width]) => (
            <rect key={x} x={x} width={width} height="26" rx="1" />
          ))}
        </svg>
        <span className="no">{`"${code.value}",`}</span>
      </div>
      {fields.map((field, i) => (
        <div key={field.key} className={`alan a${i + 2}`}>
          <i className="cubuk">{field.label}</i>
          <i className="no">{`"${field.key}":`}</i>
          {/^\d+$/.test(field.value) ? (
            <span>{field.value}</span>
          ) : (
            <>
              <span className="cubuk">{field.value}</span>
              <span className="no">{`"${field.value}"${i < fields.length - 1 ? "," : ""}`}</span>
            </>
          )}
        </div>
      ))}
      {scene.systems.map((name, i) => (
        <div key={name} className={`dis d${i + 1}`}>
          {name}
        </div>
      ))}
    </div>
  );
});

export default Scene;
