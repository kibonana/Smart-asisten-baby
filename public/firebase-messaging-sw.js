/* eslint-disable no-undef */
/**
 * Duluin Firebase Cloud Messaging Service Worker
 * Registered at scope '/firebase-cloud-messaging-push-scope' so it coexists cleanly
 * with the primary offline Workbox Service Worker ('/sw.js').
 */

var duluinFirebaseConfig = null;
var duluinMessaging = null;
var duluinFirebaseLoaded = false;

function buildFirebaseConfigFromQuery() {
  try {
    var url = new URL(self.location.href);
    var encoded = url.searchParams.get('firebaseConfig');
    if (!encoded) return null;
    var parsed = JSON.parse(decodeURIComponent(encoded));
    if (parsed && parsed.apiKey && parsed.projectId && parsed.messagingSenderId && parsed.appId) {
      return parsed;
    }
  } catch (e) {
    // Ignore malformed config param
  }
  return null;
}

function initFirebaseMessaging(config) {
  if (!config || !config.apiKey || !config.projectId || !config.messagingSenderId || !config.appId) {
    return;
  }
  duluinFirebaseConfig = config;
  if (duluinMessaging) return;

  try {
    if (!duluinFirebaseLoaded && typeof importScripts === 'function') {
      importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
      importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
      duluinFirebaseLoaded = true;
    }

    if (typeof firebase !== 'undefined') {
      if (!firebase.apps || firebase.apps.length === 0) {
        firebase.initializeApp(config);
      }
      if (typeof firebase.messaging === 'function') {
        duluinMessaging = firebase.messaging();
        duluinMessaging.onBackgroundMessage(function (payload) {
          var notif = (payload && payload.notification) || {};
          var data = (payload && payload.data) || {};
          var title = notif.title || data.title || 'Notifikasi Duluin';
          var body = notif.body || data.body || 'Ada pembaruan status pesanan di aplikasi Duluin.';
          var tag = data.tag || 'duluin-fcm-' + Date.now();
          return self.registration.showNotification(title, {
            body: body,
            icon: notif.icon || '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: tag,
            renotify: true,
            requireInteraction: true,
            vibrate: [220, 120, 220],
            data: data,
          });
        });
      }
    }
  } catch (err) {
    // Keep generic push event handler working even if CDN script is unavailable offline
  }
}

var initialConfig = buildFirebaseConfigFromQuery();
if (initialConfig) {
  initFirebaseMessaging(initialConfig);
}

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', function (event) {
  if (event && event.data && event.data.type === 'INIT_FIREBASE_MESSAGING' && event.data.config) {
    initFirebaseMessaging(event.data.config);
  }
});

// Fallback push handler when FCM compat SDK is not initialized or standard Web Push arrives
self.addEventListener('push', function (event) {
  if (duluinMessaging) return;
  if (!event.data) return;

  var payload = {};
  try {
    payload = event.data.json();
  } catch (e) {
    payload = { title: 'Duluin', body: event.data.text() };
  }

  var notif = payload.notification || payload;
  var data = payload.data || {};
  var title = notif.title || data.title || 'Notifikasi Duluin';
  var body = notif.body || data.body || 'Ada pembaruan status pesanan di aplikasi Duluin.';

  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: notif.icon || '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: notif.tag || data.tag || 'duluin-push-' + Date.now(),
      renotify: true,
      requireInteraction: true,
      vibrate: [220, 120, 220],
      data: data,
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = (event.notification && event.notification.data) || {};

  var targetPath = data.url;
  if (!targetPath) {
    if (data.targetRole || data.tab || data.storeId || data.receiptNumber) {
      targetPath =
        '/?notifRole=' +
        encodeURIComponent(data.targetRole || '') +
        '&tab=' +
        encodeURIComponent(data.tab || '') +
        '&storeId=' +
        encodeURIComponent(String(data.storeId || '')) +
        '&receipt=' +
        encodeURIComponent(data.receiptNumber || '');
    } else {
      targetPath = '/';
    }
  }

  var targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if (typeof client.focus === 'function') {
          try {
            client.focus();
          } catch (e) {
            // Ignore mobile webview focus restriction
          }
          client.postMessage({
            type: 'DULUIN_NOTIFICATION_CLICK',
            payload: data,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
