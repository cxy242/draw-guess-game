import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const src=fs.readFileSync('js/tarot-page.js','utf8'),a=src.indexOf('async function streamChat('),b=src.indexOf('async function fetchReading(',a),fn=src.slice(a,b);
function harness(fetchImpl){let seq=0;const timers=new Map(),raf=[],body={innerHTML:''},scroll={scrollTop:0,scrollHeight:100,clientHeight:100};let paints=0;
 const window={loadGameApiConfig:async()=>({url:'https://mock.invalid',key:'test',model:'test'}),setTimeout:(f,ms)=>{const id=++seq;timers.set(id,{f,ms});return id;},clearTimeout:id=>timers.delete(id)};
 const ctx={window,state:{charId:2},AbortController,TextDecoder,console,Date,fetch:fetchImpl,requestAnimationFrame:f=>{raf.push(f);return raf.length},setTimeout:window.setTimeout,clearTimeout:window.clearTimeout,mdToHtml:text=>{paints++;return text;}};
 vm.runInNewContext(fn,ctx);return{window,body,scroll,timers,raf,run:()=>ctx.streamChat({querySelector:()=>scroll},body,[],{}),paints:()=>paints};}
let i=0;const encoder=new TextEncoder(),h=harness(async()=>({ok:true,body:{getReader:()=>({read:async()=>i<100?{done:false,value:encoder.encode('data: '+JSON.stringify({choices:[{delta:{content:String(i++).padStart(2,'0')}}]})+'\n\n')}:{done:true}})}}));
const out=await h.run();assert.equal(out.text.length,200);assert.equal(h.paints(),1,'token arrival does not cause repeated markdown/layout work');for(const callback of h.raf)callback();assert.equal(h.paints(),1,'a late animation frame must not re-add the cursor');assert.equal(h.timers.size,0);assert.ok(!h.body.innerHTML.includes('tarot-cursor'));
const t=harness((_url,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(Object.assign(new Error('abort'),{name:'AbortError'})))));
const result=t.run().catch(e=>e);await new Promise(resolve=>setImmediate(resolve));const deadline=[...t.timers.values()].find(x=>x.ms===240000);assert.ok(deadline,'deadline covers waiting for headers');deadline.f();assert.equal((await result).name,'TimeoutError');assert.equal(t.timers.size,0);
console.log('PASS 塔罗流式文本节流、末帧无光标残留、完整200字尾包；等待响应头也受四分钟保护');
