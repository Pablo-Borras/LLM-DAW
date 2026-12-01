/* ==========================================================================
   Fondo del chat: motas de luz flotando (estilo PS5)
   Unas pocas partículas pequeñas y desenfocadas que suben muy despacio y
   parpadean suavemente. Se dibujan en un <canvas> porque mover decenas de
   elementos del DOM a la vez sería más pesado.
   ========================================================================== */

(() => {
  const canvas = document.querySelector(".fondo-chat__motas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Colores de la paleta (r, g, b)
  const COLORES = [
    [180, 170, 255], // lila
    [139, 123, 255], // acento
    [120, 160, 255], // azul claro
    [63, 224, 255], // cian
  ];

  let ancho = 0;
  let alto = 0;
  let motas = [];

  const azar = (min, max) => min + Math.random() * (max - min);

  function crearMota(enCualquierAltura) {
    // Más motas en la franja central (como en la imagen de la PS5)
    const y = enCualquierAltura ? alto * (0.25 + Math.random() * 0.65) : alto + 10;
    return {
      x: Math.random() * ancho,
      y,
      radio: azar(0.6, 2.4),
      // las grandes, más desenfocadas: parecen más cerca de la cámara
      desenfoque: Math.random() < 0.25 ? azar(2.5, 5) : 1,
      color: COLORES[Math.floor(Math.random() * COLORES.length)],
      velocidadY: azar(4, 12), // px por segundo, muy lento
      deriva: azar(-4, 4),
      fase: Math.random() * Math.PI * 2,
      parpadeo: azar(0.3, 0.9), // velocidad del parpadeo
      brillo: azar(0.35, 0.85),
    };
  }

  function ajustarTamano() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    canvas.width = ancho * dpr;
    canvas.height = alto * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Cantidad según el tamaño de la pantalla (menos en el móvil)
    const cantidad = Math.min(70, Math.round((ancho * alto) / 22000));
    motas = Array.from({ length: cantidad }, () => crearMota(true));
  }

  function dibujar(tiempo) {
    ctx.clearRect(0, 0, ancho, alto);
    for (const m of motas) {
      // Aparecen poco a poco al entrar por abajo y se apagan al subir
      const entrada = (alto + 10 - m.y) / (alto * 0.15);
      const salida = (m.y - alto * 0.1) / (alto * 0.3);
      const borde = Math.max(0, Math.min(1, entrada, salida));
      const alfa = borde * m.brillo * (0.55 + 0.45 * Math.sin(tiempo * m.parpadeo + m.fase));
      const r = m.radio * m.desenfoque;
      // Cada mota es un círculo con el borde difuminado (degradado radial)
      const degradado = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r * 2);
      const [cr, cg, cb] = m.color;
      degradado.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${alfa / m.desenfoque})`);
      degradado.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      ctx.fillStyle = degradado;
      ctx.beginPath();
      ctx.arc(m.x, m.y, r * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let anterior = performance.now();
  function bucle(ahora) {
    const dt = Math.min((ahora - anterior) / 1000, 0.1); // segundos desde el último fotograma
    anterior = ahora;
    for (let i = 0; i < motas.length; i++) {
      const m = motas[i];
      m.y -= m.velocidadY * dt;
      m.x += m.deriva * dt;
      // Al salir por arriba, vuelve a nacer abajo
      if (m.y < alto * 0.1 || m.x < -10 || m.x > ancho + 10) motas[i] = crearMota(false);
    }
    dibujar(ahora / 1000);
    requestAnimationFrame(bucle);
  }

  ajustarTamano();
  window.addEventListener("resize", ajustarTamano);

  if (reducirMovimiento) {
    dibujar(0); // quietas
  } else {
    requestAnimationFrame(bucle);
  }
})();
