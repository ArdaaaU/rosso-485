/**
 * WebGL2 Ambient Shader Backdrop (designflux.io pattern)
 * Pure GLSL ES 3.00 fragment shader: 3D FBM domain-warped topographic contours
 * with screen-space derivative anti-aliasing (fwidth), pointer repulsion,
 * scroll drift, section mask visibility, and 8x8 FBO pre-warming.
 */
export function initWebGLBackdrop(canvas, options = {}) {
  if (!canvas) return null;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false,
  });

  if (!gl) {
    // Graceful silent fallback when WebGL2 is unavailable
    canvas.style.display = 'none';
    return null;
  }

  const vertSrc = `#version 300 es
    precision highp float;
    const vec2 POS[3] = vec2[3](
      vec2(-1.0, -1.0),
      vec2( 3.0, -1.0),
      vec2(-1.0,  3.0)
    );
    out vec2 vUv;
    void main() {
      vec2 p = POS[gl_VertexID];
      vUv = p * 0.5 + 0.5;
      gl_Position = vec4(p, 0.0, 1.0);
    }
  `;

  const fragSrc = `#version 300 es
    precision highp float;

    uniform vec2 uResolution;
    uniform float uTime;
    uniform vec2 uMouse;
    uniform float uScroll;
    uniform float uVisibility;
    uniform vec3 uAccentColor;

    in vec2 vUv;
    out vec4 fragColor;

    // 3D value noise helpers
    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float noise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);

      float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
      float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

      float nx00 = mix(n000, n100, f.x);
      float nx10 = mix(n010, n110, f.x);
      float nx01 = mix(n001, n101, f.x);
      float nx11 = mix(n011, n111, f.x);
      float nxy0 = mix(nx00, nx10, f.y);
      float nxy1 = mix(nx01, nx11, f.y);

      return mix(nxy0, nxy1, f.z);
    }

    float fbm(vec3 p) {
      float sum = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 4; i++) {
        sum += amp * noise(p);
        p = p * 2.03 + vec3(17.1, 31.7, 9.4);
        amp *= 0.5;
      }
      return sum;
    }

    void main() {
      vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
      vec2 p = (vUv - 0.5) * aspect * 2.35;

      // Subtle pointer repulsion field
      vec2 m = (uMouse - 0.5) * aspect * 2.35;
      vec2 toMouse = p - m;
      float dist = length(toMouse);
      float repel = exp(-dist * dist * 3.8) * 0.24;
      p += normalize(toMouse + 0.0001) * repel;

      // Scroll drift
      float drift = uScroll * 0.65;
      float t = uTime * 0.095;

      // Domain-warped 3D FBM heightfield
      vec3 q = vec3(p.x + drift * 0.25, p.y - drift * 0.4, t);
      float warp = fbm(q + vec3(0.0, 1.8, t * 0.5));
      float field = fbm(q + vec3(warp * 1.15, -warp * 0.85, t * 0.35));

      // Anti-aliased topographic contour lines via fwidth()
      float contourFreq = 13.0;
      float level = field * contourFreq;
      float distToLine = abs(fract(level - 0.5) - 0.5);
      float aa = max(fwidth(level), 0.0001);
      float line = 1.0 - smoothstep(0.0, aa * 1.35, distToLine);

      // Emphasize every 4th major contour ring
      float majorLevel = field * (contourFreq * 0.25);
      float majorDist = abs(fract(majorLevel - 0.5) - 0.5);
      float majorAa = max(fwidth(majorLevel), 0.0001);
      float majorLine = 1.0 - smoothstep(0.0, majorAa * 1.8, majorDist);

      // Vignette keeps center calm behind focal pizza
      float vig = smoothstep(1.9, 0.35, length((vUv - 0.5) * vec2(1.15, 1.05)));
      float alpha = (line * 0.14 + majorLine * 0.24) * vig * uVisibility;

      // Warm charcoal + active accent sheen
      vec3 lineCol = mix(vec3(1.0, 0.96, 0.90), uAccentColor, 0.55 + majorLine * 0.35);

      fragColor = vec4(lineCol * alpha, alpha);
    }
  `;

  function compileShader(type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('WebGL2 shader compile failed:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vs = compileShader(gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('WebGL2 program link failed:', gl.getProgramInfoLog(program));
    return null;
  }

  const uniforms = {
    uResolution: gl.getUniformLocation(program, 'uResolution'),
    uTime: gl.getUniformLocation(program, 'uTime'),
    uMouse: gl.getUniformLocation(program, 'uMouse'),
    uScroll: gl.getUniformLocation(program, 'uScroll'),
    uVisibility: gl.getUniformLocation(program, 'uVisibility'),
    uAccentColor: gl.getUniformLocation(program, 'uAccentColor'),
  };

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.useProgram(program);

  const state = {
    width: 1,
    height: 1,
    time: 0,
    mouseX: 0.5,
    mouseY: 0.5,
    targetMouseX: 0.5,
    targetMouseY: 0.5,
    scroll: 0,
    targetScroll: 0,
    visibility: 1,
    targetVisibility: 1,
    accent: options.initialAccent ? [...options.initialAccent] : [1.0, 0.82, 0.40],
    targetAccent: options.initialAccent ? [...options.initialAccent] : [1.0, 0.82, 0.40],
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    state.width = w;
    state.height = h;
  }

  // Pre-warm shader into an offscreen 8x8 FBO (Lysmark rehearse pattern)
  function rehearse() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, 8, 8);
    gl.uniform2f(uniforms.uResolution, 8, 8);
    gl.uniform1f(uniforms.uTime, 0.1);
    gl.uniform2f(uniforms.uMouse, 0.5, 0.5);
    gl.uniform1f(uniforms.uScroll, 0.0);
    gl.uniform1f(uniforms.uVisibility, 1.0);
    gl.uniform3fv(uniforms.uAccentColor, state.accent);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
  }

  function renderFrame() {
    gl.viewport(0, 0, state.width, state.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(uniforms.uResolution, state.width, state.height);
    gl.uniform1f(uniforms.uTime, state.time);
    gl.uniform2f(uniforms.uMouse, state.mouseX, state.mouseY);
    gl.uniform1f(uniforms.uScroll, state.scroll);
    gl.uniform1f(uniforms.uVisibility, state.visibility);
    gl.uniform3fv(uniforms.uAccentColor, state.accent);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  rehearse();
  resize();
  renderFrame();

  let rafId = null;
  let last = performance.now();
  let running = !prefersReduced;

  function tick(now) {
    if (!running) return;
    const dt = Math.min((now - last) * 0.001, 0.05);
    last = now;
    state.time += dt;
    state.mouseX += (state.targetMouseX - state.mouseX) * 0.06;
    state.mouseY += (state.targetMouseY - state.mouseY) * 0.06;
    state.scroll += (state.targetScroll - state.scroll) * 0.08;
    state.visibility += (state.targetVisibility - state.visibility) * 0.1;
    state.accent[0] += (state.targetAccent[0] - state.accent[0]) * 0.06;
    state.accent[1] += (state.targetAccent[1] - state.accent[1]) * 0.06;
    state.accent[2] += (state.targetAccent[2] - state.accent[2]) * 0.06;

    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  const onPointerMove = (e) => {
    state.targetMouseX = e.clientX / Math.max(window.innerWidth, 1);
    state.targetMouseY = 1 - e.clientY / Math.max(window.innerHeight, 1);
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
    } else if (!prefersReduced) {
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);

  if (running) {
    rafId = requestAnimationFrame(tick);
  }

  return {
    setScroll(progress) {
      state.targetScroll = progress;
      if (prefersReduced) {
        state.scroll = progress;
        renderFrame();
      }
    },
    setVisibility(val) {
      state.targetVisibility = val;
      if (prefersReduced) {
        state.visibility = val;
        renderFrame();
      }
    },
    setAccent(rgb) {
      if (!rgb || rgb.length < 3) return;
      state.targetAccent = [rgb[0], rgb[1], rgb[2]];
      if (prefersReduced) {
        state.accent = [rgb[0], rgb[1], rgb[2]];
        renderFrame();
      }
    },
    destroy() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteVertexArray(vao);
    },
  };
}
