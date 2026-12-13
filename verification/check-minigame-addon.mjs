import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let owner='11',writes=0,seen;const values=new Map(),events={};
const chars=[{id:11,type:'user',name:'本人'},{id:22,type:'user',name:'另一个账号'},{id:2,type:'char',ownerUid:'11',name:'甲<img src=x onerror=alert(1)>',description:'甲的人设'},{id:3,type:'char',ownerUid:'22',name:'其他账号角色'}];
const chats=[{id:51,charId:2,ownerUid:'11'},{id:2,charId:3,ownerUid:'22'}];
const messages=[{id:1,chatId:51,role:'user',content:'正确的最近聊天'},{id:2,chatId:2,charId:2,role:'assistant',content:'其他账号聊天秘密'}];
const memories=[{id:1,charId:2,ownerUid:'11',sourceAt:10,content:'正确角色的记忆'},{id:2,charId:2,ownerUid:'22',content:'其他账号记忆秘密'},{id:3,charId:2,ownerUid:'11',visibility:'private',content:'私有笔记秘密'},{id:4,charId:2,ownerUid:'11',sourceAt:99999999999,content:'未来秘密'}];
const table=rows=>({toArray:async()=>structuredClone(rows),where:()=>({anyOf:()=>({toArray:async()=>structuredClone(rows)}),equals:()=>({toArray:async()=>structuredClone(rows)})})});
const document={readyState:'loading',baseURI:'https://phone.test/',addEventListener:(n,f)=>events[n]=f};
const root={get _wechatUid(){return owner},db:{characters:table(chars),chats:table(chats),messages:table(messages),memories:table(memories),config:{get:async key=>values.get(key),put:async row=>{writes++;values.set(row.key,row)}}},TimeWorld:{getNow:()=>1000},document,getRelationshipContext:async()=> '该角色已知关系',callGameAI:async(msg,opts)=>{seen={msg,opts};return JSON.stringify({say:'实际 AI 回复',essenceId:'bergamot'})}};
const ctx=vm.createContext({window:root,document,console,URL,AbortController,setTimeout,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
vm.runInContext(fs.readFileSync('js/minigame-ai-bridge.js','utf8'),ctx);const B=root.YueyueMiniGameAI;
const buddies=await B.getBuddies();assert.equal(buddies.length,1);assert.equal(buddies[0].characterId,2);assert.ok(!B.renderAvatarHtml(buddies[0]).includes('<img src=x'));
const response=await B.askBuddy(buddies[0],'只返回 JSON','和我玩。',()=>{throw Error('must not fake an AI response')});assert.equal(response.live,true);assert.equal(response.ok,true);assert.ok(seen.opts.system.includes('正确的最近聊天'));assert.ok(seen.opts.system.includes('正确角色的记忆'));assert.ok(!seen.opts.system.includes('秘密'));assert.equal(seen.opts.charId,2);assert.equal(seen.opts.shiliOwnerUid,'11');assert.equal(seen.opts.noRelationshipContext,true);assert.equal(seen.opts.noShiliContext,true);assert.equal(writes,0);
const liveCall=root.callGameAI;
for(const bad of [async()=>{throw Error('vendor unavailable')},async()=>'{bad json',async()=>'{}']){root.callGameAI=bad;const failed=await B.askBuddy(buddies[0],'','',()=>{throw Error('fake fallback called')});assert.equal(failed.ok,false);assert.equal(failed.live,false);}
root.callGameAI=liveCall;
// Native numeric/string character IDs and the legacy string-matching relation adapter must not mix.
chars.push({id:'2',type:'char',ownerUid:'11',name:'字符串角色',description:'STRING_PERSONA'});chats.push({id:81,charId:'2',ownerUid:'11'});messages.push({id:11,chatId:81,role:'user',content:'STRING_ROLE_CHAT'});memories.push({id:11,charId:'2',ownerUid:'11',sourceAt:10,content:'STRING_ROLE_MEMORY'});
const stringBuddy=(await B.getBuddies()).find(b=>b.characterId==='2');root.getRelationshipContext=async()=> 'UNSAFE_LEGACY_COLLISION';
assert.equal((await B.askBuddy(stringBuddy,'','')).ok,true);assert.ok(seen.opts.system.includes('STRING_ROLE_CHAT'));assert.ok(!seen.opts.system.includes('正确的最近聊天'));assert.ok(!seen.opts.system.includes('UNSAFE_LEGACY_COLLISION'));assert.equal(seen.opts.charId,'2');
chars.pop();chats.pop();messages.pop();memories.pop();root.getRelationshipContext=async()=> '该角色已知关系';
await B.saveBuddyId('test','number:2');owner='22';assert.equal(await B.loadBuddyId('test'),'');assert.equal((await B.getBuddies())[0].characterId,3);assert.equal((await B.askBuddy(buddies[0],'','',()=>({say:'fake'}))).ok,false);
owner='11';root.callGameAI=async()=>{owner='22';events['wanwan-wechat-identity-changed']();return'{"say":"stale response"}'};assert.equal((await B.askBuddy(buddies[0],'','')).ok,false);
owner='';assert.equal((await B.getBuddies()).length,0);
const listeners={},deleted=[];const sw={location:{origin:'https://phone.test'},addEventListener:(name,fn)=>listeners[name]=fn,skipWaiting(){},clients:{claim:async()=>{},matchAll:async()=>{throw Error('API results must not be broadcast to all clients')}}};
const cacheVersion=JSON.parse(fs.readFileSync('version.json','utf8')).version;
const sc=vm.createContext({self:sw,URL,Blob,fetch:async()=>new Response('failed',{status:503}),caches:{keys:async()=>['other-app-cache','wanwan-static-old','wanwan-static-'+cacheVersion],delete:async key=>deleted.push(key)},setInterval:()=>1});vm.runInContext(fs.readFileSync('sw.js','utf8'),sc);
assert.equal(sc.cacheKind(new Request('https://phone.test/js/main.js?v=6.10.0'),new URL('https://phone.test/js/main.js?v=6.10.0')),'static');
for(const path of ['index.html?v=2','js/outfitsData.js?v=2','css/theme.css?v=2','js/grid.js?v=2','js/memoryLedger.js?v=1']){
  const url=new URL('/reverse-otome-app/'+path,'https://phone.test');
  assert.equal(sc.cacheKind(new Request(url),url),'otome');
}
for(const path of ['js/profile.js?v=2','js/app.js','js/app.js?v=2&uid=123','chat.json?v=2']){
  const url=new URL('/reverse-otome-app/'+path,'https://phone.test');
  assert.equal(sc.cacheKind(new Request(url),url),'');
}
for(const url of ['https://phone.test/api/avatar.jpg','https://phone.test/bar-api/barfile.js','https://other.test/a.jpg','https://phone.test/version.json'])assert.equal(sc.cacheKind(new Request(url),new URL(url)),'');
assert.equal(sc.cacheKind(new Request('https://phone.test/img/a.jpg',{headers:{authorization:'test'}}),new URL('https://phone.test/img/a.jpg')),'');
await new Promise(resolve=>listeners.activate({waitUntil:p=>p.then(resolve)}));assert.deepEqual(deleted,['wanwan-static-old']);let result;await sc.handleBackgroundFetch({url:'https://vendor.test/chat/completions',requestId:'one'},{postMessage:x=>result=x});assert.equal(result.ok,false);assert.equal(result.status,503);
console.log('PASS 新增小游戏账号/角色/聊天/记忆只读隔离、失败不伪造AI、切号丢弃回复及SW缓存范围/后台响应定向');
