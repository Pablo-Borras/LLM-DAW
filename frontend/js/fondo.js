/* ==========================================================================
   Fondo reactivo al ratón (se usa en todas las páginas)
   - Una luz grande azul/morada persigue al ratón con retraso.
   - Una rejilla de puntos se ilumina solo alrededor del cursor.
   Necesita GSAP cargado antes que este archivo.
   ========================================================================== */

(() => {
  const fondo = document.querySelector(".fondo");
  const luz = document.querySelector(".fondo__luz");
  if (!fondo || !luz) return;

  const reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ratonReal = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Posición inicial: centrada, un poco por encima de la mitad
  const inicioX = window.innerWidth / 2;
  const inicioY = window.innerHeight * 0.4;
  gsap.set(luz, { x: inicioX, y: inicioY });

  // En móviles (sin ratón) o con "reducir movimiento" el fondo se queda quieto
  if (reducirMovimiento || !ratonReal) return;

  // quickTo crea funciones muy rápidas para animar siempre la misma propiedad.
  // La luz va lenta (1.2 s) y los puntos más rápidos (0.35 s): da sensación de profundidad.
  const luzX = gsap.quickTo(luz, "x", { duration: 1.2, ease: "power3.out" });
  const luzY = gsap.quickTo(luz, "y", { duration: 1.2, ease: "power3.out" });

  const puntos = { x: inicioX, y: inicioY };
  const puntosX = gsap.quickTo(puntos, "x", { duration: 0.35, ease: "power2.out" });
  const puntosY = gsap.quickTo(puntos, "y", { duration: 0.35, ease: "power2.out" });

  window.addEventListener("pointermove", (evento) => {
    luzX(evento.clientX);
    luzY(evento.clientY);
    puntosX(evento.clientX);
    puntosY(evento.clientY);
  });

  // Una vez por fotograma pasamos la posición de los puntos al CSS (--mx, --my)
  gsap.ticker.add(() => {
    fondo.style.setProperty("--mx", `${puntos.x}px`);
    fondo.style.setProperty("--my", `${puntos.y}px`);
  });
})();
