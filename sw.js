"use strict";
/* Offline play. The network always comes first, so updates show up straight away; the saved copy is only for when there is no connection. */
const SAVED = "halvsies-1", FILES = ["./", "style.css", "snacks.js", "countries.js", "shapes.js", "maps.js", "splits.js", "store.js", "i18n.js", "sound.js", "share.js", "online.js", "screens.js", "sense.js", "game.js", "fonts/inter-tight.woff2", "manifest.webmanifest", "assets/icon-192.png"];
addEventListener("install", e => { skipWaiting(); e.waitUntil(caches.open(SAVED).then(c => c.addAll(FILES))); });
addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("halvsies-") && k !== SAVED).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(SAVED).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) ?? Response.error()));
});
