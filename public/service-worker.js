const CACHE_NAME = "training-hub-pwa-v1";
const PRECACHE_URLS = [
    "./",
    "./index.html",
    "./plan.html",
    "./report.html",
    "./trip.html",
    "./manifest.json",
    "./assets/img/favicon.svg",
    "./assets/img/icon-192.png",
    "./assets/img/icon-512.png"
];

self.addEventListener("install", function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(PRECACHE_URLS);
        }).then(function () {
            return self.skipWaiting();
        })
    );
});

self.addEventListener("activate", function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.filter(function (k) {
                return k !== CACHE_NAME;
            }).map(function (k) {
                return caches.delete(k);
            }));
        }).then(function () {
            return self.clients.claim();
        })
    );
});

self.addEventListener("fetch", function (event) {
    const req = event.request;
    if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) {
        return;
    }
    event.respondWith(
        fetch(req).then(function (resp) {
            if (resp && resp.ok) {
                const copy = resp.clone();
                caches.open(CACHE_NAME).then(function (cache) {
                    cache.put(req, copy);
                });
            }
            return resp;
        }).catch(function () {
            return caches.match(req).then(function (hit) {
                return hit || caches.match("./index.html");
            });
        })
    );
});
