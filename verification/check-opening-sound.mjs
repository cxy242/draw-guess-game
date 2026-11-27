import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('js/opening-video.js','utf8'),html=fs.readFileSync('index.html','utf8');
assert.ok(html.indexOf('js/opening-video.js')<html.indexOf('js/db.js'),'splash controller must run before phone dependencies');
assert.match(html,/<script defer src="js\/dexie.min.js/,'head dependency cannot block video parsing');
let now=0,tick,calls=[];const events={};
const ids={};for(const name of ['loading','splash-video','splash-sound','splash-skip','splash-play','splash-tap','splash-status']){ids[name]={hidden:/splash-play|splash-tap/.test(name),muted:true,currentTime:0,paused:true,classList:{add(){},remove(){}},setAttribute(){},querySelector(){return null},pause(){this.paused=true},play(){calls.push({muted:this.muted,volume:this.volume});this.paused=false;return Promise.resolve()},addEventListener(type,fn){events[name+':'+type]=fn}}}
const document={getElementById:id=>ids[id],visibilityState:'visible',addEventListener(type,fn){events[type]=fn}};
vm.runInNewContext(source,{window:{addEventListener(){}},document,Date:{now:()=>now},console,setInterval:fn=>{tick=fn;return 1},clearInterval(){},setTimeout(){}});
await Promise.resolve();await Promise.resolve();assert.equal(calls[0].muted,true,'automatic playback obeys mobile autoplay');
events['splash-play:click']();assert.equal(calls.at(-1).muted,false,'manual play synchronously unlocks sound');assert.equal(calls.at(-1).volume,1);await Promise.resolve();await Promise.resolve();assert.equal(ids['splash-sound'].textContent,'关闭声音');
events['splash-sound:click']();assert.equal(ids['splash-video'].muted,true);events['splash-video:click']();assert.equal(ids['splash-video'].muted,false);await Promise.resolve();await Promise.resolve();
// On denied audio, preserve recovery controls instead of claiming sound is on.
ids['splash-video'].play=()=>Promise.reject(Error('NotAllowedError'));ids['splash-video'].muted=true;events['splash-sound:click']();await new Promise(resolve=>setImmediate(resolve));assert.equal(ids['splash-video'].muted,true);assert.equal(ids['splash-play'].hidden,false);assert.match(ids['splash-status'].textContent,/跳过/);
console.log('PASS 开屏前移、依赖顺序 defer、手势同刻解锁原声、画面开声、静音切换及浏览器拒绝恢复');
