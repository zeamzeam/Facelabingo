// Animación de entrada: cae una lluvia de bolas de bingo, estallan, quedan las
// cuatro de 2027 y el nombre vuela hasta su sitio en la cabecera.
// Todo depende de un solo reloj (t, en segundos) para que nada se desincronice.

const T = { estallido: 1.45, facela: 2.0, bingo: 2.2, salida: 3.45, fin: 4.15 };
const COLORES = [
  { bola: '#efe766', disco: '#ffffff', numero: '#111111' },
  { bola: '#ffffff', disco: '#363636', numero: '#efe766' },
  { bola: '#6a6a68', disco: '#ffffff', numero: '#111111' },
];
const ANO = '2027';

const limitar = (x) => Math.min(1, Math.max(0, x));
const tramo = (t, desde, dura) => limitar((t - desde) / dura);
const mezcla = (a, b, k) => a + (b - a) * k;
const frenar = (k) => 1 - (1 - k) ** 4;
const acelerar = (k) => k * k * k;
const suave = (k) => (k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2);
const rebote = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; // se pasa un poco y vuelve

/* Orientación de cada bola: matriz 3×3 [x, y, z] en columnas. */
const IDENTIDAD = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function girar(m, ax, ay, az, ang) {
  const l = Math.hypot(ax, ay, az);
  if (!l || !ang) return m;
  const x = ax / l, y = ay / l, z = az / l, c = Math.cos(ang), s = Math.sin(ang), d = 1 - c;
  const r = [
    c + x * x * d, y * x * d + z * s, z * x * d - y * s,
    x * y * d - z * s, c + y * y * d, z * y * d + x * s,
    x * z * d + y * s, y * z * d - x * s, c + z * z * d,
  ];
  const o = new Array(9);
  for (let j = 0; j < 9; j += 3) {
    for (let i = 0; i < 3; i++) o[j + i] = r[i] * m[j] + r[3 + i] * m[j + 1] + r[6 + i] * m[j + 2];
  }
  return o;
}

function iniciar(intro) {
  const lienzo = intro.querySelector('canvas');
  const ctx = lienzo.getContext('2d');
  const fondo = intro.querySelector('.intro-fondo');
  const hueco = intro.querySelector('.intro-hueco');
  const nombre = intro.querySelector('.intro-nombre');
  const [facela, bingo] = nombre.children;
  const letras = [...bingo.children];
  const logo = document.querySelector('.logo');

  let W, H, escala, sitios, radioFinal, vuelo, brillo;

  // Luz y sombra de la esfera: se dibuja una vez y se reutiliza en todas.
  function crearBrillo(r) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(r * 2);
    const g = c.getContext('2d');
    g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.clip();
    const sombra = g.createRadialGradient(r * 0.72, r * 0.6, r * 0.2, r, r, r * 1.02);
    sombra.addColorStop(0, 'rgba(0,0,0,0)');
    sombra.addColorStop(0.62, 'rgba(0,0,0,.07)');
    sombra.addColorStop(1, 'rgba(0,0,0,.5)');
    g.fillStyle = sombra; g.fillRect(0, 0, 2 * r, 2 * r);
    const luz = g.createRadialGradient(r * 0.62, r * 0.42, 0, r * 0.62, r * 0.42, r * 0.5);
    luz.addColorStop(0, 'rgba(255,255,255,.75)');
    luz.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = luz; g.fillRect(0, 0, 2 * r, 2 * r);
    return c;
  }

  function medir() {
    W = intro.clientWidth; H = intro.clientHeight;
    escala = Math.min(devicePixelRatio || 1, 3);
    lienzo.width = W * escala; lienzo.height = H * escala;
    const b = hueco.getBoundingClientRect();
    radioFinal = b.width * 0.243;
    sitios = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([x, y]) => [b.left + b.width * x, b.top + b.height * y]);
    brillo = crearBrillo(radioFinal * escala);
    // Distancia del nombre grande al logo de la cabecera.
    const previo = [facela.style.transform, bingo.style.transform];
    facela.style.transform = bingo.style.transform = '';
    vuelo = [facela, bingo].map((n, i) => {
      const a = n.getBoundingClientRect(), z = logo.children[i].getBoundingClientRect();
      return { x: z.left - a.left, y: z.top - a.top, s: z.height / a.height };
    });
    [facela.style.transform, bingo.style.transform] = previo;
  }
  medir();

  /* --- Lluvia con física: gravedad, choques entre bolas, paredes y suelo --- */
  const R = Math.min(Math.sqrt(W * H) * 0.078, 74);
  const cuantas = Math.min(46, Math.round((W * H * 0.62) / (Math.PI * R * R)));
  const bolas = Array.from({ length: cuantas }, (_, i) => {
    const heroe = [3, 10, 17, 24].indexOf(i);
    const r = heroe >= 0 ? R : R * (0.78 + Math.random() * 0.36);
    return {
      heroe, r,
      x: r + Math.random() * (W - 2 * r),
      y: -r - (i / cuantas) * H * 1.5 - Math.random() * R,
      vx: (Math.random() - 0.5) * W * 0.9, vy: H * 1.1,
      m: girar(girar(IDENTIDAD, 0, 0, 1, Math.random() * 6.3), Math.random(), Math.random(), 0, Math.random() * 6.3),
      color: COLORES[heroe >= 0 ? 0 : [0, 1, 0, 2][i % 4]],
      texto: heroe >= 0 ? ANO[heroe] : String(1 + Math.floor(Math.random() * 90)),
    };
  });

  function paso(dt) {
    const g = H * 4.2;
    for (const b of bolas) {
      b.vy += g * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < bolas.length; i++) {
        const a = bolas[i];
        for (let j = i + 1; j < bolas.length; j++) {
          const b = bolas[j];
          const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, c = (min - d) / 2;
          a.x -= nx * c; a.y -= ny * c; b.x += nx * c; b.y += ny * c;
          const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (v < 0) { const p = v * 0.68; a.vx += p * nx; a.vy += p * ny; b.vx -= p * nx; b.vy -= p * ny; }
        }
        if (a.x < a.r) { a.x = a.r; a.vx = Math.abs(a.vx) * 0.5; }
        if (a.x > W - a.r) { a.x = W - a.r; a.vx = -Math.abs(a.vx) * 0.5; }
        if (a.y > H - a.r) { a.y = H - a.r; a.vy = -Math.abs(a.vy) * 0.38; a.vx *= 0.985; }
      }
    }
    for (const b of bolas) b.m = girar(b.m, -b.vy * 0.35, b.vx, b.vx * 0.5, (Math.hypot(b.vx, b.vy) / b.r) * dt * 0.55);
  }

  function dibujar(b, x, y, r, m) {
    if (x < -r || x > W + r || y < -r || y > H + r) return;
    ctx.save();
    ctx.translate(x, y); ctx.scale(r, r);
    ctx.fillStyle = b.color.bola;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    // El número va impreso por las dos caras; se ve la que mira hacia nosotros.
    const s = m[8] >= 0 ? 1 : -1;
    ctx.transform(s * m[0], s * m[1], m[3], m[4], s * m[6] * 0.8, s * m[7] * 0.8);
    ctx.fillStyle = b.color.disco;
    ctx.beginPath(); ctx.arc(0, 0, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.color.numero;
    const cuerpo = b.texto.length > 1 ? 46 : 74;
    ctx.scale(0.01, 0.01);
    ctx.font = `700 ${cuerpo}px Syncopate, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(b.texto, 0, cuerpo * 0.355);
    ctx.restore();
    ctx.drawImage(brillo, x - r, y - r, 2 * r, 2 * r);
  }

  let origen = null;
  function estallar() {
    origen = { x: W / 2, y: H * 0.62 };
    for (const b of bolas) {
      b.x0 = b.x; b.y0 = b.y;
      const a = Math.atan2(b.y - origen.y, b.x - origen.x) + (Math.random() - 0.5) * 0.4;
      const f = Math.max(W, H) * (1.1 + Math.random() * 0.7);
      b.dx = Math.cos(a) * f; b.dy = Math.sin(a) * f;
      b.zoom = 1.4 + Math.random() * 2.2;
      b.eje = [Math.random() - 0.5, Math.random() - 0.5];
      b.m0 = b.m;
    }
  }

  function pintar(t) {
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (t < T.estallido) {
      for (const b of bolas) dibujar(b, b.x, b.y, b.r, b.m);
    } else {
      if (!origen) estallar();
      const e = t - T.estallido;
      // Destello y onda expansiva
      const luz = 1 - tramo(e, 0, 0.32);
      if (luz > 0) { ctx.globalAlpha = luz * luz; ctx.fillStyle = '#efe766'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      const onda = tramo(e, 0, 0.7);
      if (onda < 1) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = (1 - onda) * 34;
        ctx.beginPath(); ctx.arc(origen.x, origen.y, frenar(onda) * Math.hypot(W, H) * 0.8, 0, Math.PI * 2); ctx.stroke();
      }
      const heroes = bolas.filter((b) => b.heroe >= 0).sort((a, b) => a.heroe - b.heroe);
      for (const b of heroes) {
        const k = tramo(e, 0.03 + b.heroe * 0.07, 0.75);
        const p = rebote(k);
        const [sx, sy] = sitios[b.heroe];
        const cae = tramo(t, T.salida + [0.06, 0.12, 0, 0.05][b.heroe], 0.5);
        const vaiven = Math.sin((t - T.facela) * 2.6 + b.heroe * 0.9) * 0.2 * tramo(t, T.facela, 0.4);
        let m = girar(IDENTIDAD, 0, 1, 0, vaiven);
        m = girar(m, 1, b.heroe % 2 ? 0.5 : -0.5, 0, (1 - frenar(k)) * Math.PI * 4 - acelerar(cae) * 5);
        dibujar(b, mezcla(b.x0, sx, p), mezcla(b.y0, sy, p) + acelerar(cae) * H * 1.2, Math.max(1, mezcla(b.r, radioFinal, p)), m);
      }
      // Las demás salen despedidas hacia la cámara, por delante de todo.
      if (e < 0.9) {
        const k = e / 0.9;
        for (const b of bolas) {
          if (b.heroe >= 0) continue;
          dibujar(b, b.x0 + b.dx * k * 1.5, b.y0 + b.dy * k * 1.5 + H * 0.5 * k * k, b.r * (1 + b.zoom * k), girar(b.m0, b.eje[0], b.eje[1], 0.2, e * 9));
        }
      }
    }

    // Golpe de cámara al estallar y al caer FACELA
    const golpe = (desde, fuerza) => (t < desde ? 0 : fuerza * Math.exp(-(t - desde) * 11) * Math.sin((t - desde) * 70));
    const sacudida = t < T.salida ? golpe(T.estallido, 14) + golpe(T.facela + 0.16, 9) : 0;
    lienzo.style.transform = `translateY(${sacudida}px)`;

    // Nombre
    if (t >= T.facela) {
      nombre.style.visibility = 'visible';
      const v = suave(tramo(t, T.salida, T.fin - T.salida));
      const mover = (n, i, extra = '') => {
        const { x, y, s } = vuelo[i];
        n.style.transform = `translate(${x * v}px, ${y * v + sacudida * (1 - v)}px) scale(${mezcla(1, s, v)}) ${extra}`;
      };
      const k = tramo(t, T.facela, 0.16);
      facela.style.opacity = limitar(k * 2);
      const z = mezcla(2.6, 1, acelerar(k));
      mover(facela, 0, z === 1 ? '' : `translate(${(1 - z) * 50}%, ${(1 - z) * 50}%) scale(${z})`);
      mover(bingo, 1);
      letras.forEach((l, i) => { l.style.transform = `translateY(${(1 - frenar(tramo(t, T.bingo + i * 0.055, 0.5))) * 130}%)`; });
      // El fondo se recoge hacia arriba hasta convertirse en la cabecera.
      const cabecera = logo.parentElement.offsetHeight;
      fondo.style.clipPath = `inset(0 0 ${(H - cabecera) * v}px 0)`;
    }
  }

  /* --- Reloj --- */
  let t = 0, antes = null, pendiente = 0, acabado = false;
  const terminar = () => {
    if (acabado) return;
    acabado = true;
    removeEventListener('resize', medir);
    intro.remove();
  };
  const desvanecer = () => {
    intro.style.transition = 'opacity .25s';
    intro.style.opacity = 0;
    setTimeout(terminar, 260);
  };
  intro.style.animation = 'none';
  addEventListener('resize', medir);
  intro.addEventListener('click', desvanecer, { once: true });

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    estallar();
    pintar(T.salida - 0.01);
    setTimeout(desvanecer, 1300);
    return;
  }
  setTimeout(terminar, 9000); // por si el móvil va muy lento
  const cuadro = (ahora) => {
    if (acabado) return;
    const dt = antes === null ? 0 : Math.min((ahora - antes) / 1000, 0.05);
    antes = ahora;
    t += dt;
    if (t < T.estallido) {
      for (pendiente += dt; pendiente >= 1 / 120; pendiente -= 1 / 120) paso(1 / 120);
    }
    pintar(t);
    if (t >= T.fin) terminar(); else requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
}

const intro = document.getElementById('intro');
// Los números se dibujan con la letra del cartel: se espera a tenerla, pero no mucho.
Promise.race([
  document.fonts.load('700 20px Syncopate', 'FACELABINGO0123456789'),
  new Promise((r) => { setTimeout(r, 800); }),
]).catch(() => {}).then(() => {
  try { iniciar(intro); } catch (e) { console.warn('Sin animación:', e); intro.remove(); }
});
