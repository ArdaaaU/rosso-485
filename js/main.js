import {
  THEMES,
  HERO_CHAPTERS,
  SIGNATURE_PIZZAS,
  ALL_MENU_ITEMS,
} from './menu-data.js';
import { initWebGLBackdrop } from './webgl-backdrop.js';
import { initParticles2D } from './particles-2d.js';

/* =====================================================================
   SLOW-LOAD CIRCUIT BREAKER
   Drop non-essential motion classes if startup exceeds ~6s
   ===================================================================== */
const loadTimer = window.setTimeout(() => {
  if (!document.documentElement.dataset.appReady) {
    document.body.classList.remove('fx-enabled');
  }
}, 6000);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CART_KEY = 'rosso485_cart_v1';

const state = {
  activeChapter: -1,
  activePizzaIndex: 0,
  selectedSize: 'standard',
  activeFilter: 'all',
  cart: loadCart(),
  resStep: 1,
  resGuests: '2 Kişi',
  resArea: 'Fırın Barı',
};

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  } catch {
    // ignore storage errors
  }
}

function formatPrice(val) {
  return new Intl.NumberFormat('tr-TR').format(val);
}

/* =====================================================================
   TOAST NOTIFICATION
   ===================================================================== */
let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2400);
}

/* =====================================================================
   PRE-WARM STUDIO IMAGES DURING IDLE (CrowdZone pattern)
   ===================================================================== */
function prewarmImages() {
  const run = () => {
    SIGNATURE_PIZZAS.forEach((pizza) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = pizza.image;
    });
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 2000 });
  } else {
    window.setTimeout(run, 600);
  }
}

/* =====================================================================
   GLOBAL WEBGL2 + 2D PARTICLES
   ===================================================================== */
const glBackdrop = initWebGLBackdrop(document.getElementById('gl-backdrop'), {
  initialAccent: THEMES.margherita.accentRgb,
});
const particles = initParticles2D(document.getElementById('fx-particles'));

/* =====================================================================
   SMOOTH SCROLL (Lenis + GSAP ScrollTrigger with Vanilla Fallback)
   ===================================================================== */
let lenis = null;

function initSmoothScroll() {
  if (prefersReducedMotion) return;
  if (typeof window.Lenis === 'function') {
    lenis = new window.Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    lenis.on('scroll', (e) => {
      if (particles) particles.addScrollVelocity(e.velocity || 0);
      if (window.ScrollTrigger) window.ScrollTrigger.update();
    });

    if (window.gsap && window.gsap.ticker) {
      window.gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (time) => {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
  }
}

function smoothScrollTo(target) {
  if (lenis) {
    lenis.scrollTo(target, { duration: 1.05 });
  } else if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: 'smooth' });
  } else {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }
}

/* =====================================================================
   SECTION 1: PINNED CINEMATIC SCROLL STAGE
   ===================================================================== */
function renderCaptionWords(text) {
  const el = document.getElementById('hud-caption');
  if (!el) return;
  const words = text.split(' ');
  el.innerHTML = words
    .map((w) => `<span class="cap-word">${w}</span>`)
    .join('');

  const spans = el.querySelectorAll('.cap-word');
  spans.forEach((span, idx) => {
    window.setTimeout(() => {
      span.classList.add('is-in');
    }, prefersReducedMotion ? 0 : idx * 24);
  });
}

function applyChapterHUD(chapterIndex) {
  if (state.activeChapter === chapterIndex) return;
  state.activeChapter = chapterIndex;
  const ch = HERO_CHAPTERS[chapterIndex];
  if (!ch) return;

  const chLabel = document.getElementById('hud-chapter-label');
  const eyebrow = document.getElementById('hud-caption-eyebrow');
  const temp = document.getElementById('tel-temp');
  const secVal = document.getElementById('tel-secondary');
  const secKey = document.getElementById('tel-secondary-key');

  if (chLabel) chLabel.textContent = ch.code;
  if (eyebrow) eyebrow.textContent = ch.eyebrow;
  if (temp) temp.textContent = ch.temp;
  if (secVal) secVal.textContent = ch.secVal;
  if (secKey) secKey.textContent = ch.secKey;

  renderCaptionWords(ch.caption);

  document.querySelectorAll('.rail-btn').forEach((btn, idx) => {
    btn.classList.toggle('is-active', idx === chapterIndex);
  });
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function updateHeroStageFromProgress(pRaw) {
  const p = Math.max(0, Math.min(1, pRaw));
  const fill = document.getElementById('hud-progress-fill');
  if (fill) {
    fill.style.transform = `scaleX(${p.toFixed(4)})`;
  }

  // Interpolate pizza transform smoothly across chapters
  const scaled = p * (HERO_CHAPTERS.length - 1);
  const idx0 = Math.min(HERO_CHAPTERS.length - 1, Math.floor(scaled));
  const idx1 = Math.min(HERO_CHAPTERS.length - 1, idx0 + 1);
  const localT = scaled - idx0;

  const c0 = HERO_CHAPTERS[idx0];
  const c1 = HERO_CHAPTERS[idx1];

  const rot = lerp(c0.rotation, c1.rotation, localT);
  const sc = lerp(c0.scale, c1.scale, localT);
  const yp = lerp(c0.yPercent, c1.yPercent, localT);
  const hotOpacity = lerp(c0.hotspotsOpacity, c1.hotspotsOpacity, localT);

  const pizzaWrap = document.getElementById('hero-pizza-wrap');
  if (pizzaWrap && !prefersReducedMotion) {
    pizzaWrap.style.transform = `translate3d(0, ${yp.toFixed(2)}%, 0) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
  }

  // Counter-rotate hotspot badges so text stays upright!
  const hotspotLayer = document.getElementById('hero-hotspots');
  if (hotspotLayer) {
    hotspotLayer.style.opacity = hotOpacity.toFixed(3);
    hotspotLayer.classList.toggle('is-visible', hotOpacity > 0.35);
    hotspotLayer.querySelectorAll('.pf-tap').forEach((tap) => {
      if (!prefersReducedMotion) {
        tap.style.transform = `translate(-50%, -50%) rotate(${(-rot).toFixed(2)}deg)`;
      }
    });
  }

  // Subtle parallax on oversized background typography
  const heroType = document.querySelector('.hero-type-back');
  if (heroType && !prefersReducedMotion) {
    heroType.style.transform = `translate3d(0, ${(p * -42).toFixed(1)}px, 0) scale(${(1 + p * 0.06).toFixed(3)})`;
  }

  // Determine discrete active chapter
  const chapterIndex = Math.min(3, Math.floor(p * 4));
  applyChapterHUD(chapterIndex);
}

function initHeroStage() {
  const track = document.getElementById('hero-stage');
  if (!track) return;

  applyChapterHUD(0);
  updateHeroStageFromProgress(0);

  let targetP = 0;
  let currentP = 0;
  let active = true;

  function computeScrollProgress() {
    const rect = track.getBoundingClientRect();
    const total = Math.max(1, track.offsetHeight - window.innerHeight);
    targetP = Math.max(0, Math.min(1, -rect.top / total));

    const maxDoc = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (glBackdrop) {
      glBackdrop.setScroll(window.scrollY / maxDoc);
    }

    // Fade WebGL2 & particles down while user reads warm paper sections
    const paper = document.getElementById('menu-sheet');
    const footer = document.getElementById('reservation');
    let vis = 1;
    if (paper && footer) {
      const pRect = paper.getBoundingClientRect();
      const fRect = footer.getBoundingClientRect();
      if (pRect.top < window.innerHeight * 0.7 && fRect.top > window.innerHeight * 0.6) {
        vis = 0.08;
      } else if (fRect.top <= window.innerHeight * 0.6) {
        vis = 0.92;
      }
    }
    if (glBackdrop) glBackdrop.setVisibility(vis);
    if (particles) particles.setOpacity(vis);
  }

  window.addEventListener('scroll', computeScrollProgress, { passive: true });
  window.addEventListener('resize', computeScrollProgress, { passive: true });
  computeScrollProgress();

  if (!prefersReducedMotion) {
    const loop = () => {
      if (!active) return;
      currentP += (targetP - currentP) * 0.09;
      updateHeroStageFromProgress(currentP);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // Vertical rail click jumps
  document.querySelectorAll('.rail-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.jumpChapter || 0);
      const total = Math.max(1, track.offsetHeight - window.innerHeight);
      const y = track.offsetTop + total * (idx / 3.4);
      smoothScrollTo(y);
    });
  });

  // Hotspot click toggle (touch & desktop friendly)
  document.querySelectorAll('.pf-tap').forEach((tap) => {
    tap.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = tap.classList.contains('is-open');
      document.querySelectorAll('.pf-tap').forEach((t) => t.classList.remove('is-open'));
      if (!isOpen) tap.classList.add('is-open');
    });
  });

  document.addEventListener('click', () => {
    document.querySelectorAll('.pf-tap').forEach((t) => t.classList.remove('is-open'));
  });
}

/* =====================================================================
   SECTION 2: DYNAMIC THEME-SWAPPING SIGNATURE SHOWCASE
   ===================================================================== */
function buildShowcaseStrip() {
  const strip = document.getElementById('showcase-strip');
  if (!strip) return;
  strip.innerHTML = SIGNATURE_PIZZAS.map(
    (p, idx) => `
      <button
        type="button"
        class="strip-item ${idx === 0 ? 'is-active' : ''}"
        data-pizza-index="${idx}"
        role="tab"
        aria-selected="${idx === 0}"
        data-cursor="SEÇ"
      >
        <span class="mono">${p.num}</span>
        <strong>${p.title}</strong>
      </button>
    `
  ).join('');

  strip.querySelectorAll('.strip-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectPizza(Number(btn.dataset.pizzaIndex));
    });
  });
}

function updateShowcasePrice() {
  const pizza = SIGNATURE_PIZZAS[state.activePizzaIndex];
  const priceEl = document.getElementById('showcase-price');
  if (!pizza || !priceEl) return;
  const price = state.selectedSize === 'large' ? pizza.largePrice : pizza.price;
  priceEl.textContent = formatPrice(price);
}

function selectPizza(index, immediate = false) {
  const wrapped = (index + SIGNATURE_PIZZAS.length) % SIGNATURE_PIZZAS.length;
  state.activePizzaIndex = wrapped;
  const pizza = SIGNATURE_PIZZAS[wrapped];
  const theme = THEMES[pizza.theme] || THEMES.margherita;

  // Dynamic theme swap on root element
  document.documentElement.setAttribute('data-theme', pizza.theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', theme.bg);
  if (glBackdrop) glBackdrop.setAccent(theme.accentRgb);

  const info = document.getElementById('showcase-info');
  const img = document.getElementById('showcase-pizza-img');
  const bgWord = document.getElementById('showcase-bg-word');
  const counter = document.getElementById('showcase-counter');

  if (counter) counter.textContent = `${pizza.num} / 0${SIGNATURE_PIZZAS.length}`;

  document.querySelectorAll('.strip-item').forEach((el, idx) => {
    const active = idx === wrapped;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-selected', String(active));
  });

  const applyContent = () => {
    if (bgWord) bgWord.textContent = pizza.bgWord;
    if (img) {
      img.src = pizza.image;
      img.alt = `${pizza.title} ${pizza.italicSub}`;
    }

    const tagsEl = document.getElementById('showcase-tags');
    if (tagsEl) {
      tagsEl.innerHTML = pizza.tags.map((t) => `<span class="tag-pill">${t}</span>`).join('');
    }

    const titleEl = document.getElementById('showcase-title');
    if (titleEl) titleEl.textContent = pizza.title;

    const subEl = document.getElementById('showcase-italic-sub');
    if (subEl) subEl.textContent = pizza.italicSub;

    const descEl = document.getElementById('showcase-desc');
    if (descEl) descEl.textContent = pizza.description;

    const specsEl = document.getElementById('showcase-specs');
    if (specsEl) {
      specsEl.innerHTML = pizza.specs
        .map(
          (s) => `
          <div class="spec-pill">
            <span class="mono">${s.key}</span>
            <strong>${s.val}</strong>
          </div>
        `
        )
        .join('');
    }

    const ingEl = document.getElementById('showcase-ingredients');
    if (ingEl) ingEl.textContent = pizza.ingredients;

    updateShowcasePrice();
  };

  if (immediate || prefersReducedMotion) {
    applyContent();
    return;
  }

  info?.classList.add('is-swapping');
  img?.classList.add('is-swapping');
  window.setTimeout(() => {
    applyContent();
    info?.classList.remove('is-swapping');
    img?.classList.remove('is-swapping');
  }, 210);
}

function initShowcase() {
  buildShowcaseStrip();
  selectPizza(0, true);

  document.getElementById('showcase-prev')?.addEventListener('click', () => {
    selectPizza(state.activePizzaIndex - 1);
  });
  document.getElementById('showcase-next')?.addEventListener('click', () => {
    selectPizza(state.activePizzaIndex + 1);
  });
  document.getElementById('showcase-disc-wrap')?.addEventListener('click', () => {
    selectPizza(state.activePizzaIndex + 1);
  });

  document.querySelectorAll('.size-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedSize = btn.dataset.size || 'standard';
      document.querySelectorAll('.size-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-checked', String(active));
      });
      updateShowcasePrice();
    });
  });

  document.getElementById('showcase-add-btn')?.addEventListener('click', () => {
    const pizza = SIGNATURE_PIZZAS[state.activePizzaIndex];
    const sizeLabel = state.selectedSize === 'large' ? 'Büyük 38 cm' : 'Standart 32 cm';
    const price = state.selectedSize === 'large' ? pizza.largePrice : pizza.price;
    addToCart({
      key: `${pizza.id}_${state.selectedSize}`,
      title: pizza.title,
      meta: sizeLabel,
      price,
    });
  });
}

/* =====================================================================
   SECTION 3: ROUNDED-TOP WARM PAPER EDITORIAL MENU SHEET
   ===================================================================== */
function renderMenuGrid(filter = 'all') {
  const grid = document.getElementById('menu-grid');
  if (!grid) return;

  const items = filter === 'all'
    ? ALL_MENU_ITEMS
    : ALL_MENU_ITEMS.filter((item) => item.category === filter);

  grid.innerHTML = items
    .map((item) => {
      const tagsHtml = (item.tags || [])
        .map((t) => {
          const isAccent = t === 'Şefin Seçimi' || t === 'Acı' || t === 'İmza';
          return `<span class="paper-tag ${isAccent ? 'is-accent' : ''}">${t}</span>`;
        })
        .join('');

      if (item.isPizza) {
        return `
          <article class="menu-card">
            <div class="menu-card-media">
              <img src="${item.image}" alt="${item.title}" loading="lazy" width="600" height="600" />
            </div>
            <div class="menu-card-top">
              <div>
                <h3 class="menu-card-title">${item.title}</h3>
                <p class="menu-card-sub">${item.italicSub}</p>
              </div>
              <div class="menu-card-price"><small>₺</small>${formatPrice(item.price)}</div>
            </div>
            <div class="menu-card-tags">${tagsHtml}</div>
            <p class="menu-card-desc">${item.description}</p>
            <p class="menu-card-ing mono">${item.ingredients}</p>
            <button type="button" class="menu-add-btn" data-menu-add="${item.id}" data-cursor="EKLE">
              <span>Sepete Ekle</span>
              <span aria-hidden="true">+</span>
            </button>
          </article>
        `;
      }

      return `
        <article class="menu-card menu-card-typographic">
          <div class="menu-card-top">
            <div>
              <h3 class="menu-card-title">${item.title}</h3>
              <p class="menu-card-sub">${item.italicSub}</p>
            </div>
            <div class="menu-card-price"><small>₺</small>${formatPrice(item.price)}</div>
          </div>
          <div class="menu-card-tags">${tagsHtml}</div>
          <p class="menu-card-desc">${item.description}</p>
          <p class="menu-card-ing mono">${item.ingredients}</p>
          <button type="button" class="menu-add-btn" data-menu-add="${item.id}" data-cursor="EKLE">
            <span>Sepete Ekle</span>
            <span aria-hidden="true">+</span>
          </button>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-menu-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.menuAdd;
      const found = ALL_MENU_ITEMS.find((i) => i.id === id);
      if (!found) return;
      addToCart({
        key: found.isPizza ? `${found.id}_standard` : found.id,
        title: found.title,
        meta: found.isPizza ? 'Standart 32 cm' : found.italicSub,
        price: found.price,
      });
    });
  });
}

function initMenuFilters() {
  renderMenuGrid('all');
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const filter = chip.dataset.filter || 'all';
      state.activeFilter = filter;
      document.querySelectorAll('.filter-chip').forEach((c) => {
        const active = c === chip;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-selected', String(active));
      });
      renderMenuGrid(filter);
    });
  });
}

/* =====================================================================
   SECTION 4: CRAFT PARALLAX (GSAP ScrollTrigger or Vanilla)
   ===================================================================== */
function initCraftParallax() {
  if (prefersReducedMotion) return;
  if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      const strength = Number(el.dataset.parallax || 0.05) * 180;
      window.gsap.fromTo(
        el,
        { y: -strength },
        {
          y: strength,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
    });
  }
}

/* =====================================================================
   GLASSMORPHISM ORDER CART DRAWER
   ===================================================================== */
function addToCart(entry) {
  const existing = state.cart.find((item) => item.key === entry.key);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ ...entry, qty: 1 });
  }
  saveCart();
  renderCart();
  showToast(`${entry.title} sepete eklendi`);
}

function updateCartQty(key, delta) {
  const idx = state.cart.findIndex((i) => i.key === key);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) {
    state.cart.splice(idx, 1);
  }
  saveCart();
  renderCart();
}

function removeCartItem(key) {
  state.cart = state.cart.filter((i) => i.key !== key);
  saveCart();
  renderCart();
}

function renderCart() {
  const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  const badge = document.getElementById('nav-cart-count');
  if (badge) badge.textContent = String(count);

  const subtotalEl = document.getElementById('cart-subtotal');
  if (subtotalEl) subtotalEl.textContent = `₺${formatPrice(subtotal)}`;

  const list = document.getElementById('cart-items-list');
  const checkoutBtn = document.getElementById('checkout-btn');
  if (!list) return;

  if (state.cart.length === 0) {
    list.innerHTML = `
      <div class="cart-empty">
        <strong>Sepetiniz henüz boş.</strong>
        <p>Taş fırından çıkan imza pizzalarımızdan birini ekleyerek başlayabilirsiniz.</p>
      </div>
    `;
    if (checkoutBtn) checkoutBtn.disabled = true;
    return;
  }

  if (checkoutBtn) checkoutBtn.disabled = false;

  list.innerHTML = state.cart
    .map(
      (item) => `
      <div class="cart-item">
        <div>
          <div class="cart-item-title">${item.title}</div>
          <div class="cart-item-meta mono">${item.meta}</div>
        </div>
        <div class="cart-item-price">₺${formatPrice(item.price * item.qty)}</div>
        <div class="cart-item-controls">
          <div class="qty-group">
            <button type="button" class="qty-btn" data-qty-dec="${item.key}" aria-label="Azalt">−</button>
            <span class="mono">${item.qty}</span>
            <button type="button" class="qty-btn" data-qty-inc="${item.key}" aria-label="Artır">+</button>
          </div>
          <button type="button" class="remove-btn mono" data-remove="${item.key}">Kaldır</button>
        </div>
      </div>
    `
    )
    .join('');

  list.querySelectorAll('[data-qty-dec]').forEach((btn) => {
    btn.addEventListener('click', () => updateCartQty(btn.dataset.qtyDec, -1));
  });
  list.querySelectorAll('[data-qty-inc]').forEach((btn) => {
    btn.addEventListener('click', () => updateCartQty(btn.dataset.qtyInc, 1));
  });
  list.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => removeCartItem(btn.dataset.remove));
  });
}

function openCart() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const toggleBtn = document.getElementById('open-cart-btn');
  if (!drawer || !backdrop) return;
  backdrop.hidden = false;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  toggleBtn?.setAttribute('aria-expanded', 'true');
  if (lenis) lenis.stop();
}

function closeCart() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const toggleBtn = document.getElementById('open-cart-btn');
  if (!drawer || !backdrop) return;
  drawer.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');
  toggleBtn?.setAttribute('aria-expanded', 'false');
  backdrop.hidden = true;
  if (lenis) lenis.start();
}

function initCartDrawer() {
  renderCart();

  document.getElementById('open-cart-btn')?.addEventListener('click', openCart);
  document.getElementById('close-cart-btn')?.addEventListener('click', closeCart);
  document.getElementById('drawer-backdrop')?.addEventListener('click', closeCart);

  document.getElementById('checkout-btn')?.addEventListener('click', () => {
    if (state.cart.length === 0) return;
    document.getElementById('cart-items-list').hidden = true;
    document.getElementById('cart-drawer-foot').hidden = true;
    document.getElementById('cart-confirmed').hidden = false;
    state.cart = [];
    saveCart();
    renderCart();
  });

  document.getElementById('cart-done-reset')?.addEventListener('click', () => {
    document.getElementById('cart-items-list').hidden = false;
    document.getElementById('cart-drawer-foot').hidden = false;
    document.getElementById('cart-confirmed').hidden = true;
    closeCart();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCart();
  });
}

/* =====================================================================
   SECTION 5: 3-STEP INLINE RESERVATION BRIEF + LIVE ISTANBUL CLOCK
   ===================================================================== */
function updateResSummary() {
  const date = document.getElementById('res-date')?.value || '—';
  const time = document.getElementById('res-time')?.value || '—';
  const el = document.getElementById('res-summary');
  if (el) {
    el.textContent = `${date} · ${time} · ${state.resGuests} · ${state.resArea}`;
  }
}

function goResStep(step) {
  state.resStep = step;
  document.querySelectorAll('.res-panel').forEach((panel) => {
    panel.classList.toggle('is-active', panel.dataset.stepPanel === String(step));
  });
  document.querySelectorAll('.res-step-ind').forEach((ind) => {
    const n = Number(ind.dataset.stepInd);
    ind.classList.toggle('is-active', n === step);
    ind.classList.toggle('is-done', n < step || step === 'done');
  });
  if (step === 3) updateResSummary();
}

function initReservation() {
  const dateInput = document.getElementById('res-date');
  if (dateInput && !dateInput.value) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    dateInput.value = d.toISOString().split('T')[0];
  }

  document.querySelectorAll('.guest-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.resGuests = btn.dataset.guests || '2 Kişi';
      document.querySelectorAll('.guest-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  document.querySelectorAll('.area-card').forEach((card) => {
    card.addEventListener('click', () => {
      state.resArea = card.dataset.area || 'Fırın Barı';
      document.querySelectorAll('.area-card').forEach((c) => c.classList.toggle('is-active', c === card));
    });
  });

  document.querySelectorAll('[data-res-next]').forEach((btn) => {
    btn.addEventListener('click', () => {
      goResStep(Number(btn.dataset.resNext));
    });
  });

  document.querySelectorAll('[data-res-prev]').forEach((btn) => {
    btn.addEventListener('click', () => {
      goResStep(Number(btn.dataset.resPrev));
    });
  });

  const form = document.getElementById('reservation-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('res-name')?.value.trim() || '';
    const phone = document.getElementById('res-phone')?.value.trim() || '';
    const errEl = document.getElementById('res-error');

    if (!name || !phone) {
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = 'Lütfen ad soyad ve telefon numaranızı girin.';
      }
      return;
    }

    if (errEl) errEl.hidden = true;

    const date = document.getElementById('res-date')?.value || '';
    const time = document.getElementById('res-time')?.value || '';
    const ref = `R485-${Math.floor(1000 + Math.random() * 9000)}`;

    const doneName = document.getElementById('res-done-name');
    const doneDetail = document.getElementById('res-done-detail');
    const doneRef = document.getElementById('res-done-ref');

    if (doneName) doneName.textContent = name;
    if (doneDetail) {
      doneDetail.textContent = `${date} tarihinde saat ${time} için ${state.resGuests} (${state.resArea}) rezervasyon talebiniz alındı. Kısa süre içinde ${phone} numaranızdan teyit edilecektir.`;
    }
    if (doneRef) doneRef.textContent = `REF: ${ref}`;

    goResStep('done');
  });

  document.getElementById('res-reset-btn')?.addEventListener('click', () => {
    form?.reset();
    if (dateInput) {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      dateInput.value = d.toISOString().split('T')[0];
    }
    goResStep(1);
  });

  // Live Istanbul clock
  const clockEl = document.getElementById('ist-clock');
  if (clockEl) {
    const updateClock = () => {
      try {
        clockEl.textContent = new Intl.DateTimeFormat('tr-TR', {
          timeZone: 'Europe/Istanbul',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }).format(new Date());
      } catch {
        clockEl.textContent = new Date().toLocaleTimeString('tr-TR');
      }
    };
    updateClock();
    window.setInterval(updateClock, 1000);
  }
}

/* =====================================================================
   NAVIGATION & MOBILE MENU
   ===================================================================== */
function initNavigation() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      closeMobileNav();
      smoothScrollTo(target);
    });
  });

  const toggle = document.getElementById('mobile-menu-toggle');
  const drawer = document.getElementById('mobile-nav-drawer');

  function closeMobileNav() {
    drawer?.classList.remove('is-open');
    drawer?.setAttribute('aria-hidden', 'true');
    toggle?.setAttribute('aria-expanded', 'false');
  }

  toggle?.addEventListener('click', () => {
    const isOpen = drawer?.classList.contains('is-open');
    if (isOpen) {
      closeMobileNav();
    } else {
      drawer?.classList.add('is-open');
      drawer?.setAttribute('aria-hidden', 'false');
      toggle.setAttribute('aria-expanded', 'true');
    }
  });
}

/* =====================================================================
   CUSTOM CONTEXTUAL CURSOR (Desktop Only)
   ===================================================================== */
function initCustomCursor() {
  if (window.matchMedia('(hover: none), (pointer: coarse)').matches) return;
  const dot = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  const label = document.getElementById('cursor-label');
  if (!dot || !ring || !label) return;

  document.body.classList.add('has-custom-cursor');

  let mx = -100;
  let my = -100;
  let rx = -100;
  let ry = -100;

  window.addEventListener(
    'pointermove',
    (e) => {
      mx = e.clientX;
      my = e.clientY;
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;

      const target = e.target.closest('[data-cursor]');
      if (target) {
        label.textContent = target.dataset.cursor;
        ring.classList.add('is-active');
      } else {
        ring.classList.remove('is-active');
      }
    },
    { passive: true }
  );

  const follow = () => {
    rx += (mx - rx) * 0.14;
    ry += (my - ry) * 0.14;
    ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
}

/* =====================================================================
   BOOTSTRAP
   ===================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  initSmoothScroll();
  initNavigation();
  initHeroStage();
  initShowcase();
  initMenuFilters();
  initCraftParallax();
  initCartDrawer();
  initReservation();
  initCustomCursor();
  prewarmImages();

  document.documentElement.dataset.appReady = 'true';
  window.clearTimeout(loadTimer);
});
