import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('js/rainholm-fish.js','utf8');let raw=null;
const sandbox={localStorage:{getItem:()=>raw},window:{YueyueMiniGameAI:{storageKey:k=>'owner11:'+k},toast(){}}};
const ctx=vm.createContext(sandbox);vm.runInContext(source.slice(source.indexOf('  var PAGE_ID'),source.indexOf('  /* ---------- Web Audio'))+source.slice(source.indexOf('  function loadSave()'),source.indexOf('  function persistSave'))+'this.read=loadSave;',ctx);
assert.equal(ctx.read().baits.basic_worm,12);
const fid=ctx.FISH_LIST[0].id;raw=JSON.stringify({pts:900,turn:8,locId:'moonlit_pond',unlocked:['reed_river','moonlit_pond'],baits:{basic_worm:9},dex:{[fid]:{count:3,bestSize:ctx.FISH_LIST[0].min}},bag:[{id:fid,name:'鱼',val:12},{name:ctx.TREASURES[0].name,val:150,isTreasure:true}],diveUnlocked:['moonlit_pond'],frags:{moonlit_pond:3}});
let save=ctx.read();assert.equal(save.pts,900);assert.equal(save.dex[fid].count,3);assert.equal(save.bag.length,2);assert.equal(save.diveUnlocked[0],'moonlit_pond');assert.equal(save.locId,'moonlit_pond');assert.equal(save.baits.basic_worm,9);
raw='[]';assert.equal(ctx.read().baits.basic_worm,12);raw='{bad json';assert.equal(ctx.read().pts,1000);raw=JSON.stringify({locId:'bad',unlocked:'bad',baits:[],bag:[null,{}],dex:{junk:'bad'},turn:-1});save=ctx.read();assert.equal(save.locId,'reed_river');assert.equal(save.turn,0);assert.equal(save.bag.length,0);assert.equal(save.baits.basic_worm,12);
console.log('PASS 垂钓有效存档保留鱼/宝物/图鉴/解锁/饵料，损坏或部分字段缺失可打开，不破坏其他账号键');
