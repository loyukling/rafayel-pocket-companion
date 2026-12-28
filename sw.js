/* Network-first public shell only. No API responses, key-bearing requests, or other repositories cached. */
'use strict';
const CACHE_PREFIX = 'rafayel-pocket-companion-shell-';
const CACHE = CACHE_PREFIX + 'v1-0-private-consent-failclosed';
const BASE = new URL('./',self.registration.scope);
const PATHS = ['index.html','phase3.js','phase4.js','phase6.js','phase6.css','manifest.webmanifest','rafayel-portrait.webp','rafayel-background.webp','icons/companion-192.png','icons/companion-512.png'];
const publicUrls = PATHS.map(path=>new URL(path,BASE).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(publicUrls.map(url=>new Request(url,{credentials:'omit',cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==BASE.origin||req.headers.has('Authorization')) return;
  if(url.search && !/^\?v=[a-fA-F0-9]+$/.test(url.search)) return;
  if(url.pathname===BASE.pathname) url.pathname=new URL('index.html',BASE).pathname;
  url.search=''; url.hash='';
  if(!publicUrls.includes(url.href)) return;
  // Always try the current deployment; fall back only when the network is unavailable.
  event.respondWith((async()=>{
    // Shell assets are static public files. Omit credentials and referrer.
    let res;
    try { res=await fetch(req,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}); }
    catch(error) {
      try { const saved=await (await caches.open(CACHE)).match(url.href); if(saved) return saved; } catch {}
      throw error;
    }
    if(res.ok && !res.redirected && res.type!=='opaque' && !res.headers.has('Vary') /* Vary may prevent safe canonical caching */) {
      try { await (await caches.open(CACHE)).put(url.href,res.clone()); } catch {}
    } else if(res.ok && !res.redirected && res.type!=='opaque') {
      // Public files may vary by Accept-Encoding; Cache API tracks Vary internally.
      const vary=res.headers.get('Vary')||'';
      if(vary.toLowerCase().split(',').every(v=>['accept-encoding','accept',''].includes(v.trim()))) {
        try { await (await caches.open(CACHE)).put(url.href,res.clone()); } catch {}
      }
    }
    return res;
  })());
});

