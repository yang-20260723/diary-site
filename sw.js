/* 手账 PWA：页面本身走「先联网」，才不会一直卡在旧版；静态资源仍缓存优先。
   改页面后把 VERSION 改一下，旧缓存才会被替换。 */
const VERSION = "oc-handbook-v170";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;   // GitHub API 不缓存
  if (event.request.method !== "GET") return;
  const accept = event.request.headers.get("accept") || "";
  // 页面导航先联网：改了页面手机上马上能看到，断网才退回缓存
  if (event.request.mode === "navigate" || accept.includes("text/html")) {
    event.respondWith(
      // no-store：绕开 WebView / GitHub Pages 的 HTTP 缓存，改完页面能立刻看到
      fetch(event.request, { cache: "no-store" }).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((cache) => cache.put("index.html", copy));
        return res;
      }).catch(() => caches.match("index.html").then((hit) => hit || caches.match("./")))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((hit) => {
      if (hit) return hit;
      return fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((cache) => cache.put(event.request, copy));
        return res;
      });
    })
  );
});
