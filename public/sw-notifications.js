/* Service Worker extension for background alerts & notification click handling */
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const notifData = event.notification.data || {};
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'BG_NOTIFICATION_CLICK',
            data: notifData,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
    })
  );
});

self.addEventListener('message', function (event) {
  const payload = event.data || {};
  if (payload.type === 'SKIP_WAITING' && self.skipWaiting) {
    self.skipWaiting();
  } else if (payload.type === 'SHOW_NOTIFICATION' && self.registration && self.registration.showNotification) {
    const title = payload.title || 'WORKFLOW ЖКХ';
    const options = payload.options || {};
    event.waitUntil(self.registration.showNotification(title, options));
  }
});
