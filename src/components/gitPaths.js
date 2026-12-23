// Sürüm geçmişinin yolları: işler ve okul ana dalda, ardışık stajlar ondan ayrılıp dönen yan dalda.
// `y`: her satırın noktasının yüksekliği; `side`: satır staj mı.
export default function gitPaths(width, y, side) {
  const x0 = width * 0.26;
  const x1 = width * 0.72;
  const sway = width * 0.05;

  const main = y.filter((_, i) => !side[i]);
  let ana = main.length ? `M${x0} ${main[0]}` : "";
  for (let i = 1; i < main.length; i += 1) {
    const a = main[i - 1];
    const b = main[i];
    const h = (b - a) / 3;
    const cx = x0 + (i % 2 ? sway : -sway);
    ana += `C${cx} ${a + h} ${cx} ${b - h} ${x0} ${b}`;
  }

  let yan = "";
  for (let first = 0; first < y.length; first += 1) {
    if (!side[first]) continue;
    let last = first;
    while (side[last + 1]) last += 1;
    const m = first > 0 ? y[first - 1] + 58 : null;
    const b = last < y.length - 1 ? y[last + 1] - 44 : null;
    if (m === null) yan += `M${x1} ${y[first]}`;
    else {
      // Ardında iş ya da okul yoksa ana dal ayrılma noktasına kadar uzar: yan dal boşlukta başlamaz.
      const from = b === null ? x0 : x0 - sway * 0.4;
      if (b === null) ana += `L${x0} ${m}`;
      yan += `M${from} ${m}C${x0} ${m + 60} ${x1} ${y[first] - 90} ${x1} ${y[first]}`;
    }
    yan += `L${x1} ${y[last]}`;
    if (b !== null) yan += `C${x1} ${y[last] + 90} ${x0} ${b - 70} ${x0 - sway * 0.3} ${b}`;
    first = last;
  }

  const dots = y.map((cy, i) => ({ cx: side[i] ? x1 : x0, cy, side: side[i] }));
  return { ana, yan, dots };
}
