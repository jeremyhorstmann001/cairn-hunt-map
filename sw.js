// Cairn service worker: keeps the app, map tiles and recent answers on the phone so the map works with no signal.
const SHELL = 'cairn-shell-v1';   // the app itself, icons and fonts
const TILES = 'cairn-tiles';      // tiles from areas saved for offline (managed by the app)
const SEEN = 'cairn-seen';        // tiles seen while browsing, trimmed to a cap
const DATA = 'cairn-data';        // recent answers from map services, trimmed to a cap
const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
const SEEN_MAX = 4000, DATA_MAX = 1500;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('cairn-shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const MATCH = { ignoreVary: true };
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const isTile = u => /\/tile\/\d+\/\d+\/\d+$/.test(u.pathname)
  || (/\/(EDW_MVUM_02|BLM_Natl_GTLF_Public_Display)\/MapServer\/export$/.test(u.pathname) && u.searchParams.get('f') === 'image'); // motorized roads and trails, drawn as fixed tiles
const isLive = u => u.hostname === 'mesonet.agron.iastate.edu'; // radar: always live, never kept
const isData = u => /\/(query|identify)$/.test(u.pathname) || u.hostname === 'api.weather.gov' || /open-meteo\.com$/.test(u.hostname);
const isFont = u => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';

// Keep a browsing cache from growing forever: drop the oldest entries past the cap.
const trimming = {};
async function trim(name, max) {
  if (trimming[name]) return;
  trimming[name] = true;
  try {
    const c = await caches.open(name), ks = await c.keys();
    if (ks.length > max) await Promise.all(ks.slice(0, ks.length - max).map(k => c.delete(k)));
  } finally { trimming[name] = false; }
}
let puts = 0;
function keep(name, req, res, max) {
  if (!res || !res.ok) return; // skip errors and opaque responses (opaque ones use lots of storage quota)
  caches.open(name).then(c => c.put(req, res)).then(() => { if (++puts % 100 === 0) trim(name, max); }).catch(() => {});
}

// Tiles: use a saved copy if there is one, else fetch it (with CORS so it can be kept small).
async function tile(req) {
  const hit = await caches.match(req, MATCH);
  if (hit) return hit;
  try {
    const res = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
    if (req.destination === 'image') keep(SEEN, req.url, res.clone(), SEEN_MAX); // map tiles on screen; downloads are kept by the app

    return res;
  } catch (e) {
    return fetch(req); // server without CORS: show it, but don't keep it
  }
}

// Answers from map and weather services: live when there is signal, last saved copy when there is not.
async function data(req) {
  try {
    const res = await timeout(fetch(req), 12000);
    if (req.destination === '') keep(DATA, req, res.clone(), DATA_MAX);
    return res;
  } catch (e) {
    const hit = await caches.match(req, MATCH);
    if (hit) return hit;
    throw e;
  }
}

// The app page: newest version when online (short wait), saved copy when not.
async function page(req) {
  try {
    const res = await timeout(fetch(req), 4000);
    if (res.ok) { const c = await caches.open(SHELL); c.put('./index.html', res.clone()); }
    return res;
  } catch (e) {
    return (await caches.match('./index.html', { ignoreSearch: true })) || (await caches.match('./')) || Response.error();
  }
}

async function cacheFirst(req, name) {
  const hit = await caches.match(req, MATCH);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') { const c = await caches.open(name); c.put(req, res.clone()); }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (req.mode === 'navigate' && u.origin === location.origin) return e.respondWith(page(req));
  if (u.origin === location.origin) return e.respondWith(cacheFirst(req, SHELL));
  if (isFont(u)) return e.respondWith(cacheFirst(req, SHELL));
  if (isLive(u)) return;
  if (isTile(u)) return e.respondWith(tile(req));
  if (isData(u)) return e.respondWith(data(req));
});
