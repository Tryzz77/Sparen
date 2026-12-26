// Offline-Betrieb und Updates: Die Seite kommt immer zuerst frisch aus dem Netz.
// Ohne Netz oder bei sehr langsamer Verbindung öffnet die zuletzt geladene Version.
const CACHE = 'einnahmen-2';
const FILES = ['./', 'inter.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const WAIT = 2500;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))));
});

// Die Adresse teilt sich den Speicher mit anderen Seiten, deshalb nur eigene alte Versionen löschen
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('einnahmen-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function fresh(key) {
  const r = await fetch(key, { cache: 'no-cache' });
  if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), scope = self.registration.scope;
  if (e.request.method !== 'GET' || !url.href.startsWith(scope)) return;
  const page = e.request.mode === 'navigate' || url.pathname === new URL(scope).pathname;
  const key = page ? scope : url.origin + url.pathname;
  const net = fresh(key);
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const old = await (await caches.open(CACHE)).match(key);
    if (!old) return net;
    // Schrift und Symbole sofort aus dem Speicher, die Seite wartet kurz auf das Netz
    if (!page) return old;
    const r = await Promise.race([net.catch(() => null), new Promise(f => setTimeout(f, WAIT, null))]);
    return r?.ok ? r : old;
  })());
});
