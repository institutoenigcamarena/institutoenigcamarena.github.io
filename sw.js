// Service worker: guarda la app para abrirla sin conexión. Suba VERSION en cada publicación.
const VERSION = "v3";
const CACHE = "iec-" + VERSION;
const ARCHIVOS = ["./", "./index.html", "./app.css", "./app.js", "./panel.js", "./datos.js", "./config.js", "./datos-iniciales.js",
  "./aviso-privacidad.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/logo-emblema.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((k) => k.startsWith("iec-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const p = e.request;
  if (p.method !== "GET" || new URL(p.url).origin !== location.origin) return;
  e.respondWith(
    fetch(p).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(p, c)); } return r; })
      .catch(() => caches.match(p, { ignoreSearch: true }).then((r) => r || caches.match("./index.html")))
  );
});
