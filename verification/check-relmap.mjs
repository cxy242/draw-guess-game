import fs from 'node:fs';
import vm from 'node:vm';
class E{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.style={};this.value='';this._text='';this.hidden=false;this.isConnected=false;this.classList={toggle(){}};}
 set className(x){this._class=x}get className(){return this._class||''}
 set textContent(x){this._text=String(x);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
 append(...items){for(const item of items){this.children.push(item);item.parent=this;item.isConnected=this.isConnected;item._connect?.()}}
 _connect(){for(const c of this.children){c.isConnected=true;c._connect?.()}}
 replaceChildren(...items){this.children=[];this._text='';this.append(...items)}
 add(e){this.append(e)}setAttribute(k,v){this.attributes[k]=v}
 addEventListener(){}remove(){this.isConnected=false;this.parent.children=this.parent.children.filter(x=>x!==this)}
 querySelectorAll(tag){const out=[];for(const c of this.children){if(c.tagName===tag)out.push(c);out.push(...c.querySelectorAll(tag))}return out}
 scrollTo(){}
}
const app=new E('div');app.id='app';app.isConnected=true;
const document={createElement:t=>new E(t),getElementById:id=>id==='app'?app:app.querySelectorAll('section').find(e=>e.id===id),addEventListener(){},removeEventListener(){}};
const fake=(rows)=>({toArray:async()=>rows,get:async id=>rows.find(x=>String(x.id)===String(id))});
const db={characters:fake([{id:11,type:'user',name:'当前用户'},{id:2,type:'char',ownerUid:'11',name:'角色甲'},{id:3,type:'char',ownerUid:'11',name:'角色乙'}]),relationships:fake([{id:1,ownerUid:'11',charId:'2',targetId:'3',targetName:'角色乙',type:'朋友',affinity:0,trust:20,comfort:30,desc:'已保存说明'}]),memories:fake([]),gifts:fake([])};
const root={document,db,_wechatUid:'11',RelationshipV4:{RelationshipV4Engine:class{constructor(){this.state={}}stopGraphAnimation(){}async renderGraphView(host){host.append(new E('div'))}}},RelationshipContract:{RelationshipRepository:class{}}};
root.window=root;
const ctx=vm.createContext({...root,Option:class extends E{constructor(text,value){super('option');this.textContent=text;this.value=value}},console});
vm.runInContext(fs.readFileSync('js/relmap-v4-pages.js','utf8'),ctx);
const result=await root.RelationshipV4Pages.open();
if(result.screens.length!==22)throw Error('expected 20 groups and 2 split screens');
for(const id of result.screens){
 result.navigate(id);await new Promise(resolve=>setTimeout(resolve,0));
 const page=document.getElementById('rel-v4-page');
 if(!page||page.textContent.includes('页面读取失败'))throw Error(id+' failed to render');
}
result.close();
if(document.getElementById('rel-v4-page'))throw Error('page did not close');
console.log('PASS: 20 groups / 22 screen routes, current account data, close');
