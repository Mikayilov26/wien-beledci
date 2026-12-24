/* Lissabon Bələdçi service worker: always-fresh app code (network first), offline fallback, cached map library + tiles, push. */
const V = "ls-1";
const SHELL = ["./", "index.html", "app.js", "data.js", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png"];
const LIB = "ls-lib", TILES = "ls-tiles";
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== LIB && k !== TILES && k !== "ls-photos").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
let trimAt = 0;
async function trimTiles() { if (Date.now() - trimAt < 60000) return; trimAt = Date.now(); const c = await caches.open(TILES), ks = await c.keys(); if (ks.length > 2500) for (const k of ks.slice(0, ks.length - 2000)) await c.delete(k); }
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (/supabase\.co|open-meteo|er-api|routing\.openstreetmap/.test(u.hostname)) return; // live data: straight to the network
  if (u.pathname.endsWith("version.txt")) return;
  // map library + fonts: cache first (they never change for a given URL)
  if (u.hostname === "unpkg.com") { e.respondWith(caches.open(LIB).then(async c => (await c.match(r)) || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))); return; }
  // map tiles/styles/glyphs: show the saved copy at once, refresh it in the background
  if (/openfreemap\.org$/.test(u.hostname)) {
    e.respondWith(caches.open(TILES).then(async c => { const hit = await c.match(r); const net = fetch(r).then(res => { if (res.ok) { c.put(r, res.clone()); trimTiles(); } return res; }).catch(() => hit); return hit || net; }));
    return;
  }
  // our own app: network first (always the newest version), cached copy when offline
  if (u.origin === location.origin) {
    e.respondWith(fetch(r).then(res => { if (res.ok) caches.open(V).then(c => c.put(r, res.clone())); return res; }).catch(async () => (await caches.match(r, { ignoreSearch: true })) || caches.match("index.html")));
  }
});
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = { title: "Lissabon Bələdçi", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Lissabon Bələdçi", { body: d.body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    const go = (url.match(/go=([a-z]+)/) || [])[1];
    for (const c of cs) { if ("focus" in c) { if (go) c.postMessage({ go }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
