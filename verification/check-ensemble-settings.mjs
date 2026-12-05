import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const rows=[
 {id:1,ownerUid:11,mode:'ensemble',ended:true,ensembleArchiveId:'ours',createdAt:10,content:'本账号归档'},
 {id:2,ownerUid:'11',mode:'ensemble',ended:true,ensembleArchiveId:'ours',createdAt:11,content:'本账号归档2'},
 {id:3,ownerUid:22,mode:'ensemble',ended:true,createdAt:12,content:'其他账号'},
 {id:4,ownerUid:11,mode:'ensemble',createdAt:13,content:'未结束'},
 {id:5,ownerUid:11,mode:'meet',ended:true,createdAt:14,content:'想见你'},
 {id:6,ownerUid:11,mode:'ensemble',ended:true,deleted:true,createdAt:15,content:'已删'}
];
let release,delay=true,fail=false,reads=0;
const db={offlineChats:{
 toArray(){throw Error('must not read all accounts');},
 where(index){assert.equal(index,'ownerUid');let selected=[];return {
  anyOf(owners){selected=rows.filter(row=>owners.includes(row.ownerUid));return this;},
  filter(fn){selected=selected.filter(fn);return this;},
  async toArray(){reads++;if(fail)throw Error('临时读取失败');if(delay)await new Promise(resolve=>release=resolve);return structuredClone(selected);}
 };}
}};
const nodes=new Map(),saved=new Map();
function node(){return {innerHTML:'',value:'',isConnected:true,querySelector:selector=>nodes.get(selector),insertAdjacentHTML(){}};}
for(const selector of ['#ens-body','.ens-header-title','#ens-settings-btn','.ens-settings-page','#ens-min-words','#ens-max-words','#ens-narrative','#ens-settings-save','#ens-clear','#ens-summary','#ens-archive-list','[data-retry-archives]'])nodes.set(selector,node());
const body=nodes.get('#ens-body');body.querySelectorAll=()=>[];
const page={isConnected:true,classList:{contains:()=>false},querySelector:selector=>nodes.get(selector)};
const window={_wechatUid:11,toast(){},NarrativeStyle:{row(){throw Error('文风入口暂不可用');}}};
const ctx=vm.createContext({window,db,document:{addEventListener(){}},console:{error(){},warn(){}},localStorage:{setItem:(key,value)=>saved.set(key,value)}});
vm.runInContext(fs.readFileSync('js/ensemble-scene.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('js/ensemble.js','utf8'),ctx);
const cast=[{char:{id:2,name:'阿月'}}];
ctx._state={uid:11,chars:cast,current:cast,minWords:200,maxWords:600};
// The real settings function must render and bind controls before awaiting archives.
const opening=ctx.openEnsembleSettings(page,11,cast);
assert.match(body.innerHTML,/ens-min-words/);assert.match(body.innerHTML,/ens-settings-save/);
assert.equal(typeof nodes.get('#ens-settings-save').onclick,'function');
assert.match(nodes.get('#ens-archive-list').innerHTML,/正在读取/);assert.equal(reads,1);
nodes.get('#ens-min-words').value='350';nodes.get('#ens-max-words').value='900';nodes.get('#ens-narrative').value='second';
let returns=0;ctx.renderChat=()=>{returns++;ctx._state={...ctx._state,view:'chat'};};
nodes.get('#ens-settings-save').onclick();
assert.equal(returns,1);assert.equal(JSON.parse(saved.get('ensemble_settings:11')).minWords,350);
release();await opening;
assert.match(nodes.get('#ens-archive-list').innerHTML,/正在读取/,'late archives must not update a settings page that was left');
// Archive failure exposes retry without disabling the already usable settings.
delay=false;fail=true;
await ctx.openEnsembleSettings(page,11,cast);
assert.match(nodes.get('#ens-archive-list').innerHTML,/重新读取/);
assert.equal(typeof nodes.get('#ens-settings-save').onclick,'function');
fail=false;await nodes.get('[data-retry-archives]').onclick();
assert.match(nodes.get('#ens-archive-list').innerHTML,/2条/);
const archives=await ctx.loadEnsembleArchives(11);
assert.equal(archives.length,1);assert.deepEqual(Array.from(archives[0].rows,row=>row.id),[2,1]);
// Late results after switching accounts cannot appear in another account's page.
delay=true;
const switched=ctx.openEnsembleSettings(page,11,cast);window._wechatUid=22;
release();await switched;
assert.match(nodes.get('#ens-archive-list').innerHTML,/正在读取/);
assert.equal(rows.length,6);
console.log('PASS 群像设置立即显示、慢归档不阻挡保存返回、失败重试、账号内索引读取及离开/切号后迟到结果隔离');
