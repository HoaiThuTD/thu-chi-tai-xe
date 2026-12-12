// Service worker: lưu sẵn giao diện để mở app khi mất mạng. Dữ liệu offline do Firestore tự lo.
const CACHE = 'thuchi-1.1.0'; // đổi theo số phiên bản mỗi lần cập nhật
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const cdn = u.hostname === 'www.gstatic.com' || u.hostname.endsWith('fonts.googleapis.com') || u.hostname === 'fonts.gstatic.com';
  if (u.origin === location.origin) {
    // mạng trước, lỗi mạng thì dùng bản đã lưu (để luôn nhận bản cập nhật mới)
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
  } else if (cdn) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return res; })));
  }
});
