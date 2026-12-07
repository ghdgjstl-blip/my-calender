// 네트워크를 먼저 쓰고, 오프라인일 때만 저장해 둔 파일을 씁니다. (설정이 옛 버전으로 고정되는 것을 막기 위해)
const V = "cal-v12", SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
const WORKER = "https://calendar-kakao-alarm.ghdgjstl.workers.dev";
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // 구글·워커 요청은 건드리지 않음
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request)));
});

/* ===== 푸시 알림 ===== */
const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
self.addEventListener("push", e => e.waitUntil((async () => {
  let items = [];
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if (sub) { const r = await fetch(WORKER + "/g/push/pending?id=" + await sha256(sub.endpoint)); items = (await r.json()).items || []; }
  } catch (err) {}
  if (!items.length) items = [{ title: "캘린더 알림", body: "일정을 확인하세요.", tag: "cal" }];
  await Promise.all(items.map(m => self.registration.showNotification(m.title || "캘린더 알림", { body: m.body || "", tag: m.tag === "test" ? "test" + Date.now() : (m.tag || undefined), icon: "icon-192.png", badge: "icon-192.png", renotify: true, vibrate: [250, 120, 250], requireInteraction: true })));
})()));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow("./")));
});
