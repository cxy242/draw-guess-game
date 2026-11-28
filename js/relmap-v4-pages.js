/* Relationship V4 screen router. Page IDs follow the visual review's 20 groups;
 * P17 and P18 each have two distinct screens. No demo identities or data. */
(function(root){'use strict';
const screens=[
 ['P01','人物关系主页','PEOPLE'],['P02','动态关系图谱','NETWORK'],
 ['P03','人物关系详情','CONNECTION'],['P04','关系故事档案','STORIES'],
 ['P05','关系变化时间线','TIMELINE'],['P06','共同回忆相册','ALBUM'],
 ['P07','主观感受与秘密','FEELINGS'],['P08','矛盾与关系修复','REPAIR'],
 ['P09','关系边界与偏好','BOUNDARIES'],['P10','人物印象总览','IMPRESSIONS'],
 ['P11','互动记忆相册','MEMORIES'],['P12','未来关系计划','PLANS'],
 ['P13','共同回忆','SHARED MEMORIES'],['P14','相处边界','OUR BOUNDARIES'],
 ['P15','关系印象','RELATIONSHIP IMPRESSIONS'],['P16','未来计划','FUTURE PLANS'],
 ['P17A','选择人物','CHOOSE A PERSON'],['P17B','AI 关系分析','ANALYSIS'],
 ['P18A','关系网管理','MANAGEMENT'],['P18B','编辑关系','EDIT CONNECTION'],
 ['P19','关系事件编辑','EVENTS'],['P20','关系网设置','SETTINGS']
];
const $=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=String(text);return e};
const sid=x=>String(x==null?'':x),name=x=>x?.nick||x?.name||x?.targetName||'未命名人物';
const own=(row,uid)=>row&&sid(row.ownerUid)===uid;
const date=x=>{const n=Number(x);const d=new Date(Number.isFinite(n)&&n>0?n:x);return Number.isNaN(d.getTime())?'日期未记录':d.toLocaleDateString('zh-CN')};
function card(host,title,text){const e=$('article','rel-v4-card');e.append($('h3','',title),$('p','',text));host.append(e);return e}
function button(host,label,fn){const e=$('button','rel-v4-action',label);e.type='button';e.onclick=fn;host.append(e);return e}
function empty(host,message){card(host,'暂无记录',message)}
async function open(){
 if(document.getElementById('rel-v4-page'))return;
 const uid=sid(root._wechatUid),db=root.db;
 if(!uid||!db?.characters||!root.RelationshipV4){root.toast?.('请先登录微信账号');return}
 const u=await db.characters.get(/^\d+$/.test(uid)?Number(uid):uid);
 if(!u||u.type!=='user'||u.deleted||u.isDeleted||sid(root._wechatUid)!==uid){root.toast?.('当前微信身份失效，请重新进入');return}
 const engine=new root.RelationshipV4.RelationshipV4Engine(db);
 engine.state.activeOwnerUid=uid;
 const page=$('section','rel-v4-shell');page.id='rel-v4-page';
 const head=$('header','rel-v4-header'),back=button(head,'‹ 返回手机',close),heading=$('strong','', 'RELATIONSHIP · 关系网'),menu=button(head,'全部页面',()=>{directory.hidden=!directory.hidden});
 head.append(heading,menu);
 const main=$('main','rel-v4-main'),directory=$('nav','rel-v4-directory'),top=$('div','rel-v4-heading'),title=$('h1'),sub=$('small'),controls=$('div','rel-v4-controls'),body=$('div','rel-v4-body');
 directory.setAttribute('aria-label','关系网页面目录');directory.hidden=true;
 top.append(sub,title);main.append(top,controls,body);page.append(head,directory,main);(document.getElementById('app')||document.body).append(page);
 let actorId='',targetId='',screenId='P01',renderToken=0,closed=false;
 const actorSelect=$('select');actorSelect.setAttribute('aria-label','视角人物');const targetSelect=$('select');targetSelect.setAttribute('aria-label','关系对象');
 const current=()=>!closed&&page.isConnected&&sid(root._wechatUid)===uid;
 function close(){if(closed)return;closed=true;renderToken++;engine.stopGraphAnimation();document.removeEventListener('wanwan-wechat-identity-changed',identityChanged);page.remove()}
 function identityChanged(){if(sid(root._wechatUid)!==uid)close()}
 document.addEventListener('wanwan-wechat-identity-changed',identityChanged);
 let actors=[];
 async function data(){
  const chars=await db.characters.toArray();
  actors=chars.filter(c=>c&&c.type==='char'&&!c.deleted&&!c.isDeleted&&(c.ownerUid==null||sid(c.ownerUid)===uid));
  const edges=db.relationships?(await db.relationships.toArray()).filter(e=>own(e,uid)):[];
  const memories=db.memories?(await db.memories.toArray()).filter(e=>own(e,uid)):[];
  const gifts=db.gifts?(await db.gifts.toArray()).filter(e=>own(e,uid)):[];
  return {edges,memories,gifts};
 }
 function fill(select,items,value,placeholder){
  select.replaceChildren(new Option(placeholder,''));
  for(const item of items)select.add(new Option(name(item),sid(item.id)));
  select.value=items.some(x=>sid(x.id)===sid(value))?sid(value):'';
 }
 function edgeTitle(e){return (e.targetName||name(actors.find(c=>sid(c.id)===sid(e.targetId))))+' · '+(e.type||'认识')}
 function textRecord(host,rows,make,none){if(!rows.length)return empty(host,none);for(const row of rows.slice(0,100)){const item=card(host,make(row)[0],make(row)[1]);item.dataset.recordId=sid(row.id)}}
 function actorEdges(d){return d.edges.filter(e=>sid(e.charId)===actorId)}
 function pair(d){return actorEdges(d).find(e=>sid(e.targetId)===targetId)}
 function actorMemories(d){return d.memories.filter(m=>sid(m.charId)===actorId)}
 function chooseTarget(host,d){
  const rows=actorEdges(d),people=rows.map(e=>({id:e.targetId,name:e.targetName||name(actors.find(c=>sid(c.id)===sid(e.targetId)))}));
  if(!targetId||!people.some(p=>sid(p.id)===targetId))targetId=people[0]?sid(people[0].id):'';
  fill(targetSelect,people,targetId,'选择关系对象');host.append(targetSelect);
 }
 function navigate(id){if(!screens.some(s=>s[0]===id))return;screenId=id;directory.hidden=true;render();main.scrollTo(0,0)}
 for(const [id,label] of screens){const b=button(directory,id.replace(/([AB])$/,'-$1')+' · '+label,()=>navigate(id));b.dataset.screen=id}
 actorSelect.onchange=()=>{actorId=actorSelect.value;targetId='';render()};
 targetSelect.onchange=()=>{targetId=targetSelect.value;render()};
 async function render(){
  const token=++renderToken;
  engine.stopGraphAnimation();body.replaceChildren();controls.replaceChildren();
  const meta=screens.find(s=>s[0]===screenId);title.textContent=meta[1];sub.textContent=meta[0]+' / '+meta[2];
  for(const b of directory.querySelectorAll('button'))b.setAttribute('aria-current',b.dataset.screen===screenId?'page':'false');
  const loading=$('p','rel-v4-empty','正在读取当前账号记录…');body.append(loading);
  try{
   const d=await data();if(!current()||token!==renderToken)return;
   fill(actorSelect,actors,actorId,'先选择人物档案');actorId=actorSelect.value;
   controls.append(actorSelect);
   if(!actorId){body.replaceChildren();empty(body,'当前账号没有人物档案。先在小手机创建角色，再回到关系网。');return}
   if(['P03','P07','P08','P09','P11','P13','P14','P15','P16','P17B','P18B','P19'].includes(screenId))chooseTarget(controls,d);
   body.replaceChildren();
   const edges=actorEdges(d),m=actorMemories(d),e=pair(d);
   const relationshipList=()=>textRecord(body,edges,x=>[edgeTitle(x),'亲密度 '+(x.affinity??'未记录')+' · '+(x.desc||'暂无关系说明')],'当前人物尚无已保存的关系。');
   const memoryList=(rows)=>textRecord(body,rows,x=>[date(x.updatedAt||x.createdAt),String(x.summary||x.content||x.text||'这条记忆暂无可显示的摘要').slice(0,320)],'当前账号没有符合条件的已保存记忆。');
   switch(screenId){
    case 'P01':card(body,'从 '+name(actors.find(x=>sid(x.id)===actorId))+' 的视角',edges.length+' 段已保存关系');relationshipList();button(body,'查看关系图',()=>navigate('P02'));break;
    case 'P02':engine.state.selectedActorId=actorId;await engine.renderGraphView(body);body.addEventListener('click',onGraph,{once:true});break;
    case 'P03':if(!e){empty(body,'选择已有关系后查看双向记录。');break}card(body,'从当前人物看对方',edgeTitle(e)+' · 亲密度 '+(e.affinity??'未记录')+' · 信任 '+(e.trust??'未记录'));const reverse=d.edges.find(x=>sid(x.charId)===targetId&&sid(x.targetId)===actorId);card(body,'从对方看当前人物',reverse?(reverse.type||'认识')+' · 亲密度 '+(reverse.affinity??'未记录'):'没有已保存的反向关系，不能推断对方的感受。');break;
    case 'P04':memoryList(m.filter(x=>/story|剧情|故事/.test(sid(x.source||x.sourceType||x.type))));break;
    case 'P05':memoryList([...m].sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0)));break;
    case 'P06':memoryList(m.filter(x=>x.image||x.imageUrl||x.photo));break;
    case 'P07':card(body,'公开表达',e?.publicAttitude||'尚无明确表达的公开态度。');card(body,'私下感受','默认隐藏，仅当前微信账号可主动查看。');if(e?.privateFeeling)button(body,'查看已保存的私下记录',()=>card(body,'原始记录',e.privateFeeling));break;
    case 'P08':textRecord(body,edges.filter(x=>/conflict|cold|矛盾|冷战/.test(sid(x.state)+' '+sid(x.type))),x=>[edgeTitle(x),x.desc||'尚无处理记录'],'没有已保存的矛盾记录；不会生成虚假的修复进度。');break;
    case 'P09':card(body,'当前关系',e?edgeTitle(e)+' · 舒适度 '+(e.comfort??'未记录'):'请选择已有关系。');card(body,'边界与偏好',e?.desc||'尚无可核对的偏好或禁区记录。');break;
    case 'P10':relationshipList();break;
    case 'P11':memoryList(m.filter(x=>targetId&&sid(x.targetId||x.relatedCharId)===targetId));break;
    case 'P12':case 'P16':empty(body,'尚未找到可核对的关系计划存储。此页面不会凭空创建任务或自动提醒。');break;
    case 'P13':memoryList(m.filter(x=>targetId&&sid(x.targetId||x.relatedCharId)===targetId));break;
    case 'P14':card(body,'已保存的相处边界',e?.desc||'暂无记录。');button(body,'编辑这段关系',()=>navigate('P18B'));break;
    case 'P15':card(body,'从当前人物的视角',e?edgeTitle(e):'请先选择一段关系');for(const key of [['affinity','亲密度'],['trust','信任'],['comfort','舒适度'],['support','支持']])card(body,key[1],e?.[key[0]]==null?'未记录':String(e[key[0]])+' / 100 · 仅展示已保存数值');break;
    case 'P17A':for(const a of actors){const b=button(body,name(a),()=>{actorId=sid(a.id);navigate('P02')});b.classList.toggle('selected',sid(a.id)===actorId)}break;
    case 'P17B':card(body,'可核对的关系资料',e?edgeTitle(e)+'；'+(e.desc||'暂无关系说明'):'请先选择已有关系。');card(body,'分析状态','没有经核对的 AI 分析结果。这里不把推测当成事实，也不会在打开页面时自动调用 API。');break;
    case 'P18A':for(const id of ['P01','P02','P18B','P19','P20'])button(body,screens.find(s=>s[0]===id)[1],()=>navigate(id));break;
    case 'P18B':renderEditor(body,e,d);break;
    case 'P19':memoryList(m.filter(x=>targetId&&sid(x.targetId||x.relatedCharId)===targetId));card(body,'事件编辑状态','当前数据库没有独立的关系事件表。需要先完成事件存储与来源校验，不能把此列表伪装成可保存的事件编辑器。');break;
    case 'P20':card(body,'账号与记录',name(u)+' · 人物 '+actors.length+' · 关系 '+d.edges.length+' · 记忆 '+d.memories.length);card(body,'同步状态','当前版本没有关系网云端同步服务。打开关系网不会自动触发付费生成。');break;
   }
  }catch(err){if(current()&&token===renderToken){body.replaceChildren();card(body,'页面读取失败',err?.message||String(err))}}
 }
 function onGraph(event){const node=event.target.closest('[data-node-id]');if(node){targetId=sid(node.dataset.nodeId);navigate('P03')}else body.addEventListener('click',onGraph,{once:true})}
 function renderEditor(host,existing,d){
  if(!targetId){empty(host,'先建立关系对象后才能编辑。');return}
  const wrap=$('form','rel-v4-editor'),label=$('label','','关系称谓'),type=$('input');type.maxLength=60;type.required=true;type.value=existing?.type||'认识';label.append(type);
  const al=$('label','','亲密度（0–100）'),aff=$('input');aff.type='number';aff.min=0;aff.max=100;aff.step='0.1';aff.value=existing?.affinity??0;al.append(aff);
  const dl=$('label','','关系说明'),desc=$('textarea');desc.maxLength=1000;desc.value=existing?.desc||'';dl.append(desc);wrap.append(label,al,dl);
  const save=button(wrap,'保存当前方向的关系',()=>{});save.type='submit';
  wrap.onsubmit=async event=>{event.preventDefault();if(!current())return;const value=Number(aff.value);if(!type.value.trim()||!Number.isFinite(value)||value<0||value>100){root.toast?.('请填写关系称谓和 0–100 的亲密度');return}
   save.disabled=true;try{const repo=new root.RelationshipContract.RelationshipRepository(db);await repo.upsertDirectedEdge({
    ownerUid:uid,sourceId:actorId,targetId,targetName:existing?.targetName||name(actors.find(x=>sid(x.id)===targetId)),
    targetAvatar:existing?.targetAvatar||'',type:type.value.trim(),reverseType:existing?.reverseType||'',
    affinity:value,trust:existing?.trust,comfort:existing?.comfort,support:existing?.support,
    state:existing?.state||'stable',desc:desc.value.trim(),publicAttitude:existing?.publicAttitude||'',
    privateFeeling:existing?.privateFeeling||'',sourceKind:existing?.source||'manual',manualLock:true
   });if(current()){root.toast?.('已保存当前方向关系');await render()}}catch(error){root.toast?.('保存失败：'+error.message)}finally{save.disabled=false}};
  host.append(wrap);card(host,'方向说明','只修改当前人物 → 关系对象；反向关系保持独立。');
 }
 await render();
 return {navigate,close,screens:screens.map(s=>s[0])};
}
root.RelationshipV4Pages={open,screens};
})(window);
