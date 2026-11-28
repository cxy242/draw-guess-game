/* UI facade over the verified phone Dexie snapshot. Writes go to the host adapter. */
(function(root){'use strict';
 const snap=root.__REL_REAL_SNAPSHOT__;
 if(!snap?.uid||!snap.ui||!root.parent?.RelmapFullAdapter)throw Error('关系网未连接当前账号');
 const state=snap.ui,uid=snap.uid;
 const MALE='assets/avatars/default_male.png',FEMALE='assets/avatars/default_female.png';
 function avatar(person){
   if(!person)return{url:FEMALE,gender:'unknown',isDefault:true};
   const gender=/^(男|male|m)$/i.test(person.gender||'')?'male':/^(女|female|f)$/i.test(person.gender||'')?'female':'unknown';
   const url=person.customAvatar||person.avatar;
   return url?{url,gender,isDefault:false}:{url:gender==='male'?MALE:FEMALE,gender,isDefault:true};
 }
 function affinity(value){if(value===null||value===undefined||value===''||!Number.isFinite(Number(value)))return 0;return Math.min(100,Math.max(0,Number(value)))}
 function geometry(value,minR,maxR){const a=affinity(value),ratio=a/100;return{affinity:a,radius:Math.round((maxR||140)-ratio*((maxR||140)-(minR||48))),strokeWidth:Math.round((1.1+ratio*2.4)*10)/10,opacity:Math.round((.42+ratio*.52)*100)/100}}
 function edge(from,to){return state.edges.find(e=>e.from===from&&e.to===to)||null}
 function apply(from,to,patch){let e=edge(from,to);if(!e){e={from,to,title:'认识',category:'stranger',affinity:0};state.edges.push(e)}
  Object.assign(e,patch);
  e.boundaries={...(e.boundaries||{}),...Object.fromEntries(['mode','publicAttitude','redLines','safeTopics'].filter(k=>k in patch).map(k=>[k,patch[k]]))};
  e.secret={...(e.secret||{}),...Object.fromEntries(['publicTags','privateFeeling','hiddenNote'].filter(k=>k in patch).map(k=>[k,patch[k]]))};
 }
 function valid(from,to){return from!==to&&state.nodes.some(n=>n.id===from)&&state.nodes.some(n=>n.id===to)}
 const api={
  DEFAULT_MALE_AVATAR:MALE,DEFAULT_FEMALE_AVATAR:FEMALE,
  getState:()=>state,getNode:id=>state.nodes.find(n=>n.id===id)||null,getEdge:edge,
  normalizeAffinity:affinity,computeEdgeGeometry:geometry,
  resolvePersonAvatar:avatar,
  getEdgesForCenter(center,category){return state.nodes.filter(n=>n.id!==center).map(n=>{
    const outEdge=edge(center,n.id),inEdge=edge(n.id,center);return{other:n,outEdge,inEdge};
   }).filter(x=>(x.outEdge||x.inEdge)&&(!category||category==='all'||(x.outEdge||x.inEdge).category===category));},
  setPerspective(id){if(state.nodes.some(n=>n.id===id))state.perspectiveId=id;return state.perspectiveId},
  async upsertEdge(from,to,patch){if(!valid(from,to))throw Error('请选择当前账号下两个不同的人物');
   await root.parent.RelmapFullAdapter.saveEdge(uid,from,to,patch||{});apply(from,to,patch||{});return true},
  async upsertPair(updates){if(!Array.isArray(updates)||updates.length!==2||updates.some(x=>!valid(x.from,x.to)))throw Error('双向人物无效');
   await root.parent.RelmapFullAdapter.savePair(uid,updates);for(const x of updates)apply(x.from,x.to,x.patch||{});return true},
  approveCandidate(){throw Error('请先在小手机人物档案中建档')},
  rejectCandidate(){throw Error('当前没有真实候选记录')}
 };
 root.RelmapStore=api;root.RelMapStore=api;
})(window);
