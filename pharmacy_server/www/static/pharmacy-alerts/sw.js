// Retire the earlier staff receiver service worker on existing devices.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  const subscription = await self.registration.pushManager.getSubscription().catch(() => null);
  if (subscription) await subscription.unsubscribe().catch(() => {});
  for (const key of await caches.keys()) if (key.startsWith('bkn-pharmacy-alerts-')) await caches.delete(key);
  await self.registration.unregister();
})()));
