// Portafolio de Nicolás Richardson. Sin dependencias.
(() => {
  'use strict';
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const TINTA = '#17120a';

  /* Títulos que llenan el ancho usando el eje de ancho de la letra */
  function ajustar(el) {
    const caja = el.parentElement, e = getComputedStyle(caja);
    const ancho = caja.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight);
    el.style.display = 'inline-block';
    el.style.fontSize = '';
    const base = parseFloat(getComputedStyle(el).fontSize);
    const medir = (w) => { el.style.fontStretch = w + '%'; return el.getBoundingClientRect().width; };
    let lo = 50, hi = 150;
    if (medir(hi) > ancho) {
      if (medir(lo) < ancho) for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; medir(m) > ancho ? hi = m : lo = m; }
      else hi = lo;
    } else lo = hi;
    const w = medir(lo);
    el.style.fontSize = base * Math.min(ancho / w, 1.55) * 0.998 + 'px';
    el.style.display = '';
  }

  /* Nombre como gas ideal: cada molécula viaja en línea recta y rebota en las paredes.
     La posición es función exacta del tiempo, así que invertirlo rearma el nombre. */
  const lienzo = $('#gas'), ctx = lienzo.getContext('2d');
  const curva = $('#curva'), cctx = curva.getContext('2d');
  const TMAX = 6, NX = 32, NY = 14;
  let W, H, dpr, x0, y0, vx, vy, n = 0, img, px, lado, serie = [], escala = (s) => s;
  let t = 0, sentido = 0, previo = 0, raf = 0;

  let sem = 589; // semilla fija: el mismo gas en cada visita
  const azar = () => ((sem = (sem * 48271) % 2147483647) - 1) / 2147483646;
  const gauss = () => Math.sqrt(-2 * Math.log(azar() + 1e-9)) * Math.cos(2 * Math.PI * azar());

  function preparar() {
    const caja = lienzo.parentElement.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.round(caja.width * dpr); H = Math.round(caja.height * dpr);
    lienzo.width = W; lienzo.height = H;
    const cs = getComputedStyle($('.nombre'));
    const izq = parseFloat(cs.left) * dpr, sup = parseFloat(cs.top) * dpr, inf = parseFloat(cs.bottom) * dpr;
    const aw = W - 2 * izq, ah = H - sup - inf;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
    // Las dos líneas llenan el ancho y van juntas, centradas en el alto disponible
    const alto = ah / 2, junta = alto * 0.09;
    const lineas = ['Nicolás', 'Richardson'].map((l) => {
      g.font = `900 100px Anybody`;
      g.letterSpacing = '-1px';
      const m = g.measureText(l), mh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const mw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      let sx = aw / mw, sy = (alto - junta / 2) / mh;
      sy = Math.min(sy, sx * 2.3); sx = Math.min(sx, sy * 1.75);
      return { l, m, sx, sy, usado: sy * mh };
    });
    let arriba = sup + (ah - lineas[0].usado - lineas[1].usado - junta) / 2;
    lineas.forEach(({ l, m, sx, sy, usado }) => {
      g.save();
      g.translate(izq + m.actualBoundingBoxLeft * sx, arriba + m.actualBoundingBoxAscent * sy);
      g.scale(sx, sy); g.fillText(l, 0, 0); g.restore();
      arriba += usado + junta;
    });
    const a = g.getImageData(0, 0, W, H).data;
    let tinta = 0; for (let i = 3; i < a.length; i += 16) if (a[i] > 128) tinta++;
    tinta *= 4;
    // Paso entero: la trama queda pareja, sin rayas
    const paso = Math.max(Math.round(2 + 2 * dpr), Math.ceil(Math.sqrt(tinta / 24000)));
    lado = paso - 1;
    const X = [], Y = [];
    for (let y = 0, f = 0; y < H; y += paso, f++)
      for (let x = (f % 2) * (paso >> 1); x < W; x += paso)
        if (a[((y | 0) * W + (x | 0)) * 4 + 3] > 128) { X.push(x); Y.push(y); }
    n = X.length; x0 = Float32Array.from(X); y0 = Float32Array.from(Y);
    vx = new Float32Array(n); vy = new Float32Array(n); sem = 589;
    const v = Math.min(W * 0.085, 105 * dpr);
    for (let i = 0; i < n; i++) { vx[i] = gauss() * v; vy[i] = gauss() * v; }
    img = ctx.createImageData(W, H); px = new Uint32Array(img.data.buffer);
    $('#moleculas').textContent = n.toLocaleString('es-CL');
    // Curva completa de entropía, calculada una vez
    serie = []; for (let k = 0; k <= 48; k++) serie.push(entropia(k / 48 * TMAX));
    // Se muestra cuánta de la entropía posible ya se ganó: 0 % es el nombre armado
    const s0 = serie[0], s1 = Math.max(...serie); escala = (s) => Math.min(1, Math.max(0, (s - s0) / (s1 - s0)));
    serie = serie.map(escala);
    const r = curva.getBoundingClientRect();
    curva.width = r.width * dpr; curva.height = r.height * dpr;
  }
  const doblar = (p, L) => { p = p % (2 * L); if (p < 0) p += 2 * L; return p > L ? 2 * L - p : p; };
  const celdas = new Float64Array(NX * NY);
  const S = () => { let s = 0; for (const c of celdas) if (c) { const p = c / n; s -= p * Math.log(p); } return s / Math.log(NX * NY); };
  function entropia(T) {
    celdas.fill(0);
    for (let i = 0; i < n; i++) {
      const x = doblar(x0[i] + vx[i] * T, W - 1), y = doblar(y0[i] + vy[i] * T, H - 1);
      celdas[((y / H * NY) | 0) * NX + ((x / W * NX) | 0)]++;
    }
    return S();
  }
  function dibujar() {
    px.fill(0); celdas.fill(0);
    const col = 0xff0a1217, mx = W - lado, my = H - lado;
    for (let i = 0; i < n; i++) {
      const x = doblar(x0[i] + vx[i] * t, mx) | 0, y = doblar(y0[i] + vy[i] * t, my) | 0;
      celdas[((y / H * NY) | 0) * NX + ((x / W * NX) | 0)]++;
      for (let b = 0, q = y * W + x; b < lado; b++, q += W) for (let c = 0; c < lado; c++) px[q + c] = col;
    }
    ctx.putImageData(img, 0, 0);
    const s = escala(S());
    $('#entropia').textContent = Math.round(s * 100) + ' %';
    $('#tiempo').value = t;
    $('#tiempo').setAttribute('aria-valuetext', t.toFixed(1).replace('.', ',') + ' segundos');
    // Curva
    const w = curva.width, h = curva.height, Yc = (v) => h - 6 * dpr - v * (h - 12 * dpr);
    cctx.clearRect(0, 0, w, h); cctx.strokeStyle = TINTA; cctx.lineJoin = 'round';
    cctx.lineWidth = 2 * dpr; cctx.globalAlpha = 0.3; cctx.beginPath();
    serie.forEach((v, k) => cctx.lineTo(k / 48 * w, Yc(v))); cctx.stroke();
    cctx.globalAlpha = 1; cctx.lineWidth = 3 * dpr; cctx.beginPath();
    serie.forEach((v, k) => { if (k / 48 * TMAX <= t) cctx.lineTo(k / 48 * w, Yc(v)); });
    cctx.lineTo(t / TMAX * w, Yc(s)); cctx.stroke();
    cctx.fillStyle = TINTA; cctx.beginPath(); cctx.arc(Math.min(Math.max(t / TMAX * w, 5 * dpr), w - 5 * dpr), Yc(s), 5 * dpr, 0, 7); cctx.fill();
  }
  const rotulo = () => { $('#soltar').textContent = sentido > 0 || (sentido === 0 && t > 0) ? 'Invertir el tiempo' : 'Soltar el gas'; };
  function cuadro(ahora) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, ahora - previo) / 1000); previo = ahora;
    t += dt * sentido * (sentido < 0 ? 1.5 : 1);
    if (sentido < 0 && t <= 0) { t = 0; sentido = 0; rotulo(); }
    if (sentido > 0 && t >= TMAX) { t = TMAX; sentido = 0; rotulo(); }
    dibujar();
    if (sentido) raf = requestAnimationFrame(cuadro);
  }
  function andar(s) { sentido = s; rotulo(); previo = performance.now(); if (!raf) raf = requestAnimationFrame(cuadro); }

  $('#soltar').addEventListener('click', () => andar(sentido > 0 || (sentido === 0 && t > 0) ? -1 : 1));
  $('#tiempo').addEventListener('input', (e) => { sentido = 0; t = +e.target.value; rotulo(); dibujar(); });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; } else if (e.isIntersecting && sentido && !raf) andar(sentido); }).observe(lienzo);

  /* Dibujos de datos */
  $('#citas').innerHTML = Array.from({ length: 32 }, (_, i) => `<li style="--i:${i}"><i></i><i></i><i></i><i></i><i></i><i></i></li>`).join('');
  $('#vasos').innerHTML = Array.from({ length: 20 }, (_, i) => `<li style="--t:${Math.round(i / 19 * 92)}"${i === 11 ? ' class="error"' : ''}></li>`).join('');
  /* Videos: solo se cargan y corren cuando están a la vista */
  let pausados = quieto; const aLaVista = new Set(), boton = $('#pausa');
  const videos = $$('video[data-v]');
  const correr = (v) => { if (!pausados) v.play().catch(() => {}); };
  const ioV = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) { aLaVista.add(v); correr(v); } else { aLaVista.delete(v); v.pause(); }
  }), { threshold: 0.2 });
  videos.forEach((v) => { v.muted = v.loop = v.playsInline = true; v.preload = 'none'; ioV.observe(v); });
  const pintarPausa = () => { const r = pausados ? 'Reproducir videos' : 'Pausar videos'; boton.classList.toggle('pausado', pausados); boton.setAttribute('aria-label', r); boton.title = r; };
  pintarPausa();
  boton.addEventListener('click', () => { pausados = !pausados; pintarPausa(); aLaVista.forEach((v) => pausados ? v.pause() : correr(v)); });

  /* Visor: avanza solo mientras está a la vista, hasta que la persona elige */
  const enlaces = $$('#lista a'), marco = $('.marco'), DURA = 9000;
  let actual = -1, solo = !quieto, va = 0, ult = 0, visible = false, rv = 0;
  function mostrar(i, desdeClic) {
    actual = (i + enlaces.length) % enlaces.length; va = 0;
    enlaces.forEach((a, k) => {
      const si = k === actual; document.getElementById(a.hash.slice(1)).classList.toggle('activo', si);
      if (si) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      a.style.setProperty('--p', solo ? 0 : 1);
    });
    const a = enlaces[actual], l = a.parentElement;
    if (l.scrollWidth > l.clientWidth) l.scrollTo({ left: a.offsetLeft - 20, behavior: quieto ? 'auto' : 'smooth' });
    const v = document.getElementById(a.hash.slice(1)).querySelector('video');
    if (v && v.readyState) v.currentTime = 0;
    if (desdeClic) history.replaceState(null, '', a.hash);
  }
  function parar() { solo = false; enlaces[actual].style.setProperty('--p', 1); }
  function avanzar(ahora) {
    rv = 0; if (!solo || !visible) return;
    if (!pausados) va += Math.min(100, Math.max(0, ahora - ult)); ult = ahora;
    if (va >= DURA) mostrar(actual + 1); else enlaces[actual].style.setProperty('--p', va / DURA);
    rv = requestAnimationFrame(avanzar);
  }
  enlaces.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); solo = false; mostrar(i, true); }));
  $('#lista').addEventListener('keydown', (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); solo = false; mostrar(actual + d, true); enlaces[actual].focus();
  });
  marco.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) parar(); });
  const deHash = () => enlaces.findIndex((a) => a.hash === location.hash);
  if (deHash() >= 0) { solo = false; mostrar(deHash()); marco.scrollIntoView(); } else mostrar(0);
  addEventListener('hashchange', () => { if (deHash() >= 0) { solo = false; mostrar(deHash()); } });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; ult = performance.now(); if (visible && solo && !rv) rv = requestAnimationFrame(avanzar); }, { threshold: 0.4 }).observe(marco);

  /* Arranque, cuando la letra ya está */
  let anchoPrevio = 0;
  function medirTodo() { $$('.ajusta').forEach(ajustar); preparar(); dibujar(); anchoPrevio = innerWidth; }
  Promise.all([document.fonts.load('900 100px Anybody', 'Nicolás'), document.fonts.load('800 100px Anybody')]).catch(() => {}).then(() => {
    $('#experimento').hidden = false;
    document.documentElement.classList.add('vivo');
    if (!quieto) t = 2.6;
    medirTodo();
    if (!quieto) setTimeout(() => andar(-1), 350);
    rotulo();
    let espera;
    addEventListener('resize', () => { if (innerWidth === anchoPrevio) return; clearTimeout(espera); espera = setTimeout(medirTodo, 160); });
  });
})();
