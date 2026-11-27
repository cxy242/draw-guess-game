import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let time=0,tick;const handlers={};const ids={};
for(const id of ['loading','splash-video','splash-sound','splash-skip','splash-play','splash-tap','splash-status'])ids[id]={hidden:id==='splash-play'||id==='splash-tap',currentTime:0,classList:{add(){},remove(){}},setAttribute(){},querySelector:()=>null,pause(){},play:()=>new Promise(()=>{}),addEventListener:(event,fn)=>handlers[id+':'+event]=fn};
vm.runInNewContext(fs.readFileSync('js/opening-video.js','utf8'),{window:{addEventListener(){}},document:{visibilityState:'visible',getElementById:id=>ids[id],addEventListener(){}},Date:{now:()=>time},console,setInterval:fn=>{tick=fn;return 1},clearInterval(){}});
assert.equal(ids['splash-play'].hidden,true);time=9000;tick();assert.equal(ids['splash-play'].hidden,false);assert.equal(ids['splash-video'].controls,true);assert.match(ids['splash-status'].textContent,/跳过/);
handlers['splash-video:error']();assert.equal(ids['splash-tap'].hidden,false);
console.log('PASS play() 永久 pending 时显示手动播放/跳过，视频失败仍能进入');
