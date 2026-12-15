/* 베이식 Life 오프라인 지원
   - 페이지(index.html)는 인터넷이 되면 항상 최신으로 받고, 안 되면 저장해 둔 것을 씁니다.
   - 아이콘 같은 나머지 파일은 저장해 둔 것을 먼저 씁니다.
   - version.json(새 버전 확인)은 항상 인터넷에서 받습니다. */
const CACHE = 'basic-life-v3';
const FONTS = 'basic-life-fonts';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/logo.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // memo/(성경암송 복습 앱)는 자기 서비스워커가 따로 맡아요
  if (url.origin === location.origin && url.pathname.includes('/memo/')) return;
  // 성경 글꼴(구글 폰트): 한 번 받으면 저장해 두고 오프라인에서도 사용
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('index.html', copy));
        return res;
      }).catch(() => caches.match('index.html'))
    );
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
