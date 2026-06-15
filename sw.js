// Service Worker para caching agressivo - HMB Transporte App
// Versão: 2.0 - Performance otimizada

const CACHE_NAME = 'hmb-transporte-v2';
const STATIC_CACHE = 'hmb-static-v2';
const DYNAMIC_CACHE = 'hmb-dynamic-v2';

// Recursos estáticos para cache imediato
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/ui.css',
  '/app.js',
  '/firebase-config.js',
  '/firebase-init.js',
  '/init-empresa.js',
  '/empresa-codes.js',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
];

// Instalação do Service Worker
self.addEventListener('install', (event) => {
  console.log('[SW] Instalando service worker...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[SW] Cacheando recursos estáticos...');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  
  self.skipWaiting();
});

// Ativação do Service Worker
self.addEventListener('activate', (event) => {
  console.log('[SW] Ativando service worker...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
            console.log('[SW] Removendo cache antigo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  
  self.clients.claim();
});

// Interceptação de requisições
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Ignorar requisições para Firebase (gerenciadas pelo SDK)
  if (url.hostname === 'www.gstatic.com' || 
      url.hostname === 'firebase.googleapis.com' ||
      url.hostname === 'firestore.googleapis.com') {
    return;
  }
  
  // Estratégia para recursos estáticos: Cache First
  if (STATIC_ASSETS.some(asset => url.pathname.endsWith(asset) || url.pathname === asset)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  
  // Estratégia para CDN externos (Chart.js, etc): Stale While Revalidate
  if (url.hostname === 'cdn.jsdelivr.net' || 
      url.hostname === 'cdnjs.cloudflare.com') {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  
  // Estratégia para HTML: Network First
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }
  
  // Estratégia padrão: Network First
  event.respondWith(networkFirst(request));
});

// Cache First: Tenta cache primeiro, depois rede
async function cacheFirst(request) {
  try {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      console.log('[SW] Cache hit:', request.url);
      return cachedResponse;
    }
    
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(STATIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    console.error('[SW] Cache First error:', error);
    return new Response('Offline', { status: 503 });
  }
}

// Network First: Tenta rede primeiro, depois cache
async function networkFirst(request) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', request.url);
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    return new Response('Offline - Sem conexão', { status: 503 });
  }
}

// Stale While Revalidate: Retorna cache imediato, atualiza em background
async function staleWhileRevalidate(request) {
  const cache = await caches.open(DYNAMIC_CACHE);
  const cachedResponse = await caches.match(request);
  
  const fetchPromise = fetch(request).then((networkResponse) => {
    if (networkResponse.ok) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  });
  
  return cachedResponse || fetchPromise;
}

// Background Sync para sincronização offline
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync:', event.tag);
  // Implementar sincronização de dados offline aqui
});

// Push notifications
self.addEventListener('push', (event) => {
  console.log('[SW] Push notification recebida');
  // Implementar notificações push aqui
});
