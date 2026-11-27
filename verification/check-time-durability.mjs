import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const store=new Map();let fail=false;const notices=[];
const db={config:{get:async k=>store.get(k),put:async r=>{if(fail)throw Error('QuotaExceeded');store.set(r.key,structuredClone(r))}},transaction:async(_mode,_table,fn)=>fn()};
const window={db,toast:s=>notices.push(s)};
const document={readyState:'loading',addEventListener:()=>{}};
vm.runInNewContext(fs.readFileSync('js/time.js','utf8'),{window,document,db,Date,Math,Promise,console:{...console,error:()=>{}},setInterval:()=>0,localStorage:{getItem:()=>null,setItem:()=>{}}});
const time=window.TimeWorld;await time.init();
time.setEnabled(true);await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(store.get('tw_state_v3').value.enabled,true);
fail=true;time.setSpeed(10);await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(time.getSpeed(),1);assert.equal(store.get('tw_state_v3').value.speed,1);
assert.ok(notices.some(s=>s.includes('已恢复')));
fail=false;time.setSpeed(2);await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(time.getSpeed(),2);assert.equal(store.get('tw_state_v3').value.speed,2);
console.log('PASS 时间写盘失败回滚界面状态，后续可重试并持久化');
