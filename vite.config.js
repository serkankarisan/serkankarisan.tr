import { defineConfig } from 'vite'
import { reactRouter } from '@react-router/dev/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [reactRouter()],
  // İçerik görselleri (küçük teknoloji SVG'leri dahil) 4 kB altında veri adresi olarak gömülmez: gömülünce yükleyici
  // verisi hem `<img src>`'de hem serileştirilmiş veride tekrarlanıp ilk HTML'i şişiriyordu. Diğer varlıklar
  // Vite varsayılanında kalır. Logo SVG'si de aynı nedenle (ve ilk HTML'de `data:` adresi olmasın diye) gömülmez.
  build: {
    assetsInlineLimit: (dosya) => (dosya.includes("/content/images/") || dosya.endsWith(".svg") ? false : undefined),
  },
})
