const offlineCache = 'somnexa-offline-diary-v1';
const offlinePage = '/offline-diary.html';
const assets = [offlinePage, '/offline-diary.js', '/workspace-tools.css', '/style.css'];
self.addEventListener('install', event => event.waitUntil((async () => {
  await (await caches.open(offlineCache)).addAll(assets);
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('somnexa-offline-diary-') && key !== offlineCache) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === offlinePage)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(offlinePage)));
  } else if (assets.includes(url.pathname)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(url.pathname)));
  }
});
// No health records, account responses or other private content are cached.
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});const tab=clients.find(c=>new URL(c.url).origin===self.location.origin);if(tab){await tab.focus();return tab.navigate('/#reminders')}return self.clients.openWindow('/#reminders')})())});
