// Proje etiketi → teknoloji listesindeki parça (adıyla ya da diğer yazımıyla); listede yoksa yonga biçimi.
export default function partMap(tech) {
  const parts = new Map();
  for (const grup of tech) {
    for (const oge of grup.items) {
      for (const ad of [oge.name, ...(oge.aliases ?? [])]) parts.set(ad, { kind: grup.kind, icon: oge.icon });
    }
  }
  return parts;
}
