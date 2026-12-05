import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const storage=new Map(),config=new Map();
const db={config:{
 async put(row){config.set(row.key,structuredClone(row));},async delete(key){config.delete(key);},async get(key){return structuredClone(config.get(key));},
 where(){let prefix='';return {startsWith(value){prefix=value;return this;},async toArray(){return [...config.values()].filter(row=>row.key.startsWith(prefix)).map(row=>structuredClone(row));}}}
}};
const root={_wechatUid:11,db,addEventListener(){}};
const ctx=vm.createContext({window:root,db,console,document:{addEventListener(){}},
 localStorage:{getItem:key=>storage.get(key) ?? null,setItem:(key,value)=>storage.set(key,value)},
 getToolSession:()=>({cache:{}}),getChatCompletionMessage:x=>x.choices[0].message,readAIResponseText:x=>x.choices[0].message.content});
vm.runInContext(fs.readFileSync('js/narrative-style.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('js/generation-recovery.js','utf8'),ctx);
const source=fs.readFileSync('js/settings.js','utf8');
vm.runInContext(source.slice(source.indexOf('async function fetchAI(cfg, messages, opts)'),source.indexOf('function readApiFormConfig')),ctx);
const cfg={url:'https://test.invalid',key:'test'},requests=[];
let response='完整正文';
root.runTrackedChatCompletion=async(_cfg,body)=>{requests.push(structuredClone(body));return {choices:[{message:{content:response}}]};};
root.MemoryJournal={prepare:async(_db,_messages,opts)=>({...opts,system:opts.system+'\n其他追加规则'}),capture:async text=>text};
for (const profile of root.NarrativeStyle.profiles) {
 storage.set('narrative-style:11',profile.id);
 await ctx.fetchAI(cfg,[{role:'system',content:'已有世界书'},{role:'user',content:'继续这段场景'}],{narrativeStyle:true,system:'基础人设'});
 const system=requests.at(-1).messages[0].content;
 assert.ok(system.endsWith('</literary_style>'));assert.ok(system.includes('其他追加规则'));
 assert.ok(system.includes(profile.name));assert.ok(system.includes(profile.sample));assert.ok(system.includes(root.NarrativeStyle.snapshot().direction));
 assert.equal((system.match(/<literary_style /g)||[]).length,1);
 for (const other of root.NarrativeStyle.profiles.filter(p=>p.id!==profile.id))assert.ok(!system.includes('<literary_style id="'+other.id+'">'));
}
storage.delete('narrative-style:11');storage.set('narrative-style:device','patina');
assert.equal(root.NarrativeStyle.current().id,'patina');
storage.set('narrative-style:11','');assert.equal(root.NarrativeStyle.current(),null,'explicit account default overrides the device default');
storage.set('narrative-style:11','cinema');const profile=root.NarrativeStyle.snapshot();storage.set('narrative-style:11','mint');
await ctx.fetchAI(cfg,[],{narrativeStyle:true,narrativeStyleProfile:profile});
assert.ok(requests.at(-1).messages[0].content.includes('<literary_style id="cinema">'));
await ctx.fetchAI(cfg,[],{});assert.ok(!requests.at(-1).messages[0].content.includes('literary_style'));
// Capture the complete response before the real validation callback can reject it.
const metadata={kind:'ensemble',ownerUid:11,sessionId:'raw-only-scene',chars:[{id:2,name:'阿月'}],currentIds:[2]};
const first=root.GenerationRecovery.prepare(metadata),second=root.GenerationRecovery.prepare(metadata);
response='首份未完成格式处理的正文。'.repeat(1600);
await assert.rejects(ctx.fetchAI(cfg,[],{responseRecovery:first,validateEnsembleTurn(){throw Error('格式异常');}}),error=>Boolean(error.responseBackupKey)&&error.generatedText===response);
const original=response;response='第二份原文，不能覆盖第一份。';
await assert.rejects(ctx.fetchAI(cfg,[],{responseRecovery:second,validateEnsembleTurn(){throw Error('格式异常');}}),/格式异常/);
let backups=await root.GenerationRecovery.list(db,11,value=>value.kind==='ensemble');
assert.equal(backups.length,2);assert.ok(backups.some(row=>row.value.content===original));assert.ok(backups.some(row=>row.value.content===response));
// A fresh UI can find a scene even if no parsed message was ever saved.
db.offlineChats={where(){return {anyOf(){return this;},toArray:async()=>[]};}};
ctx.EnsembleScene={castKey:cast=>JSON.stringify(cast.map(({char})=>char.id))};
vm.runInContext(fs.readFileSync('js/ensemble.js','utf8'),ctx);
const sessions=await ctx.recoverEnsembleSessions(11,[{char:{id:2,name:'阿月'}}]);
assert.equal(sessions.length,1);assert.equal(sessions[0].sessionId,'raw-only-scene');
root._wechatUid=22;assert.equal((await root.GenerationRecovery.list(db,11)).length,0);
await root.GenerationRecovery.commit(db,first);assert.equal(config.size,2,'switching accounts cannot delete backups');
root._wechatUid=11;await root.GenerationRecovery.commit(db,first);
backups=await root.GenerationRecovery.list(db,11);assert.equal(backups.length,1);assert.equal(backups[0].value.content,response);
console.log('PASS 六种文风进入最终请求末尾、示例与区别完整、账号默认与请求快照、校验前保存完整原文、多次失败不覆盖及无消息场次恢复');
