/* ==========================================================================
   Entrada al chat con zoom a través de las letras del botón
   (lo contrario de la intro de "coming soon" que se aleja para revelar).

   1. Al pulsar "Abrir el chat" se copian las letras del botón en una capa
      encima, en el mismo sitio. Dentro de ellas está el portal de colores.
   2. La cámara se acerca a un punto dentro de la letra central (sin moverlo
      de su sitio) hasta que esa letra lo ocupa todo: ya estamos "dentro".
      Toda la página se acerca a la vez (como una cámara) y se va desvaneciendo; las letras
      pasan del color del texto a los colores del portal.
   3. Se cambia a chat.html, que empieza con el mismo portal y lo desvanece.

   El zoom se hace cambiando el viewBox del SVG (no con scale), así las
   letras siguen nítidas aunque se amplíen cientos de veces.
   Necesita GSAP y transicion.js cargados antes.
   ========================================================================== */

const Zoom = (() => {
  const capa = document.querySelector(".zoom");
  if (!capa) return null;

  const svg = capa.querySelector(".zoom__svg");
  const texto = capa.querySelector(".zoom__texto");
  const capasColor = capa.querySelectorAll(".zoom__capa");
  const colorInicial = capa.querySelector(".zoom__color-inicial");
  const mascaraFinal = capa.querySelector(".zoom__mascara-final");
  const portalFinal = capa.querySelector(".zoom__portal-final");

  // Tamaño en el que se queda quieto el portal al final. chat.html empieza
  // con este mismo tamaño (en base.css, .llegando-zoom .portal--llegada)
  const ESCALA_FINAL = 1.3;

  // En qué punto del zoom (de 0 a 1) ya ha terminado cada cambio
  const CAMBIO_COLOR_HASTA = 0.8; // las letras ya tienen los colores del portal
  const DURACION = 1.2; // segundos que dura el zoom
  const DESVANECER_PAGINA_HASTA = 0.5; // a qué parte de la duración la página ya no se ve
  const DESENFOQUE_MAX = 10; // px de desenfoque de la página al desaparecer
  const suavizar = gsap.parseEase("power1.inOut");

  // Todo lo que se ve de la página (menos esta capa y la de transición)
  const pagina = [...document.body.children].filter(
    (el) => !el.matches(".zoom, .transicion, script")
  );
  let enMarcha = false;

  /* La letra en la que entra el zoom: la del centro del texto (si cae en un
     espacio, la siguiente). En "Abrir el chat" es la "e" de "el".
     Un botón puede elegir otra con data-zoom-letra="número" (empezando en 0). */
  function elegirLetra(palabra, enlace) {
    const elegida = Number(enlace.dataset.zoomLetra);
    if (Number.isInteger(elegida) && palabra[elegida]?.trim()) return elegida;
    let i = Math.floor((palabra.length - 1) / 2);
    while (i < palabra.length - 1 && !palabra[i].trim()) i++;
    return i;
  }

  /* Busca el punto "más gordo" de la letra elegida: ahí apuntamos el zoom
     para que la letra llegue a tapar toda la pantalla.
     Se dibuja el texto en un canvas ampliado y, para cada píxel pintado,
     se mide la distancia al borde de la letra más cercano. */
  function buscarPunto(palabra, estilo, caja, baseY, letra) {
    const escala = 8; // dibujamos el texto 8 veces más grande para tener precisión
    const margen = 4;
    const w = Math.ceil((caja.width + margen * 2) * escala);
    const h = Math.ceil((caja.height + margen * 2) * escala);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    // Ampliamos con scale y no con el tamaño de letra: así la fuente se dibuja
    // igual que en el botón (algunas fuentes cambian su forma según el tamaño).
    ctx.scale(escala, escala);
    ctx.font = estilo.fuente;
    ctx.letterSpacing = estilo.espaciado;
    ctx.textAlign = "center";
    ctx.fillText(palabra, caja.width / 2 + margen, baseY - caja.top + margen);

    // Dónde empieza y acaba la letra elegida (en píxeles del canvas)
    const inicioTexto = caja.width / 2 + margen - ctx.measureText(palabra).width / 2;
    const desde = (inicioTexto + ctx.measureText(palabra.slice(0, letra)).width) * escala;
    const hasta = (inicioTexto + ctx.measureText(palabra.slice(0, letra + 1)).width) * escala;

    const datos = ctx.getImageData(0, 0, w, h).data;

    // Distancia de cada píxel de letra al borde más cercano (en cualquier
    // dirección, también en diagonal). Dos pasadas: de arriba abajo y al revés.
    const D = Math.SQRT2;
    const dist = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) dist[i] = datos[i * 4 + 3] > 127 ? 1e9 : 0;
    const vecino = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : dist[y * w + x]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (dist[i] === 0) continue;
        dist[i] = Math.min(dist[i], vecino(x - 1, y) + 1, vecino(x, y - 1) + 1,
          vecino(x - 1, y - 1) + D, vecino(x + 1, y - 1) + D);
      }
    }
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x;
        if (dist[i] === 0) continue;
        dist[i] = Math.min(dist[i], vecino(x + 1, y) + 1, vecino(x, y + 1) + 1,
          vecino(x + 1, y + 1) + D, vecino(x - 1, y + 1) + D);
      }
    }

    // Solo miramos los píxeles de la letra elegida. Primero su grosor máximo;
    // luego, entre los puntos casi igual de gruesos, el más cercano a su centro.
    const enLaLetra = (i) => {
      const x = i % w;
      return x >= desde && x <= hasta;
    };
    let maximo = 0;
    for (let i = 0; i < w * h; i++) if (enLaLetra(i) && dist[i] > maximo) maximo = dist[i];
    let mejor = null;
    let mejorDistancia = Infinity;
    for (let i = 0; i < w * h; i++) {
      if (!enLaLetra(i) || dist[i] < maximo * 0.85) continue;
      const x = i % w;
      const y = (i - x) / w;
      const d = Math.hypot(x - (desde + hasta) / 2, y - h / 2);
      if (d < mejorDistancia) {
        mejorDistancia = d;
        // Pasamos de coordenadas del canvas a coordenadas de la pantalla
        mejor = {
          x: caja.left + x / escala - margen,
          y: caja.top + y / escala - margen,
          radio: dist[i] / escala,
        };
      }
    }
    return mejor;
  }

  function entrar(enlace) {
    if (enMarcha) return;
    enMarcha = true;

    const url = enlace.href;
    // Tamaño real de la capa (window.innerWidth incluiría la barra de scroll)
    const ancho = document.documentElement.clientWidth;
    const alto = document.documentElement.clientHeight;

    // 1. Copiamos el texto del botón: mismas letras, misma fuente, mismo sitio
    const elementoTexto = enlace.querySelector(".boton-neon__interior") || enlace;
    const palabra = elementoTexto.textContent.trim();
    const css = getComputedStyle(elementoTexto);
    const estilo = {
      fuente: `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`,
      espaciado: css.letterSpacing === "normal" ? "0px" : css.letterSpacing,
    };

    // Rectángulo que ocupa solo el texto (sin el relleno del botón)
    const rango = document.createRange();
    rango.selectNodeContents(elementoTexto);
    const caja = rango.getBoundingClientRect();

    // La línea base del texto: arriba de la caja + la parte de la fuente que sube
    const medida = document.createElement("canvas").getContext("2d");
    medida.font = estilo.fuente;
    const m = medida.measureText(palabra);
    const baseY = caja.top + (caja.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;

    texto.textContent = palabra;
    texto.setAttribute("x", caja.left + caja.width / 2);
    texto.setAttribute("y", baseY);
    Object.assign(texto.style, {
      fontFamily: css.fontFamily,
      fontWeight: css.fontWeight,
      fontStyle: css.fontStyle,
      fontSize: css.fontSize,
      letterSpacing: estilo.espaciado,
    });

    const punto = buscarPunto(palabra, estilo, caja, baseY, elegirLetra(palabra, enlace)) || {
      x: caja.left + caja.width / 2,
      y: caja.top + caja.height / 2,
      radio: 1,
    };

    // 2. Cuánto hay que ampliar para que la letra cubra toda la pantalla (con margen).
    //    El zoom se hace sin mover el punto, así que la letra tiene que llegar
    //    hasta la esquina de la pantalla que más lejos le quede.
    const esquinaMasLejana = Math.hypot(
      Math.max(punto.x, ancho - punto.x),
      Math.max(punto.y, alto - punto.y)
    );
    const ampliacionMax = (1.2 * esquinaMasLejana) / punto.radio;

    // "z" va de 0 a 1 y la ampliación crece de forma exponencial (k^z):
    // así la velocidad se siente constante, como una cámara que avanza.
    // El punto se queda quieto en su sitio (en el botón) y todo crece a su alrededor.
    const camara = { z: 0, portal: 1, fuera: 0 };
    const pintar = () => {
      const s = Math.pow(ampliacionMax, camara.z);
      const x = punto.x - punto.x / s;
      const y = punto.y - punto.y / s;
      const w = ancho / s;
      const h = alto / s;
      svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);

      // Los colores del portal siempre llenan la pantalla (y crecen un poco)
      const p = camara.portal;
      capasColor.forEach((r) => {
        r.setAttribute("x", x - (w * (p - 1)) / 2);
        r.setAttribute("y", y - (h * (p - 1)) / 2);
        r.setAttribute("width", w * p);
        r.setAttribute("height", h * p);
      });

      // Las letras pasan poco a poco del color del botón a los colores del portal
      const color = gsap.utils.clamp(0, 1, camara.z / CAMBIO_COLOR_HASTA);
      colorInicial.style.opacity = 1 - suavizar(color);

      // El resto de la página se acerca igual que las letras (misma ampliación,
      // mismo punto) y a la vez se desenfoca y se desvanece: una sola cámara
      // que avanza y enfoca solo las letras.
      const fuera = camara.fuera;
      gsap.set(pagina, {
        scale: s,
        opacity: 1 - fuera,
        filter: `blur(${(fuera * DESENFOQUE_MAX).toFixed(2)}px)`,
      });
    };

    // Cada parte de la página crece desde el punto de la letra. El origen se
    // indica relativo a cada elemento, por eso se calcula con su posición.
    // will-change evita que el navegador redibuje la página en cada fotograma.
    pagina.forEach((el) => {
      const r = el.getBoundingClientRect();
      gsap.set(el, {
        transformOrigin: `${punto.x - r.left}px ${punto.y - r.top}px`,
        willChange: "transform, opacity, filter",
      });
    });
    // Al crecer, la página se saldría por los lados y saldría una barra de
    // scroll horizontal: la cortamos mientras dura el zoom.
    document.documentElement.style.overflowX = "clip";
    pintar();
    gsap.set(capa, { autoAlpha: 1 });

    try {
      sessionStorage.setItem("transicion", "zoom");
    } catch (e) {}

    gsap
      .timeline({ onComplete: () => (window.location.href = url) })
      // Zoom hacia dentro de la letra: empieza suave y acelera
      .to(camara, { z: 1, portal: 1.25, duration: DURACION, ease: "power1.in", onUpdate: pintar })
      // El resto de la página se desenfoca y desaparece en la primera parte
      .to(camara, { fuera: 1, duration: DURACION * DESVANECER_PAGINA_HASTA, ease: "power1.inOut", onUpdate: pintar }, 0)
      // Justo al final los colores llenan toda la pantalla: ya estamos dentro
      .to(mascaraFinal, { opacity: 1, duration: 0.2, ease: "power1.in" }, DURACION - 0.2)
      // Encima aparece el portal de chat.html (mientras todo sigue avanzando)...
      .fromTo(portalFinal, { opacity: 0, scale: 1.15 }, { opacity: 1, scale: 1.25, duration: 0.3, ease: "power1.in" }, DURACION - 0.3)
      // ...y frena poco a poco hasta quedarse quieto. Así no hay un parón
      // brusco: chat.html empieza justo desde este fotograma, también quieto.
      .to(portalFinal, { scale: ESCALA_FINAL, duration: 0.35, ease: "power2.out" })
      // Quitamos la barra de scroll (chat.html no tiene): así el portal mide lo
      // mismo en las dos páginas. La página ya no se ve, así que no se nota.
      .call(() => (document.documentElement.style.overflow = "hidden"), null, DURACION);
  }

  // Si vuelves con "atrás", la página puede venir de la caché con la capa puesta
  window.addEventListener("pageshow", (evento) => {
    if (!evento.persisted) return;
    enMarcha = false;
    gsap.set(capa, { autoAlpha: 0 });
    gsap.set(mascaraFinal, { opacity: 0 });
    gsap.set(portalFinal, { opacity: 0, clearProps: "transform" });
    gsap.set(pagina, { clearProps: "opacity,transform,transformOrigin,willChange,filter" });
    document.documentElement.style.overflowX = "";
    document.documentElement.style.overflow = "";
  });

  return { entrar };
})();
