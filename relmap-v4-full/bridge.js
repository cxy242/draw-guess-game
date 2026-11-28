(function(root){
  'use strict';
  let adapter=null, repo=null, connectingRepo=null, disconnect=null, epoch=0;
  function requireAdapter(){if(!adapter)throw Error('等待接入最新版小手机');return adapter;}
  const bridge={
    register(host){
      for(const fn of ['requireSession','listPeople','getTime','onSessionChange'])if(typeof host?.[fn]!=='function')throw Error(`接入缺少 ${fn}`);
      bridge.disconnect();adapter=host;root.dispatchEvent(new Event('relmap:adapter-ready'));
    },
    get connected(){return Boolean(adapter&&repo?.state);},
    get capabilities(){return{host:Boolean(adapter),analysis:typeof adapter?.analyze==='function',source:typeof adapter?.openSource==='function'};},
    async connect(repository){
      const host=requireAdapter(); bridge.disconnect();const token=epoch; repository.close(); connectingRepo=repository;
      const session=await host.requireSession(); if(token!==epoch)throw Error('登录身份已变化');
      if(!session?.ownerUid||session.ownerUid==='preview:demo')throw Error('微信登录尚未完成');
      disconnect=host.onSessionChange(()=>{bridge.disconnect();root.dispatchEvent(new Event('relmap:session-ended'));});
      await repository.open(String(session.ownerUid));
      const people=await host.listPeople(session); if(token!==epoch)throw Error('登录身份已变化');
      // Import identity only. Latest host relation/event schemas need explicit mapping after source review.
      if(!Array.isArray(people))throw Error('人物档案返回格式错误');
      for(const p of people)if(!repository.read().people.some(x=>root.RelationshipCore.personKey(x)===root.RelationshipCore.personKey(p)))await repository.addPerson(p);
      if(token!==epoch)throw Error('登录身份已变化'); repo=repository;connectingRepo=null;
      return {ownerUid:String(session.ownerUid)};
    },
    disconnect(){++epoch;const stop=disconnect;disconnect=null;stop?.();repo?.close();connectingRepo?.close();repo=null;connectingRepo=null;},
    async time(mode){const t=await requireAdapter().getTime(mode);if(!t?.at||t.timeMode!==mode||!Number.isFinite(Date.parse(t.at)))throw Error('时间系统尚未返回有效时间');return t;},
    async ingestSavedEvent(event){if(!repo)throw Error('尚未连接当前账号');if(event.ownerUid!==repo.read().ownerUid||event.persisted!==true)throw Error('仅接收当前账号已保存的事件');return repo.recordEvent(event);},
    getRelationshipContext(ref,options){if(!repo)throw Error('尚未连接当前账号');return repo.context(ref,options);},
    async analyze(ref){if(!repo)throw Error('尚未连接当前账号');if(document.visibilityState!=='visible')throw Error('只在页面打开时分析');const token=epoch;const host=requireAdapter();if(typeof host.analyze!=='function')throw Error('尚未接入AI分析');const result=await host.analyze(repo.context(ref,{scene:'private'}));if(token!==epoch)throw Error('登录身份已变化');return result;},
    async openSource(event){if(typeof adapter?.openSource!=='function')throw Error('原始记录入口待接入');return adapter.openSource({ownerUid:repo.read().ownerUid,source:event.source,sourceId:event.sourceId});}
  };
  root.YueyueRelationshipBridge=bridge;
})(window);
