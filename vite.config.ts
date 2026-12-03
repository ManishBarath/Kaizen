import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Writes a service worker that keeps the built files, so the site opens without a connection.
const serviceWorker = (): Plugin => ({
  name: 'offline-service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => `/${f}`)]
    const version = Object.keys(bundle).join('|').split('').reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) | 0, 7)
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const CACHE = 'kaizen-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    // newest page when online, the saved one otherwise
    e.respondWith(fetch(e.request).catch(() => caches.match('/')));
  } else {
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then((hit) => hit || fetch(e.request)));
  }
});
`,
    })
  },
})

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    serviceWorker()
  ],
})
