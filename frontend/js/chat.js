/* ==========================================================================
   Página del chat
   1. Animación inicial del título ("quieras" cambia de fuente)
   2. Interfaz del chat (enviar, mostrar mensajes, "escribiendo...")
   3. pedirRespuesta(): AQUÍ conectarás tu modelo
   ========================================================================== */

gsap.registerPlugin(Flip);

const reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ==========================================================================
   1. Título: "quieras" prueba varias fuentes y se queda con la de la frase
   ========================================================================== */

const titulo = document.querySelector(".chat__titulo");
const quieras = document.querySelector(".quieras");
const quierasTexto = document.querySelector(".quieras__texto");

// Fuentes por las que pasa la palabra (están cargadas en chat.html)
const FUENTES = [
  { fontFamily: '"Caveat", cursive', fontWeight: 700, fontStyle: "normal" },
  { fontFamily: '"Instrument Serif", serif', fontWeight: 400, fontStyle: "italic" },
  { fontFamily: '"Space Mono", monospace', fontWeight: 700, fontStyle: "normal" },
  { fontFamily: '"Unbounded", sans-serif', fontWeight: 700, fontStyle: "normal" },
  { fontFamily: '"Pixelify Sans", sans-serif', fontWeight: 600, fontStyle: "normal" },
  { fontFamily: '"Playfair Display", serif', fontWeight: 800, fontStyle: "italic" },
];
// El brillo de "quieras": apagado y encendido. Tienen la misma forma
// (dos sombras) para que GSAP pueda pasar suavemente de uno a otro.
const BRILLO_APAGADO = "0 0 0px rgba(157, 92, 255, 0), 0 0 0px rgba(77, 124, 255, 0)";
const BRILLO_ENCENDIDO = "0 0 14px rgba(157, 92, 255, 0.95), 0 0 38px rgba(77, 124, 255, 0.7)";

// La fuente final: la misma que el resto del título
const FUENTE_FINAL = { fontFamily: "", fontWeight: "", fontStyle: "" };

function ponerFuente(fuente) {
  Object.assign(quierasTexto.style, fuente);
}

// Espera a que las fuentes estén descargadas (como mucho 2 segundos)
function cargarFuentes() {
  const cargas = FUENTES.map((f) =>
    document.fonts.load(`${f.fontStyle} ${f.fontWeight} 1em ${f.fontFamily}`, "quieras")
  );
  const limite = new Promise((resolver) => setTimeout(resolver, 2000));
  return Promise.race([Promise.all(cargas), limite]).then(() => document.fonts.ready);
}

// Mide cuánto ocupa "quieras" con cada fuente, para animar el ancho
// y que el resto de la frase se mueva suave en vez de dar saltos.
function medirAnchos() {
  const anchos = FUENTES.map((f) => {
    ponerFuente(f);
    return quierasTexto.offsetWidth;
  });
  ponerFuente(FUENTE_FINAL);
  return { anchos, final: quierasTexto.offsetWidth };
}

async function animarTitulo() {
  await cargarFuentes();

  if (reducirMovimiento) {
    gsap.set("[data-entrada]", { autoAlpha: 1 });
    return;
  }

  const { anchos, final } = medirAnchos();
  const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

  gsap.set(quieras, { width: anchos[0] });
  ponerFuente(FUENTES[0]);

  // El título aparece
  tl.from(titulo, { autoAlpha: 0, y: 24, duration: 0.7 });

  // Dos vueltas por las fuentes: la primera rápida y la segunda más lenta
  const pasos = [...FUENTES.keys(), ...FUENTES.keys()];
  pasos.forEach((i, n) => {
    const duracion = n < FUENTES.length ? 0.13 : 0.13 + (n - FUENTES.length) * 0.04;
    tl.call(() => ponerFuente(FUENTES[i]))
      .to(quieras, { width: anchos[i], duration: duracion * 0.8 }, "<")
      .fromTo(quierasTexto, { yPercent: -10, autoAlpha: 0.6 }, { yPercent: 0, autoAlpha: 1, duration: duracion }, "<");
  });

  // Se queda con la fuente de la frase y la palabra brilla: se enciende,
  // aguanta un momento y se apaga despacio (y se queda apagada)
  tl.call(() => ponerFuente(FUENTE_FINAL))
    .to(quieras, { width: final, duration: 0.25 }, "<")
    .fromTo(quierasTexto, { yPercent: -10 }, { yPercent: 0, duration: 0.35, ease: "back.out(3)" }, "<")
    .set(quieras, { clearProps: "width" })
    .fromTo(quierasTexto, { textShadow: BRILLO_APAGADO }, { textShadow: BRILLO_ENCENDIDO, duration: 0.7, ease: "sine.inOut" }, "+=0.05")
    .to(quierasTexto, { textShadow: BRILLO_APAGADO, duration: 1.2, ease: "sine.inOut" }, "+=0.25")
    .set(quierasTexto, { clearProps: "textShadow" });

  // La caja de texto y las sugerencias entran mientras el título cambia
  tl.from(".chat__form", { autoAlpha: 0, y: 20, duration: 0.7 }, 0.35)
    .set(".chat__sugerencias", { autoAlpha: 1 }, 0.55)
    .from(".chat__sugerencias li", { autoAlpha: 0, y: 12, duration: 0.5, stagger: 0.07 }, 0.55);
}

Transicion.llegar();
animarTitulo();

/* ==========================================================================
   2. Interfaz del chat
   ========================================================================== */

const chat = document.querySelector(".chat");
const form = document.querySelector(".chat__form");
const textarea = document.querySelector("#pregunta");
const botonEnviar = document.querySelector(".chat__enviar");
const listaMensajes = document.querySelector(".chat__mensajes");

// Historial de la conversación, en el formato que usan los modelos de chat:
// [{ role: "user", content: "..." }, { role: "assistant", content: "..." }]
const historial = [];
let esperando = false;

function actualizarBoton() {
  botonEnviar.disabled = esperando || textarea.value.trim() === "";
}

// La caja crece según escribes
function ajustarAltura() {
  textarea.style.height = "auto";
  textarea.style.height = textarea.scrollHeight + "px";
}

function bajarDelTodo() {
  window.scrollTo({ top: document.body.scrollHeight, behavior: reducirMovimiento ? "auto" : "smooth" });
}

function añadirMensaje(texto, tipo) {
  const li = document.createElement("li");
  li.className = `mensaje mensaje--${tipo}`;
  li.textContent = texto; // textContent (no innerHTML) para no ejecutar HTML que escriba nadie
  listaMensajes.append(li);
  if (!reducirMovimiento) {
    gsap.from(li, { autoAlpha: 0, y: 16, duration: 0.45, ease: "power2.out" });
  }
  bajarDelTodo();
  return li;
}

function mostrarEscribiendo() {
  const li = document.createElement("li");
  li.className = "mensaje mensaje--bot";
  li.innerHTML = '<span class="escribiendo" aria-label="ApuntesBot está escribiendo"><span></span><span></span><span></span></span>';
  listaMensajes.append(li);
  const puntos = li.querySelectorAll(".escribiendo span");
  const anim = gsap.to(puntos, {
    y: -5,
    duration: 0.35,
    stagger: { each: 0.12, repeat: -1, yoyo: true },
    ease: "sine.inOut",
  });
  bajarDelTodo();
  return { li, anim };
}

// La primera vez que envías, la caja baja desde el centro con una animación (Flip)
function empezarConversacion() {
  if (chat.dataset.estado === "conversando") return;
  const estado = Flip.getState(form);
  chat.dataset.estado = "conversando";
  if (!reducirMovimiento) {
    Flip.from(estado, { duration: 0.7, ease: "power3.inOut" });
  }
}

async function enviar(texto) {
  texto = texto.trim();
  if (!texto || esperando) return;

  empezarConversacion();
  añadirMensaje(texto, "usuario");
  historial.push({ role: "user", content: texto });

  textarea.value = "";
  ajustarAltura();
  esperando = true;
  actualizarBoton();

  const escribiendo = mostrarEscribiendo();
  try {
    const respuesta = await pedirRespuesta(historial);
    escribiendo.anim.kill();
    escribiendo.li.remove();
    añadirMensaje(respuesta, "bot");
    historial.push({ role: "assistant", content: respuesta });
  } catch (error) {
    escribiendo.anim.kill();
    escribiendo.li.remove();
    const li = añadirMensaje(`No se ha podido obtener respuesta: ${error.message}`, "bot");
    li.classList.add("mensaje--error");
    historial.pop(); // la pregunta no tuvo respuesta; no la guardamos
  } finally {
    esperando = false;
    actualizarBoton();
    textarea.focus();
  }
}

form.addEventListener("submit", (evento) => {
  evento.preventDefault();
  enviar(textarea.value);
});

// Enter envía; Shift + Enter hace salto de línea
textarea.addEventListener("keydown", (evento) => {
  if (evento.key === "Enter" && !evento.shiftKey && !evento.isComposing) {
    evento.preventDefault();
    form.requestSubmit();
  }
});

textarea.addEventListener("input", () => {
  ajustarAltura();
  actualizarBoton();
});

document.querySelectorAll(".chat__sugerencias button").forEach((boton) => {
  boton.addEventListener("click", () => enviar(boton.textContent));
});

actualizarBoton();

/* ==========================================================================
   3. Conexión con el modelo  👉  ESTA PARTE ES TUYA
   --------------------------------------------------------------------------
   Recibe el historial completo y tiene que devolver (con return) el texto
   de la respuesta. Si algo falla, lanza un error (throw new Error("...")) y
   el chat mostrará el mensaje de error.

   Ahora mismo devuelve una respuesta de prueba para que puedas ver cómo
   funciona la interfaz sin tener el modelo conectado.
   ========================================================================== */

async function pedirRespuesta(historial) {
  // TODO: sustituye esto por la llamada a tu backend / modelo
  await new Promise((resolver) => setTimeout(resolver, 1200));
  return "Respuesta de prueba: el modelo todavía no está conectado.\nCuando lo conectes, aquí aparecerá su respuesta.";
}
