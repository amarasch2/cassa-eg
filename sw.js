// Rete prima, cache come ripiego: aggiornamenti subito visibili, app aperta anche senza segnale.
const CACHE = 'cassa-eg-v1';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/store.js', 'js/format.js', 'js/teams.js', 'js/cloud.js', 'js/link.js', 'js/causali.js', 'js/sheet.js', 'js/firebase-config.js', 'manifest.webmanifest', 'icons/icon.svg', ...['lupi', 'rondini', 'aquile', 'aironi', 'cobra', 'scoiattoli', 'pantere', 'panda'].map((a) => `img/animali/${a}.svg`), 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }) // senza questo il browser può riusare file vecchi senza chiederli al server
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })), // offline anche con ?s=…
  );
});
