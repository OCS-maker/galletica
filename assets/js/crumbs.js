/* Galletica — the GCa logo made of crumbs (WebGL points + a tiny spring simulation). */
(() => {
  'use strict';
  const wrap = document.getElementById('crumbsWrap');
  const canvas = document.getElementById('crumbs');
  const sym = document.getElementById('sym-logo');
  if (!wrap || !canvas || !sym) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = !RM && canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) { document.documentElement.classList.add('no-webgl'); return; }

  const vb = sym.getAttribute('viewBox').trim().split(/\s+/).map(Number);
  const blobD = sym.querySelector('.logo-blob').getAttribute('d');
  const letD = sym.querySelector('.logo-letters').getAttribute('d');

  const VS = `
    attribute vec2 a_pos; attribute vec3 a_col; attribute float a_size;
    uniform vec2 u_res; uniform float u_dpr;
    varying vec3 v_col;
    void main() {
      vec2 c = (a_pos / u_res) * 2.0 - 1.0;
      gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
      gl_PointSize = a_size * u_dpr;
      v_col = a_col;
    }`;
  const FS = `
    precision mediump float;
    varying vec3 v_col;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.32, r);
      gl_FragColor = vec4(v_col * a, a);
    }`;
  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { document.documentElement.classList.add('no-webgl'); return; }
  gl.useProgram(prog);
  const loc = { pos: gl.getAttribLocation(prog, 'a_pos'), col: gl.getAttribLocation(prog, 'a_col'), size: gl.getAttribLocation(prog, 'a_size'), res: gl.getUniformLocation(prog, 'u_res'), dpr: gl.getUniformLocation(prog, 'u_dpr') };
  const bPos = gl.createBuffer(), bCol = gl.createBuffer(), bSize = gl.createBuffer();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const REDS = ['#8D191C', '#A3232A', '#B5302F', '#741418'].map(hex);
  const CREAMS = ['#FFF6DB', '#FFEBC7', '#FFFDF4'].map(hex);
  const TAN = hex('#CBBA9E');

  let W = 0, H = 0, dpr = 1, N = 0;
  let P, V, HOME, PH, started = false, t0 = 0;
  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, lx: -1e4, ly: -1e4 };

  function build() {
    const r = wrap.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    const size = Math.min(W * 0.82, H * 0.8, 640);
    const ow = Math.ceil(size), oh = Math.ceil(size * vb[3] / vb[2]);
    const off = document.createElement('canvas'); off.width = ow; off.height = oh;
    const c = off.getContext('2d', { willReadFrequently: true });
    const k = ow / vb[2];
    c.setTransform(k, 0, 0, k, -vb[0] * k, -vb[1] * k);
    c.fillStyle = '#ff0000'; c.fill(new Path2D(blobD));
    c.fillStyle = '#00ff00'; c.fill(new Path2D(letD), 'evenodd');
    const img = c.getImageData(0, 0, ow, oh).data;
    const step = size < 380 ? 3.3 : size < 520 ? 3 : 2.75;
    const ox = (W - ow) / 2, oy = (H - oh) / 2;
    const pts = [];
    for (let y = 0; y < oh; y += step) {
      for (let x = (Math.floor(y / step) % 2) * step * 0.5; x < ow; x += step) {
        const jx = x + (Math.random() - 0.5) * step * 0.5, jy = y + (Math.random() - 0.5) * step * 0.5;
        const i = (Math.min(oh - 1, Math.max(0, jy | 0)) * ow + Math.min(ow - 1, Math.max(0, jx | 0))) * 4;
        if (img[i + 3] < 120) continue;
        const letter = img[i + 1] > img[i];
        pts.push([ox + jx, oy + jy, letter]);
      }
    }
    N = pts.length;
    P = new Float32Array(N * 2); V = new Float32Array(N * 2); HOME = new Float32Array(N * 2); PH = new Float32Array(N);
    const COL = new Float32Array(N * 3), SIZE = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const [x, y, letter] = pts[i];
      HOME[i * 2] = x; HOME[i * 2 + 1] = y;
      const a = Math.random() * Math.PI * 2, rr = Math.max(W, H) * (0.45 + Math.random() * 0.5);
      P[i * 2] = started ? x : W / 2 + Math.cos(a) * rr; P[i * 2 + 1] = started ? y : H / 2 + Math.sin(a) * rr;
      PH[i] = Math.random() * Math.PI * 2;
      const col = letter ? CREAMS[(Math.random() * CREAMS.length) | 0] : (Math.random() < 0.05 ? TAN : REDS[(Math.random() * REDS.length) | 0]);
      COL.set(col, i * 3);
      SIZE[i] = step * (letter ? 1.5 : 1.32) * (0.85 + Math.random() * 0.35);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bCol); gl.bufferData(gl.ARRAY_BUFFER, COL, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bSize); gl.bufferData(gl.ARRAY_BUFFER, SIZE, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW);
    gl.uniform2f(loc.res, W, H); gl.uniform1f(loc.dpr, dpr);
  }

  function frame(now) {
    if (!running) return;
    const t = (now - t0) / 1000;
    const spring = 0.0035 + 0.0125 * Math.min(1, t / 1.6);
    const R = Math.min(120, Math.max(70, W * 0.08)), R2 = R * R;
    mouse.vx *= 0.9; mouse.vy *= 0.9;
    for (let i = 0; i < N; i++) {
      const ix = i * 2, iy = ix + 1;
      const hx = HOME[ix] + Math.sin(t * 0.9 + PH[i]) * 0.7;
      const hy = HOME[iy] + Math.cos(t * 0.8 + PH[i] * 1.3) * 0.7;
      let vx = V[ix], vy = V[iy];
      const dx = P[ix] - mouse.x, dy = P[iy] - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < R2) {
        const d = Math.sqrt(d2) + 0.01, f = 1 - d / R, push = f * f * 4.2;
        vx += (dx / d) * push - (dy / d) * push * 0.55 + mouse.vx * f * 0.08;
        vy += (dy / d) * push + (dx / d) * push * 0.55 + mouse.vy * f * 0.08;
      }
      vx += (hx - P[ix]) * spring; vy += (hy - P[iy]) * spring;
      vx *= 0.885; vy *= 0.885;
      P[ix] += vx; P[iy] += vy; V[ix] = vx; V[iy] = vy;
    }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P);
    gl.enableVertexAttribArray(loc.pos); gl.vertexAttribPointer(loc.pos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bCol); gl.enableVertexAttribArray(loc.col); gl.vertexAttribPointer(loc.col, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bSize); gl.enableVertexAttribArray(loc.size); gl.vertexAttribPointer(loc.size, 1, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, N);
    requestAnimationFrame(frame);
  }

  let running = false;
  function start() { if (running) return; running = true; if (!started) { started = true; t0 = performance.now(); } requestAnimationFrame(frame); }
  function stop() { running = false; }

  build();
  new IntersectionObserver(([en]) => { en.isIntersecting ? start() : stop(); }, { rootMargin: '120px' }).observe(wrap);
  let rt;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(build, 150); }).observe(wrap);
  wrap.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (mouse.lx > -1e3) { mouse.vx = x - mouse.lx; mouse.vy = y - mouse.ly; }
    mouse.x = x; mouse.y = y; mouse.lx = x; mouse.ly = y;
  });
  wrap.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; mouse.lx = mouse.ly = -1e4; });
})();
