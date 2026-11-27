(function(root){
  'use strict';
  const host=root.parent!==root&&root.parent.RelationshipGardenHost;
  if(!host){root.RelationshipHostStorage={async get(){throw Error('请从小手机的关系网入口打开')},async put(){throw Error('尚未登录小手机')}};return;}
  let activeUid='';
  root.RelationshipHostStorage=host.createStorage(root.RelationshipCore);
  root.RelationshipPhoneAdapter={async createPerson(input){return host.createPerson(activeUid,input)},async generate(actor,options){if(root.document.visibilityState!=='visible')throw Error('请在关系网页面打开时生成');return root.parent.RelationshipGeneration.generate(activeUid,actor,options)},async perspectives(actor){return root.parent.RelationshipKnowledge.perspectives(activeUid,actor)},async refreshDue(){return root.parent.RelationshipGeneration.refreshDue(activeUid)},async flush(){return root.parent.RelationshipDynamics.flush(activeUid)},async generationStatus(actor){return root.parent.RelationshipGeneration?.status(activeUid,actor)},async updatePerson(id,input){return host.updatePerson(activeUid,id,input)}};
  root.YueyueRelationshipBridge.register({
    async requireSession(){const session=await host.session();activeUid=session.ownerUid;return session;},
    async listPeople(){return[];}, // The storage adapter reads the live native archives, without copying them.
    getTime:host.getTime,onSessionChange:host.onSessionChange,
    analyze:host.analyze,openSource:host.openSource
  });
  root.addEventListener('pagehide',()=>root.YueyueRelationshipBridge.disconnect(),{once:true});
})(window);
