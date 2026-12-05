// Instituto Enig Camarena: vistas para pacientes.
(function () {
  "use strict";

  const AREAS = [
    { id: "dermatofuncional", num: "I", nombre: "Fisioterapia dermatofuncional",
      desc: "Edema, fibrosis, celulitis, flacidez y cuidado de la piel y del sistema linfático.",
      alarma: ["Zona roja, caliente y cada vez más dolorosa (posible infección).", "Una sola pierna hinchada, roja y dolorosa.", "Falta de aire repentina o dolor en el pecho: llame al 911."] },
    { id: "pelvico-femenino", num: "II", nombre: "Suelo pélvico femenino",
      desc: "Incontinencia, prolapso, dolor pélvico, sexualidad y preparación al parto.",
      alarma: ["Sangre en la orina.", "Fiebre con dolor al orinar o dolor en la parte baja de la espalda.", "No poder orinar.", "Un bulto vaginal que sangra o que no vuelve a su lugar.", "Pérdida del control de la orina o las heces con adormecimiento en la zona genital o en las piernas: acuda a urgencias."] },
    { id: "pelvico-masculino", num: "III", nombre: "Suelo pélvico masculino",
      desc: "Incontinencia tras prostatectomía, goteo, urgencia y dolor pélvico.",
      alarma: ["No poder orinar.", "Sangre en la orina.", "Fiebre con dolor al orinar.", "Dolor intenso y repentino en un testículo: acuda a urgencias.", "Pérdida del control de la orina o las heces con adormecimiento en la zona genital o en las piernas: acuda a urgencias."] },
    { id: "cicatrizacion", num: "IV", nombre: "Heridas y cicatrización",
      desc: "Cicatrices adheridas, abultadas o dolorosas y heridas en proceso de cierre.",
      alarma: ["Enrojecimiento que se extiende, calor y dolor que aumenta.", "Pus, mal olor o fiebre.", "La herida se abre.", "La herida no mejora en 2 semanas o no ha cerrado en 4 a 6 semanas."] },
    { id: "posquirurgico", num: "V", nombre: "Recuperación posquirúrgica",
      desc: "Drenaje linfático, fibrosis, movilidad y recuperación tras cirugía plástica o general.",
      alarma: ["Pierna hinchada, roja y dolorosa.", "Falta de aire o dolor en el pecho: llame al 911.", "Fiebre de 38 °C o más.", "Sangrado abundante, o herida que supura o se abre.", "Dolor que aumenta a pesar de los analgésicos indicados."] },
    { id: "posparto", num: "VI", nombre: "Rehabilitación posparto",
      desc: "Suelo pélvico, diástasis abdominal, cicatriz de cesárea y regreso al ejercicio.",
      alarma: ["Sangrado abundante (empapa una toalla en una hora o menos).", "Fiebre o loquios con mal olor.", "Dolor de cabeza intenso, visión borrosa o hinchazón repentina de cara y manos.", "Pierna hinchada y dolorosa, falta de aire o dolor en el pecho: llame al 911.", "Tristeza profunda o pensamientos de hacerse daño: Línea de la Vida 800 911 2000 (24 h, gratuita)."] }
  ];
  const TIPOS = { ejercicio: "Ejercicio", ficha: "Ficha informativa", recomendacion: "Recomendación en casa" };
  const TIPOS_PLURAL = { ejercicio: "Ejercicios", ficha: "Fichas informativas", recomendacion: "Recomendaciones en casa" };
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  const vista = document.getElementById("vista");
  let D = null;           // datos públicos
  let sinConexion = false;

  // ---------- Utilidades ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const area = (id) => AREAS.find((a) => a.id === id);
  const pad = (n) => String(n).padStart(2, "0");
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("ver");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("ver"), 2800);
  }
  function fechaLarga(f) {
    const [y, m, d] = f.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return `${DIAS[dow]} ${d} de ${MESES[m - 1]}`;
  }
  const hora12 = (h) => { const [a, b] = h.slice(0, 5).split(":").map(Number); return `${((a + 11) % 12) + 1}:${pad(b)} ${a < 12 ? "a. m." : "p. m."}`; };
  function sumarDias(f, n) {
    const [y, m, d] = f.split("-").map(Number);
    const x = new Date(Date.UTC(y, m - 1, d + n));
    return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`;
  }
  const diaSemana = (f) => { const [y, m, d] = f.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  function urlBase() { return location.href.split("#")[0]; }
  function waLink(texto) {
    const n = Datos.soloDigitos(D && D.ajustes && D.ajustes.whatsapp);
    return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : "";
  }
  async function compartir(titulo, url) {
    if (navigator.share) { try { await navigator.share({ title: titulo, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); toast("Enlace copiado"); } catch (e) { prompt("Copie este enlace:", url); }
  }
  function textoRico(t) {
    if (!t) return "";
    return String(t).split(/\n\s*\n/).map((bloque) => {
      const lineas = bloque.split("\n").filter((l) => l.trim());
      if (lineas.length && lineas.every((l) => /^\s*-\s+/.test(l)))
        return "<ul>" + lineas.map((l) => `<li>${esc(l.replace(/^\s*-\s+/, ""))}</li>`).join("") + "</ul>";
      const p = [], li = [];
      lineas.forEach((l) => (/^\s*-\s+/.test(l) ? li : (li.length ? li : p)).push(l));
      let html = p.length ? `<p>${p.map(esc).join("<br>")}</p>` : "";
      if (li.length) html += "<ul>" + li.map((l) => `<li>${esc(l.replace(/^\s*-\s+/, ""))}</li>`).join("") + "</ul>";
      return html;
    }).join("");
  }
  function videoHtml(url) {
    if (!url) return "";
    let m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
    if (m) return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}?rel=0" title="Video del ejercicio" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
    m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return `<div class="video"><iframe src="https://player.vimeo.com/video/${m[1]}" title="Video del ejercicio" allow="fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (m) return `<div class="video"><iframe src="https://drive.google.com/file/d/${m[1]}/preview" title="Video del ejercicio" allow="fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
    if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return `<div class="video"><video src="${esc(url)}" controls playsinline preload="metadata"></video></div>`;
    return `<p><a class="btn btn-sec" href="${esc(url)}" target="_blank" rel="noopener">Ver video ↗</a></p>`;
  }

  // ---------- Mi plan (en el dispositivo) ----------
  const PLAN_KEY = "iec-plan";
  function planLeer() { try { return JSON.parse(localStorage.getItem(PLAN_KEY)) || { titulo: "", items: [], hechos: {} }; } catch (e) { return { titulo: "", items: [], hechos: {} }; } }
  function planGuardar(p) { localStorage.setItem(PLAN_KEY, JSON.stringify(p)); }
  const enPlan = (id) => planLeer().items.map(String).includes(String(id));

  // ---------- Tarjetas ----------
  function tarjetaContenido(c) {
    const a = area(c.area);
    return `<a class="tarjeta" href="#/c/${c.id}">
      <span class="etiq etiq-${esc(c.tipo)}">${esc(TIPOS[c.tipo] || c.tipo)}</span>
      <strong>${esc(c.titulo)}</strong>
      <span class="tarjeta-res">${esc(c.resumen)}</span>
      <span class="tarjeta-pie">${a ? esc(a.nombre) : ""}${c.video_url ? ' · <span class="con-video">▶ Video</span>' : ""}</span>
    </a>`;
  }
  function bloqueContacto(titulo) {
    const aj = D.ajustes || {};
    const wa = waLink("Hola, tengo una consulta para el Instituto Enig Camarena.");
    const botones = [
      wa && `<a class="btn btn-oro" href="${wa}" target="_blank" rel="noopener">Escribir por WhatsApp</a>`,
      aj.telefono && `<a class="btn btn-sec" href="tel:${esc(aj.telefono)}">Llamar</a>`,
      aj.instagram_url && `<a class="btn btn-sec" href="${esc(aj.instagram_url)}" target="_blank" rel="noopener">Instagram</a>`,
      aj.facebook_url && `<a class="btn btn-sec" href="${esc(aj.facebook_url)}" target="_blank" rel="noopener">Facebook</a>`,
      aj.email && `<a class="btn btn-sec" href="mailto:${esc(aj.email)}?subject=${encodeURIComponent("Consulta")}">Enviar correo</a>`
    ].filter(Boolean).join("");
    return `<section class="caja caja-verde">
      <h2>${esc(titulo || "¿Necesita hablar con su fisioterapeuta?")}</h2>
      <p>Para dudas sobre su caso, escríbanos. Respondemos en horario de atención.</p>
      <div class="botones">${botones || '<a class="btn btn-oro" href="#/agendar">Agendar una cita</a>'}</div>
      <p class="urgencia">En caso de urgencia llame al <a href="tel:911">911</a>.</p>
    </section>`;
  }

  // ---------- Vistas ----------
  function vInicio() {
    const aj = D.ajustes || {};
    const plan = planLeer();
    const dir = aj.direccion ? `<p class="dir">${esc(aj.direccion)}${aj.mapa_url ? ` · <a href="${esc(aj.mapa_url)}" target="_blank" rel="noopener">Ver mapa</a>` : ""}</p>` : "";
    return `
    <section class="hero">
      <img src="icons/logo-emblema.png" alt="Emblema del Instituto Enig Camarena" class="hero-emb" width="96" height="126">
      <p class="hero-sup">Instituto</p>
      <h1>Enig Camarena</h1>
      <p class="hero-sub">Fisioterapia avanzada</p>
      <p class="hero-txt">${esc(aj.bienvenida || "")}</p>
      <div class="botones centro">
        <a class="btn btn-oro" href="#/agendar">Agendar cita</a>
        <a class="btn btn-claro" href="#/dudas">Resolver una duda</a>
      </div>
      ${dir}
      ${aj.cedula ? `<p class="dir">Cédula profesional ${esc(aj.cedula)}</p>` : ""}
      ${aj.instagram_url || aj.facebook_url ? `<p class="dir redes">${aj.instagram_url ? `<a href="${esc(aj.instagram_url)}" target="_blank" rel="noopener">Instagram</a>` : ""}${aj.instagram_url && aj.facebook_url ? " · " : ""}${aj.facebook_url ? `<a href="${esc(aj.facebook_url)}" target="_blank" rel="noopener">Facebook</a>` : ""}</p>` : ""}
    </section>
    ${plan.items.length ? `<a class="aviso-plan" href="#/mi-plan"><strong>Su plan en casa</strong><span>${plan.items.length} ${plan.items.length === 1 ? "elemento" : "elementos"} · ver y marcar lo realizado hoy →</span></a>` : ""}
    <section class="seccion">
      <h2 class="titulo-sec">Especialidades</h2>
      <div class="areas">
        ${AREAS.map((a) => `<a class="area" href="#/area/${a.id}"><span class="area-num">${a.num}</span><strong>${esc(a.nombre)}</strong><span>${esc(a.desc)}</span></a>`).join("")}
      </div>
    </section>
    <section class="seccion">
      <h2 class="titulo-sec">Recién añadido</h2>
      <div class="lista">${D.contenidos.slice().sort((a, b) => String(b.actualizado || "").localeCompare(String(a.actualizado || "")) || b.id - a.id).slice(0, 4).map(tarjetaContenido).join("")}</div>
      <p class="centro"><a class="enlace" href="#/biblioteca">Ver toda la biblioteca →</a></p>
    </section>
    ${bloqueContacto()}`;
  }

  function vArea(id) {
    const a = area(id);
    if (!a) return vNoEncontrado();
    const cont = D.contenidos.filter((c) => c.area === id);
    const preg = D.preguntas.filter((p) => p.area === id);
    const grupos = Object.keys(TIPOS).map((t) => {
      const l = cont.filter((c) => c.tipo === t);
      return l.length ? `<h3 class="sub">${TIPOS_PLURAL[t]}</h3><div class="lista">${l.map(tarjetaContenido).join("")}</div>` : "";
    }).join("");
    return `
    <a class="volver" href="#/">← Inicio</a>
    <header class="cab-area"><span class="area-num grande">${a.num}</span><h1>${esc(a.nombre)}</h1><p>${esc(a.desc)}</p></header>
    ${grupos || '<p class="vacio">Pronto habrá contenidos en esta especialidad.</p>'}
    ${preg.length ? `<h3 class="sub">Preguntas frecuentes</h3>${preg.map(pregHtml).join("")}` : ""}
    <section class="caja caja-alarma"><h2>Cuándo consultar sin esperar</h2><ul>${a.alarma.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
    <div class="botones centro"><a class="btn btn-oro" href="#/agendar">Agendar una cita</a></div>`;
  }

  function vContenido(id) {
    const c = D.contenidos.find((x) => String(x.id) === String(id));
    if (!c) return vNoEncontrado();
    const a = area(c.area);
    const pasos = String(c.pasos || "").split("\n").map((s) => s.trim()).filter(Boolean);
    return `
    <a class="volver" href="#/area/${esc(c.area)}">← ${a ? esc(a.nombre) : "Volver"}</a>
    <article class="articulo">
      <span class="etiq etiq-${esc(c.tipo)}">${esc(TIPOS[c.tipo] || c.tipo)}</span>
      <h1>${esc(c.titulo)}</h1>
      <p class="entrada">${esc(c.resumen)}</p>
      ${videoHtml(c.video_url)}
      ${c.dosis ? `<p class="dosis"><span>Cuánto y cuándo</span>${esc(c.dosis)}</p>` : ""}
      ${pasos.length ? `<h2>Paso a paso</h2><ol class="pasos">${pasos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>` : ""}
      ${textoRico(c.cuerpo)}
      <div class="botones">
        <button class="btn ${enPlan(c.id) ? "btn-sec" : "btn-oro"}" data-accion="plan" data-id="${c.id}">${enPlan(c.id) ? "✓ En mi plan" : "Añadir a mi plan"}</button>
        <button class="btn btn-sec" data-accion="compartir" data-id="${c.id}">Compartir</button>
      </div>
      <p class="nota">Esta información es educativa y no sustituye la valoración de su fisioterapeuta. Si un ejercicio le causa dolor, deténgase y consúltelo.</p>
    </article>`;
  }

  function vBiblioteca(params) {
    const qtxt = params.get("q") || "", fa = params.get("area") || "", ft = params.get("tipo") || "";
    return `
    <h1 class="titulo-pag">Biblioteca</h1>
    <p class="intro">Ejercicios, fichas y recomendaciones para hacer en casa.</p>
    <div class="buscador"><input id="bq" type="search" placeholder="Buscar: cicatriz, kegel, drenaje…" value="${esc(qtxt)}" aria-label="Buscar en la biblioteca"></div>
    <div class="chips" id="bf-area">
      <button data-v="" class="${fa ? "" : "on"}">Todas</button>
      ${AREAS.map((a) => `<button data-v="${a.id}" class="${fa === a.id ? "on" : ""}">${esc(a.nombre.replace("Fisioterapia ", ""))}</button>`).join("")}
    </div>
    <div class="chips" id="bf-tipo">
      <button data-v="" class="${ft ? "" : "on"}">Todo</button>
      ${Object.keys(TIPOS).map((t) => `<button data-v="${t}" class="${ft === t ? "on" : ""}">${TIPOS_PLURAL[t]}</button>`).join("")}
    </div>
    <div class="lista" id="bres"></div>`;
  }
  function filtrarBiblioteca() {
    const q = norm(document.getElementById("bq").value);
    const fa = document.querySelector("#bf-area .on").dataset.v, ft = document.querySelector("#bf-tipo .on").dataset.v;
    const r = D.contenidos.filter((c) => (!fa || c.area === fa) && (!ft || c.tipo === ft) &&
      (!q || q.split(/\s+/).every((p) => norm([c.titulo, c.resumen, c.cuerpo, c.pasos].join(" ")).includes(p))));
    document.getElementById("bres").innerHTML = r.length ? r.map(tarjetaContenido).join("") : '<p class="vacio">No encontramos resultados. Pruebe con otra palabra.</p>';
  }

  function pregHtml(p) {
    return `<details class="preg"><summary>${esc(p.pregunta)}</summary><div>${textoRico(p.respuesta)}${p.fuente ? `<p class="fuente">Fuente: ${esc(p.fuente)}</p>` : ""}</div></details>`;
  }
  function vDudas() {
    return `
    <h1 class="titulo-pag">Dudas frecuentes</h1>
    <p class="intro">Respuestas generales basadas en guías clínicas internacionales. Para su caso concreto, consulte a su fisioterapeuta.</p>
    <div class="buscador"><input id="dq" type="search" placeholder="Escriba su duda: escapes de orina, faja, cicatriz…" aria-label="Buscar una duda"></div>
    <div class="chips" id="df-area"><button data-v="" class="on">Todas</button>${AREAS.map((a) => `<button data-v="${a.id}">${esc(a.nombre.replace("Fisioterapia ", ""))}</button>`).join("")}</div>
    <div id="dres"></div>
    ${bloqueContacto("¿No encontró su respuesta?")}`;
  }
  function filtrarDudas() {
    const q = norm(document.getElementById("dq").value);
    const fa = document.querySelector("#df-area .on").dataset.v;
    const coincide = (txt) => !q || q.split(/\s+/).every((p) => norm(txt).includes(p));
    const preg = D.preguntas.filter((p) => (!fa || p.area === fa) && coincide([p.pregunta, p.respuesta, p.fuente].join(" ")));
    const cont = q ? D.contenidos.filter((c) => (!fa || c.area === fa) && coincide([c.titulo, c.resumen, c.cuerpo].join(" "))).slice(0, 4) : [];
    let html = preg.map(pregHtml).join("");
    if (cont.length) html += `<h3 class="sub">También en la biblioteca</h3><div class="lista">${cont.map(tarjetaContenido).join("")}</div>`;
    document.getElementById("dres").innerHTML = html || '<p class="vacio">No encontramos una respuesta para esa búsqueda. Puede escribirnos directamente.</p>';
    if (q && preg.length === 1) document.querySelector("#dres details").open = true;
  }

  // ---------- Mi plan ----------
  function vMiPlan() {
    const p = planLeer();
    const hoy = Datos.ahoraClinica().fecha;
    const hechos = (p.hechos[hoy] || []).map(String);
    const items = p.items.map((id) => D.contenidos.find((c) => String(c.id) === String(id))).filter(Boolean);
    if (!items.length) return `<h1 class="titulo-pag">Mi plan en casa</h1>
      <p class="intro">Aquí aparecerán los ejercicios y recomendaciones que su fisioterapeuta le envíe, o los que usted añada desde la biblioteca.</p>
      <div class="botones centro"><a class="btn btn-oro" href="#/biblioteca">Ir a la biblioteca</a></div>`;
    const dias = []; for (let i = 6; i >= 0; i--) { const f = sumarDias(hoy, -i); dias.push({ f, n: (p.hechos[f] || []).length }); }
    return `
    <h1 class="titulo-pag">${esc(p.titulo || "Mi plan en casa")}</h1>
    <p class="intro">Marque lo que haya hecho hoy. Su registro se guarda solo en este dispositivo.</p>
    <div class="semana" aria-label="Últimos 7 días">${dias.map((d) => `<span class="${d.n ? "hecho" : ""}" title="${fechaLarga(d.f)}: ${d.n}"><b>${DIAS[diaSemana(d.f)].slice(0, 2)}</b>${d.n ? "✓" : "·"}</span>`).join("")}</div>
    <ul class="checklist">
      ${items.map((c) => `<li class="${hechos.includes(String(c.id)) ? "hecho" : ""}">
        <button class="check" data-accion="hecho" data-id="${c.id}" aria-pressed="${hechos.includes(String(c.id))}" aria-label="Marcar como hecho"></button>
        <a href="#/c/${c.id}"><strong>${esc(c.titulo)}</strong><span>${esc(c.dosis || TIPOS[c.tipo])}</span></a>
        <button class="quitar" data-accion="quitar" data-id="${c.id}" aria-label="Quitar del plan">×</button></li>`).join("")}
    </ul>
    <div class="botones centro"><button class="btn btn-sec" data-accion="vaciar-plan">Vaciar plan</button></div>`;
  }
  function vPlanCompartido(params) {
    const ids = (params.get("i") || "").split(",").filter(Boolean);
    const titulo = params.get("t") || "Su plan en casa";
    const items = ids.map((id) => D.contenidos.find((c) => String(c.id) === id)).filter(Boolean);
    return `
    <h1 class="titulo-pag">${esc(titulo)}</h1>
    <p class="intro">Su fisioterapeuta preparó estos materiales para usted.</p>
    <div class="lista">${items.map(tarjetaContenido).join("") || '<p class="vacio">Este enlace no contiene materiales disponibles.</p>'}</div>
    ${items.length ? `<div class="botones centro"><button class="btn btn-oro" data-accion="guardar-plan" data-ids="${esc(items.map((c) => c.id).join(","))}" data-titulo="${esc(titulo)}">Guardar como mi plan</button></div>` : ""}`;
  }

  // ---------- Agenda ----------
  const AG = { servicio: null, fecha: null, hora: null, ocupadas: null, mostrarDias: 14 };
  function minimoReserva() {
    const now = Datos.ahoraClinica();
    const [y, m, d] = now.fecha.split("-").map(Number), [hh, mm] = now.hora.split(":").map(Number);
    const x = new Date(Date.UTC(y, m - 1, d, hh + Number(D.ajustes.anticipacion_horas || 0), mm));
    return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())} ${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`;
  }
  function horasDelDia(f, dur) {
    if (D.bloqueos.some((b) => b.fecha === f)) return [];
    const minimo = minimoReserva(), dow = diaSemana(f), out = [];
    D.horario.filter((h) => Number(h.dia_semana) === dow).sort((a, b) => Datos.minutos(a.inicio) - Datos.minutos(b.inicio)).forEach((h) => {
      for (let t = Datos.minutos(h.inicio); t + dur <= Datos.minutos(h.fin); t += dur) {
        const hs = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
        if (`${f} ${hs}` < minimo) continue;
        const ocupada = (AG.ocupadas || []).some((o) => o.fecha === f && Datos.minutos(o.hora) < t + dur && Datos.minutos(o.hora) + Number(o.duracion || 60) > t);
        out.push({ hora: hs, libre: !ocupada });
      }
    });
    return out;
  }
  function diasDisponibles(dur) {
    const hoy = Datos.ahoraClinica().fecha, out = [];
    for (let i = 0; i <= Number(D.ajustes.dias_max || 60); i++) {
      const f = sumarDias(hoy, i), hs = horasDelDia(f, dur);
      if (hs.length) out.push({ f, libres: hs.filter((h) => h.libre).length });
    }
    return out;
  }
  function vAgendar() {
    if (!D.servicios.length) return `<h1 class="titulo-pag">Agendar cita</h1><p class="vacio">La agenda en línea no está disponible por el momento.</p>${bloqueContacto()}`;
    const s = D.servicios.find((x) => String(x.id) === String(AG.servicio));
    let html = `<h1 class="titulo-pag">Agendar cita</h1>
      <p class="intro">Elija el servicio, el día y la hora. Todas las sesiones duran ${s ? s.duracion : 60} minutos. <a class="enlace" href="#/mi-cita">¿Ya tiene una cita?</a></p>
      ${D.ajustes.nota_horario ? `<p class="nota">${esc(D.ajustes.nota_horario)}</p>` : ""}
      <ol class="pasos-cita">
      <li class="${s ? "ok" : "activo"}"><h2>Servicio</h2>
        <div class="opciones">${D.servicios.map((x) => `<button class="opcion ${String(x.id) === String(AG.servicio) ? "on" : ""}" data-accion="ag-servicio" data-id="${x.id}"><strong>${esc(x.nombre)}${x.precio ? ` <em class="precio">${esc(x.precio)}</em>` : ""}</strong><span>${esc(x.descripcion || "")}</span></button>`).join("")}</div>
        ${D.ajustes.nota_precios ? `<p class="nota">${esc(D.ajustes.nota_precios)}</p>` : ""}</li>`;
    if (s) {
      if (sinConexion || AG.ocupadas === "error") {
        html += `<li class="activo"><h2>Día</h2><p class="vacio">Se necesita conexión a internet para ver los horarios disponibles.</p></li></ol>`;
        return html;
      }
      if (!AG.ocupadas) { html += `<li class="activo"><h2>Día</h2><p class="cargando">Cargando disponibilidad…</p></li></ol>`; return html; }
      const dias = diasDisponibles(s.duracion);
      const visibles = dias.slice(0, AG.mostrarDias);
      html += `<li class="${AG.fecha ? "ok" : "activo"}"><h2>Día</h2>
        <div class="dias">${visibles.map((d) => `<button class="dia ${d.f === AG.fecha ? "on" : ""}" data-accion="ag-fecha" data-f="${d.f}" ${d.libres ? "" : "disabled"}>
          <span>${DIAS[diaSemana(d.f)].slice(0, 3)}</span><b>${Number(d.f.slice(8))}</b><span>${MESES[Number(d.f.slice(5, 7)) - 1].slice(0, 3)}</span><i>${d.libres ? d.libres + " libres" : "Completo"}</i></button>`).join("")}</div>
        ${dias.length > visibles.length ? `<button class="enlace" data-accion="ag-mas">Ver más fechas</button>` : ""}
        ${dias.length ? "" : '<p class="vacio">No hay horarios disponibles en este momento. Escríbanos para buscar una opción.</p>'}</li>`;
      if (AG.fecha) {
        const hs = horasDelDia(AG.fecha, s.duracion);
        html += `<li class="${AG.hora ? "ok" : "activo"}"><h2>Hora · ${fechaLarga(AG.fecha)}</h2>
          <div class="horas">${hs.map((h) => `<button class="hora ${h.hora === AG.hora ? "on" : ""}" data-accion="ag-hora" data-h="${h.hora}" ${h.libre ? "" : "disabled"}>${hora12(h.hora)}</button>`).join("")}</div></li>`;
      }
      if (AG.hora) {
        html += `<li class="activo"><h2>Sus datos</h2>
          <form id="form-cita" class="form" novalidate>
            <label>Nombre y apellidos<input name="nombre" required autocomplete="name" maxlength="80"></label>
            <label>Teléfono celular (10 dígitos)<input name="telefono" required type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="55 1234 5678"></label>
            <label>Correo electrónico <small>(opcional)</small><input name="email" type="email" autocomplete="email" maxlength="120"></label>
            <label>Comentario <small>(opcional; no incluya datos médicos detallados)</small><textarea name="nota" rows="2" maxlength="300"></textarea></label>
            <label class="check-linea"><input type="checkbox" name="acepto" required> <span>He leído el <a href="aviso-privacidad.html" target="_blank">aviso de privacidad</a> y doy mi consentimiento expreso para el tratamiento de mis datos, incluidos los de salud, para gestionar mi cita.</span></label>
            <div class="resumen-cita"><strong>${esc(s.nombre)}</strong><span>${fechaLarga(AG.fecha)}, ${hora12(AG.hora)} · ${s.duracion} min${s.precio ? " · " + esc(s.precio) : ""}</span></div>
            ${politica()}
            <p class="error" id="err-cita" role="alert"></p>
            <button class="btn btn-oro ancho" type="submit">Confirmar cita</button>
          </form></li>`;
      }
    }
    return html + "</ol>";
  }
  async function cargarOcupadas() {
    const hoy = Datos.ahoraClinica().fecha;
    try { AG.ocupadas = await Datos.horasOcupadas(hoy, sumarDias(hoy, Number(D.ajustes.dias_max || 60))); }
    catch (e) { AG.ocupadas = "error"; }
    if (ruta().partes[0] === "agendar") pintar();
  }
  const MSG_ERR = {
    OCUPADO: "Ese horario se acaba de ocupar. Por favor elija otro.",
    NO_DISPONIBLE: "Ese horario ya no está disponible. Por favor elija otro.",
    FUERA_DE_PLAZO: "Ese horario ya no se puede reservar en línea. Elija otro o escríbanos.",
    DATOS_INVALIDOS: "Revise su nombre y su teléfono (10 dígitos).",
    SERVICIO_INVALIDO: "Ese servicio ya no está disponible.",
    LIMITE: "Ya tiene varias citas próximas con este teléfono. Escríbanos si necesita otra.",
    NO_ENCONTRADA: "No encontramos una cita con ese código y teléfono.",
    NO_CANCELABLE: "Esta cita ya no se puede cancelar en línea. Escríbanos.",
    PLAZO_CANCELACION: "Por la política de cancelación, esta cita ya no se puede cancelar en línea. Escríbanos por WhatsApp.",
    ERROR: "No pudimos completar la operación. Revise su conexión e inténtelo de nuevo."
  };
  async function enviarCita(form) {
    const f = Object.fromEntries(new FormData(form));
    const err = document.getElementById("err-cita");
    if (f.nombre.trim().length < 2) return (err.textContent = "Escriba su nombre.");
    if (Datos.soloDigitos(f.telefono).length < 10) return (err.textContent = "Escriba un teléfono de al menos 10 dígitos.");
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) return (err.textContent = "Revise el correo electrónico.");
    if (!f.acepto) return (err.textContent = "Necesitamos su consentimiento para agendar la cita.");
    const btn = form.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Agendando…"; err.textContent = "";
    try {
      const s = D.servicios.find((x) => String(x.id) === String(AG.servicio));
      const codigo = await Datos.reservar({ servicio_id: AG.servicio, fecha: AG.fecha, hora: AG.hora, nombre: f.nombre, telefono: f.telefono, email: f.email, nota: f.nota });
      const cita = { codigo, telefono: f.telefono, nombre: f.nombre, fecha: AG.fecha, hora: AG.hora, servicio: s.nombre, duracion: s.duracion };
      const mis = JSON.parse(localStorage.getItem("iec-mis-citas") || "[]"); mis.push(cita); localStorage.setItem("iec-mis-citas", JSON.stringify(mis));
      Object.assign(AG, { servicio: null, fecha: null, hora: null, ocupadas: null, mostrarDias: 14 });
      sessionStorage.setItem("iec-ultima-cita", JSON.stringify(cita));
      location.hash = "#/cita-lista";
    } catch (e) {
      const c = Datos.errorCodigo(e.message);
      err.textContent = MSG_ERR[c] || MSG_ERR.ERROR;
      btn.disabled = false; btn.textContent = "Confirmar cita";
      if (c === "OCUPADO" || c === "NO_DISPONIBLE") { AG.hora = null; AG.ocupadas = null; cargarOcupadas(); }
    }
  }
  function icsDe(c) {
    const ini = c.fecha.replace(/-/g, "") + "T" + c.hora.replace(":", "").slice(0, 4) + "00";
    const finMin = Datos.minutos(c.hora) + Number(c.duracion || 60);
    const fin = c.fecha.replace(/-/g, "") + "T" + pad(Math.floor(finMin / 60)) + pad(finMin % 60) + "00";
    const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Instituto Enig Camarena//Citas//ES", "BEGIN:VEVENT",
      `UID:${c.codigo}@institutoenigcamarena`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;TZID=${Datos.TZ}:${ini}`, `DTEND;TZID=${Datos.TZ}:${fin}`,
      `SUMMARY:${c.servicio} · Instituto Enig Camarena`, `DESCRIPTION:Código de cita: ${c.codigo}`,
      D.ajustes.direccion ? `LOCATION:${D.ajustes.direccion.replace(/[,;]/g, "\\$&")}` : "", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
    return "data:text/calendar;charset=utf-8," + encodeURIComponent(txt);
  }
  function vCitaLista() {
    const c = JSON.parse(sessionStorage.getItem("iec-ultima-cita") || "null");
    if (!c) return vMiCita();
    const wa = waLink(`Hola, acabo de agendar una cita en la app.\nCódigo: ${c.codigo}\n${c.servicio}\n${fechaLarga(c.fecha)}, ${hora12(c.hora)}\nNombre: ${c.nombre}`);
    return `<section class="confirmada">
      <div class="sello">✓</div>
      <h1>Cita solicitada</h1>
      <p><strong>${esc(c.servicio)}</strong><br>${fechaLarga(c.fecha)}, ${hora12(c.hora)}</p>
      <p class="codigo">Código de su cita<b>${esc(c.codigo)}</b></p>
      <p>Guarde este código. Lo necesitará, junto con su teléfono, para consultar o cancelar la cita. La fisioterapeuta confirmará su cita.</p>
      ${politica()}
      <div class="botones centro">
        <a class="btn btn-oro" href="${icsDe(c)}" download="cita-enig-camarena.ics">Añadir a mi calendario</a>
        ${wa ? `<a class="btn btn-sec" href="${wa}" target="_blank" rel="noopener">Avisar por WhatsApp</a>` : ""}
      </div>
      <p><a class="enlace" href="#/mi-cita">Ver mis citas</a></p>
    </section>`;
  }
  function vMiCita() {
    const mis = JSON.parse(localStorage.getItem("iec-mis-citas") || "[]");
    const hoy = Datos.ahoraClinica().fecha;
    const prox = mis.filter((c) => c.fecha >= hoy).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    return `<a class="volver" href="#/agendar">← Agendar</a>
    <h1 class="titulo-pag">Mis citas</h1>
    ${prox.length ? `<ul class="mis-citas">${prox.map((c) => `<li><div><strong>${esc(c.servicio)}</strong><span>${fechaLarga(c.fecha)}, ${hora12(c.hora)} · código ${esc(c.codigo)}</span><em id="est-${esc(c.codigo)}"></em></div>
      <button class="btn btn-sec peq" data-accion="ver-estado" data-c="${esc(c.codigo)}" data-t="${esc(c.telefono)}">Estado</button>
      <button class="btn btn-sec peq" data-accion="cancelar" data-c="${esc(c.codigo)}" data-t="${esc(c.telefono)}">Cancelar</button></li>`).join("")}</ul>`
      : '<p class="intro">No hay citas guardadas en este dispositivo.</p>'}
    ${politica()}
    <section class="caja">
      <h2>Buscar una cita</h2>
      <form id="form-buscar" class="form">
        <label>Código de la cita<input name="codigo" required maxlength="6" autocapitalize="characters" style="text-transform:uppercase"></label>
        <label>Teléfono con el que agendó<input name="telefono" required type="tel" inputmode="tel"></label>
        <button class="btn btn-oro" type="submit">Buscar</button>
        <div id="res-buscar"></div>
      </form>
    </section>`;
  }
  function politica() {
    const t = D.ajustes.politica_cancelacion;
    return t ? `<div class="politica"><strong>Política de cancelación</strong>${esc(t)}</div>` : "";
  }
  const ESTADOS = { pendiente: "Pendiente de confirmación", confirmada: "Confirmada", cancelada: "Cancelada", realizada: "Realizada", "no-asistio": "No asistió" };

  function vNoEncontrado() { return `<h1 class="titulo-pag">No encontrado</h1><p class="intro">Este contenido ya no está disponible.</p><p><a class="btn btn-oro" href="#/">Ir al inicio</a></p>`; }

  // ---------- Router ----------
  function ruta() {
    const h = location.hash.replace(/^#\/?/, "");
    const [camino, qs] = h.split("?");
    return { partes: camino.split("/").filter(Boolean), params: new URLSearchParams(qs || "") };
  }
  function pintar() {
    const { partes, params } = ruta();
    const r = partes[0] || "inicio";
    document.body.classList.toggle("en-panel", r === "panel");
    document.querySelectorAll(".navbar a").forEach((a) => a.classList.toggle("on", a.dataset.nav === r || (r === "area" && a.dataset.nav === "inicio") || (r === "c" && a.dataset.nav === "biblioteca") || (["mi-cita", "cita-lista"].includes(r) && a.dataset.nav === "agendar")));
    if (r === "panel") { window.Panel.pintar(vista, partes.slice(1), { D, AREAS, TIPOS, esc, toast, recargar, fechaLarga, hora12, urlBase, ESTADOS, sumarDias }); return; }
    const vistas = {
      inicio: vInicio, area: () => vArea(partes[1]), c: () => vContenido(partes[1]), biblioteca: () => vBiblioteca(params),
      dudas: vDudas, "mi-plan": vMiPlan, plan: () => vPlanCompartido(params), agendar: vAgendar, "cita-lista": vCitaLista, "mi-cita": vMiCita
    };
    vista.innerHTML = (vistas[r] || vNoEncontrado)();
    if (r === "biblioteca") filtrarBiblioteca();
    if (r === "dudas") filtrarDudas();
    if (r === "agendar" && AG.servicio && !AG.ocupadas && !sinConexion) cargarOcupadas();
  }
  let ultimaRuta = "";
  function alCambiarRuta() {
    const r = ruta().partes.join("/");
    pintar();
    if (r !== ultimaRuta) { window.scrollTo(0, 0); ultimaRuta = r; }
  }

  // ---------- Eventos ----------
  vista.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-accion]"); if (!b || !vista.contains(b) || b.closest(".panel")) return;
    const ac = b.dataset.accion, id = b.dataset.id;
    if (ac === "plan") {
      const p = planLeer();
      if (enPlan(id)) p.items = p.items.filter((x) => String(x) !== String(id)); else p.items.push(Number(id) || id);
      planGuardar(p); pintar(); toast(enPlan(id) ? "Añadido a su plan" : "Quitado de su plan");
    } else if (ac === "compartir") {
      const c = D.contenidos.find((x) => String(x.id) === String(id));
      compartir(c.titulo, `${urlBase()}#/c/${id}`);
    } else if (ac === "hecho") {
      const p = planLeer(), hoy = Datos.ahoraClinica().fecha, l = (p.hechos[hoy] || []).map(String);
      p.hechos[hoy] = l.includes(String(id)) ? l.filter((x) => x !== String(id)) : l.concat(String(id));
      const limite = sumarDias(hoy, -60); Object.keys(p.hechos).forEach((k) => { if (k < limite) delete p.hechos[k]; });
      planGuardar(p); pintar();
    } else if (ac === "quitar") {
      const p = planLeer(); p.items = p.items.filter((x) => String(x) !== String(id)); planGuardar(p); pintar();
    } else if (ac === "vaciar-plan") {
      planGuardar({ titulo: "", items: [], hechos: {} }); pintar();
    } else if (ac === "guardar-plan") {
      const p = planLeer(); p.items = b.dataset.ids.split(",").map((x) => Number(x) || x); p.titulo = b.dataset.titulo; planGuardar(p);
      toast("Plan guardado"); location.hash = "#/mi-plan";
    } else if (ac === "ag-servicio") {
      AG.servicio = id; AG.fecha = null; AG.hora = null; pintar();
      if (!AG.ocupadas && !sinConexion) cargarOcupadas();
    } else if (ac === "ag-fecha") { AG.fecha = b.dataset.f; AG.hora = null; pintar(); document.querySelector(".horas")?.scrollIntoView({ behavior: "smooth", block: "center" }); }
    else if (ac === "ag-hora") { AG.hora = b.dataset.h; pintar(); document.getElementById("form-cita")?.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (ac === "ag-mas") { AG.mostrarDias += 14; pintar(); }
    else if (ac === "ver-estado" || ac === "cancelar") {
      const out = document.getElementById("est-" + b.dataset.c);
      try {
        if (ac === "cancelar") {
          if (!confirm("¿Cancelar esta cita?")) return;
          await Datos.cancelarCita(b.dataset.c, b.dataset.t); out.textContent = "Cancelada"; toast("Cita cancelada");
        } else { const r = await Datos.consultarCita(b.dataset.c, b.dataset.t); out.textContent = ESTADOS[r.estado] || r.estado; }
      } catch (err) { out.textContent = MSG_ERR[Datos.errorCodigo(err.message)] || MSG_ERR.ERROR; }
    }
  });
  vista.addEventListener("submit", async (e) => {
    if (e.target.closest(".panel")) return;
    e.preventDefault();
    if (e.target.id === "form-cita") enviarCita(e.target);
    if (e.target.id === "form-buscar") {
      const f = Object.fromEntries(new FormData(e.target)), out = document.getElementById("res-buscar");
      try {
        const r = await Datos.consultarCita(f.codigo, f.telefono);
        out.innerHTML = `<div class="resumen-cita"><strong>${esc(r.servicio)}</strong><span>${fechaLarga(r.fecha)}, ${hora12(r.hora)}</span><span>${esc(ESTADOS[r.estado] || r.estado)}</span></div>
          ${["pendiente", "confirmada"].includes(r.estado) ? `<button type="button" class="btn btn-sec" data-accion="cancelar" data-c="${esc(r.codigo || f.codigo)}" data-t="${esc(f.telefono)}">Cancelar esta cita</button><em id="est-${esc(r.codigo || f.codigo)}"></em>` : ""}`;
      } catch (err) { out.innerHTML = `<p class="error">${esc(MSG_ERR[Datos.errorCodigo(err.message)] || MSG_ERR.ERROR)}</p>`; }
    }
  });
  vista.addEventListener("input", (e) => {
    if (e.target.id === "bq") filtrarBiblioteca();
    if (e.target.id === "dq") filtrarDudas();
  });
  vista.addEventListener("click", (e) => {
    const chip = e.target.closest(".chips button"); if (!chip || chip.closest(".panel")) return;
    chip.parentElement.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === chip));
    if (chip.closest("#bf-area, #bf-tipo")) filtrarBiblioteca(); else filtrarDudas();
  });

  // ---------- Arranque ----------
  async function recargar() {
    const r = await Datos.publicoConCache();
    D = r.datos; sinConexion = r.sinConexion;
    D.ajustes = D.ajustes || {};
  }
  async function iniciar() {
    if (Datos.modo === "demo") document.getElementById("aviso-demo").hidden = false;
    vista.innerHTML = '<p class="cargando">Cargando…</p>';
    try { await recargar(); }
    catch (e) { vista.innerHTML = '<p class="vacio">No se pudo cargar la información. Revise su conexión a internet.</p>'; return; }
    if (sinConexion) toast("Sin conexión: mostrando la última información guardada");
    window.addEventListener("hashchange", alCambiarRuta);
    alCambiarRuta();
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  window.App = { pintar };
  iniciar();
})();
