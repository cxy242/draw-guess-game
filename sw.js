/* Preserve background requests and heartbeat; cache only this app's public static files. */
var KEEPALIVE_INTERVAL=2*60*1000;
var STATIC_CACHE='wanwan-static-6.13.10',IMAGE_CACHE='wanwan-media-6.13.10';
var keepAliveTimer=null;
self.addEventListener('install',function(){self.skipWaiting();});
self.addEventListener('activate',function(event){event.waitUntil(caches.keys().then(function(keys){return Promise.all(keys.filter(function(k){return /^(wanwan-static-|wanwan-media-)/.test(k)&&k!==STATIC_CACHE&&k!==IMAGE_CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
function startKeepAlive(){if(keepAliveTimer)return;keepAliveTimer=setInterval(function(){self.clients.matchAll({type:'window'}).then(function(clients){clients.forEach(function(client){client.postMessage({type:'keepalive-ping',time:Date.now()});});});},KEEPALIVE_INTERVAL);}
self.addEventListener('message',function(event){if(event.data==='start')startKeepAlive();if(event.data&&event.data.type==='background-fetch')event.waitUntil(handleBackgroundFetch(event.data,event.source));});
async function handleBackgroundFetch(data,client){
 if(!client||typeof client.postMessage!=='function')return;
 try{var options=Object.assign({},data.options||{});if(typeof options.body==='string'&&new Blob([options.body]).size<60000)options.keepalive=true;var response=await fetch(data.url,options),body=await response.text();client.postMessage({type:'background-fetch-result',requestId:data.requestId,ok:response.ok,status:response.status,body:body});}
 catch(error){client.postMessage({type:'background-fetch-result',requestId:data.requestId,ok:false,error:error.message});}
}
function cacheKind(req,url){
 if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('authorization')||req.headers.has('range'))return'';
 if(!/^\/(?:css|js|vendor|img|assets|_assets|games|relmap-v4-full)\//.test(url.pathname)||/^\/(?:api|bar-api|candy-api)\//.test(url.pathname))return'';
 if(/\.(?:js|css)$/.test(url.pathname))return'static';
 if(/\.(?:png|jpe?g|webp|gif|svg|avif|woff2?|ttf|otf|mp3|wav|ogg)$/.test(url.pathname))return'media';return'';
}
async function store(cache,req,response,limit){if(!response.ok||response.status!==200||response.type==='opaque'||/no-store|private/i.test(response.headers.get('cache-control')||'')||response.headers.has('set-cookie'))return;try{await cache.put(req,response);var keys=await cache.keys();await Promise.all(keys.slice(0,Math.max(0,keys.length-limit)).map(function(k){return cache.delete(k);}));}catch{}}
self.addEventListener('fetch',function(event){
 var req=event.request,url;try{url=new URL(req.url);}catch{return;}var kind=cacheKind(req,url);if(!kind)return;
 event.respondWith((async function(){var cache;try{cache=await caches.open(kind==='static'?STATIC_CACHE:IMAGE_CACHE);}catch{return fetch(req);}var cached=await cache.match(req),versioned=url.searchParams.has('v');
  if(cached&&(kind==='media'||versioned))return cached;
  try{var response=await fetch(req);event.waitUntil(store(cache,req,response.clone(),kind==='static'?160:200));return response;}catch(error){if(cached)return cached;throw error;}
 })());
});
