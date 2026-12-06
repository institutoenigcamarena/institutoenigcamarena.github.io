// Panel de la fisioterapeuta: citas, horario, servicios, contenidos, preguntas, planes y ajustes.
(function () {
  "use strict";
  let C = null;            // contexto que pasa app.js
  let raiz = null;
  let usuario = null;
  const estadoCitas = { filtro: "proximas" };

  const PESTANAS = [
    ["citas", "Citas"], ["horario", "Horario"], ["servicios", "Servicios"], ["contenidos", "Contenidos"],
    ["preguntas", "Preguntas"], ["planes", "Enviar plan"], ["ajustes", "Ajustes"]
  ];
  const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

  const esc = (s) => C.esc(s);
  const hhmm = (h) => String(h || "").slice(0, 5);

  // ---------- Formularios genéricos ----------
  function campo(c, v) {
    const val = v == null ? "" : v;
    const ayuda = c.ayuda ? `<small>${c.ayuda}</small>` : "";
    if (c.tipo === "textarea") return `<label>${c.l}${ayuda}<textarea name="${c.n}" rows="${c.filas || 4}">${esc(val)}</textarea></label>`;
    if (c.tipo === "select") return `<label>${c.l}${ayuda}<select name="${c.n}">${c.opts.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(val) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
    if (c.tipo === "check") return `<label class="check-linea"><input type="checkbox" name="${c.n}" ${val ? "checked" : ""}> <span>${c.l}</span></label>`;
    return `<label>${c.l}${ayuda}<input name="${c.n}" type="${c.tipo || "text"}" value="${esc(val)}" ${c.req ? "required" : ""}></label>`;
  }
  function leerForm(form, campos) {
    const fd = new FormData(form), o = {};
    campos.forEach((c) => {
      if (c.tipo === "check") o[c.n] = fd.has(c.n);
      else if (c.tipo === "number") o[c.n] = fd.get(c.n) === "" ? null : Number(fd.get(c.n));
      else o[c.n] = String(fd.get(c.n) || "").trim();
    });
    return o;
  }

  // ---------- Estructura ----------
  async function pintar(el, partes, ctx) {
    C = ctx; raiz = el;
    try { await Datos.listo; usuario = await Datos.sesion(); } catch (e) { usuario = null; }
    if (!usuario) return pintarLogin();
    const tab = partes[0] || "citas";
    raiz.innerHTML = `<div class="panel">
      <div class="panel-cab"><h1>Panel</h1><span>${esc(usuario.email || "")}</span><button class="btn btn-sec peq" data-p="salir">Salir</button></div>
      <nav class="panel-tabs">${PESTANAS.map(([k, t]) => `<a href="#/panel/${k}" class="${k === tab ? "on" : ""}">${t}</a>`).join("")}</nav>
      <div id="panel-cuerpo"><p class="cargando">Cargando…</p></div></div>`;
    const cuerpo = raiz.querySelector("#panel-cuerpo");
    try {
      const fn = { citas: tCitas, horario: tHorario, servicios: tServicios, contenidos: tContenidos, preguntas: tPreguntas, planes: tPlanes, ajustes: tAjustes }[tab] || tCitas;
      await fn(cuerpo, partes.slice(1));
    } catch (e) {
      cuerpo.innerHTML = `<p class="error">No se pudo cargar: ${esc(e.message)}</p>`;
    }
  }

  function pintarLogin() {
    const demo = Datos.modo === "demo";
    raiz.innerHTML = `<div class="panel panel-login">
      <img src="icons/logo-emblema.png" alt="" width="64" height="84">
      <h1>Panel de la fisioterapeuta</h1>
      <form id="p-login" class="form">
        <label>Correo<input name="email" type="email" autocomplete="username" ${demo ? 'value="demo@ejemplo.com"' : "required"}></label>
        <label>Contraseña<input name="clave" type="password" autocomplete="current-password" required></label>
        <label class="check-linea"><input type="checkbox" id="p-ver"> <span>Mostrar contraseña</span></label>
        ${demo ? '<p class="nota">Modo demostración: la contraseña es <b>demo</b>.</p>' : ""}
        <p class="error" id="p-err" role="alert"></p>
        <button class="btn btn-oro ancho" type="submit">Entrar</button>
      </form></div>`;
    raiz.querySelector("#p-ver").addEventListener("change", (e) => { raiz.querySelector("[name=clave]").type = e.target.checked ? "text" : "password"; });
    raiz.querySelector("#p-login").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try { await Datos.entrar(String(f.email || "").trim().toLowerCase(), String(f.clave || "").trim()); C.toast("Bienvenida"); window.App.pintar(); }
      catch (err) { raiz.querySelector("#p-err").textContent = err.message; }
    });
  }

  async function tras(cambio) {
    await cambio;
    await C.recargar();
    window.App.pintar();
  }

  // ---------- Citas ----------
  function telWa(t) { let d = Datos.soloDigitos(t); if (d.length === 10) d = "52" + d; return d; }
  async function tCitas(el) {
    const [citas, servicios] = await Promise.all([Datos.listar("citas"), Datos.listar("servicios")]);
    const sn = (id) => (servicios.find((s) => s.id == id) || {}).nombre || "";
    const hoy = Datos.ahoraClinica().fecha;
    const filtros = { proximas: (c) => c.fecha >= hoy && c.estado !== "cancelada", hoy: (c) => c.fecha === hoy, pendientes: (c) => c.estado === "pendiente" && c.fecha >= hoy, pasadas: (c) => c.fecha < hoy, canceladas: (c) => c.estado === "cancelada", todas: () => true };
    const lista = citas.filter(filtros[estadoCitas.filtro]).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora) * (estadoCitas.filtro === "pasadas" ? -1 : 1));
    const nPend = citas.filter(filtros.pendientes).length;
    const porDia = {}; lista.forEach((c) => (porDia[c.fecha] = porDia[c.fecha] || []).push(c));
    el.innerHTML = `
      <div class="panel-barra">
        <select id="p-filtro">${[["proximas", "Próximas"], ["hoy", "Hoy"], ["pendientes", `Por confirmar (${nPend})`], ["pasadas", "Pasadas"], ["canceladas", "Canceladas"], ["todas", "Todas"]].map(([k, t]) => `<option value="${k}" ${k === estadoCitas.filtro ? "selected" : ""}>${t}</option>`).join("")}</select>
        <button class="btn btn-oro peq" data-p="nueva-cita">+ Nueva cita</button>
      </div>
      <div id="p-nueva"></div>
      ${Object.keys(porDia).length ? Object.entries(porDia).map(([f, l]) => `<h3 class="sub">${C.fechaLarga(f)}</h3>${l.map((c) => {
        const wa = telWa(c.telefono);
        const msg = encodeURIComponent(`Hola ${c.nombre.split(" ")[0]}, le escribimos del Instituto Enig Camarena sobre su cita del ${C.fechaLarga(c.fecha)} a las ${C.hora12(c.hora)}.`);
        return `<div class="p-cita est-${esc(c.estado)}">
          <div class="p-cita-h"><b>${C.hora12(hhmm(c.hora))}</b><span class="p-estado">${esc(C.ESTADOS[c.estado] || c.estado)}</span></div>
          <strong>${esc(c.nombre)}</strong><span>${esc(sn(c.servicio_id))} · código ${esc(c.codigo)}</span>
          <span><a href="tel:${esc(c.telefono)}">${esc(c.telefono)}</a>${wa ? ` · <a href="https://wa.me/${wa}?text=${msg}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${c.email ? ` · <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""}</span>
          ${c.nota ? `<em>“${esc(c.nota)}”</em>` : ""}
          <div class="p-acciones">
            ${c.estado === "pendiente" ? `<button class="btn btn-oro peq" data-p="estado" data-id="${c.id}" data-v="confirmada">Confirmar</button>` : ""}
            ${["pendiente", "confirmada"].includes(c.estado) && c.fecha <= hoy ? `<button class="btn btn-sec peq" data-p="estado" data-id="${c.id}" data-v="realizada">Realizada</button><button class="btn btn-sec peq" data-p="estado" data-id="${c.id}" data-v="no-asistio">No asistió</button>` : ""}
            ${["pendiente", "confirmada"].includes(c.estado) ? `<button class="btn btn-sec peq" data-p="estado" data-id="${c.id}" data-v="cancelada">Cancelar</button>` : ""}
            ${c.estado === "cancelada" ? `<button class="btn btn-sec peq" data-p="borrar" data-t="citas" data-id="${c.id}">Eliminar</button>` : ""}
          </div></div>`;
      }).join("")}`).join("") : '<p class="vacio">No hay citas en esta vista.</p>'}`;
    el.querySelector("#p-filtro").addEventListener("change", (e) => { estadoCitas.filtro = e.target.value; window.App.pintar(); });
    el._servicios = servicios;
  }
  function formNuevaCita(el, servicios) {
    const caja = el.querySelector("#p-nueva");
    caja.innerHTML = `<form class="form caja" id="p-form-cita">
      <h2>Nueva cita (agendada por teléfono o en persona)</h2>
      ${campo({ n: "servicio_id", l: "Servicio", tipo: "select", opts: servicios.filter((s) => s.activo).map((s) => [s.id, s.nombre]) })}
      <div class="fila2">${campo({ n: "fecha", l: "Fecha", tipo: "date", req: true }, Datos.ahoraClinica().fecha)}${campo({ n: "hora", l: "Hora", tipo: "time", req: true }, "09:00")}</div>
      ${campo({ n: "nombre", l: "Nombre", req: true })}${campo({ n: "telefono", l: "Teléfono", tipo: "tel", req: true })}
      ${campo({ n: "email", l: "Correo (opcional)", tipo: "email" })}${campo({ n: "nota", l: "Nota (opcional)" })}
      <div class="botones"><button class="btn btn-oro" type="submit">Guardar cita</button><button class="btn btn-sec" type="button" data-p="cerrar-nueva">Cerrar</button></div>
    </form>`;
    caja.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const s = servicios.find((x) => x.id == f.servicio_id);
      try {
        await tras(Datos.guardar("citas", { servicio_id: Number(f.servicio_id), duracion: s ? s.duracion : 60, fecha: f.fecha, hora: f.hora, nombre: f.nombre, telefono: f.telefono, email: f.email, nota: f.nota }));
        C.toast("Cita guardada");
      } catch (err) { alert("No se pudo guardar: " + err.message); }
    });
  }

  // ---------- Horario y días bloqueados ----------
  async function tHorario(el) {
    const [hor, bloq] = await Promise.all([Datos.listar("horario"), Datos.listar("bloqueos")]);
    const hoy = Datos.ahoraClinica().fecha;
    const orden = [1, 2, 3, 4, 5, 6, 0];
    el.innerHTML = `
      <p class="nota">Las citas duran lo que indique cada servicio (60 min). Los horarios se ofrecen a partir del inicio de cada turno.</p>
      ${orden.map((d) => {
        const t = hor.filter((h) => Number(h.dia_semana) === d).sort((a, b) => hhmm(a.inicio).localeCompare(hhmm(b.inicio)));
        return `<div class="p-dia"><h3>${DIAS[d]}</h3>
          ${t.map((h) => `<form class="p-turno" data-id="${h.id}">
            <input type="time" name="inicio" value="${hhmm(h.inicio)}" aria-label="Inicio"> a <input type="time" name="fin" value="${hhmm(h.fin)}" aria-label="Fin">
            <label class="check-linea"><input type="checkbox" name="activo" ${h.activo ? "checked" : ""}> activo</label>
            <button class="btn btn-sec peq" type="submit">Guardar</button>
            <button class="btn btn-sec peq" type="button" data-p="borrar" data-t="horario" data-id="${h.id}">Quitar</button></form>`).join("") || '<p class="vacio peq">Cerrado</p>'}
          <button class="enlace" data-p="add-turno" data-d="${d}">+ Añadir turno</button></div>`;
      }).join("")}
      <h2 class="sub">Días sin atención (vacaciones, festivos)</h2>
      <form class="form fila-form" id="p-bloq">${campo({ n: "fecha", l: "Fecha", tipo: "date", req: true })}${campo({ n: "motivo", l: "Motivo (opcional)" })}<button class="btn btn-oro peq" type="submit">Añadir</button></form>
      <ul class="p-lista">${bloq.filter((b) => b.fecha >= hoy).map((b) => `<li><span>${C.fechaLarga(b.fecha)}${b.motivo ? " · " + esc(b.motivo) : ""}</span><button class="btn btn-sec peq" data-p="borrar" data-t="bloqueos" data-id="${b.id}">Quitar</button></li>`).join("") || '<li class="vacio">Ninguno</li>'}</ul>`;
    el.querySelectorAll(".p-turno").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      if (fd.get("inicio") >= fd.get("fin")) return alert("La hora de fin debe ser posterior a la de inicio.");
      const h = hor.find((x) => x.id == f.dataset.id);
      await tras(Datos.guardar("horario", { id: h.id, dia_semana: h.dia_semana, inicio: fd.get("inicio"), fin: fd.get("fin"), activo: fd.has("activo") }));
      C.toast("Horario guardado");
    }));
    el.querySelector("#p-bloq").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      await tras(Datos.guardar("bloqueos", { fecha: f.fecha, motivo: f.motivo })); C.toast("Día bloqueado");
    });
  }

  // ---------- Servicios ----------
  const CAMPOS_SERV = [
    { n: "nombre", l: "Nombre", req: true }, { n: "descripcion", l: "Descripción breve", tipo: "textarea", filas: 2 },
    { n: "precio", l: "Precio visible (opcional)", ayuda: "Ej.: $650 MXN. Déjelo vacío para no mostrar precio." },
    { n: "duracion", l: "Duración (minutos)", tipo: "number" }, { n: "orden", l: "Orden en la lista", tipo: "number" },
    { n: "activo", l: "Se puede agendar en línea", tipo: "check" }
  ];
  async function tServicios(el) {
    const serv = await Datos.listar("servicios");
    el.innerHTML = `<div class="panel-barra"><span></span><button class="btn btn-oro peq" data-p="add-servicio">+ Nuevo servicio</button></div>
      ${serv.sort((a, b) => a.orden - b.orden).map((s) => `<form class="form caja p-serv" data-id="${s.id}">${CAMPOS_SERV.map((c) => campo(c, s[c.n])).join("")}
        <div class="botones"><button class="btn btn-oro peq" type="submit">Guardar</button><button class="btn btn-sec peq" type="button" data-p="borrar" data-t="servicios" data-id="${s.id}">Eliminar</button></div></form>`).join("")}`;
    el.querySelectorAll(".p-serv").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault(); const o = leerForm(f, CAMPOS_SERV); o.id = Number(f.dataset.id); o.duracion = o.duracion || 60;
      await tras(Datos.guardar("servicios", o)); C.toast("Servicio guardado");
    }));
  }

  // ---------- Contenidos ----------
  function camposContenido() {
    return [
      { n: "titulo", l: "Título", req: true },
      { n: "area", l: "Especialidad", tipo: "select", opts: C.AREAS.map((a) => [a.id, a.nombre]) },
      { n: "tipo", l: "Tipo", tipo: "select", opts: Object.entries(C.TIPOS) },
      { n: "resumen", l: "Resumen (una o dos frases)", tipo: "textarea", filas: 2 },
      { n: "video_url", l: "Enlace del video", ayuda: "YouTube (puede ser «no listado»), Vimeo, Google Drive o un archivo .mp4", tipo: "url" },
      { n: "dosis", l: "Cuánto y cuándo", ayuda: "Ej.: 3 series de 10, dos veces al día" },
      { n: "pasos", l: "Paso a paso", ayuda: "Un paso por línea", tipo: "textarea", filas: 6 },
      { n: "cuerpo", l: "Texto", ayuda: "Deje una línea en blanco entre párrafos. Empiece una línea con «- » para hacer una lista.", tipo: "textarea", filas: 8 },
      { n: "orden", l: "Orden", tipo: "number" },
      { n: "publicado", l: "Publicado (visible para pacientes)", tipo: "check" }
    ];
  }
  async function tContenidos(el, sub) {
    const lista = await Datos.listar("contenidos");
    if (sub[0]) {
      const c = sub[0] === "nuevo" ? { area: C.AREAS[0].id, tipo: "ejercicio", publicado: true, orden: 99 } : lista.find((x) => String(x.id) === sub[0]);
      if (!c) { el.innerHTML = '<p class="vacio">No encontrado.</p>'; return; }
      const campos = camposContenido();
      el.innerHTML = `<a class="volver" href="#/panel/contenidos">← Contenidos</a>
        <form class="form caja" id="p-cont">${campos.map((x) => campo(x, c[x.n])).join("")}
        <div class="botones"><button class="btn btn-oro" type="submit">Guardar</button>
        ${c.id ? `<a class="btn btn-sec" href="#/c/${c.id}" target="_blank">Ver como paciente</a><button class="btn btn-sec" type="button" data-p="borrar" data-t="contenidos" data-id="${c.id}" data-volver="#/panel/contenidos">Eliminar</button>` : ""}</div></form>`;
      el.querySelector("#p-cont").addEventListener("submit", async (e) => {
        e.preventDefault();
        const o = leerForm(e.target, campos); if (c.id) o.id = c.id; o.orden = o.orden == null ? 99 : o.orden; o.actualizado = new Date().toISOString();
        if (!o.titulo) return alert("Escriba un título.");
        await Datos.guardar("contenidos", o); await C.recargar(); C.toast("Contenido guardado"); location.hash = "#/panel/contenidos";
      });
      return;
    }
    el.innerHTML = `<div class="panel-barra"><input type="search" id="p-buscar" placeholder="Buscar…"><a class="btn btn-oro peq" href="#/panel/contenidos/nuevo">+ Nuevo</a></div>
      <div id="p-cont-lista"></div>`;
    const pintarLista = () => {
      const q = el.querySelector("#p-buscar").value.toLowerCase();
      el.querySelector("#p-cont-lista").innerHTML = C.AREAS.map((a) => {
        const l = lista.filter((c) => c.area === a.id && (!q || (c.titulo + " " + c.resumen).toLowerCase().includes(q))).sort((x, y) => x.orden - y.orden);
        return l.length ? `<h3 class="sub">${esc(a.nombre)}</h3><ul class="p-lista">${l.map((c) => `<li><a href="#/panel/contenidos/${c.id}"><strong>${esc(c.titulo)}</strong><span>${esc(C.TIPOS[c.tipo])}${c.video_url ? " · ▶ video" : ""}${c.publicado ? "" : " · <b>borrador</b>"}</span></a></li>`).join("")}</ul>` : "";
      }).join("") || '<p class="vacio">Sin resultados.</p>';
    };
    el.querySelector("#p-buscar").addEventListener("input", pintarLista); pintarLista();
  }

  // ---------- Preguntas ----------
  function camposPregunta() {
    return [
      { n: "pregunta", l: "Pregunta", req: true },
      { n: "area", l: "Especialidad", tipo: "select", opts: C.AREAS.map((a) => [a.id, a.nombre]) },
      { n: "respuesta", l: "Respuesta", tipo: "textarea", filas: 6, ayuda: "Línea en blanco entre párrafos; «- » para listas." },
      { n: "fuente", l: "Fuente o guía clínica", ayuda: "Ej.: NICE NG210 (2021)" },
      { n: "orden", l: "Orden", tipo: "number" },
      { n: "publicado", l: "Publicada", tipo: "check" }
    ];
  }
  async function tPreguntas(el, sub) {
    const lista = await Datos.listar("preguntas");
    if (sub[0]) {
      const p = sub[0] === "nueva" ? { area: C.AREAS[0].id, publicado: true, orden: 99 } : lista.find((x) => String(x.id) === sub[0]);
      if (!p) { el.innerHTML = '<p class="vacio">No encontrada.</p>'; return; }
      const campos = camposPregunta();
      el.innerHTML = `<a class="volver" href="#/panel/preguntas">← Preguntas</a>
        <form class="form caja" id="p-preg">${campos.map((x) => campo(x, p[x.n])).join("")}
        <div class="botones"><button class="btn btn-oro" type="submit">Guardar</button>
        ${p.id ? `<button class="btn btn-sec" type="button" data-p="borrar" data-t="preguntas" data-id="${p.id}" data-volver="#/panel/preguntas">Eliminar</button>` : ""}</div></form>`;
      el.querySelector("#p-preg").addEventListener("submit", async (e) => {
        e.preventDefault();
        const o = leerForm(e.target, campos); if (p.id) o.id = p.id; o.orden = o.orden == null ? 99 : o.orden;
        if (!o.pregunta) return alert("Escriba la pregunta.");
        await Datos.guardar("preguntas", o); await C.recargar(); C.toast("Pregunta guardada"); location.hash = "#/panel/preguntas";
      });
      return;
    }
    el.innerHTML = `<div class="panel-barra"><span></span><a class="btn btn-oro peq" href="#/panel/preguntas/nueva">+ Nueva</a></div>
      ${C.AREAS.map((a) => { const l = lista.filter((p) => p.area === a.id).sort((x, y) => x.orden - y.orden);
        return l.length ? `<h3 class="sub">${esc(a.nombre)}</h3><ul class="p-lista">${l.map((p) => `<li><a href="#/panel/preguntas/${p.id}"><strong>${esc(p.pregunta)}</strong><span>${esc(p.fuente || "")}${p.publicado ? "" : " · <b>borrador</b>"}</span></a></li>`).join("")}</ul>` : ""; }).join("")}`;
  }

  // ---------- Enviar plan ----------
  async function tPlanes(el) {
    const lista = (await Datos.listar("contenidos")).filter((c) => c.publicado);
    el.innerHTML = `<p class="nota">Elija los materiales para un paciente. Se genera un enlace que el paciente abre en su celular y guarda como «Mi plan». No escriba datos de salud en el título.</p>
      <form class="form" id="p-plan">
        ${campo({ n: "titulo", l: "Título del plan", ayuda: "Ej.: Plan de ejercicios – semana 1" }, "Su plan en casa")}
        ${C.AREAS.map((a) => { const l = lista.filter((c) => c.area === a.id);
          return l.length ? `<fieldset><legend>${esc(a.nombre)}</legend>${l.map((c) => `<label class="check-linea"><input type="checkbox" name="i" value="${c.id}"> <span>${esc(c.titulo)} <small>· ${esc(C.TIPOS[c.tipo])}</small></span></label>`).join("")}</fieldset>` : ""; }).join("")}
        ${campo({ n: "tel", l: "Celular del paciente (opcional, para enviar por WhatsApp)", tipo: "tel" })}
        <button class="btn btn-oro" type="submit">Crear enlace</button>
        <div id="p-plan-res"></div>
      </form>`;
    el.querySelector("#p-plan").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), ids = fd.getAll("i");
      const out = el.querySelector("#p-plan-res");
      if (!ids.length) { out.innerHTML = '<p class="error">Elija al menos un material.</p>'; return; }
      const url = `${C.urlBase()}#/plan?i=${ids.join(",")}&t=${encodeURIComponent(fd.get("titulo") || "Su plan en casa")}`;
      const tel = telWa(fd.get("tel"));
      const texto = `Hola, le comparto su plan de ejercicios del Instituto Enig Camarena: ${url}`;
      out.innerHTML = `<div class="caja"><input readonly value="${esc(url)}" id="p-plan-url">
        <div class="botones"><button type="button" class="btn btn-sec peq" data-p="copiar">Copiar enlace</button>
        <a class="btn btn-oro peq" target="_blank" rel="noopener" href="https://wa.me/${tel}?text=${encodeURIComponent(texto)}">Enviar por WhatsApp</a>
        <a class="btn btn-sec peq" target="_blank" href="${esc(url)}">Abrir</a></div></div>`;
    });
  }

  // ---------- Ajustes ----------
  const CAMPOS_AJ = [
    { n: "whatsapp", l: "WhatsApp de la clínica", ayuda: "Con código de país, ej.: 52 55 1234 5678", tipo: "tel" },
    { n: "telefono", l: "Teléfono para llamadas", tipo: "tel" },
    { n: "email", l: "Correo electrónico", tipo: "email" },
    { n: "direccion", l: "Dirección" },
    { n: "mapa_url", l: "Enlace de Google Maps", tipo: "url" },
    { n: "instagram_url", l: "Enlace de Instagram", tipo: "url" },
    { n: "facebook_url", l: "Enlace de Facebook", tipo: "url" },
    { n: "cedula", l: "Cédula profesional" },
    { n: "bienvenida", l: "Texto de bienvenida (pantalla de inicio)", tipo: "textarea", filas: 2 },
    { n: "nota_horario", l: "Nota sobre el horario (en la agenda)", ayuda: "Ej.: Domingos solo urgencias" },
    { n: "nota_precios", l: "Nota sobre precios (en la agenda)" },
    { n: "politica_cancelacion", l: "Política de cancelación", tipo: "textarea", filas: 3 },
    { n: "cancelacion_horas", l: "Cancelación en línea permitida hasta (horas antes)", tipo: "number" },
    { n: "anticipacion_horas", l: "Anticipación mínima para agendar (horas)", tipo: "number" },
    { n: "dias_max", l: "Agenda abierta para los próximos (días)", tipo: "number" }
  ];
  async function tAjustes(el) {
    const aj = (await Datos.listar("ajustes"))[0] || {};
    el.innerHTML = `<form class="form caja" id="p-aj">${CAMPOS_AJ.map((c) => campo(c, aj[c.n])).join("")}
      <button class="btn btn-oro" type="submit">Guardar ajustes</button></form>
      <form class="form caja" id="p-clave"><h2>Cambiar contraseña del panel</h2>
        <label>Nueva contraseña <small>(mínimo 10 caracteres)</small><input name="c1" type="password" autocomplete="new-password" required></label>
        <label>Repita la nueva contraseña<input name="c2" type="password" autocomplete="new-password" required></label>
        <p class="error" id="p-clave-err" role="alert"></p>
        <button class="btn btn-oro" type="submit">Cambiar contraseña</button></form>
      ${Datos.modo === "demo" ? `<div class="caja"><h2>Demostración</h2><p class="nota">Borra las citas de prueba y vuelve al contenido inicial.</p><button class="btn btn-sec" data-p="reset-demo">Restablecer demostración</button></div>` : ""}`;
    el.querySelector("#p-aj").addEventListener("submit", async (e) => {
      e.preventDefault(); const o = leerForm(e.target, CAMPOS_AJ);
      o.anticipacion_horas = o.anticipacion_horas == null ? 12 : o.anticipacion_horas; o.dias_max = o.dias_max || 60;
      o.cancelacion_horas = o.cancelacion_horas == null ? 24 : o.cancelacion_horas;
      await tras(Datos.guardar("ajustes", o)); C.toast("Ajustes guardados");
    });
    el.querySelector("#p-clave").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)), err = el.querySelector("#p-clave-err");
      f.c1 = f.c1.trim(); f.c2 = f.c2.trim();
      if (f.c1.length < 10) return (err.textContent = "Use al menos 10 caracteres.");
      if (f.c1 !== f.c2) return (err.textContent = "Las contraseñas no coinciden.");
      try { await Datos.cambiarClave(f.c1); e.target.reset(); err.textContent = ""; C.toast("Contraseña cambiada"); }
      catch (x) { err.textContent = x.message; }
    });
  }

  // ---------- Acciones ----------
  document.getElementById("vista").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-p]"); if (!b || !b.closest(".panel")) return;
    const p = b.dataset.p;
    try {
      if (p === "salir") { await Datos.salir(); window.App.pintar(); }
      else if (p === "estado") { await tras(Datos.guardar("citas", { id: Number(b.dataset.id), estado: b.dataset.v })); C.toast("Cita actualizada"); }
      else if (p === "borrar") {
        if (!confirm("¿Eliminar definitivamente?")) return;
        await Datos.borrar(b.dataset.t, Number(b.dataset.id)); await C.recargar(); C.toast("Eliminado");
        if (b.dataset.volver) location.hash = b.dataset.volver; else window.App.pintar();
      }
      else if (p === "nueva-cita") formNuevaCita(raiz.querySelector("#panel-cuerpo"), raiz.querySelector("#panel-cuerpo")._servicios || await Datos.listar("servicios"));
      else if (p === "cerrar-nueva") raiz.querySelector("#p-nueva").innerHTML = "";
      else if (p === "add-turno") { await tras(Datos.guardar("horario", { dia_semana: Number(b.dataset.d), inicio: "09:00", fin: "14:00", activo: true })); }
      else if (p === "add-servicio") { await tras(Datos.guardar("servicios", { nombre: "Nuevo servicio", descripcion: "", duracion: 60, orden: 99, activo: false })); }
      else if (p === "copiar") { const i = raiz.querySelector("#p-plan-url"); i.select(); try { await navigator.clipboard.writeText(i.value); } catch (x) { document.execCommand("copy"); } C.toast("Enlace copiado"); }
      else if (p === "reset-demo") { if (!confirm("¿Restablecer la demostración?")) return; await Datos.restablecerDemo(); await C.recargar(); C.toast("Demostración restablecida"); window.App.pintar(); }
    } catch (err) { alert("No se pudo completar: " + err.message); }
  });

  window.Panel = { pintar };
})();
