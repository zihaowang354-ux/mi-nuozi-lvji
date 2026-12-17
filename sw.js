var CACHE="mi-nuozi-v45";
var SHELL=[".","index.html","manifest.webmanifest","icon.svg"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(CACHE).then(function(c){return Promise.allSettled(SHELL.map(function(u){return c.add(u)}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
 var u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.indexOf("/api/")>=0)return;
 if(e.request.mode==="navigate"){e.respondWith(fetch(e.request,{cache:"no-store"}).then(function(r){var c=r.clone();caches.open(CACHE).then(function(x){x.put("index.html",c)});return r}).catch(function(){return caches.match("index.html")})) ;return}
 e.respondWith(caches.match(e.request).then(function(hit){
  var net=fetch(e.request).then(function(r){if(r.ok){var c=r.clone();caches.open(CACHE).then(function(x){x.put(e.request,c)})}return r}).catch(function(){return hit});
  return hit||net;
 }));
});
