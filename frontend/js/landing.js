/* ==========================================================================
   Landing page: smooth scroll (Lenis) + animaciones (GSAP)
   ========================================================================== */

gsap.registerPlugin(ScrollTrigger, SplitText);

/* --- 1. Smooth scroll con Lenis, sincronizado con GSAP --------------------
   Solo un "motor" debe mover Lenis. Como usamos GSAP, lo mueve gsap.ticker
   (por eso autoRaf: false). */
const lenis = new Lenis({
  autoRaf: false,
  anchors: { offset: -70 }, // los enlaces #modulos, #como-funciona también van suaves
});

lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((tiempo) => lenis.raf(tiempo * 1000)); // GSAP da segundos, Lenis quiere ms
gsap.ticker.lagSmoothing(0);

/* --- 2. Cinta de módulos: se duplica para que el bucle no tenga cortes --- */
const filas = [];
document.querySelectorAll(".cinta").forEach((cinta) => {
  const fila = cinta.querySelector(".cinta__fila");
  const copia = fila.cloneNode(true);
  copia.setAttribute("aria-hidden", "true");
  // Los enlaces de la copia se pueden pinchar, pero con el teclado no se llega
  // a ellos (si no, cada asignatura aparecería dos veces al tabular)
  copia.querySelectorAll("a").forEach((enlace) => enlace.setAttribute("tabindex", "-1"));
  cinta.append(copia);
  filas.push({ elementos: [fila, copia], direccion: Number(fila.dataset.direccion) });
});

/* --- 3. Animaciones (respetando "reducir movimiento") --------------------- */
const mm = gsap.matchMedia();

/* La luz del botón da una vuelta de entrada. La clase se quita al acabar
   para que después funcione el efecto normal al pasar el ratón. */
function encenderBoton(boton) {
  boton.classList.add("boton-neon--entrada");
  boton.addEventListener("animationend", () => boton.classList.remove("boton-neon--entrada"), { once: true });
}

// Sin animaciones: todo visible desde el principio
mm.add("(prefers-reduced-motion: reduce)", () => {
  gsap.set("[data-entrada]", { autoAlpha: 1 });
  Transicion.llegar();
});

mm.add("(prefers-reduced-motion: no-preference)", () => {
    /* 3a. Entrada de la portada: el momento principal de la página */
    const entrada = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });

    document.fonts.ready.then(() => {
      const titulo = document.querySelector(".portada__titulo");
      const partido = SplitText.create(titulo, { type: "lines,words", mask: "lines" });
      gsap.set(titulo, { autoAlpha: 1 });

      entrada
        .from(partido.words, { yPercent: 110, duration: 0.9, stagger: 0.045 }, 0.15)
        .from(".portada__texto", { autoAlpha: 0, y: 16, duration: 0.8 }, "-=0.5")
        .from(".portada__boton", { autoAlpha: 0, scale: 0.85, duration: 0.7, ease: "back.out(2)" }, "-=0.5")
        .add(() => encenderBoton(document.querySelector(".portada__boton")), "-=0.2")
        .from(".portada__scroll", { autoAlpha: 0, duration: 0.6 }, "-=0.2");

      Transicion.llegar();
      entrada.play();
    });

    /* 3b. Cinta de módulos: bucle infinito que acelera al hacer scroll */
    const bucles = filas.map(({ elementos, direccion }) =>
      direccion < 0
        ? gsap.to(elementos, { xPercent: -100, duration: 40, ease: "none", repeat: -1 })
        : gsap.fromTo(elementos, { xPercent: -100 }, { xPercent: 0, duration: 40, ease: "none", repeat: -1 })
    );

    let impulso = 0;
    const alHacerScroll = ({ velocity }) => {
      impulso = Math.min(Math.abs(velocity), 60) / 6;
    };
    const frenar = () => {
      impulso *= 0.93; // vuelve poco a poco a la velocidad normal
      bucles.forEach((bucle) => bucle.timeScale(1 + impulso));
    };
    lenis.on("scroll", alHacerScroll);
    gsap.ticker.add(frenar);

    // Limpieza si cambia la preferencia de movimiento
    return () => {
      lenis.off("scroll", alHacerScroll);
      gsap.ticker.remove(frenar);
    };
});

/* 3c. Demo: la sección se queda fija y la conversación avanza con el scroll.
   Solo en pantallas grandes; en el móvil los mensajes se ven sin más. */
mm.add("(min-width: 56rem) and (prefers-reduced-motion: no-preference)", () => {
  const mensajes = gsap.utils.toArray(".ventana__mensajes > li");
  const demo = gsap.timeline({
    scrollTrigger: {
      trigger: ".demo",
      start: "top top",
      end: "+=160%",
      pin: true,
      scrub: 0.6,
    },
  });
  mensajes.forEach((mensaje, i) => {
    demo.from(mensaje, { autoAlpha: 0, y: 24, duration: 1 }, i * 1.2);
  });
  demo.to({}, { duration: 0.6 }); // pequeña pausa al final antes de soltar
});

/* 3d. El botón del final da su vuelta de luz cuando aparece en pantalla */
mm.add("(prefers-reduced-motion: no-preference)", () => {
  const botonFinal = document.querySelector(".final .boton-neon");
  ScrollTrigger.create({
    trigger: botonFinal,
    start: "top 85%",
    once: true,
    onEnter: () => encenderBoton(botonFinal),
  });
});
