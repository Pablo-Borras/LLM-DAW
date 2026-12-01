/* ==========================================================================
   Página de asignaturas
   1. Smooth scroll con Lenis (igual que en la landing)
   2. Carga los temarios de data/asignaturas.json y los pinta
   3. El índice marca la asignatura que estás leyendo
   4. Si llegas con #id (desde la cinta de la landing), baja a esa asignatura
   ========================================================================== */

gsap.registerPlugin(ScrollTrigger);

const reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* --- 1. Lenis ---------------------------------------------------------------- */

// Margen para que la asignatura no quede tapada por el nav (y en el móvil, por el índice)
const margenArriba = () => (window.matchMedia("(max-width: 56rem)").matches ? 130 : 90);

const lenis = new Lenis({
  autoRaf: false,
  anchors: { offset: -margenArriba() }, // los enlaces del índice también van suaves
});
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((tiempo) => lenis.raf(tiempo * 1000));
gsap.ticker.lagSmoothing(0);

/* --- 2. Pintar los temarios ---------------------------------------------------- */

const listaIndice = document.querySelector(".indice__lista");
const contenedor = document.querySelector(".temario__lista");

// Crea un elemento con una clase y un texto (textContent: el texto nunca se interpreta como HTML)
function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto) el.textContent = texto;
  return el;
}

function pintarAsignatura(asignatura) {
  const articulo = crear("article", "asignatura");
  articulo.id = asignatura.id;

  const cabecera = crear("header", "asignatura__cabecera");
  cabecera.append(crear("h2", "asignatura__nombre", asignatura.nombre));
  if (asignatura.nombreCompleto && asignatura.nombreCompleto !== asignatura.nombre) {
    cabecera.append(crear("p", "asignatura__oficial", asignatura.nombreCompleto));
  }
  cabecera.append(crear("p", "asignatura__resumen", asignatura.resumen));

  const temas = crear("ol", "asignatura__temas");
  asignatura.temas.forEach((tema, i) => {
    const li = crear("li", "tema");
    li.append(
      crear("span", "tema__numero", String(i + 1).padStart(2, "0")),
      crear("h3", "tema__titulo", tema.titulo),
      crear("p", "tema__puntos", tema.puntos.join(". ") + ".")
    );
    temas.append(li);
  });

  articulo.append(cabecera, temas);
  return articulo;
}

function pintarIndice(asignatura) {
  const li = document.createElement("li");
  const enlace = crear("a", "indice__enlace", asignatura.nombre);
  enlace.href = `#${asignatura.id}`;
  li.append(enlace);
  return li;
}

async function cargarAsignaturas() {
  const respuesta = await fetch("data/asignaturas.json?v=1");
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  const datos = await respuesta.json();
  return datos.asignaturas;
}

/* --- 3. Índice: marcar la asignatura visible ----------------------------------- */

function marcarActiva(id) {
  listaIndice.querySelectorAll(".indice__enlace").forEach((enlace) => {
    const activa = enlace.getAttribute("href") === `#${id}`;
    if (activa) {
      enlace.setAttribute("aria-current", "true");
      // En el móvil el índice es una fila deslizable: centramos la activa
      const fila = listaIndice;
      if (fila.scrollWidth > fila.clientWidth) {
        fila.scrollTo({
          left: enlace.parentElement.offsetLeft - fila.clientWidth / 2 + enlace.offsetWidth / 2,
          behavior: reducirMovimiento ? "auto" : "smooth",
        });
      }
    } else {
      enlace.removeAttribute("aria-current");
    }
  });
}

function seguirLectura(secciones) {
  secciones.forEach((seccion) => {
    ScrollTrigger.create({
      trigger: seccion,
      start: "top 45%",
      end: "bottom 45%",
      onToggle: (estado) => estado.isActive && marcarActiva(seccion.id),
    });
  });
  marcarActiva(secciones[0].id);
}

/* --- 4. Ir a la asignatura del enlace (#id) ------------------------------------ */

function irAlEnlace() {
  const id = decodeURIComponent(location.hash.slice(1));
  const destino = id && document.getElementById(id);
  if (!destino) return;
  // Lenis guarda el alto de la página de cuando arrancó (sin los temarios):
  // le pedimos que lo vuelva a medir para que pueda bajar hasta el final.
  lenis.resize();
  lenis.scrollTo(destino, { offset: -margenArriba(), immediate: true, force: true });
  marcarActiva(id);
  if (!reducirMovimiento) {
    destino.classList.add("asignatura--destacada");
    destino.addEventListener("animationend", () => destino.classList.remove("asignatura--destacada"), { once: true });
  }
}

/* --- Arranque ------------------------------------------------------------------ */

async function iniciar() {
  try {
    const asignaturas = await cargarAsignaturas();
    contenedor.replaceChildren(...asignaturas.map(pintarAsignatura));
    listaIndice.replaceChildren(...asignaturas.map(pintarIndice));
  } catch (error) {
    contenedor.querySelector(".temario__estado").textContent =
      "No se ha podido cargar el temario. Abre la web con un servidor (por ejemplo: python -m http.server) en vez de abrir el archivo directamente.";
    console.error("Error al cargar data/asignaturas.json:", error);
    gsap.set("[data-entrada]", { autoAlpha: 1 });
    Transicion.llegar();
    return;
  }

  ScrollTrigger.refresh();
  seguirLectura([...contenedor.querySelectorAll(".asignatura")]);
  irAlEnlace();

  // Entrada de la cabecera y el índice
  if (reducirMovimiento) {
    gsap.set("[data-entrada]", { autoAlpha: 1 });
  } else {
    gsap
      .timeline({ defaults: { ease: "power3.out" } })
      .fromTo(".temario__titulo", { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.1)
      .fromTo(".temario__intro", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.25)
      .set(".indice", { autoAlpha: 1 }, 0.35)
      .from(".indice__enlace", { autoAlpha: 0, x: -10, duration: 0.5, stagger: 0.04 }, 0.35);
  }
  Transicion.llegar();
}

iniciar();
