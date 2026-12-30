// TV Sports - Service Worker basique
// Minimal version to avoid console errors

const CACHE_NAME = "tv-sports-v1";
const urlsToCache = ["/tv_sports/", "/tv_sports/manifest.webmanifest"];

// Installation
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
      .catch((error) => console.log("Cache install failed:", error))
  );
});

// Activation
self.addEventListener("activate", (event) => {
  console.log("Service Worker activated");
});

// Fetch - network-first strategy for JSON data
self.addEventListener("fetch", (event) => {
  // Let requests through normally for now
  return;
});
