// Saves the whole game on the phone. Change the version number after every update.
const CACHE = "takiyudeen-soccer-v5";
const FILES = ["./","index.html","manifest.webmanifest","css/style.css","js/data.js","js/sound.js","js/clubs.js","js/music.js","js/shows.js","js/talk.js","js/save.js","js/comps.js","js/pens.js","js/match.js","js/app.js","icons/icon-192.png","icons/icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request))));
