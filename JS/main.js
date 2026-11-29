/* ==========================================================
   js/orbitas.js · dibuja el sistema orbital a partir de la lista HTML
   Índice:
   1. Ajustes y lectura de la página   5. Interacción
   2. Matemática                        6. Tamaño, anillo y animación
   3. Órbitas                           7. Transición entre páginas
   4. Dibujo (SVG)
   ========================================================== */
(function () {
  /* ---------- 1. AJUSTES Y LECTURA DE LA PÁGINA ---------- */
  const FRACCION_ANILLO = 0.5; // cuánto de la circunferencia ocupa el texto (0.5 = la mitad)
  const POSICION_ANILLO = "25%"; // centro del texto: 25% arriba, 50% derecha, 75% abajo, 0% izquierda
  const DURACION = 320; // ms de los desvanecidos; igual que en orbitas.css

  const sistema = document.querySelector("[data-sistema]");
  if (!sistema) return; // páginas sin sistema orbital: no hace nada

  const modo = sistema.dataset.sistema; // "inicio" o "grupo"
  const tipoGrupo = sistema.dataset.tipo || "instrumental";
  const enlaceBanner = document.querySelector("a.site-name, .site-name a");
  // El sol lleva a donde ya lleva el banner (así la ruta es correcta desde cualquier carpeta)
  const inicio = sistema.dataset.inicio || (enlaceBanner ? enlaceBanner.getAttribute("href") : "index.html");
  const lista = sistema.querySelector(".lista-plana");
  const sv = sistema.querySelector("svg");
  const cap = sistema.querySelector(".leyenda");
  if (!lista || !sv || !cap) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches; // ¿pantalla táctil?
  const D = Math.PI / 180; // grados a radianes
  const NUMERALES = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

  // Cada <li> de la lista se convierte en un objeto "cuerpo"
  const items = Array.from(lista.children).map(function (li, i) {
    const enlace = li.querySelector("a");
    const nombre = li.querySelector("a, .titulo");
    const detalle = li.querySelector(".detalle");
    const titulo = (nombre ? nombre.textContent : li.textContent).trim();
    return {
      i: i,
      titulo: titulo,
      corto: li.dataset.corto || titulo, // nombre para el anillo exterior
      detalle: detalle ? detalle.textContent.trim() : "",
      href: enlace ? enlace.getAttribute("href") : null,
      proceso: !enlace, // sin <a> = obra en proceso
      tipo: li.dataset.tipo || tipoGrupo,
      orbita: modo === "inicio" ? Number(li.dataset.orbita) : i,
      fase: li.dataset.fase !== undefined ? Number(li.dataset.fase) : 0.13 + i * 0.37
    };
  });

  /* ---------- 2. MATEMÁTICA ---------- */
  // Una elipse: a = semieje mayor, e = excentricidad, rot = rotación en grados
  function elipse(a, e, rot) {
    return { a: a, ec: e, b: a * Math.sqrt(1 - e * e), r: rot * D };
  }
  // Posición de un cuerpo en el instante t (ecuación de Kepler, 6 iteraciones)
  function posicion(c, t) {
    const M = (t / c.T) * 2 * Math.PI;
    let E = M;
    for (let k = 0; k < 6; k++) E = M + c.ec * Math.sin(E);
    const x = c.a * (Math.cos(E) - c.ec);
    const y = c.b * Math.sin(E);
    const cos = Math.cos(c.r);
    const sen = Math.sin(c.r);
    return [x * cos - y * sen, x * sen + y * cos];
  }
  // Trazo SVG de una órbita (120 segmentos)
  function trazo(o) {
    let d = "";
    const cos = Math.cos(o.r);
    const sen = Math.sin(o.r);
    for (let j = 0; j <= 120; j++) {
      const E = (j / 120) * 2 * Math.PI;
      const x = o.a * (Math.cos(E) - o.ec);
      const y = o.b * Math.sin(E);
      d += (j ? "L" : "M") + (x * cos - y * sen).toFixed(1) + " " + (x * sen + y * cos).toFixed(1);
    }
    return d;
  }
  // Aleatorio con semilla fija: los rayos del sol salen siempre iguales
  let semilla = 7;
  function azar() {
    semilla = (semilla * 9301 + 49297) % 233280;
    return semilla / 233280;
  }
  // Evitan que un texto con < o & rompa el HTML
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  }
  function attr(s) {
    return esc(s).replace(/"/g, "&quot;");
  }

  /* ---------- 3. ÓRBITAS ---------- */
  const orbitas =
    modo === "inicio"
      ? [elipse(185, 0.3, -30), elipse(265, 0.2, 40), elipse(105, 0.08, 20), elipse(145, 0.2, 110)] // órbitas fijas
      : items.map(function (it, i) {
          // una órbita por obra, cada una un poco más lejana
          const n = items.length;
          return elipse(n > 1 ? 100 + (155 * i) / (n - 1) : 180, 0.14 + 0.04 * i, -30 + i * 71);
        });

  // Solo se dibujan los cuerpos que tienen una órbita válida
  const cuerpos = items.filter(function (it) {
    if (orbitas[it.orbita]) return true;
    console.warn("orbitas.js: '" + it.titulo + "' no tiene una órbita válida (revisa data-orbita).");
    return false;
  });
  if (!cuerpos.length) return;

  // Datos de cada órbita: color, si está en proceso y si es clicable
  orbitas.forEach(function (o, k) {
    const duenos = cuerpos.filter(function (it) {
      return it.orbita === k;
    });
    o.tipo = duenos.length ? duenos[0].tipo : "";
    o.proceso = duenos.length === 1 && duenos[0].proceso;
    // en el inicio, una órbita con un solo punto también es un enlace
    o.enlace = modo === "inicio" && duenos.length === 1 ? duenos[0].href : null;
    o.titulo = duenos.length === 1 ? duenos[0].titulo : "";
  });

  // Parámetros de movimiento de cada cuerpo
  cuerpos.forEach(function (b) {
    const o = orbitas[b.orbita];
    b.a = o.a;
    b.ec = o.ec;
    b.b = o.b;
    b.r = o.r;
    b.T = 40 * Math.pow(o.a / 100, 1.5); // periodo (Kepler): órbitas lejanas, más lentas
    b.tt = b.fase * b.T; // instante inicial
    b.pausa = false;
    b.lado = null;
  });

  /* ---------- 4. DIBUJO (SVG) ---------- */
  // Marco fijo: anillo, regla de 180 marcas, rayos y sol. Recibe el contenido
  // dinámico (órbitas y cuerpos), que va en un grupo #dyn para poder desvanecerlo.
  function marco(dinamico) {
    let h = '<path id="ring" fill="none" d="M38,400 a362,362 0 1,1 724,0 a362,362 0 1,1 -724,0"/>';
    h +=
      '<circle cx="400" cy="400" r="388" fill="none" stroke="var(--ink)" stroke-opacity=".55"/>' +
      '<circle cx="400" cy="400" r="380" fill="none" stroke="var(--ink)" stroke-opacity=".25"/>';
    for (let i = 0; i < 180; i++) {
      const ang = i * 2 * D;
      const cos = Math.cos(ang);
      const sen = Math.sin(ang);
      const largo = i % 5 ? 384 : 388; // cada 5.ª marca es más larga
      h +=
        '<line x1="' + (400 + 380 * cos).toFixed(1) + '" y1="' + (400 + 380 * sen).toFixed(1) +
        '" x2="' + (400 + largo * cos).toFixed(1) + '" y2="' + (400 + largo * sen).toFixed(1) +
        '" stroke="var(--ink)" stroke-opacity=".4"/>';
    }
    // texto del anillo: centrado en POSICION_ANILLO
    h +=
      '<text class="ring" id="rt" text-anchor="middle"><textPath id="rp" href="#ring" startOffset="' +
      POSICION_ANILLO + '"></textPath></text>';
    h += '<g transform="translate(400,400) scale(.9)">';
    for (let i = 0; i < 150; i++) {
      const ang = (i / 150) * 2 * Math.PI;
      const cos = Math.cos(ang);
      const sen = Math.sin(ang);
      const largo = 34 + azar() * azar() * 75;
      h +=
        '<line x1="' + (15 * cos).toFixed(1) + '" y1="' + (15 * sen).toFixed(1) +
        '" x2="' + (largo * cos).toFixed(1) + '" y2="' + (largo * sen).toFixed(1) +
        '" stroke="var(--ink)" stroke-opacity="' + (0.15 + azar() * 0.35).toFixed(2) + '"/>';
    }
    h +=
      '<a href="' + attr(inicio) + '" class="sun" aria-label="Ir al inicio">' +
      '<circle r="30" fill="transparent"/><circle class="sc" r="13" fill="var(--ink)"/></a>';
    return h + '<g id="dyn">' + dinamico + "</g></g>";
  }

  // Un cuerpo: <a> si tiene enlace, <g> si está en proceso
  function marcaCuerpo(b) {
    const clase = b.proceso ? "p" : b.tipo === "electronico" ? "e" : b.tipo === "info" ? "i" : "";
    const etiqueta = b.href ? "a" : "g";
    const extra = b.href ? ' href="' + attr(b.href) + '" tabindex="0"' : ' role="img"';
    return (
      "<" + etiqueta + ' class="b ' + clase + '" data-i="' + b.i + '"' + extra +
      ' aria-label="' + attr(b.titulo) + (b.proceso ? " (en proceso)" : "") + '">' +
      '<circle class="hit"/><circle class="dot"/><text class="lab"></text></' + etiqueta + ">"
    );
  }

  let dinamico = "";
  orbitas.forEach(function (o) {
    const d = trazo(o);
    dinamico +=
      '<g class="og"><path class="orb' + (o.tipo === "electronico" ? " e" : "") + (o.proceso ? " p" : "") + '" d="' + d + '"/>';
    if (o.enlace) {
      // franja ancha e invisible para hacer clic en la órbita completa
      dinamico +=
        '<a href="' + attr(o.enlace) + '" tabindex="-1" aria-hidden="true">' +
        '<path class="oh" data-titulo="' + attr(o.titulo) + '" d="' + d + '"/></a>';
    }
    dinamico += "</g>";
  });
  cuerpos.forEach(function (b) {
    dinamico += marcaCuerpo(b);
  });
  sv.innerHTML = marco(dinamico);

  // Texto del anillo exterior y leyenda por defecto
  sv.querySelector("#rp").textContent = cuerpos
    .map(function (b) {
      return (NUMERALES[b.i] || b.i + 1) + " " + b.corto;
    })
    .join("  ·  ")
    .toUpperCase();

  const capBase =
    modo === "inicio"
      ? "Toca una órbita para entrar."
      : touch
      ? "Toca una obra para ver su nombre; tócala otra vez para abrirla."
      : "Elige una obra.";

  /* ---------- 5. INTERACCIÓN ---------- */
  let sel = null; // cuerpo seleccionado (táctil)

  // Cambia la leyenda; con activa=true el título de la página se atenúa (clase "sobre")
  function leyenda(html, activa) {
    cap.innerHTML = html;
    sistema.classList.toggle("sobre", activa);
  }
  function mostrar(b) {
    leyenda("<b>" + esc(b.titulo) + "</b>" + esc(b.detalle), true);
  }
  // Resaltar: pausa el movimiento y muestra el nombre
  function resaltar(b) {
    b.pausa = true;
    b.el.classList.add("on");
    mostrar(b);
  }
  function soltar(b) {
    if (sel === b) return;
    b.pausa = false;
    b.el.classList.remove("on");
    leyenda(capBase, false);
  }
  function elegir(b) {
    if (sel) {
      sel.pausa = false;
      sel.el.classList.remove("on");
    }
    sel = b;
    b.pausa = true;
    b.el.classList.add("on");
    mostrar(b);
  }

  leyenda(capBase, false);

  cuerpos.forEach(function (b) {
    const el = sv.querySelector('[data-i="' + b.i + '"]');
    b.el = el;
    el.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "touch") resaltar(b);
    });
    el.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "touch") soltar(b);
    });
    el.addEventListener("focus", function () {
      resaltar(b);
    });
    el.addEventListener("blur", function () {
      soltar(b);
    });
    if (b.href) {
      el.addEventListener("click", function (e) {
        // en táctil, el primer toque solo selecciona; el segundo abre la página
        if (touch && sel !== b) {
          e.preventDefault();
          elegir(b);
        }
      });
    }
  });

  sv.querySelectorAll(".oh").forEach(function (p) {
    p.addEventListener("pointerenter", function () {
      leyenda("<b>" + esc(p.dataset.titulo) + "</b>entrar a la órbita", true);
    });
    p.addEventListener("pointerleave", function () {
      leyenda(capBase, false);
    });
  });

  /* ---------- 6. TAMAÑO, ANILLO Y ANIMACIÓN ---------- */
  let K = 1; // factor de escala entre el SVG y la pantalla

  // Hace que el texto del anillo ocupe FRACCION_ANILLO de la circunferencia
  function ajustarAnillo(fs) {
    const texto = sv.querySelector("#rt");
    const tp = sv.querySelector("#rp");
    const meta = sv.querySelector("#ring").getTotalLength() * FRACCION_ANILLO; // largo deseado
    const n = tp.textContent.length;
    texto.style.fontSize = fs + "px";
    texto.style.letterSpacing = 0.14 * fs + "px"; // separación base
    let largo = tp.getComputedTextLength();
    if (largo > meta) {
      // texto largo: primero se cierra la separación y luego se reduce la letra (hasta 70 %)
      texto.style.letterSpacing = 0.04 * fs + "px";
      largo = tp.getComputedTextLength();
      if (largo > meta) {
        const escala = Math.max(0.7, meta / largo);
        texto.style.fontSize = fs * escala + "px";
        texto.style.letterSpacing = 0.04 * fs * escala + "px";
      }
    } else if (n > 0) {
      // texto corto: se abren las letras hasta ocupar la fracción deseada (con un tope)
      const extra = Math.min((meta - largo) / n, fs * 1.2);
      texto.style.letterSpacing = 0.14 * fs + extra + "px";
    }
  }

  // Ajusta tamaños de puntos, letras y zonas de clic según el ancho disponible
  function ajustar() {
    const ancho = sv.getBoundingClientRect().width;
    K = 800 / Math.max(280, ancho);
    const fuente = Math.max(11 * K, 12);
    cuerpos.forEach(function (b) {
      b.radio = Math.max(4.2, 2.3 * K);
      b.el.querySelector(".hit").setAttribute("r", Math.max(18, 20 * K));
      b.el.querySelector(".dot").setAttribute("r", b.radio);
      const t = b.el.querySelector(".lab");
      t.style.fontSize = fuente + "px";
      t.textContent = NUMERALES[b.i] || String(b.i + 1);
      b.lado = null;
    });
    sv.querySelectorAll(".oh").forEach(function (p) {
      p.style.strokeWidth = Math.max(26, 18 * K);
    });
    ajustarAnillo(Math.max(11, 11 * K * 0.8));
    colocar();
  }

  // Coloca cada punto en su posición; el numeral va a izquierda o derecha según el lado
  function colocar() {
    cuerpos.forEach(function (b) {
      const p = posicion(b, b.tt);
      b.el.setAttribute("transform", "translate(" + p[0].toFixed(1) + "," + p[1].toFixed(1) + ")");
      const derecha = p[0] > 0;
      if (b.lado !== derecha) {
        b.lado = derecha;
        const t = b.el.querySelector(".lab");
        t.setAttribute("text-anchor", derecha ? "end" : "start");
        t.setAttribute("x", derecha ? -(b.radio + 6) : b.radio + 6);
        t.setAttribute("y", -b.radio);
      }
    });
  }

  // Se ejecuta en cada cuadro (~60 veces por segundo)
  let ultimo = 0;
  function bucle(ahora) {
    const dt = ultimo ? Math.min((ahora - ultimo) / 1000, 0.1) : 0;
    ultimo = ahora;
    cuerpos.forEach(function (b) {
      if (!b.pausa) b.tt += dt;
    });
    colocar();
    requestAnimationFrame(bucle);
  }

  ajustar();
  window.addEventListener("resize", ajustar);
  // Cuando termina de cargar la tipografía, el texto del anillo cambia de medida: se vuelve a ajustar
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajustar);
  lista.hidden = true; // el sistema orbital ya muestra los mismos enlaces
  if (!reduce) requestAnimationFrame(bucle); // con "reducir movimiento", los puntos quedan quietos

  /* ---------- 7. TRANSICIÓN ENTRE PÁGINAS ---------- */
  // Entrada: el contenido empieza invisible y se desvanece hacia visible
  sistema.classList.add("entrando");
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      sistema.classList.remove("entrando");
    });
  });

  // Salida: al hacer clic en un enlace interno, se desvanece y luego se abre la página
  document.addEventListener("click", function (e) {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || reduce) return;
    // Ctrl/Cmd/Shift/Alt o botón central: que el navegador actúe como siempre
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const objetivo = a.getAttribute("target");
    if (a.hasAttribute("download") || (objetivo && objetivo !== "_self")) return;
    const url = new URL(a.getAttribute("href"), document.baseURI);
    if (url.protocol !== location.protocol || url.host !== location.host) return; // otro sitio o mailto:
    if (url.pathname === location.pathname && url.hash) return; // salto dentro de la misma página
    e.preventDefault();
    if (sistema.classList.contains("saliendo")) return;
    sistema.classList.add("saliendo");
    setTimeout(function () {
      window.location.href = url.href;
    }, DURACION);
  });

  // Al volver con "atrás", el navegador puede restaurar la página con la clase de salida puesta
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) sistema.classList.remove("saliendo");
  });
})();