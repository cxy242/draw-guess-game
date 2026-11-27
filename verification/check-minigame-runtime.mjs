import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {gunzipSync} from 'node:zlib';
const require=createRequire(path.resolve('server.js'));
for(const kind of ['bar','candy']){
 const requests=[],events=[],window={fetch:async(input,opts)=>{requests.push({input,opts});return new Response('{}');}};
 const document={documentElement:{dataset:{phoneGame:kind}},baseURI:'https://phone.test/games/'+kind+'/index.html'};
 const context={window,document,URL,Request,Response,location:{origin:'https://phone.test'},parent:{postMessage:(...x)=>events.push(x)},addEventListener(){},dispatchEvent(){},MessageEvent};
 vm.runInNewContext(fs.readFileSync('games/game-runtime.js','utf8'),context);
 await window.fetch(kind==='bar'?'/bar/serve':'/candyjar/eat',{method:'POST',body:'{}'});
 assert.equal(requests[0].input,kind==='bar'?'https://phone.test/bar-api/bar/serve':'https://phone.test/candy-api/candyjar/eat');assert.equal(requests[0].opts.method,'POST');
 await window.fetch('https://api.other.test/bar/serve');assert.equal(requests[1].input,'https://api.other.test/bar/serve');
 await window.fetch('/games/'+kind+'/assets/art.webp');assert.ok(requests[2].input.includes('/games/'+kind+'/assets/art.webp'));
 const html=fs.readFileSync('games/'+kind+'/index.html','utf8');assert.match(html,/data-phone-game=/);assert.ok(!html.includes("candies.json?v='+Date.now()"));
}
const {staticPayload}=require('./server-static-cache.cjs');
const file=path.resolve('games/vendor/three-0160.module.min.js'),raw=fs.readFileSync(file);
const encoded=staticPayload(file,'games/vendor/three-0160.module.min.js','.js','application/javascript',{headers:{'accept-encoding':'gzip'}});
assert.equal(encoded.headers['Content-Encoding'],'gzip');assert.ok(encoded.data.length<raw.length*.5);assert.deepEqual(gunzipSync(encoded.data),raw);
const cached=staticPayload(file,'games/vendor/three-0160.module.min.js','.js','application/javascript',{headers:{'if-none-match':encoded.headers.ETag}});assert.equal(cached.status,304);assert.equal(cached.data,undefined);
let options,remoteHandler;const outgoing={on(){return this},destroy(){},};const proxyModule={exports:{}};
vm.runInNewContext(fs.readFileSync('server-game-proxy.cjs','utf8'),{require:name=>{assert.equal(name,'http');return{request:(opts,fn)=>{options=opts;remoteHandler=fn;return outgoing;}}},module:proxyModule});
const req={url:'/bar-api/bar/serve',method:'POST',headers:{'content-type':'application/json'},on(){},pipe(target){assert.equal(target,outgoing)}};
const res={writeHead(){},end(){}};assert.equal(proxyModule.exports.proxyGame(req,res),true);assert.equal(options.hostname,'127.0.0.1');assert.equal(options.port,8766);assert.equal(options.path,'/bar/serve');assert.equal(options.timeout,240000);
assert.equal(proxyModule.exports.proxyGame({...req,url:'/candy-api/candyjar'},res),true);assert.equal(options.port,8765);assert.equal(proxyModule.exports.proxyGame({...req,url:'/other'},res),false);
console.log('PASS 原版小游戏本地资源、固定游戏服务路由、POST载荷保留、gzip与ETag缓存；塔罗/字体/图片资源可用');
