const kacir = (metin) => metin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Metindeki vurgu sözlerini (content/) `span.highlight` içine alır; metnin kendisi değişmez.
export default function Highlighted({ text, highlights = [] }) {
  if (highlights.length === 0) return text;
  const desen = new RegExp(`(${highlights.map(kacir).join("|")})`);
  return text.split(desen).map((parca, i) =>
    highlights.includes(parca) ? (
      <span key={i} className="highlight">
        {parca}
      </span>
    ) : (
      parca
    )
  );
}
