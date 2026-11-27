import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html=fs.readFileSync('index.html','utf8');
assert.match(html, /assets\/opening\/yueyue-opening-mobile\.mp4/);
assert.match(html, /js\/opening-video\.js/);
assert.doesNotMatch(html, /<canvas id="splash-canvas"/);
const listeners=new Map();
function element() {
  const handlers=new Map();
  return {querySelector:()=>null,currentTime:0,hidden:false,paused:false,muted:true,textContent:'',classList:{add(){},remove(){}},addEventListener:(event,fn)=>handlers.set(event,fn),fire:event=>handlers.get(event)?.(),setAttribute(){},remove(){},play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}};
}
const ids=Object.fromEntries(['loading','splash-video','splash-sound','splash-skip','splash-play','splash-tap','splash-status'].map(id=>[id,element()]));
ids['splash-play'].hidden=true;ids['splash-tap'].hidden=true;
let starts=0;
const window={_openingAppReady:false,startWanWanApp:async()=>{starts++},addEventListener:(name,fn)=>listeners.set(name,fn),location:{reload(){throw Error('unexpected reload')}}};
const document={getElementById:id=>ids[id],addEventListener(){}};
vm.runInNewContext(fs.readFileSync('js/opening-video.js','utf8'),{window,document,console,setTimeout:fn=>fn(),setInterval:()=>1,clearInterval:()=>{}});
ids['splash-video'].fire('ended');
assert.equal(ids['splash-tap'].hidden,false);
ids['splash-tap'].fire('click');
assert.equal(starts,0,'should wait for the original app to be ready');
window._openingAppReady=true;listeners.get('wanwan:opening-ready')();
await new Promise(resolve=>setImmediate(resolve));
assert.equal(starts,1);
ids['splash-tap'].fire('click');
assert.equal(starts,1,'should not start twice');
console.log('PASS 视频结束后进入、数据库未就绪时等待、重复点击只启动一次');
