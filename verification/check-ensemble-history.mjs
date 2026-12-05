import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const clone=value=>structuredClone(value),rows=[],config=new Map(),cache=new Map(),notices=[];
let failRead=false;
const db={
 offlineChats:{
  where(){let owners=[];return {anyOf(keys){owners=keys;return this;},async toArray(){if(failRead){failRead=false;throw Error('临时读取失败');}return clone(rows.filter(row=>owners.includes(row.ownerUid)));}};},
  async add(row){const id=rows.length+1;rows.push({...clone(row),id});return id;}
 },
 config:{get:async key=>clone(config.get(key)),put:async row=>config.set(row.key,clone(row))}
};
const window={_wechatUid:11,toast:text=>notices.push(text)};
const context=vm.createContext({window,db,console:{warn(){},error(){}},document:{addEventListener(){}},
 localStorage:{getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value),removeItem:key=>cache.delete(key)}});
vm.runInContext(fs.readFileSync('js/ensemble-scene.js','utf8'),context);
context.EnsembleScene=window.EnsembleScene;
vm.runInContext(fs.readFileSync('js/ensemble.js','utf8'),context);
const cast=[{char:{id:2,name:'阿月'}},{char:{id:7,name:'小北'}}];
function add(id,sessionId,extra={}){rows.push({id,ownerUid:11,charId:2,mode:'ensemble',sessionId,participantIds:[2,7],presentCharIds:[2,7],role:'assistant',content:'原文'+id,createdAt:100-id,realCreatedAt:id,...extra});}
add(1,'old-random-session');add(2,'old-random-session');
add(3,'new-random-session',{ownerUid:'11'});
add(4,'archived',{ended:true});add(5,'another-account',{ownerUid:22});add(6,'deleted',{deleted:true});
const before=clone(rows);
let sessions=await context.recoverEnsembleSessions(11,cast);
assert.deepEqual(Array.from(sessions,session=>session.sessionId),['new-random-session','old-random-session']);
assert.equal(sessions[1].count,2);assert.equal(sessions[0].preview,'原文3');assert.deepEqual(rows,before);
context._state={uid:11,chars:cast,current:cast,sessionId:sessions[1].sessionId};
assert.deepEqual(Array.from(await context.queryMsgRows(),row=>row.id),[2,1]);
// Entering or saving remembers the session without requiring the exit dialog.
await context.rememberEnsembleSession(context._state);
assert.equal(context.savedEnsembleSession(11).sessionId,'old-random-session');
cache.clear();sessions=await context.recoverEnsembleSessions(11,cast);
assert.equal(sessions[1].sessionId,'old-random-session');
assert.ok(config.has(context.ensembleSessionRecordKey(11,'old-random-session')));
cache.set(context.ensembleResumeKey(11,cast),'{broken');
cache.set('ensemble_active_session:11',JSON.stringify({uid:11,chars:cast.map(({char})=>({id:char.id})),sessionId:'valid-fallback'}));
assert.equal(context.savedEnsembleSession(11,cast).sessionId,'valid-fallback');
assert.equal(context.savedEnsembleSession(22,cast),null);
// Legacy rows with overlapping first actors stay in their own participant group.
add(7,undefined,{participantIds:[2],presentCharIds:[2]});add(8,undefined);
sessions=await context.recoverEnsembleSessions(11,cast);
const legacy=sessions.find(session=>session.legacyRowIds.includes(7));
context._state={uid:11,chars:cast,current:cast,sessionId:legacy.sessionId,legacyRowIds:legacy.legacyRowIds};
assert.deepEqual(Array.from(await context.queryMsgRows(),row=>row.id),[7]);
context._state={uid:11,chars:cast,current:cast,sessionId:'old-random-session',legacyRowIds:[]};
assert.deepEqual(Array.from(await context.queryMsgRows(),row=>row.id),[2,1],'modern sessions exclude unrelated legacy rows');
const legacyCast=legacy.chars.map(record=>cast.find(({char})=>char.id===record.id));
context._state={uid:11,chars:legacyCast,current:legacyCast,sessionId:legacy.sessionId,legacyRowIds:legacy.legacyRowIds};
await context.saveChatMsg('user','接着旧场次聊');
sessions=await context.recoverEnsembleSessions(11,cast);
assert.equal(sessions.filter(session=>session.sessionId===legacy.sessionId).length,1);
assert.equal(sessions.find(session=>session.sessionId===legacy.sessionId).count,2,'continuing a legacy session must not split its history');
// A read failure offers a real retry, rather than being marked as an empty loaded history.
const retry={},log={innerHTML:'',querySelector:()=>retry,querySelectorAll:()=>[],scrollHeight:0};
const page={querySelector:selector=>selector==='#ens-log'?log:null};
const state={uid:11,chars:cast,current:cast,sessionId:'old-random-session',userName:'我'};
context._state=state;failRead=true;
await context.loadChatHistory(page);
assert.equal(state._historyLoaded,false);assert.equal(state._loading,false);assert.match(log.innerHTML,/重新读取/);
await retry.onclick();await state.historyReady;
assert.equal(state._historyLoaded,true);assert.match(log.innerHTML,/原文1/);assert.match(log.innerHTML,/原文2/);
// Imported optional metadata cannot prevent the stored prose from rendering.
rows[0].sceneBriefs=[{name:'阿月',people:'旧字段',evidence:'旧字段'},null];
rows[1].sceneTurns=[{speakerId:2,lines:[null]}];
state._historyLoaded=false;
await context.loadChatHistory(page);
assert.equal(state._historyLoaded,true);assert.match(log.innerHTML,/原文1/);assert.match(log.innerHTML,/原文2/);
assert.deepEqual(rows.slice(2),before.slice(2).concat(rows.slice(6)));
console.log('PASS 群像重开恢复旧会话、无退出/无本地入口恢复、多场次与账号隔离、旧记录精确读取、读取失败重试和异常元数据保留正文');
