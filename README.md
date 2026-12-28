# ROSSO 485 — 485°C Taş Fırın & Ekşi Maya Pizzeria

Karaköy, İstanbul konseptli sinematik, kaydırma odaklı (scroll-driven) pizza restoranı menü deneyimi. React veya Three.js kullanılmadan, sıfır derleme (zero-build) mimariyle **WebGL2 (`#version 300 es`)** FBM kontur shader arka planı, **GSAP ScrollTrigger**, **Lenis** ve 6 farklı dinamik tema arasında anlık geçiş sunan stüdyo pizza fotoğrafçılığı ile geliştirildi.

![ROSSO 485 Anasayfa Önizleme](./assets/preview.jpg)

## Canlı Demo

- **GitHub Pages:** [ardaaau.github.io/rosso-485](https://ardaaau.github.io/rosso-485/)
- **Kaynak Kod:** [github.com/ArdaaaU/rosso-485](https://github.com/ArdaaaU/rosso-485)

## Özellikler

- **Sinematik Depth-Sandwich Hero (`380vh`):** Dev `ROSSO 485` tipografisi arkasında/önünde katmanlı kompozisyon, kaydırmaya bağlı dönen & ölçeklenen Margherita, `01–04` interaktif malzeme noktaları (`.pf-taps`) ve canlı telemetri HUD.
- **Özel WebGL2 FBM Kontur Shader:** `fwidth` screen-space derivative anti-aliasing, fare itme alanı (`uMouse`), scroll drift (`uScroll`), kağıt menü katmanında otomatik sönümleme (`uVisibility`) ve `8×8` FBO ön ısıtma (`rehearse()`).
- **2D Parçacık Katmanı:** Kaydırma hızıyla canlanan köz ve ince un parçacıkları (`prefers-reduced-motion` ve cihaz sınıfına göre sınırlı).
- **Dinamik İmza Seçki (`data-theme`):** 6 imza pizza (`Margherita`, `Diavola`, `Tartufo Nero`, `Pistacchio`, `Burrata`, `Marinara`) arasında anlık renk teması geçişi, `32 CM / 38 CM` boyut seçimi ve sepet entegrasyonu.
- **Yuvarlatılmış Sıcak Kağıt Menü Katmanı:** Kategori filtreleri (`Tümü`, `Klasikler`, `İmza Pizzalar`, `Beyaz Taban`, `Başlangıç & İçecek`, `Tatlı`), 14 ürün kartı ve cam efektli `localStorage` destekli sepet çekmecesi.
- **485°C Zanaat & 3 Adımlı Rezervasyon:** Taş fırın & 72 saat soğuk fermantasyon hikayesi, D.O.P. marquee şeridi, canlı İstanbul saati ve Tarih → Alan → Onay adımlı rezervasyon akışı.

## Teknoloji Yığını

- **HTML5 & CSS3** (CSS Custom Properties, Grid, Glassmorphism, `prefers-reduced-motion`)
- **Vanilla JavaScript (ES Modules)** — sıfır build adımı
- **WebGL2 / GLSL ES 3.00** (özel FBM domain-warped contour shader)
- **Lenis** & **GSAP 3.12 (ScrollTrigger)** (CDN + vanilla fallback)
- **Tipografi:** `Anton`, `Playfair Display`, `DM Sans`, `Space Mono`

## Yerelde Çalıştırma

ES Modules (`type="module"`) nedeniyle dosyaları bir HTTP sunucusu üzerinden açın:

```bash
npx serve .
```

## Özel Stüdyo Görselleri

Tüm ürün ve zanaat görselleri [`assets/images/`](./assets/images) klasöründe yer alır:

`pizza-margherita.png`, `pizza-diavola.png`, `pizza-tartufo.png`, `pizza-pistacchio.png`, `pizza-burrata.png`, `pizza-marinara.png`, `craft-oven.png`, `craft-dough.png`
