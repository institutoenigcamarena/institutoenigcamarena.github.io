// Capa de datos: modo demostración (navegador) o Supabase (agenda real).
(function () {
  const CFG = window.IEC_CONFIG || {};
  const TZ = CFG.zonaHoraria || "America/Mexico_City";
  const TABLAS = ["ajustes", "servicios", "horario", "bloqueos", "contenidos", "preguntas"];
  const CACHE_KEY = "iec-publico";

  // ---------- Fecha y hora en la zona de la clínica ----------
  function ahoraClinica() {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
  }
  function errorCodigo(msg) {
    const m = String(msg || "");
    for (const c of ["OCUPADO", "NO_DISPONIBLE", "FUERA_DE_PLAZO", "DATOS_INVALIDOS", "SERVICIO_INVALIDO", "LIMITE", "NO_ENCONTRADA", "NO_CANCELABLE", "PLAZO_CANCELACION"]) if (m.includes(c)) return c;
    return "ERROR";
  }
  const soloDigitos = (s) => String(s || "").replace(/\D/g, "");
  const mismoTel = (a, b) => { const x = soloDigitos(a).slice(-10), y = soloDigitos(b).slice(-10); return x.length >= 8 && x === y; };
  const minutos = (h) => { const [a, b] = String(h).slice(0, 5).split(":").map(Number); return a * 60 + b; };

  // ---------- MODO DEMOSTRACIÓN ----------
  const DEMO_KEY = "iec-demo";
  function demoLeer() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch (e) {}
    if (!d || d.version !== window.IEC_INICIAL.version) {
      d = JSON.parse(JSON.stringify(window.IEC_INICIAL));
      d.citas = [];
      demoGuardar(d);
    }
    return d;
  }
  function demoGuardar(d) { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); }
  function nuevoCodigo() {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = "";
    for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }
  function siguienteId(lista) { return lista.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1; }

  const Demo = {
    modo: "demo",
    async publico() {
      const d = demoLeer();
      return {
        ajustes: d.ajustes,
        servicios: d.servicios.filter((s) => s.activo),
        horario: d.horario.filter((h) => h.activo),
        bloqueos: d.bloqueos,
        contenidos: d.contenidos.filter((c) => c.publicado),
        preguntas: d.preguntas.filter((p) => p.publicado)
      };
    },
    async horasOcupadas(desde, hasta) {
      return demoLeer().citas.filter((c) => c.estado !== "cancelada" && c.fecha >= desde && c.fecha <= hasta)
        .map((c) => ({ fecha: c.fecha, hora: c.hora, duracion: c.duracion }));
    },
    async reservar(r) {
      const d = demoLeer();
      const s = d.servicios.find((x) => x.id == r.servicio_id && x.activo);
      if (!s) throw new Error("SERVICIO_INVALIDO");
      if (r.nombre.trim().length < 2 || soloDigitos(r.telefono).length < 10) throw new Error("DATOS_INVALIDOS");
      const choca = d.citas.some((c) => c.estado !== "cancelada" && c.fecha === r.fecha &&
        minutos(c.hora) < minutos(r.hora) + s.duracion && minutos(c.hora) + c.duracion > minutos(r.hora));
      if (choca) throw new Error("OCUPADO");
      const activas = d.citas.filter((c) => c.estado !== "cancelada" && mismoTel(c.telefono, r.telefono) && c.fecha >= ahoraClinica().fecha);
      if (activas.length >= 3) throw new Error("LIMITE");
      const cita = { id: siguienteId(d.citas), codigo: nuevoCodigo(), servicio_id: s.id, duracion: s.duracion, fecha: r.fecha, hora: r.hora,
        nombre: r.nombre.trim(), telefono: r.telefono.trim(), email: (r.email || "").trim(), nota: (r.nota || "").trim(),
        estado: "pendiente", creada: new Date().toISOString() };
      d.citas.push(cita); demoGuardar(d);
      return cita.codigo;
    },
    async consultarCita(codigo, tel) {
      const d = demoLeer();
      const c = d.citas.find((x) => x.codigo === String(codigo).trim().toUpperCase() && mismoTel(x.telefono, tel));
      if (!c) throw new Error("NO_ENCONTRADA");
      const s = d.servicios.find((x) => x.id == c.servicio_id);
      return { codigo: c.codigo, fecha: c.fecha, hora: c.hora, servicio: s ? s.nombre : "", estado: c.estado };
    },
    async cancelarCita(codigo, tel) {
      const d = demoLeer();
      const c = d.citas.find((x) => x.codigo === String(codigo).trim().toUpperCase() && mismoTel(x.telefono, tel));
      if (!c) throw new Error("NO_ENCONTRADA");
      if (!["pendiente", "confirmada"].includes(c.estado)) throw new Error("NO_CANCELABLE");
      const n = ahoraClinica(), [y, m, dd] = n.fecha.split("-").map(Number), [hh, mm] = n.hora.split(":").map(Number);
      const lim = new Date(Date.UTC(y, m - 1, dd, hh + Number(d.ajustes.cancelacion_horas || 0), mm)).toISOString().slice(0, 16).replace("T", " ");
      if (`${c.fecha} ${c.hora.slice(0, 5)}` < lim) throw new Error("PLAZO_CANCELACION");
      c.estado = "cancelada"; demoGuardar(d);
      return true;
    },
    // --- Panel ---
    async sesion() { return sessionStorage.getItem("iec-demo-admin") ? { email: "demo" } : null; },
    async entrar(email, clave) {
      if (clave !== "demo") throw new Error("En modo demostración la contraseña es: demo");
      sessionStorage.setItem("iec-demo-admin", "1"); return { email: email || "demo" };
    },
    async salir() { sessionStorage.removeItem("iec-demo-admin"); },
    async cambiarClave() { throw new Error("En modo demostración no se puede cambiar la contraseña."); },
    async listar(tabla) { const d = demoLeer(); return tabla === "ajustes" ? [d.ajustes] : (d[tabla] || []).slice(); },
    async guardar(tabla, fila) {
      const d = demoLeer();
      if (tabla === "ajustes") { d.ajustes = Object.assign({}, d.ajustes, fila, { id: 1 }); demoGuardar(d); return d.ajustes; }
      const lista = d[tabla];
      if (tabla === "citas" && !fila.id) {
        const s = d.servicios.find((x) => x.id == fila.servicio_id);
        fila = Object.assign({ codigo: nuevoCodigo(), estado: "confirmada", creada: new Date().toISOString(), duracion: s ? s.duracion : 60 }, fila);
      }
      if (fila.id) { const i = lista.findIndex((x) => x.id == fila.id); if (i >= 0) lista[i] = Object.assign({}, lista[i], fila); else lista.push(fila); }
      else { fila = Object.assign({}, fila, { id: siguienteId(lista) }); lista.push(fila); }
      demoGuardar(d); return fila;
    },
    async borrar(tabla, id) { const d = demoLeer(); d[tabla] = d[tabla].filter((x) => x.id != id); demoGuardar(d); },
    async restablecerDemo() { localStorage.removeItem(DEMO_KEY); localStorage.removeItem(CACHE_KEY); }
  };

  // ---------- SUPABASE ----------
  let cliente = null;
  function sb() {
    if (!cliente) cliente = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
    return cliente;
  }
  async function q(promesa) { const { data, error } = await promesa; if (error) throw new Error(error.message); return data; }
  const ORDEN = { servicios: "orden", horario: "dia_semana", bloqueos: "fecha", contenidos: "orden", preguntas: "orden", citas: "fecha" };

  const Nube = {
    modo: "supabase",
    async publico() {
      const [aj, se, ho, bl, co, pr] = await Promise.all([
        q(sb().from("ajustes").select("*").eq("id", 1).maybeSingle()),
        q(sb().from("servicios").select("*").eq("activo", true).order("orden")),
        q(sb().from("horario").select("*").eq("activo", true).order("dia_semana")),
        q(sb().from("bloqueos").select("*").gte("fecha", ahoraClinica().fecha).order("fecha")),
        q(sb().from("contenidos").select("*").eq("publicado", true).order("orden")),
        q(sb().from("preguntas").select("*").eq("publicado", true).order("orden"))
      ]);
      return { ajustes: aj || {}, servicios: se, horario: ho, bloqueos: bl, contenidos: co, preguntas: pr };
    },
    async horasOcupadas(desde, hasta) { return q(sb().rpc("horas_ocupadas", { p_desde: desde, p_hasta: hasta })); },
    async reservar(r) {
      return q(sb().rpc("reservar", { p_servicio: Number(r.servicio_id), p_fecha: r.fecha, p_hora: r.hora, p_nombre: r.nombre,
        p_telefono: r.telefono, p_email: r.email || "", p_nota: r.nota || "" }));
    },
    async consultarCita(codigo, tel) {
      const d = await q(sb().rpc("consultar_cita", { p_codigo: String(codigo).trim().toUpperCase(), p_telefono: tel }));
      if (!d || !d.length) throw new Error("NO_ENCONTRADA");
      return d[0];
    },
    async cancelarCita(codigo, tel) { return q(sb().rpc("cancelar_cita", { p_codigo: String(codigo).trim().toUpperCase(), p_telefono: tel })); },
    async sesion() { const { data } = await sb().auth.getSession(); return data.session ? data.session.user : null; },
    async entrar(email, clave) {
      const { data, error } = await sb().auth.signInWithPassword({ email, password: clave });
      if (error) throw new Error("Correo o contraseña incorrectos.");
      const ok = await q(sb().rpc("es_admin"));
      if (!ok) { await sb().auth.signOut(); throw new Error("Esta cuenta no tiene acceso al panel."); }
      return data.user;
    },
    async salir() { await sb().auth.signOut(); },
    async cambiarClave(nueva) { const { error } = await sb().auth.updateUser({ password: nueva }); if (error) throw new Error(error.message); },
    async listar(tabla) {
      let consulta = sb().from(tabla).select("*");
      if (ORDEN[tabla]) consulta = consulta.order(ORDEN[tabla]);
      if (tabla === "citas") consulta = consulta.order("hora");
      return q(consulta);
    },
    async guardar(tabla, fila) {
      const f = Object.assign({}, fila);
      if (tabla === "ajustes") f.id = 1;
      if (!f.id) delete f.id;
      if (f.id) {
        const id = f.id; delete f.id;
        return q(sb().from(tabla).update(f).eq("id", id).select().single());
      }
      if (tabla === "citas") f.estado = f.estado || "confirmada";
      return q(sb().from(tabla).insert(f).select().single());
    },
    async borrar(tabla, id) { return q(sb().from(tabla).delete().eq("id", id)); }
  };

  // ---------- Selección del modo ----------
  const usarNube = !!(CFG.supabaseUrl && CFG.supabaseKey);
  const base = usarNube ? Nube : Demo;

  function cargarSupabase() {
    if (!usarNube || window.supabase) return Promise.resolve();
    return new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      s.onload = ok; s.onerror = () => mal(new Error("SIN_CONEXION"));
      document.head.appendChild(s);
    });
  }

  window.Datos = Object.assign({}, base, {
    TZ, ahoraClinica, errorCodigo, minutos, soloDigitos,
    listo: cargarSupabase(),
    // Contenido público con copia local para usar sin conexión.
    async publicoConCache() {
      try {
        await this.listo;
        const d = await base.publico();
        localStorage.setItem(CACHE_KEY, JSON.stringify(d));
        return { datos: d, sinConexion: false };
      } catch (e) {
        const c = localStorage.getItem(CACHE_KEY);
        if (c) return { datos: JSON.parse(c), sinConexion: true };
        throw e;
      }
    }
  });
})();
