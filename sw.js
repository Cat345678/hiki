/**
 * Keeps a copy of the web version on the phone, so it opens without a connection too, and shows the alerts
 * someone has asked for, even while the app is closed. tools/build-web.ts fills in the first line and puts
 * this beside the app as sw.js.
 */
const { base, app, reader, readerFiles, files } = {"base":"/hiki","app":"10bc5e58ec81","reader":"7e6c96355e6d","readerFiles":["/hiki/reader/eng.traineddata.gz","/hiki/reader/hin.traineddata.gz","/hiki/reader/kan.traineddata.gz","/hiki/reader/tesseract-core-lstm.wasm.js","/hiki/reader/tesseract-core-relaxedsimd-lstm.wasm.js","/hiki/reader/tesseract-core-simd-lstm.wasm.js","/hiki/reader/worker.min.js"],"files":["/hiki/_expo/static/js/web/entry-393bcd416cb4f4ff582a985a03e44b50.js","/hiki/apple-touch-icon.png","/hiki/assets/assets/fonts/Anek-Medium.3c5f53252308b52583a6bb7beea5c37b.ttf","/hiki/assets/assets/fonts/Anek-Regular.9232ef18cdcb5d6aafaab5b961010282.ttf","/hiki/assets/assets/fonts/Anek-SemiBold.b4103016d9a957fa5c4a351a7d7d002b.ttf","/hiki/assets/assets/fonts/AnekWide-Bold.02029de36efe5b3d6565250bfbac5cd0.ttf","/hiki/assets/node_modules/expo-router/assets/arrow_down.017bc6ba3fc25503e5eb5e53826d48a8.png","/hiki/assets/node_modules/expo-router/assets/error.d1ea1496f9057eb392d5bbf3732a61b7.png","/hiki/assets/node_modules/expo-router/assets/file.19eeb73b9593a38f8e9f418337fc7d10.png","/hiki/assets/node_modules/expo-router/assets/forward.d8b800c443b8972542883e0b9de2bdc6.png","/hiki/assets/node_modules/expo-router/assets/pkg.ab19f4cbc543357183a20571f68380a3.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/back-icon-mask.0a328cd9c1afd0afe8e3b1ec5165b1b4.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/back-icon.35ba0eaec5a4f5ed12ca16fabeae451d.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@2x.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@3x.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@4x.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@2x.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@3x.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@4x.png","/hiki/assets/node_modules/expo-router/assets/react-navigation/elements/search-icon.286d67d3f74808a60a78d3ebf1a5fb57.png","/hiki/assets/node_modules/expo-router/assets/sitemap.412dd9275b6b48ad28f5e3d81bb1f626.png","/hiki/assets/node_modules/expo-router/assets/unmatched.20e71bdf79e3a97bf55fd9e164041578.png","/hiki/badge.png","/hiki/favicon.ico","/hiki/icon-192.png","/hiki/icon-512.png","/hiki/icon-mask.png","/hiki/index.html","/hiki/manifest.webmanifest","/hiki/opening-dark.png","/hiki/opening.png","/hiki/privacy.html"]};
const APP = `hiki-${app}`;
const READER = `hiki-reader-${reader}`;
const PAGE = `${base}/index.html`;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // The page always has the same name, so skip any older copy the browser still has.
  const wanted = files.map((file) => new Request(file, { cache: file === PAGE ? 'reload' : 'default' }));
  event.waitUntil(caches.open(APP).then((cache) => cache.addAll(wanted)));
});

self.addEventListener('activate', (event) => {
  const old = (name) => name.startsWith('hiki-') && name !== APP && name !== READER;
  const tidy = caches.keys().then((names) => Promise.all(names.filter(old).map((name) => caches.delete(name))));
  // Prepare all three languages for the first offline scan. The engine chooses
  // its compatible WebAssembly file at runtime. A missed asset can retry on use.
  const prepare = async () => {
    const cache = await caches.open(READER);
    await Promise.allSettled(readerFiles.map(async file => {
      if (!(await cache.match(file))) await cache.add(new Request(file, { cache: 'reload' }));
    }));
  };
  event.waitUntil(Promise.all([tidy, self.clients.claim(), prepare().catch(() => {})]));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (request.mode !== 'navigate') event.respondWith(kept(event, pathname.startsWith(`${base}/reader/`)));
  else if (!/\.\w+$/.test(pathname)) event.respondWith(newest()); // not for downloads, like the Android app
});

/** Every screen is the same page. The newest one, unless that takes too long. */
async function newest() {
  const fresh = fetch(PAGE, { cache: 'no-cache' }).then((response) => (response.ok ? response : null), () => null);
  const waited = new Promise((resolve) => setTimeout(resolve, 3000));
  return (await Promise.race([fresh, waited])) ?? (await caches.match(PAGE)) ?? (await fresh) ?? Response.error();
}

async function kept(event, forReader) {
  const copy = await caches.match(event.request, { cacheName: forReader ? READER : APP });
  if (copy) return copy;
  const response = await fetch(event.request);
  if (forReader && response.ok) {
    const another = response.clone();
    event.waitUntil(caches.open(READER).then((cache) => cache.put(event.request, another)));
  }
  return response;
}

/** What's in an alert comes from src/lib/friend-alerts.ts. */
self.addEventListener('push', (event) => {
  const { title, body, path } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, data: { path }, icon: `${base}/icon-192.png`, badge: `${base}/badge.png` }));
});

/** Goes to what it's about, in the app if that's open already. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(open(event.notification.data.path));
});

async function open(path) {
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const app = pages.map((page) => [page, new URL(page.url).pathname]).find(([, at]) => `${at}/`.startsWith(`${base}/`) && !/\.\w+$/.test(at))?.[0];
  if (!app) return self.clients.openWindow(base + path);
  await app.focus().catch(() => {});
  app.postMessage({ path });
}
