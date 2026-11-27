import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root={innerHTML:'',style:{}};
const listeners=new Map();
const document={readyState:'loading',getElementById:id=>id==='relmap-app-root'?root:null,addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:()=>{},createElement:()=>({}),body:{appendChild:()=>{}}};
const nodes=[{id:'character:2',refId:'2',kind:'character',name:'真实角色',gender:'女',roleTitle:'',customAvatar:''},{id:'user:11',refId:'11',kind:'user',name:'当前用户',gender:'男',roleTitle:'',customAvatar:''}];
const parent={RelmapFullAdapter:{saveEdge:async()=>{},savePair:async()=>{},savePlans:async()=>[],saveEvent:async()=>{},snapshot:async()=>({ui:{nodes,memories:[],timelineEvents:[]}})}};
const window={parent,__REL_REAL_SNAPSHOT__:{uid:'11',ui:{perspectiveId:'character:2',nodes,edges:[],memories:[],timelineEvents:[],plans:[],candidates:[]}}};
const context=vm.createContext({window,document,console,setTimeout,clearTimeout,URL,globalThis:window});
for(const path of ['relmap-v4-full/js/relmap-v4-store.js','relmap-v4-full/js/relmap-v4.js'])vm.runInContext(fs.readFileSync(path,'utf8'),context);
const app=window.RelMapApp;app.init();assert.equal(app.getPageList().length,22);
for(const page of app.getPageList()){app.goToPage(page);assert.ok(root.innerHTML.includes(`data-current-page="${page}"`),page);assert.ok(root.innerHTML.length>200,page)}
for(const modal of ['ModalA','ModalB','ModalC','ModalSecret','ModalBoundary']){app.openModal(modal);assert.ok(root.innerHTML.includes('rel-modal-mask'),modal);app.closeModal()}
assert.ok(!root.innerHTML.includes('苏洛薇')&&!root.innerHTML.includes('洛伦佐')&&!root.innerHTML.includes('白山茶')); 
console.log('PASS 关系网 22 页、3 原始弹层及 2 个实际编辑弹层在双人真实数据快照下逐个渲染');
window.RelMapStore.getState().nodes.splice(1);
for(const page of app.getPageList()){app.goToPage(page);assert.ok(root.innerHTML.includes(`data-current-page="${page}"`),`单人 ${page}`)}
assert.ok(root.innerHTML.length>200);
console.log('PASS 仅有本人账号时 22 页不因缺少双人档案而崩溃');
