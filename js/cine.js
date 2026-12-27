// Portafolio · "Sala de proyección"
// Créditos de apertura, revelado de títulos, visor con detección simulada,
// timecode y retícula. Todo respeta prefers-reduced-motion.
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.23,1,.32,1)';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- Títulos: palabras enmascaradas ----------
     Mantiene el texto accesible: el título conserva aria-label con el texto completo. */
  function split(el) {
    const tmp = el.cloneNode(true);
    tmp.querySelectorAll('br').forEach((br) => br.replaceWith(' '));
    el.setAttribute('aria-label', tmp.textContent.replace(/\s+/g, ' ').trim());
    let i = 0;
    const walk = (node, acento) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.nodeValue.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'w' + (acento ? ' acento' : '');
            w.setAttribute('aria-hidden', 'true');
            const s = document.createElement('span');
            s.textContent = part;
            s.style.setProperty('--i', i++);
            w.appendChild(s);
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') {
          walk(n, acento || n.tagName === 'EM');
        }
      });
    };
    walk(el, false);
  }
  $$('[data-split]').forEach(split);

  // Títulos de sección: se revelan una vez al entrar en pantalla
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('visto');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('[data-split]:not(.titulo), .pelicula').forEach((el) => io.observe(el));

  // Sin puntero fino no hay hover: la caja de detección de cada caso se enciende al centrarlo
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const ioCasos = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('enfocada'); ioCasos.unobserve(e.target); }
    }), { rootMargin: '-35% 0px -35% 0px' });
    $$('.card').forEach((c) => ioCasos.observe(c));
  }

  /* ---------- Portada: un solo momento orquestado ---------- */
  const titulo = $('.titulo');
  function entrarPortada() {
    titulo.classList.add('visto');
    if (reduced) return;
    $('.video-wrap').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1200, easing: 'ease-out', fill: 'backwards' });
    const piezas = ['.bajada', '.hero .acciones', '.stats'].map((s) => $(s));
    piezas.forEach((el, k) => el.animate(
      [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, delay: 380 + k * 110, easing: EASE, fill: 'backwards' }));
    $('nav').animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 700, delay: 150, easing: EASE, fill: 'backwards' });
  }

  // Créditos de apertura: bandas negras que se abren como el telón de un cine.
  // Una vez por sesión, se salta con un toque o una tecla.
  let visto = false;
  try { visto = sessionStorage.getItem('apertura') === '1'; } catch (_) {}
  if (reduced || visto || location.hash) {
    entrarPortada();
  } else {
    try { sessionStorage.setItem('apertura', '1'); } catch (_) {}
    const ap = document.createElement('div');
    ap.className = 'apertura';
    ap.setAttribute('aria-hidden', 'true');
    ap.innerHTML = '<div class="banda b1"></div><div class="banda b2"></div>' +
      '<p class="credito">NIKOLAS PRESENTA<small>visión computacional aplicada</small></p>';
    document.body.appendChild(ap);
    const cred = $('.credito', ap);
    const anims = [
      cred.animate([{ opacity: 0, letterSpacing: '.5em' }, { opacity: 1, letterSpacing: '.32em', offset: .35 },
        { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 1150, easing: 'ease-out', fill: 'forwards' }),
      $('.b1', ap).animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }],
        { duration: 750, delay: 1000, easing: 'cubic-bezier(.77,0,.175,1)', fill: 'forwards' }),
      $('.b2', ap).animate([{ transform: 'none' }, { transform: 'translateY(101%)' }],
        { duration: 750, delay: 1000, easing: 'cubic-bezier(.77,0,.175,1)', fill: 'forwards' }),
    ];
    let listo = false, entro = false;
    const entrar = () => { if (!entro) { entro = true; clearTimeout(tEntrar); entrarPortada(); } };
    const tEntrar = setTimeout(entrar, 1150);
    const fin = () => {
      if (listo) return; listo = true;
      ap.remove();
      removeEventListener('keydown', saltar);
    };
    // El toque se queda en la apertura (no activa lo que hay debajo) y la salta entera
    const saltar = () => { anims.forEach((a) => a.finish()); entrar(); };
    ap.addEventListener('pointerdown', saltar, { once: true });
    addEventListener('keydown', saltar, { once: true });
    anims[2].finished.then(fin, fin);
  }

  /* ---------- Visor: carretera con detección simulada ---------- */
  const wrap = $('.video-wrap');
  const cv = $('.escena', wrap);
  const ctx = cv && cv.getContext('2d');
  const tcEl = $('.hud-tc b');
  const nEl = $('.hud-n');
  if (!ctx) return;

  const CLASES = [
    { cod: 'D00', nom: 'grieta', col: '#38bdf8', tipo: 'grieta' },
    { cod: 'D10', nom: 'transversal', col: '#38bdf8', tipo: 'trans' },
    { cod: 'D20', nom: 'cocodrilo', col: '#34d399', tipo: 'coco' },
    { cod: 'D40', nom: 'bache', col: '#818cf8', tipo: 'bache' },
  ];
  // Generador pseudoaleatorio con semilla: la escena se ve igual en cada carga
  let semilla = 7;
  const rnd = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646;

  const LEJOS = 30, CERCA = 0.9, VEL = 4.2; // unidades de carretera
  let W = 0, H = 0, dpr = 1, objs = [], recorrido = 0, deteccion = 0, nPrevio = -1;
  const fondo = document.createElement('canvas'); // cielo y ciudad, pintados una vez por tamaño
  const fctx = fondo.getContext('2d');

  function nuevo(D) {
    const c = CLASES[Math.floor(rnd() * CLASES.length)];
    const forma = [];
    const n = 7 + Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) forma.push([rnd() * 2 - 1, rnd() * 2 - 1]);
    return { c, D, X: (rnd() * 1.4 - 0.7), ang: rnd() * Math.PI, forma,
             conf: 0.62 + rnd() * 0.33, tam: c.tipo === 'bache' ? 0.22 + rnd() * 0.12 : 0.42 + rnd() * 0.3 };
  }
  function sembrar() { objs = []; for (let D = 3; D < LEJOS; D += 2.6 + rnd() * 1.8) objs.push(nuevo(D)); }

  function medir() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    // En Android la barra de direcciones dispara resize al hacer scroll: si no cambió, no se toca
    if (w === cv.width && h === cv.height) return false;
    W = r.width; H = r.height;
    cv.width = fondo.width = w; cv.height = fondo.height = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pintarFondo();
    return true;
  }

  function pintarFondo() {
    const hy = H * (H > W ? 0.3 : 0.42);
    const g = fctx.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, '#070c18'); g.addColorStop(1, '#14223d');
    fctx.fillStyle = g; fctx.fillRect(0, 0, W, hy + 1);
    fctx.fillStyle = '#0c1527';
    let sx = 0; semillaCiudad = 3;
    while (sx < W) {
      const bw = 18 + rc() * 46, bh = 10 + rc() * H * 0.14;
      fctx.fillRect(sx, hy - bh, bw - 3, bh); sx += bw;
    }
    fctx.fillStyle = '#080d18'; fctx.fillRect(0, hy, W, H - hy);
  }

  function dibujar(t) {
    const vertical = H > W;
    const hy = H * (vertical ? 0.3 : 0.42);
    // En pantallas anchas el camino se corre a la derecha para dejar aire al título
    const vx = W * (W > H * 1.3 ? 0.64 : 0.5) + Math.sin(t * 0.00035) * W * 0.018;
    const half = vertical ? W * 1.1 : W * 0.7; // media calzada a distancia 1
    const Y = (D) => hy + (H - hy) / D;
    const X = (x, D) => vx + (x * half) / D;

    // Cielo, ciudad y suelo (prerenderizados)
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fondo, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Calzada
    const rg = ctx.createLinearGradient(0, hy, 0, H);
    rg.addColorStop(0, '#1e2840'); rg.addColorStop(1, '#2a3550');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(X(-1, LEJOS), Y(LEJOS)); ctx.lineTo(X(1, LEJOS), Y(LEJOS));
    ctx.lineTo(X(1, 0.6), Y(0.6)); ctx.lineTo(X(-1, 0.6), Y(0.6)); ctx.closePath(); ctx.fill();
    // Brillo del horizonte
    const hg = ctx.createLinearGradient(0, hy - 30, 0, hy + 20);
    hg.addColorStop(0, 'rgba(56,189,248,0)'); hg.addColorStop(.6, 'rgba(56,189,248,.18)'); hg.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, hy - 30, W, 50);

    // Bordes y eje
    ctx.strokeStyle = 'rgba(226,232,240,.35)'; ctx.lineWidth = 1.5;
    [-0.94, 0.94].forEach((x) => { ctx.beginPath(); ctx.moveTo(X(x, LEJOS), Y(LEJOS)); ctx.lineTo(X(x, 0.6), Y(0.6)); ctx.stroke(); });
    ctx.fillStyle = 'rgba(251,191,36,.55)';
    const paso = 3.2, off = recorrido % paso;
    for (let D = paso - off + 0.6; D < LEJOS; D += paso) {
      const D2 = D + 1.3, w1 = 0.018, w2 = 0.018;
      ctx.beginPath();
      ctx.moveTo(X(-w1, D), Y(D)); ctx.lineTo(X(w1, D), Y(D));
      ctx.lineTo(X(w2, D2), Y(D2)); ctx.lineTo(X(-w2, D2), Y(D2)); ctx.fill();
    }

    // Deterioros + cajas de detección
    deteccion = 0;
    ctx.font = `600 ${Math.max(10, Math.min(13, W / 60))}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'middle';
    objs.sort((a, b) => b.D - a.D);
    objs.forEach((o) => {
      if (o.D > LEJOS || o.D < CERCA) return;
      const cx = X(o.X, o.D), cy = Y(o.D);
      const s = (o.tam * half) / o.D; // tamaño en pantalla
      const sy = s * (H - hy) / half * 0.9; // aplastado por la perspectiva
      ctx.save(); ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(4,7,13,.9)'; ctx.fillStyle = 'rgba(4,7,13,.82)';
      ctx.lineWidth = Math.max(1.4, s * 0.045); ctx.lineJoin = 'round';
      if (o.c.tipo === 'bache') {
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.5, sy * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      } else if (o.c.tipo === 'coco') {
        for (let k = 0; k < o.forma.length - 1; k++) {
          ctx.beginPath();
          ctx.moveTo(o.forma[k][0] * s * 0.5, o.forma[k][1] * sy * 0.3);
          ctx.lineTo(o.forma[k + 1][0] * s * 0.5, o.forma[k + 1][1] * sy * 0.3); ctx.stroke();
        }
      } else {
        const dir = o.c.tipo === 'trans' ? 0 : 1;
        ctx.beginPath();
        o.forma.forEach((p, k) => {
          const u = k / (o.forma.length - 1) - 0.5;
          const px = dir ? p[0] * s * 0.08 + u * s * 0.15 : u * s;
          const py = dir ? u * sy * 0.9 : p[1] * sy * 0.06;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        });
        ctx.stroke();
      }
      ctx.restore();

      if (o.D < 15) {
        deteccion++;
        const bw = o.c.tipo === 'grieta' ? s * 0.42 : s * 1.08;
        const bh = o.c.tipo === 'grieta' ? sy * 1.1 : sy * 0.78;
        const bx = cx - bw / 2, by = cy - bh / 2;
        let a = Math.min(1, (15 - o.D) / 2.5);
        // En vertical el título ocupa la mitad baja: las cajas se apagan antes de llegar a él
        if (vertical) a *= Math.max(0, Math.min(1, (H * 0.56 - by) / (H * 0.08)));
        if (a <= 0) { deteccion--; return; }
        ctx.globalAlpha = a;
        ctx.strokeStyle = o.c.col; ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(bx) + .5, Math.round(by) + .5, Math.round(bw), Math.round(bh));
        const conf = Math.min(0.99, o.conf - 0.12 * (o.D / 15) + Math.sin(t * 0.01 + o.X * 9) * 0.006);
        const txt = `${o.c.cod} ${o.c.nom} ${conf.toFixed(2)}`;
        const tw = ctx.measureText(txt).width + 10, th = Math.max(16, W / 48);
        if (bw > 26) {
          ctx.fillStyle = o.c.col; ctx.fillRect(Math.round(bx), Math.round(by - th), tw, th);
          ctx.fillStyle = '#0b1220'; ctx.fillText(txt, Math.round(bx) + 5, Math.round(by - th / 2) + 1);
        }
        ctx.globalAlpha = 1;
      }
    });

    // Barrido de escaneo
    const per = 2800, fase = (t % per) / per;
    const ly = hy + (H - hy) * fase;
    const sg = ctx.createLinearGradient(0, ly - 40, 0, ly);
    sg.addColorStop(0, 'rgba(56,189,248,0)'); sg.addColorStop(1, 'rgba(56,189,248,.16)');
    ctx.fillStyle = sg; ctx.fillRect(0, ly - 40, W, 40);
    ctx.fillStyle = 'rgba(56,189,248,.45)'; ctx.fillRect(0, ly, W, 1);

    // (la viñeta va en CSS, sobre el canvas)
    if (nEl && deteccion !== nPrevio) nEl.textContent = nPrevio = deteccion;
  }
  var semillaCiudad = 3;
  const rc = () => ((semillaCiudad = (semillaCiudad * 48271) % 2147483647) - 1) / 2147483646;

  function timecode(ms) {
    const f = Math.floor(ms / (1000 / 24));
    const p = (n) => String(n).padStart(2, '0');
    return `${p(Math.floor(f / 86400))}:${p(Math.floor(f / 1440) % 60)}:${p(Math.floor(f / 24) % 60)}:${p(f % 24)}`;
  }

  medir(); sembrar();
  let corriendo = false, t0 = performance.now(), ultimo = t0, raf = 0, tcPrevio = '';
  function cuadro(now) {
    const dt = Math.min(0.05, (now - ultimo) / 1000); ultimo = now;
    recorrido += VEL * dt;
    objs.forEach((o) => { o.D -= VEL * dt; });
    if (objs.some((o) => o.D < CERCA)) {
      objs = objs.filter((o) => o.D >= CERCA);
      objs.push(nuevo(Math.max(LEJOS, Math.max(...objs.map((o) => o.D)) + 2.6 + rnd() * 1.8)));
    }
    dibujar(now - t0);
    const tc = timecode(now - t0);
    if (tc !== tcPrevio && tcEl) { tcEl.textContent = tc; tcPrevio = tc; }
    if (corriendo) raf = requestAnimationFrame(cuadro);
  }
  let pausado = false;
  function play() { if (corriendo || reduced || pausado) return; corriendo = true; ultimo = performance.now(); raf = requestAnimationFrame(cuadro); }
  function pausa() { corriendo = false; cancelAnimationFrame(raf); }

  const pintarQuieto = () => dibujar(1200);
  if (reduced) {
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(pintarQuieto);
  } else {
    new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? play() : pausa())).observe(wrap);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pausa();
      else if (wrap.getBoundingClientRect().bottom > 0) play();
    });
  }
  // Botón Pausar del HUD: detiene la escena, el REC y el grano hasta que se reanude
  const btnPausa = $('.hud-pausa', wrap);
  if (btnPausa) btnPausa.addEventListener('click', () => {
    pausado = !pausado;
    btnPausa.setAttribute('aria-pressed', pausado);
    btnPausa.textContent = pausado ? 'Reanudar' : 'Pausar';
    document.documentElement.classList.toggle('quieto', pausado);
    pausado ? pausa() : play();
  });

  let rT;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (medir() && !corriendo) pintarQuieto(); }, 120); });

  // Retícula de enfoque que sigue al puntero (solo mouse/trackpad)
  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const ret = $('.reticula', wrap);
    const pos = { x: 0, y: 0 }, obj = { x: 0, y: 0 };
    let on = false, rafR = 0;
    const seguir = () => {
      pos.x += (obj.x - pos.x) * 0.2; pos.y += (obj.y - pos.y) * 0.2;
      ret.style.transform = `translate3d(${pos.x}px,${pos.y}px,0)`;
      if (on || Math.abs(obj.x - pos.x) > 0.5) rafR = requestAnimationFrame(seguir);
    };
    wrap.addEventListener('pointerenter', (e) => {
      const r = wrap.getBoundingClientRect();
      pos.x = obj.x = e.clientX - r.left; pos.y = obj.y = e.clientY - r.top;
      on = true; wrap.classList.add('apuntando'); cancelAnimationFrame(rafR); seguir();
    });
    wrap.addEventListener('pointermove', (e) => {
      const r = wrap.getBoundingClientRect(); obj.x = e.clientX - r.left; obj.y = e.clientY - r.top;
    }, { passive: true });
    wrap.addEventListener('pointerleave', () => { on = false; wrap.classList.remove('apuntando'); });
  }
})();
