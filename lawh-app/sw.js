/* Lawh — fait fonctionner l'application sans internet.
   - Les fichiers de l'application sont gardés en mémoire (cache) sur le téléphone.
   - Le contenu (dossier "contenu") est d'abord demandé à internet, pour avoir
     les derniers mots ajoutés ; sans internet, on prend la copie en mémoire.
   Après une modification du CODE (app.js, style.css...), augmentez VERSION (v2 -> v3...).
   Pour une modification du CONTENU (mots.csv, niveaux.csv), ce n'est pas nécessaire. */
const VERSION = "lawh-v12";
const FILES = [
  "./", "index.html", "style.css", "app.js", "i18n.js", "contenu.js", "config.js", "manifest.webmanifest",
  "contenu/mots.csv", "contenu/niveaux.csv", "contenu/astuces.csv", "contenu/histoires.csv", "contenu/dialogues.csv",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Demande à internet et range une copie ; sans internet, renvoie la copie.
function internetDAbord(req) {
  return fetch(req).then((res) => {
    if (res.ok) { const copie = res.clone(); caches.open(VERSION).then((c) => c.put(req, copie)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }));
}

// Prend la copie en mémoire ; s'il n'y en a pas, demande à internet.
function memoireDAbord(req) {
  return caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copie = res.clone(); caches.open(VERSION).then((c) => c.put(req, copie)); }
    return res;
  }).catch(() => new Response("", { status: 504 })));
}

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // la traduction en ligne passe directement
  if (req.mode === "navigate") { e.respondWith(fetch(req).catch(() => caches.match("index.html"))); return; }
  if (url.pathname.includes("/contenu/")) { e.respondWith(internetDAbord(req)); return; }
  e.respondWith(memoireDAbord(req));
});
