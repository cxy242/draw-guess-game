/* Preserve background requests and heartbeat; cache only this app's public static files. */
var KEEPALIVE_INTERVAL=2*60*1000;
var STATIC_CACHE='wanwan-static-8.0.0',IMAGE_CACHE='wanwan-media-8.0.0';
var keepAliveTimer=null;
self.addEventListener('install',function(){self.skipWaiting();});
function isRetiredAppAsset(path) {
 return /^\/(?:img\/xinge\/|js\/(?:xinge(?:-[a-z]+)?|pilulier)\.js$|css\/(?:xinge-[a-z0-9]+|pilulier)\.css$)/.test(path);
}
self.addEventListener('activate',function(event){
 event.waitUntil((async function(){
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>/^(wanwan-static-|wanwan-media-)/.test(k)).map(async function(key){
   if(self.wwPrivate || (key!==STATIC_CACHE&&key!==IMAGE_CACHE))return caches.delete(key);
   try{
    const cache=await caches.open(key);
    const requests=await cache.keys();
    await Promise.all(requests.filter(req=>isRetiredAppAsset(new URL(req.url).pathname)).map(req=>cache.delete(req)));
   }catch{}
  }));
  await self.clients.claim();
 })());
});
function startKeepAlive(){if(keepAliveTimer)return;keepAliveTimer=setInterval(function(){self.clients.matchAll({type:'window'}).then(function(clients){clients.forEach(function(client){client.postMessage({type:'keepalive-ping',time:Date.now()});});});},KEEPALIVE_INTERVAL);}
self.addEventListener('message',function(event){if(event.data==='start')startKeepAlive();if(event.data&&event.data.type==='background-fetch')event.waitUntil(handleBackgroundFetch(event.data,event.source));});
async function handleBackgroundFetch(data,client){
 if(!client||typeof client.postMessage!=='function')return;
 try{var options=Object.assign({},data.options||{});if(typeof options.body==='string'&&new Blob([options.body]).size<60000)options.keepalive=true;var response=await fetch(data.url,options),body=await response.text();client.postMessage({type:'background-fetch-result',requestId:data.requestId,ok:response.ok,status:response.status,body:body});}
 catch(error){client.postMessage({type:'background-fetch-result',requestId:data.requestId,ok:false,error:error.message});}
}
function cacheKind(req,url){
 if(self.wwPrivate)return '';
 if(isRetiredAppAsset(url.pathname))return'';
 if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('authorization')||req.headers.has('range'))return'';
 var scope = self.registration?.scope;
 var assetPath = scope && url.href.startsWith(scope) ? '/' + url.pathname.slice(new URL(scope).pathname.length) : url.pathname;
 // Only public stationery and code. Account data and AI responses never enter Cache Storage.
 if(/^\/xinge\/(?:js\/xinge-[a-z]+\.js|css\/xinge-[a-z]+\.css)$/.test(assetPath))return'static';
 if(/^\/xinge\/assets\/[a-z0-9_./-]+\.(webp|woff2)$/i.test(assetPath))return'media';
 if(assetPath==='/xinge/index.html'&&url.search==='?host=1&letter=2')return'static';
 // Only the versioned public game shell is reusable. Never cache profile data.
 if(/^\/reverse-otome-app\/(?:index\.html|js\/(?:aiBridge|app|baseAssets|grid|memoryLedger|outfitsData|pixelEngine|roomData|store)\.js|css\/(?:theme|room|pages)\.css)$/.test(url.pathname)&&/^\?v=\d+$/.test(url.search))return'otome';
 if(!/^\/(?:css|js|vendor|img|assets|_assets|games|relmap-v4-full)\//.test(url.pathname)||/^\/(?:api|bar-api|candy-api)\//.test(url.pathname))return'';
 if(/\.(?:js|css)$/.test(url.pathname))return'static';
 if(/\.(?:png|jpe?g|webp|gif|svg|avif|woff2?|ttf|otf|mp3|wav|ogg)$/.test(url.pathname))return'media';return'';
}
async function store(cache,req,response,limit){if(!response.ok||response.status!==200||response.type==='opaque'||/no-store|private/i.test(response.headers.get('cache-control')||'')||response.headers.has('set-cookie'))return;try{await cache.put(req,response);var keys=await cache.keys();await Promise.all(keys.slice(0,Math.max(0,keys.length-limit)).map(function(k){return cache.delete(k);}));}catch{}}
self.addEventListener('fetch',function(event){
 var req=event.request,url;try{url=new URL(req.url);}catch{return;}
 if(req.method==='GET'&&url.origin===self.location.origin&&isRetiredAppAsset(url.pathname)){
  event.respondWith(Promise.resolve(new Response(null,{status:410,headers:{'Cache-Control':'no-store'}})));
  return;
 }
 var kind=cacheKind(req,url);if(!kind)return;
 if(kind==='otome'){
  event.respondWith(otomeFile(event,req,url));
  return;
 }
 event.respondWith((async function(){var cache;try{cache=await caches.open(kind==='static'?STATIC_CACHE:IMAGE_CACHE);}catch{return fetch(req);}var cached=await cache.match(req),versioned=url.searchParams.has('v');
  if(cached&&(kind==='media'||versioned))return cached;
  try{var response=await fetch(req);event.waitUntil(store(cache,req,response.clone(),kind==='static'?160:200));return response;}catch(error){if(cached)return cached;throw error;}
 })());
});

// A missing module on some static hosts returns the phone HTML with status 200.
// Check the type before keeping anything for offline use.
async function otomeFile(event,req,url){
 var cache;
 try{
  cache=await caches.open(STATIC_CACHE);
  var hit=await cache.match(req);
  if(hit)return hit;
 }catch{}
 var response=await fetch(req);
 if(cache&&response.ok&&!response.redirected){
  var mime=response.headers.get('content-type')||'';
  var expected=url.pathname.endsWith('.js')?/javascript/:url.pathname.endsWith('.css')?/text\/css/:/text\/html/;
  if(expected.test(mime)){
   var copy=response.clone();
   event.waitUntil((async function(){
    if(url.pathname.endsWith('.html')&&!(await copy.clone().text()).includes('id="view-room"'))return;
    await store(cache,req,copy,160);
   })().catch(function(){}));
  }
 }
 return response;
}
