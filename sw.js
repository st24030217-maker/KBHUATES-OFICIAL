const CACHE_NAME = "kbhuates-v4"; // Subimos versión para forzar actualización
const assets = [
  "./",
  "./index.html",
  "./admin.html",
  "./KBHUATES.png",
  "./musica.mp3",
  "./manifest.json",
];

// 1. INSTALACIÓN: Guarda los archivos estáticos
self.addEventListener("install", (event) => {
  self.skipWaiting(); // Obliga al nuevo SW a tomar el control de inmediato
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("📦 Caché actualizado");
      return cache.addAll(assets);
    }),
  );
});

// 2. ACTIVACIÓN: Borra versiones viejas
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
    }),
  );
});

// 3. FETCH: Estrategia inteligente
self.addEventListener("fetch", (event) => {
  // EXCEPCIÓN: Si la petición es para la API (pedidos), NO usar caché
  if (event.request.url.includes("/api/")) {
    return; // Deja que el navegador maneje la petición normalmente
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Si la red funciona, devolvemos la respuesta
        return response;
      })
      .catch(() => {
        // Si falla la red (offline), buscamos en el caché
        return caches.match(event.request);
      }),
  );
});
