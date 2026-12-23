// Proje çizimleri, bitmiş haliyle: `depo` (terminal okutmuş, koliler rafta) ve `pazaryeri`
// (yollar bağlı). Sınıf adları hareketin (motion/projects.js) tutunduğu parçalardır.

// Kolinin yeri: [x, y, en, boy].
const BOXES = [[336, 300, 122, 106], [474, 322, 124, 84], [344, 112, 100, 92], [460, 96, 136, 108]];
// Terminaldeki barkod çubukları: [x, en].
const BARS = [[84, 8], [98, 4], [108, 11], [126, 5], [138, 9], [154, 4], [164, 8]];
const KEYS = [[88, 334], [128, 334], [168, 334], [88, 376], [128, 376], [168, 376]];
const ROADS = ["M108 92C210 92 200 236 330 240", "M92 240H330", "M108 390C210 390 200 246 330 240", "M330 240C450 236 440 116 556 112", "M330 240C450 246 440 368 556 372"];
const SOURCES = [[108, 92], [84, 240], [108, 390]];

function Warehouse({ label }) {
  return (
    <svg className="art" viewBox="0 0 660 480" role="img" aria-label={label}>
      <g fill="#1c3f46">
        <rect x="296" y="206" width="344" height="18" rx="9" />
        <rect x="296" y="408" width="344" height="18" rx="9" />
        <rect x="304" y="60" width="16" height="396" rx="8" />
        <rect x="616" y="60" width="16" height="396" rx="8" />
      </g>
      {BOXES.map(([x, y, w, h]) => (
        <g key={`${x}-${y}`} className="koli">
          <rect x={x} y={y} width={w} height={h} rx="17" fill="#17a3a6" />
          <path d={`M${x + w / 2} ${y + 4}v${h * 0.3}M${x + 16} ${y + h - 18}h${w * 0.24}`} stroke="#dffaf6" strokeWidth="7" strokeLinecap="round" />
        </g>
      ))}
      <path className="isin" d="M206 190C250 176 280 172 320 172L320 262C280 256 250 250 206 242Z" fill="#7ff0e6" opacity="0" />
      <g className="terminal" transform="rotate(-8 130 260)">
        <rect x="42" y="76" width="172" height="366" rx="56" fill="#dffaf6" />
        <rect x="62" y="110" width="132" height="184" rx="30" fill="#06262b" />
        <g fill="#dffaf6">
          {BARS.map(([x, width]) => (
            <rect key={x} x={x} y="138" width={width} height="66" rx="3" />
          ))}
        </g>
        <rect className="tarama" x="76" y="140" width="104" height="5" rx="2.5" fill="#e0a06a" />
        <text className="sayac" x="128" y="262" textAnchor="middle" fill="#7ff0e6" fontSize="36" fontWeight="600">
          {BOXES.length}
        </text>
        <g fill="#17a3a6">
          {KEYS.map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="14" />
          ))}
        </g>
      </g>
    </svg>
  );
}

function Marketplace({ label }) {
  return (
    <svg className="art" viewBox="0 0 660 480" role="img" aria-label={label}>
      <g className="yol" fill="none" stroke="#1f5860" strokeWidth="22" strokeLinecap="round">
        {ROADS.map((d) => (
          <path key={d} pathLength="1" d={d} />
        ))}
      </g>
      <g className="siparis" />
      <g className="kaynak">
        {SOURCES.map(([x, y]) => (
          <g key={y}>
            <circle cx={x} cy={y} r="54" fill="#17a3a6" />
            <path d={`M${x - 24} ${y - 8}h48l-6 34h-36ZM${x - 13} ${y - 8}c0-24 26-24 26 0`} fill="none" stroke="#dffaf6" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
      </g>
      <g className="merkez">
        <rect x="262" y="164" width="136" height="152" rx="56" fill="#dffaf6" />
        <rect x="290" y="200" width="80" height="20" rx="10" fill="#06262b" />
        <rect x="290" y="232" width="80" height="20" rx="10" fill="#06262b" />
        <rect x="290" y="264" width="50" height="20" rx="10" fill="#17a3a6" />
      </g>
      <g className="kaynak son">
        <g>
          <rect x="500" y="56" width="120" height="112" rx="38" fill="#e0a06a" />
          <path d="M534 134v-22M560 134v-42M586 134v-30" stroke="#06262b" strokeWidth="9" strokeLinecap="round" />
        </g>
        <g>
          <rect x="500" y="316" width="120" height="112" rx="38" fill="#17a3a6" />
          <path d="M560 322v34M520 404h28" stroke="#dffaf6" strokeWidth="8" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

// Kodla çizilen sahneler; diğerleri (ve sahnesiz proje) görseliyle durur.
export const DRAWN_SCENES = ["depo", "pazaryeri"];

export default function ProjectArt({ scene, ui }) {
  return scene === "depo" ? <Warehouse label={ui.sceneDepo} /> : <Marketplace label={ui.scenePazaryeri} />;
}
