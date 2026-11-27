import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const posts=[
  {authorId:7,ownerUid:'11',content:'普通帖子',createdAt:100},
  {authorId:'anonymous',realAuthorId:7,ownerUid:'11',content:'匿名真实角色帖子',createdAt:110},
  {authorId:7,ownerUid:'22',content:'其他账号不可见',createdAt:120},
  {authorId:7,ownerUid:'11',content:'未来不可见',createdAt:2000}
];
const db={
  config:{get:async()=>null},
  memories:{where:()=>({equals:()=>({filter:()=>({toArray:async()=>[]})})})},
  xPosts:{where:index=>({anyOf:values=>({toArray:async()=>posts.filter(p=>values.map(String).includes(String(p[index])))})})},
  moments:{where:()=>({equals:()=>({and:()=>({toArray:async()=>[]})})})}
};
const window={WanWanRuntime:{now:()=>1000},_wechatUid:'11'};
const localStorage={getItem:()=>null};
vm.runInNewContext(fs.readFileSync('js/memory.js','utf8'),{window,db,console,localStorage,Date,Math,fetch:async()=>({}),sessionStorage:{getItem:()=>null}});
window.WanWanMemory.getConversationProgress=async()=>'';
const context=await window.WanWanMemory.getMemoryContext(null,7,'11',[],{atTime:1000,readOnly:true});
assert.match(context,/普通帖子/);
assert.match(context,/匿名真实角色帖子/);
assert.doesNotMatch(context,/其他账号不可见|未来不可见/);
window._wechatUid='22';await assert.rejects(window.WanWanMemory.getMemoryContext(null,7,'11',[],{atTime:1000,readOnly:true}),/账号已切换/);
console.log('PASS 无长期记忆时仍注入账号内已发生的普通与匿名 X 动态');
