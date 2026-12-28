/**
 * Lightweight 2D Canvas Particle Layer (CrowdZone pattern)
 * Renders subtle warm oven embers and fine semolina flour motes drifting upward,
 * boosted subtly by scroll velocity. Capped particle count by device class.
 */
export function initParticles2D(canvas) {
  if (!canvas) return null;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    canvas.style.display = 'none';
    return null;
  }

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;

  const isMobile = window.innerWidth < 768;
  const count = isMobile ? 28 : 65;

  let width = 1;
  let height = 1;
  let dpr = 1;
  let scrollBoost = 0;
  let opacity = 1;
  let targetOpacity = 1;

  const particles = Array.from({ length: count }, (_, idx) => {
    const isEmber = idx % 3 === 0;
    return {
      x: Math.random(),
      y: Math.random(),
      r: isEmber ? 1.1 + Math.random() * 1.9 : 0.8 + Math.random() * 1.6,
      vy: isEmber ? 0.018 + Math.random() * 0.032 : 0.008 + Math.random() * 0.018,
      vx: (Math.random() - 0.5) * 0.012,
      wobble: Math.random() * Math.PI * 2,
      alpha: isEmber ? 0.25 + Math.random() * 0.45 : 0.12 + Math.random() * 0.25,
      isEmber,
    };
  });

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();

  let rafId = null;
  let last = performance.now();
  let running = true;

  function tick(now) {
    if (!running) return;
    const dt = Math.min((now - last) * 0.001, 0.05);
    last = now;

    scrollBoost *= 0.92;
    opacity += (targetOpacity - opacity) * 0.1;

    ctx.clearRect(0, 0, width, height);

    if (opacity > 0.02) {
      const speedMult = 1 + Math.min(Math.abs(scrollBoost) * 0.025, 3.5);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.wobble += dt * 1.1;
        p.y -= p.vy * dt * speedMult;
        p.x += (p.vx + Math.sin(p.wobble) * 0.006) * dt;

        if (p.y < -0.04) {
          p.y = 1.04;
          p.x = Math.random();
        }
        if (p.x < -0.04) p.x = 1.04;
        if (p.x > 1.04) p.x = -0.04;

        const px = p.x * width;
        const py = p.y * height;
        const a = p.alpha * opacity;

        if (p.isEmber) {
          ctx.fillStyle = `rgba(255, 209, 102, ${a.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(255, 249, 242, ${a.toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
    } else {
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  rafId = requestAnimationFrame(tick);

  return {
    addScrollVelocity(v) {
      scrollBoost = v;
    },
    setOpacity(val) {
      targetOpacity = val;
    },
    destroy() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
