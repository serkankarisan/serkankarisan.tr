# serkankarisan.tr

Serkan Karışan'ın kişisel portfolyo sitesi: [serkankarisan.tr](https://serkankarisan.tr)

![Site](public/og-image.png)

## Neler var
- React 18 ve React Router 7. Sayfalar derlemede hazır HTML olarak üretilir, sunucuda yalnız statik dosya durur.
- Animasyonlar, sunum ve sunumun sesi hazır kütüphane kullanmadan yazıldı (Web Animations, SVG, Canvas, Web Audio).
- Bütün metinler ve görseller `content/` klasöründe. Yeni proje eklemek için kod değişmez; her projenin kendi sayfası derlemede oluşur.
- Hareketi azaltma ayarı, klavye kullanımı ve JavaScript kapalı hal desteklenir.
- Tarayıcı denemeleri Playwright ile koşar.

## Çalıştırma
Node 20 gerekir.

```bash
npm ci
npm run dev       # geliştirme
npm run build     # içeriği denetler, dist/client/ klasörünü üretir
npm run preview   # derlemeyi http://localhost:4173 adresinde açar
npm run lint
```

Denemeler için bir kez `npx playwright install chromium`, sonra `npm run test:e2e`.

## Klasörler
```
content/      metinler (JSON) ve görseller
src/          sayfalar, bileşenler, hareketler, stiller
public/       CV, paylaşım görseli, sunucu kuralları (.htaccess)
scripts/      içerik denetimi, görsel küçültme, önizleme sunucusu, hız ölçümü
tests/e2e/    tarayıcı denemeleri
```

## Lisanslar
- Yazı tipi: Geist, SIL Open Font License (`src/fonts/OFL.txt`).
- Teknoloji simgeleri: `docs/IKON-LISANSLARI.md`. Logolar ilgili firmaların markasıdır.
- Fotoğraf, CV, metinler ve proje görselleri Serkan Karışan'a aittir, izinsiz kullanılamaz.
