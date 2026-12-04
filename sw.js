const C='bagarre-murale-v101';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./fight.js','./trial.js','./ui.js','./fonts/ChakraPetch-Bold.woff','./fonts/ChakraPetch-SemiBold.woff','./fonts/PlusJakartaSanswght.woff'])))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
// réseau d'abord (pour avoir toujours la dernière version), cache si hors ligne
// on revalide toujours auprès du serveur (sinon le navigateur peut resservir une vieille page gardée 10 minutes)
const net=q=>new URL(q.url).origin===location.origin?fetch(q.url,{cache:'no-cache',credentials:'same-origin'}):fetch(q);
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(net(e.request).then(r=>{const c=r.clone();caches.open(C).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)))});
