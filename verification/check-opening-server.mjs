import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {Writable} from 'node:stream';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const nativeRequire=createRequire(path.resolve('server.js'));let handler;
const stubHttp={createServer:fn=>{handler=fn;return{listen(){}}}};
vm.runInNewContext(fs.readFileSync('server.js','utf8'),{
 require:name=>name==='./cleanup-legacy-shili.cjs'?{}:name==='http'?stubHttp:nativeRequire(name),
 __dirname:path.resolve('.'),process:{env:{}},console,Buffer,URL,setTimeout,clearTimeout
});
const original=fs.readFileSync('assets/opening/v16/atlas-lunae-mobile.mp4');
async function request(range,url='/assets/opening/v16/atlas-lunae-mobile.mp4'){
 const chunks=[];let code,headers;
 const response=new Writable({write(chunk,_encoding,done){chunks.push(chunk);done()}});
 response.writeHead=(status,values)=>{code=status;headers=values||{}};
 const finish=new Promise((resolve,reject)=>{response.on('finish',resolve);response.on('error',reject)});
 handler({method:'GET',url,headers:range?{range}:{}} ,response);
 await finish;
 return{code,headers,body:Buffer.concat(chunks)};
}
const partial=await request('bytes=0-99');
assert.equal(partial.code,206);assert.equal(partial.headers['Content-Type'],'video/mp4');assert.equal(partial.headers['Content-Length'],100);assert.deepEqual(partial.body,original.subarray(0,100));
const suffix=await request('bytes=-32');assert.equal(suffix.code,206);assert.deepEqual(suffix.body,original.subarray(-32));
const full=await request();assert.equal(full.code,200);assert.equal(full.body.length,original.length);
console.log('PASS 开屏 MP4 常规请求及移动端 Range 分段请求');
for (const url of ['/js/pilulier.js', '/js/xinge.js?v=7.2.0', '/css/xinge-fix.css', '/img/xinge/age-now.svg']) {
  const retired = await request(null,url);
  assert.equal(retired.code,410);
  assert.equal(retired.headers['Cache-Control'],'no-store');
}
console.log('PASS 已下线应用资源返回 410');
