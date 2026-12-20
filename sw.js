// Kirala Gitsin – bildirim servis çalışanı (service worker).
// Yalnızca bildirimleri gösterir ve dokununca uygulamayı açar; sayfaları önbelleğe almaz.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));

self.addEventListener('push', ev => {
  let d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch { d = {metin: ev.data ? ev.data.text() : ''}; }
  const h = d.hedef || {};
  // Aynı sohbetten gelen mesajlar tek bildirimde toplanır
  const etiket = h.git === 'sohbet' ? `sohbet-${h.ilan}-${h.karsi}` : (d.id || 'kirala-gitsin');
  ev.waitUntil(self.registration.showNotification(d.baslik || 'Kirala Gitsin', {
    body: d.metin || '', icon: 'ikon-192.png', badge: 'ikon-192.png', tag: etiket, renotify: true, data: h,
  }));
});

self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  const h = ev.notification.data || {};
  const adres = new URL('./?bildirim=' + encodeURIComponent(JSON.stringify(h)), self.registration.scope).href;
  ev.waitUntil((async () => {
    const pencereler = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const p of pencereler) {
      if (p.url.startsWith(self.registration.scope)) { p.postMessage({bildirim: h}); return p.focus(); }
    }
    return self.clients.openWindow(adres);
  })());
});
