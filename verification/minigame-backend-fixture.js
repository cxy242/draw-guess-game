/* Only loaded by the isolated browser harness. No calls to the live game or paid AI backends. */
(function(){
 const original=window.fetch.bind(window),menu='# 吧台\n## 常规酒单\n**梅子酒 · +1.2**\nPLUM WINE\n清甜的梅子酒。\n**白水 · 无酒精**\nWATER\n一杯清水。\n';
 let dex={},reserve=[],courage=12,log=[];
 window.fetch=async function(input,options){
  const u=new URL(input instanceof Request?input.url:String(input),document.baseURI);let data;
  if(u.pathname.startsWith('/bar-api/')){
   if(u.pathname.endsWith('barfile'))data={ok:true,text:menu,factory:'# 真心话·题库\n## 轻\n- 今天最开心的事是什么？\n# 大冒险·题库\n## 轻\n- 夸夸对方。\n# 盲品·题库\n## 轻\n- 向对方说一句谢谢。'};
   else if(u.pathname.endsWith('/activities'))data={activities:[{id:'bar',player_name:'测试用户',std:0,menu:[{name:'梅子酒',name_en:'Plum wine',std:1.2,group:'常规酒单',desc:'清甜的梅子酒。'},{name:'白水',name_en:'Water',std:0,group:'无酒精',desc:'一杯清水。'}]}]};
   else if(u.pathname.endsWith('/bar/log'))data={log};
   else if(u.pathname.endsWith('/state'))data={bar:{drunk:0,drunkness:0,std:0}};
   else if(u.pathname.includes('/barflight'))data={ok:true,flight:null};
   else{data={ok:true};if(options?.method==='POST')log.push({time:'20:00',text:'点了一杯梅子酒',who:'me'});}
  }else if(u.pathname.startsWith('/candy-api/')){
   data={ok:true,jar:{jar:1,candies:[]},dex,reserve,courage:{user:courage},active:[]};
  }else return original(input,options);
  return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
 };
})();
