/* ==========================================================================
   Nav: cuando bajas un poco, se le añade un fondo translúcido (.nav--fondo)
   para que no se mezcle con el contenido. Se usa en todas las páginas.
   ========================================================================== */

(() => {
  const nav = document.querySelector(".nav");
  if (!nav) return;

  const UMBRAL = 24; // píxeles de scroll a partir de los que aparece el fondo

  const actualizar = () => {
    nav.classList.toggle("nav--fondo", window.scrollY > UMBRAL);
  };

  // Lenis mueve el scroll real de la ventana, así que este evento también salta con él
  window.addEventListener("scroll", actualizar, { passive: true });
  actualizar(); // por si la página carga ya desplazada
})();
