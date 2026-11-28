import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const am=fs.readFileSync('js/auto-moments.js','utf8');
const start=am.slice(am.indexOf('async function startScheduler()'),am.indexOf('/* ═',am.indexOf('async function startScheduler()')));
const catchup=am.slice(am.indexOf('async function catchUpMoments('),am.indexOf('async function postMoment('));
let settings={autoMomentsEnabled:false,autoMomentsChars:[7],autoMomentsInterval:4};let calls=0;
const state={lastPlan:1};const window={_wechatUid:11,toast(){}};
const context=vm.createContext({window,console,AM:{enabled:'autoMomentsEnabled',chars:'autoMomentsChars',interval:'autoMomentsInterval'},_timer:null,_schedulerEpoch:0,_inflight:false,
 getCfg:async k=>settings[k],setCfg:async(k,v)=>{settings[k]=v},setTimeout:()=>1,clearTimeout(){},
 WanWanIdentity:{currentUser:async()=>({id:11})},WanWanRuntime:{withLock:async(_k,fn)=>fn(),now:()=>20000000,config:async()=>state,put:async()=>{}},
 db:{characters:{get:async()=>({id:7,type:'char',ownerUid:11})}},postMoment:async()=>{calls++;throw Error('API fail')},refreshMomentsPage(){}});
vm.runInContext(start+catchup,context);
for(const off of [false,null,undefined,'false',0]){settings.autoMomentsEnabled=off;await context.catchUpMoments(10);await context.startScheduler();}
assert.equal(calls,0,'disabled values never call AI');
settings.autoMomentsEnabled=true;await context.startScheduler();assert.equal(calls,1);assert.equal(settings.autoMomentsEnabled,false);
await context.startScheduler();await context.catchUpMoments(10);assert.equal(calls,1,'failed schedule stays paused');

const x=fs.readFileSync('js/x-page.js','utf8');const functions=x.slice(x.indexOf('function xLoadSettings()'),x.indexOf('function xGenId()'))+x.slice(x.indexOf('var xAutoPostTimer=null;'));
let saved={autoPost:false,autoPostInterval:1,enabledChars:[]},xcalls=0;let tick;
const xc=vm.createContext({window:{_wechatUid:11,toast(){}},X_SETTINGS_KEY:'settings',localStorage:{getItem:()=>JSON.stringify(saved),setItem:(_k,v)=>{saved=JSON.parse(v)}},console,document:{getElementById:()=>null},
 setInterval:fn=>{tick=fn;return 1},clearInterval(){},WanWanIdentity:{currentUser:async()=>({id:11})},WanWanRuntime:{withLock:async(_k,fn)=>fn(),now:()=>200000,config:async()=>({lastPlan:1}),put:async()=>{}},db:{characters:{where:()=>({equals:()=>({toArray:async()=>[{id:7,ownerUid:11}]})})}},generateOneXPost:async()=>{xcalls++;throw Error('API fail')}});
vm.runInContext(functions,xc);
for(const off of [false,null,'false',0]){saved.autoPost=off;await xc.xAutoPostCatchUp({id:11});}assert.equal(xcalls,0);
saved.autoPost=true;xc.startXAutoPostScheduler({id:11});await new Promise(r=>setImmediate(r));assert.equal(xcalls,1);assert.equal(saved.autoPost,false);
await tick();await new Promise(r=>setImmediate(r));assert.equal(xcalls,1,'minute tick cannot retry after failure');
console.log('PASS 自动朋友圈/X：关闭及字符串 false 不调用 API；失败立即暂停，不再每分钟重试');
