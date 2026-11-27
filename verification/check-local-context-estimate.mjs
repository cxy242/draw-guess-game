import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let embeddingCalls=0,writes=0;const row={id:1,charId:7,ownerUid:11,status:'active',embedding:[1,0],sourceAt:1000,content:'看雨',createdAt:1000,decayPercent:80,importance:5};
const db={config:{get:async()=>({value:{enabled:true,embeddingEnabled:true}})},memories:{where:()=>({equals:()=>({filter:fn=>({toArray:async()=>fn(row)?[row]:[]})})}),update:async()=>writes++}};
const window={_wechatUid:11,WanWanRuntime:{now:()=>2000}};let s=fs.readFileSync('js/memory.js','utf8'),at=s.lastIndexOf('  } catch(e) { console.error');s=s.slice(0,at)+'window.testLocalMemory=getMemoryContextBase;createEmbedding=async()=>{countEmbedding();return [1,0]};\n'+s.slice(at);
vm.runInNewContext(s,{window,db,console,Date,Math,Set,Map,countEmbedding:()=>embeddingCalls++,localStorage:{getItem:()=>null},sessionStorage:{getItem:()=>null},fetch:async()=>({})});
await window.testLocalMemory(5,7,11,[],{skipEmbedding:true,readOnly:true});assert.equal(embeddingCalls,0);assert.equal(writes,0);
await window.testLocalMemory(5,7,11,[],{readOnly:true});assert.equal(embeddingCalls,1,'normal conversation keeps configured semantic retrieval');
const wechat=fs.readFileSync('js/wechat.js','utf8');const start=wechat.indexOf('async function estimateWechatPromptContext('),end=wechat.indexOf('function isWechatVisualImageSrc',start);assert.match(wechat.slice(start,end),/getMemoryContext\([\s\S]*skipEmbedding:true,readOnly:true/);
console.log('PASS 设置页上下文统计不调用向量API、不唤醒或改写记忆；真实聊天的向量检索仍保留');
