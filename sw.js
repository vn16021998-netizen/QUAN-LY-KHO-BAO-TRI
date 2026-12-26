// Luôn lấy bản mới từ mạng; chỉ dùng bản lưu khi mất mạng (để mở được khung app).
const KHO = "kho-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(kq => {
    if (kq.ok) { const c = kq.clone(); caches.open(KHO).then(k => k.put(r, c)); }
    return kq;
  }).catch(() => caches.match(r)));
});
