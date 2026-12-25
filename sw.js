// hors connexion : pages et modules pris sur le réseau d'abord ; modèle, polices et bibliothèque pris dans le cache d'abord
const CACHE='atlas-1'; // à incrémenter si atlas.glb, vendor/, fonts/ ou icons/ change
const FILES=['./','index.html','physique.js','blessures.js','scenarios.js','manifest.json','atlas.glb','fonts/fonts.css',
 ...['alegreya-latin-600-normal','alegreya-sans-latin-400-normal','alegreya-sans-latin-400-italic','alegreya-sans-latin-500-normal','alegreya-sans-latin-700-normal'].map(f=>`fonts/${f}.woff2`),
 'icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','vendor/three.module.min.js','vendor/addons/controls/OrbitControls.js','vendor/addons/loaders/GLTFLoader.js','vendor/addons/utils/BufferGeometryUtils.js','vendor/addons/libs/meshopt_decoder.module.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('atlas-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
 const net=()=>fetch(r).then(a=>{if(a.ok){const b=a.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(r,b)))}return a}),old=()=>caches.match(r,{ignoreSearch:true});
 e.respondWith(/\.glb$|\/(vendor|fonts|icons)\//.test(u.pathname)?old().then(a=>a||net()):net().catch(()=>old().then(a=>a||Response.error())))});
