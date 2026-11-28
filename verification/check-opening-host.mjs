import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8'),source=fs.readFileSync('js/opening-code.js','utf8');
assert.doesNotMatch(html,/<video|opening-video\.js/);assert.match(html,/opening-code\.js/);
assert.ok(html.indexOf('js/opening-code.js')<html.indexOf('js/db.js'));
const settle=()=>new Promise(r=>setImmediate(r));
function fixture({blocked=false,ready=false,fail=false}={}){
 const handlers={},wh={},classes=new Set();let starts=0,removed=false,destroyed=0,mounted=0;
 const host={addEventListener:(n,f)=>handlers[n]=f,classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)},remove(){removed=true;}};
 const button={disabled:false,addEventListener:(_n,f)=>button.click=f},status={textContent:''};
 const window={_openingAppReady:ready,addEventListener:(n,f)=>wh[n]=f,location:{reload(){}},startWanWanApp:async()=>{starts++;if(fail)throw Error('fixture startup failure')},YueyueOpening:{mount(){mounted++;return{ready:Promise.resolve(true),play:async()=>{},destroy(){destroyed++;}};}}};
 const document={getElementById:id=>id==='loading'?host:id==='opening-enter'?button:status,createElement:()=>({}),head:{appendChild(s){if(!blocked)queueMicrotask(()=>s.onload());}}};
 vm.runInNewContext(source,{window,document,console:{warn(){},error(){}},Promise,setTimeout:fn=>fn()});
 return{window,button,status,handlers,wh,classes,stats:()=>({starts,removed,destroyed,mounted})};
}
let f=fixture({blocked:true});f.button.click();assert.equal(f.stats().starts,0);f.window._openingAppReady=true;f.wh['wanwan:opening-ready']();await settle();assert.equal(f.stats().starts,1);assert.equal(f.stats().removed,true);f.button.click();assert.equal(f.stats().starts,1,'blocked scripts do not block skip or cause duplicate app start');
f=fixture({ready:true});await settle();assert.equal(f.stats().mounted,1);f.handlers['yueyue:opening:start']();assert.equal(f.button.textContent,'跳过并进入');f.handlers['yueyue:opening:complete']({detail:{reason:'complete'}});assert.equal(f.stats().starts,0,'finish leaves live finale until user enters');assert.equal(f.button.textContent,'轻触进入');f.button.click();f.button.click();await settle();assert.equal(f.stats().starts,1);assert.equal(f.stats().destroyed,1);
f=fixture({ready:true});await settle();f.handlers['yueyue:opening:complete']({detail:{reason:'skip'}});await settle();assert.equal(f.stats().starts,1);
f=fixture({ready:true,fail:true});await settle();f.button.click();await settle();assert.equal(f.stats().removed,false);assert.equal(f.button.disabled,false);assert.match(f.status.textContent,/重新加载/);
console.log('PASS V15源码入口、脚本阻塞仍可跳过、DB延迟、完成后手动进入、重复点击、失败恢复');
