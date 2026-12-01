/* ==========================================================================
   Transición entre páginas (se usa en todas las páginas)
   - Al pulsar un enlace con [data-transicion], una hoja sube y tapa la
     pantalla; después se cambia de página.
   - Al llegar a la página nueva, la hoja baja y la descubre.
   Necesita GSAP cargado antes que este archivo.
   ========================================================================== */

const Transicion = (() => {
  const hoja = document.querySelector(".transicion");
  const reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function guardarAviso() {
    try {
      sessionStorage.setItem("transicion", "1");
    } catch (e) {
      /* sin sessionStorage simplemente no hay animación de llegada */
    }
  }

  // Devuelve una promesa que se cumple cuando la hoja termina de irse
  function llegar() {
    const html = document.documentElement;
    const llegando = html.classList.contains("llegando");
    const conZoom = html.classList.contains("llegando-zoom");
    if (!llegando || reducirMovimiento) {
      html.classList.remove("llegando", "llegando-zoom");
      return Promise.resolve();
    }

    // Venimos del zoom: la página empieza tapada por el mismo portal de colores
    // que se veía dentro de las letras, y este se desvanece mientras sigue creciendo.
    if (conZoom) {
      const portal = document.querySelector(".portal--llegada");
      return new Promise((resolver) => {
        // Empieza quieto en el mismo tamaño en el que acabó el zoom (1.3)
        // y arranca suave, así no se nota el cambio de página.
        gsap.set(portal, { autoAlpha: 1, scale: 1.3 });
        html.classList.remove("llegando", "llegando-zoom");
        gsap.to(portal, {
          autoAlpha: 0,
          scale: 1.6,
          duration: 1.1,
          ease: "power2.inOut",
          onComplete: resolver,
        });
      });
    }
    return new Promise((resolver) => {
      gsap.set(hoja, { scaleY: 1, transformOrigin: "top" });
      document.documentElement.classList.remove("llegando");
      gsap.to(hoja, {
        scaleY: 0,
        duration: 0.7,
        ease: "power3.inOut",
        delay: 0.1,
        onComplete: resolver,
      });
    });
  }

  function salir(url) {
    if (reducirMovimiento) {
      window.location.href = url;
      return;
    }
    guardarAviso();
    gsap.set(hoja, { transformOrigin: "bottom" });
    gsap.to(hoja, {
      scaleY: 1,
      duration: 0.6,
      ease: "power3.inOut",
      onComplete: () => {
        window.location.href = url;
      },
    });
  }

  // Un solo "escuchador" en todo el documento: así también funciona con enlaces
  // que se crean después (por ejemplo, las copias de la cinta de la landing).
  document.addEventListener("click", (evento) => {
    const enlace = evento.target.closest("a[data-transicion]");
    if (!enlace) return;
    // Ctrl/Cmd + clic (abrir en otra pestaña) funciona como siempre
    if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.button !== 0) return;
    evento.preventDefault();
    // data-transicion="zoom": entrada con zoom a través de las letras (js/zoom.js)
    if (enlace.dataset.transicion === "zoom" && typeof Zoom !== "undefined" && Zoom && !reducirMovimiento) {
      Zoom.entrar(enlace);
    } else {
      salir(enlace.href);
    }
  });

  // Si el usuario vuelve con el botón "atrás", la página puede venir de la
  // caché con la hoja tapando: la escondemos.
  window.addEventListener("pageshow", (evento) => {
    if (evento.persisted) gsap.set(hoja, { scaleY: 0 });
  });

  return { llegar, salir };
})();
