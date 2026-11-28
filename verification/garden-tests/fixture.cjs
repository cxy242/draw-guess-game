const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../../relmap-v4-full/core.js');
const copy=x=>x==null?x:structuredClone(x);
function fixture(){
  const data={characters:[{id:11,type:'user',name:'本人'},{id:22,type:'user',name:'其他账号'},{id:2,type:'char',ownerUid:'11',name:'阿月'},{id:3,type:'char',ownerUid:'22',name:'其他账号角色'},{id:'02',type:'char',ownerUid:'11',name:'同名测试'}],npcCharacters:[{id:2,ownerUid:'11',name:'同号NPC'}],relationships:[{id:1,ownerUid:'11',charId:2,targetId:11,type:'朋友',affinity:0,trust:75,manualLock:true,privateFeeling:'不得注入',hiddenNote:'私密笔记'},{id:2,ownerUid:'22',charId:3,targetId:22,type:'另一账号秘密',affinity:90}],memories:[{id:7,ownerUid:'11',charId:2,content:'角色自己的记忆',createdAt:1234567},{id:8,ownerUid:'22',charId:3,content:'别人的秘密',createdAt:1234567}],gifts:[{id:9,ownerUid:'11',charId:2,name:'真实礼物',status:'received',timeMode:'virtual',virtualTimestamp:1234567,realTimestamp:4567890},{id:10,ownerUid:'11',charId:2,name:'未确认礼物',status:'pending-review',realTimestamp:1234567}],xPosts:[{id:'p1',ownerUid:'11',authorId:2,content:'公开动态',createdAt:1234567},{id:'p2',ownerUid:'11',authorId:'anon_p2',realAuthorId:2,isAnonymous:true,content:'匿名内容',createdAt:1234567}],moments:[],config:[]};
  const db={};let fail=false;
  for(const key of Object.keys(data)){
    db[key]={toArray:async()=>copy(data[key]),get:async id=>copy(data[key].find(x=>key==='config'?x.key===id:x.id===id)),put:async row=>{const r=copy(row),idKey=key==='config'?'key':'id';if(r[idKey]==null)r[idKey]=Math.max(0,...data[key].map(x=>Number(x[idKey])||0))+1;const i=data[key].findIndex(x=>x[idKey]===r[idKey]);if(i<0)data[key].push(r);else data[key][i]=r;return r[idKey];},add:async row=>db[key].put(row),update:async(id,patch)=>{const old=await db[key].get(id);return db[key].put({...old,...patch})},delete:async id=>{data[key]=data[key].filter(x=>x.id!==id)}};
  }
  db.transaction=async(...args)=>{const old=copy(data);try{const result=await args.at(-1)();if(fail){fail=false;throw Error('quota failed')}return result;}catch(e){for(const k of Object.keys(data))data[k]=old[k];throw e;}};
  const root=new EventTarget();Object.assign(root,{document:new EventTarget(),db,_wechatUid:'11',RelationshipCore:C,waitForDB:async()=>{},TimeWorld:{getNow:()=>9999999,init:async()=>{}}});
  class CustomEvent extends Event{constructor(type,{detail}={}){super(type);this.detail=detail}}
  vm.runInNewContext(fs.readFileSync('js/relationship-garden-host.js','utf8'),{window:root,console,Date,Map,Set,CustomEvent});
  return{root,db,data,host:root.RelationshipGardenHost,fail:()=>{fail=true}};
}

module.exports={fixture};
