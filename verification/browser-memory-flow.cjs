const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const OUT=process.env.WANWAN_QA_OUTPUT||path.join(ROOT,'.planning','memory-flow');
fs.mkdirSync(OUT,{recursive:true});
const requests=[],errors=[],results=[];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const record=(phase,data={})=>{results.push({phase,...data});console.log(JSON.stringify(results.at(-1)));};
const speech=(text,privateTo)=>({kind:'speech',text,...(privateTo ? {privateTo} : {})});
const action=text=>({kind:'action',text});
const thought=text=>({kind:'thought',text});
const invitation='小北、阿月，那我们一起去吧。';

const server=http.createServer((req,res)=>{
  if (req.method==='POST' && req.url.includes('/chat/completions')) {
    let raw='';req.on('data',chunk=>raw+=chunk);
    req.on('end',()=>{
      const body=JSON.parse(raw);
      const system=body.messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
      const actorId=Number(/只扮演 \{"id":(\d+)/.exec(system)?.[1]||0);
      const summary=body.messages.some(m=>m.content.includes('你是一个线下见面记忆整理器'));
      const quotedPlan=system.split('【到期的个人计划】')[1]?.split('。结合')[0];
      const plan=quotedPlan?JSON.parse(quotedPlan):null;
      requests.push({body,system,actorId,summary,plan});
      let reply;
      if (summary) {
        const prompt=body.messages.at(-1).content;
        const charId=Number(/目标角色：.*?（ID (\d+)）/.exec(prompt)?.[1]);
        reply={memories:[{charId,title:'见面',
          content:'2026年12月2日上午8点到上午8点10分\n【当前状态】当面交谈。\n【认知与变动】双方交流。\n【物品与伏笔】一封信。\n【剧情总结】两人核对线索。\n【做的事情】到场交谈。',
          keywords:['信'],importance:5}],pendingItems:[]};
      } else if (plan && actorId===2) {
        const evidence='昨晚你说一直在礼堂，为什么我在门口看到你？';
        reply={turns:[{speakerId:2,targetId:7,lines:[thought('A_HIDDEN_THOUGHT'),speech('A_TO_B_ONLY：给你看这张纸。',[7]),speech(evidence)]}],planOutcome:{id:plan.id,status:'attempted',evidence}};
      } else if (plan && actorId===7) {
        const evidence='那封信的封口谁碰过？先对一对。';
        reply={turns:[{speakerId:7,targetId:2,lines:[thought('B_HIDDEN_THOUGHT'),speech(evidence)]}],planOutcome:{id:plan.id,status:'attempted',evidence}};
      } else if (requests.length===1) {
        reply={turns:[{speakerId:2,lines:[speech('A_TO_USER_ONLY：晚上先不打草惊蛇。',[])]}]};
      } else if (requests.length===4 || requests.length===6) {
        // The first role answers the user without a target ID.
        const lines=[action('把没有开封的信放回桌面。'),speech('先保留这封信，回头再核对。')];
        if (requests.length===4) lines.unshift({...speech('记得，当时信就在桌上。'),toUser:true});
        reply={turns:[{speakerId:actorId,lines}]};
      } else if (requests.length===5) {
        // The responding role can omit the ID as long as it gives a perceivable reaction.
        reply={turns:[{speakerId:actorId,lines:[action('伸手按住刚放回桌面的信。'),speech('别急，先让我核对上面的日期。')]}]};
      } else if (system.includes(invitation) && !summary) {
        const peer=actorId===2?7:2;
        const lines=actorId===2
          ? [{...speech('可以，我愿意一起去。'),toUser:true},speech('小北，信要一起带过去吗？')]
          : [{...speech('我一起去，但得先拿好信。'),toUser:true},action('把信装进口袋。')];
        // A usable peer interaction alone cannot replace the second response to the user.
        if (requests.length===9) lines.shift();
        reply={turns:[{speakerId:actorId,targetId:peer,lines}]};
      } else {
        reply={turns:[]};
      }
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(reply)}}]}));
    });
    return;
  }
  const url=new URL(req.url,'http://local');
  const file=path.resolve(ROOT,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
  if (!file.startsWith(ROOT+'/')) return res.writeHead(403).end();
  fs.readFile(file,(error,bytes)=>error?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes));
});

(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const cm=process.env.WANWAN_QA_CHROMIUM_MODULE;
  const runtime=cm?(require(cm).default||require(cm)):null;
  const browser=await chromium.launch(runtime?{executablePath:await runtime.executablePath(),headless:true,args:runtime.args}:{headless:true});
  try {
    const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai',serviceWorkers:'block'});
    await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    const page=await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+'/index.html');
    await page.locator('#opening-enter').click();
    await page.waitForFunction(()=>!document.querySelector('#loading')&&window.ActorStory&&window.WanWanMemory);
    await page.evaluate(async origin=>{
      const evening=Date.parse('2026-12-01T21:00:00+08:00');
      window.qaStoryClock=evening;TimeWorld.getNow=()=>window.qaStoryClock;TimeWorld.isEnabled=()=>true;
      await db.characters.bulkPut([
        {id:11,type:'user',name:'本人'},
        {id:2,type:'char',ownerUid:'11',name:'阿月',avatar:'/a.png',description:'A_ONLY_BACKGROUND'},
        {id:7,type:'char',ownerUid:'11',name:'小北',avatar:'/b.png',description:'B_ONLY_BACKGROUND'},
        {id:9,type:'char',ownerUid:'11',name:'阿南'},
        {id:31,type:'user',name:'已删除的身份',deleted:true},{id:32,type:'char',ownerUid:'11',name:'已删除的角色',deleted:true},
        {id:22,type:'user',name:'另一账号'},{id:23,type:'char',ownerUid:'22',name:'OTHER_ACCOUNT'}
      ]);
      const perspective=(id,to,name,portrait)=>({
        key:'relmap:views:11:'+RelationshipCore.personKey({kind:'character',id}),
        value:{entries:[{to:{kind:'character',id:to},portrait,knownFacts:[name+'在场'],unknowns:[],sections:[]}]}
      });
      await db.config.bulkPut([
        {key:'apiBaseUrl',value:origin+'/qa-ai'},{key:'apiKey',value:'fixture-not-real-key'},{key:'apiModel',value:'fixture'},
        perspective(2,7,'小北','A_OWN_VIEW：小北上次避开了问题。'),
        perspective(7,2,'阿月','B_OWN_VIEW：阿月也许隐瞒了信息。')
      ]);
      window._apiConfigCache=null;window.clearWechatSession();
      const aChat=await db.chats.add({ownerUid:11,charId:2});
      const bChat=await db.chats.add({ownerUid:'11',charId:7});
      await db.messages.bulkAdd([
        {chatId:aChat,role:'user',content:'A_PRIVATE_REPORT：听说小北昨晚没有一直待在礼堂。',createdAt:evening-1200,timeMode:'virtual'},
        {chatId:aChat,role:'assistant',content:'我觉得小北有问题，打算明天早上去试探小北。',createdAt:evening-1000,timeMode:'virtual'},
        {chatId:bChat,role:'assistant',content:'我准备明早去测试一下阿月。',createdAt:evening-800,timeMode:'virtual'}
      ]);
      await db.offlineChats.bulkAdd([
        {ownerUid:11,charId:2,mode:'ensemble',sessionId:'11_ens_2-7-9',presentCharIds:[2,7,9],role:'user',content:'地点：教室。',createdAt:evening-7200000,timeMode:'virtual'},
        {ownerUid:'11',charId:2,mode:'ensemble',sessionId:'old',presentCharIds:[2,7],role:'assistant',content:'阿月\n（言）那封信还在桌上。\n小北\n（心）B_OLD_PRIVATE_THOUGHT',createdAt:evening-3600000,timeMode:'virtual',ended:true},
        {ownerUid:'22',charId:2,mode:'offline',role:'assistant',content:'OTHER_ACCOUNT_SECRET',createdAt:evening-12000,timeMode:'virtual'}
      ]);
      await showEnsemblePage();
    },origin);

    const ens=page.locator('#ens-page');
    const identity=name=>ens.locator('[data-user-index]').filter({hasText:name});
    const role=name=>ens.locator('.ens-char-row').filter({hasText:name});
    await identity('本人').waitFor();
    assert.equal(await ens.evaluate(node=>getComputedStyle(node).zIndex),'400');
    assert.equal(await page.evaluate(()=>window._wechatUid),null);
    assert.equal(await identity('已删除的身份').count(),0);
    await identity('另一账号').click();
    await role('OTHER_ACCOUNT').waitFor();
    assert.equal(await role('阿月').count(),0);
    assert.equal(await page.evaluate(()=>window._wechatUid),22);
    await ens.locator('#ens-back').click();
    await identity('本人').click();
    await role('阿南').waitFor();
    assert.equal(await role('OTHER_ACCOUNT').count(),0);
    assert.equal(await role('已删除的角色').count(),0);
    assert.equal(await page.evaluate(async()=> (await db.chats.where('charId').equals(9).toArray()).length),0);
    for (const name of ['阿月','小北','阿南']) await role(name).click();
    await ens.locator('#ens-confirm').click();
    await ens.locator('[data-mode="meet"]').click();
    assert.equal(await page.locator('#wechat-page,#wechat-login-page').count(),0);
    assert.equal(await page.evaluate(()=>window._wechatUid),11);
    assert.equal(requests.length,0);
    record('direct-ensemble-entry',{startedLoggedOut:true,multipleLocalIdentities:true,noPrivateChatRequired:true,isolatedCatalogues:true});
    await ens.locator('#ens-phone').click();
    const wechat=page.locator('#wechat-page');
    await wechat.waitFor();
    await page.waitForFunction(()=>!document.getElementById('wechat-page')?.classList.contains('is-opening'));
    assert.ok(await wechat.evaluate(node=>node.contains(document.elementFromPoint(innerWidth/2,innerHeight/2))));
    assert.equal(await page.locator('#wechat-login-page').count(),0);
    assert.equal(await ens.locator('#ens-log').count(),1);
    await page.evaluate(()=>window.closePage('wechat-page'));
    await page.locator('#wechat-page').waitFor({state:'detached'});
    record('open-phone-from-ensemble',{usesSelectedIdentity:true,keepsSceneOpen:true});
    await page.locator('#ens-input').fill('我悄悄对阿月说：USER_ONLY_NEW_MESSAGE，等明早再说。');
    await page.locator('#ens-send').click();await page.waitForFunction(()=>!_state.sending);
    assert.equal(requests.length,1);
    const evening=requests[0];
    assert.equal(evening.actorId,2);
    assert.equal(evening.plan,null);
    assert.match(evening.system,/尚未到时的安排/);
    assert.match(evening.system,/A_PRIVATE_REPORT|USER_ONLY_NEW_MESSAGE/);
    assert.match(evening.system,/A_OWN_VIEW/);
    assert.match(evening.system,/群像内置活人感世界书/);
    assert.match(evening.system,/关系是双向而不对称的/);
    assert.match(evening.system,/用户也是现场的人/);
    assert.equal(evening.system.split('## 群像内置活人感世界书').length,2);
    assert.doesNotMatch(evening.system,/B_ONLY_BACKGROUND|B_OWN_VIEW|B_OLD_PRIVATE_THOUGHT|OTHER_ACCOUNT_SECRET/);
    record('prior-evening',{onlyAddressedActor:true,waitingPlan:true,ownRelationshipPerspective:true});
    await ens.locator('#ens-back').click();
    await page.locator('#exit-temp').click();
    await ens.waitFor({state:'detached'});
    await page.evaluate(async()=>{window.qaStoryClock=Date.parse('2026-12-02T08:00:00+08:00');await showEnsemblePage();});
    await identity('另一账号').click();await role('OTHER_ACCOUNT').waitFor();
    assert.equal(await ens.locator('#ens-resume').count(),0);
    await ens.locator('#ens-back').click();
    await identity('本人').click();
    await ens.locator('#ens-resume').click();
    await ens.locator('#ens-log').getByText(/A_TO_USER_ONLY/).waitFor();
    record('resume-selected-identity',{chooserFirst:true,previousDialogueRestored:true,otherIdentityCannotResume:true});
    await page.locator('#ens-input').fill('现在是早上');
    await page.locator('#ens-send').click();await page.waitForFunction(()=>!_state.sending);
    assert.equal(requests.length,3);
    const [a,b]=requests.slice(1);
    assert.equal(a.actorId,2);assert.equal(a.plan.targetId,7);assert.equal(a.plan.phase,'ready');
    assert.equal(b.actorId,7);assert.equal(b.plan.targetId,2);assert.equal(b.plan.phase,'ready');
    for (const request of [a,b]) assert.match(request.system,/【同一场见面】\{"location":"教室","timeOfDay":"早上"\}/);
    for (const request of [a,b]) assert.match(request.system,/## 群像内置活人感世界书/);
    const bIncoming=JSON.stringify(b.body);
    assert.match(bIncoming,/A_TO_B_ONLY|为什么我在门口看到你/);
    assert.match(b.system,/B_OWN_VIEW/);
    assert.doesNotMatch(bIncoming,/A_HIDDEN_THOUGHT|A_TO_USER_ONLY|USER_ONLY_NEW_MESSAGE|A_PRIVATE_REPORT|A_OWN_VIEW|A_ONLY_BACKGROUND/);
    const last=await page.evaluate(async()=> (await queryMsgRows()).findLast(row=>row.role==='assistant'));
    assert.equal(last.storyPlanUpdates.length,2);
    assert.deepEqual(await page.locator('#ens-log .is-char').last().locator('.ens-char-name').allTextContents(),['阿月','小北']);
    assert.equal(await page.locator('#ens-log .is-char').last().locator('.ens-char-avatar img').last().getAttribute('src'),'/b.png');
    record('morning-tests',{separateRequests:true,opposingPlansReady:true,onlyPerceivedCueTransferred:true,attemptsSaved:true});
    await page.locator('#ens-input').fill('阿月，你记得上次在礼堂发生的事吗？');
    await page.locator('#ens-send').click();await page.waitForFunction(()=>!_state.sending);
    assert.equal(requests.length,5);assert.ok(requests.slice(3).every(r=>r.plan===null));
    assert.equal(requests[3].actorId,2);
    assert.notEqual(requests[3].actorId,requests[4].actorId);
    assert.match(requests[3].system,/【先回应用户】/);
    assert.doesNotMatch(requests[4].system,/【先回应用户】/);
    assert.match(requests[4].system,/你刚听到或看到的动作.*把没有开封的信放回桌面/);
    assert.match(requests[4].system,/【同一场见面】\{"location":"教室","timeOfDay":"早上"\}/);
    const recall=await page.evaluate(async()=> (await queryMsgRows()).findLast(row=>row.role==='assistant'));
    assert.equal(recall.sceneTurns.length,2);
    assert.equal(recall.sceneTurns[1].replyTo,0);
    assert.equal(recall.sceneTurns[1].targetId,2);
    assert.equal(await page.locator('#ens-log .is-char').last().locator('.ens-char-name').count(),2);
    record('shared-public-turn',{twoSpeakersOneMessage:true,missingTargetRecovered:true,publicCueTransferred:true,recallKeepsOldLocation:true});
    const count=await page.locator('#ens-log .is-char').count();
    await page.locator('#ens-input').fill('你们继续说。');
    await page.locator('#ens-send').click();await page.waitForFunction(()=>!_state.sending);
    assert.equal(requests.length,7);
    assert.equal(await page.locator('#ens-log .is-char').count(),count);
    record('partial-failure',{incompleteTurnNotSaved:true});
    await page.locator('#ens-input').fill(invitation);
    await page.locator('#ens-send').click();await page.waitForFunction(()=>!_state.sending);
    assert.equal(requests.length,9);
    assert.equal(await page.locator('#ens-log .is-char').count(),count);
    await page.locator('#ens-ai-gen').click();await page.waitForFunction(()=>!_state.sending);
    assert.equal(requests.length,11);
    assert.equal(await page.locator('#ens-log .is-char').count(),count+1);
    const invited=requests.slice(9);
    assert.deepEqual(invited.map(r=>r.actorId).sort(),[2,7]);
    for (const request of invited) {
      assert.ok(request.system.includes(invitation));
      assert.match(request.system,/【先回应用户】/);
      assert.match(request.system,/【同一场见面】\{"location":"教室","timeOfDay":"早上"\}/);
    }
    const accepted=await page.evaluate(async()=> (await queryMsgRows()).findLast(row=>row.role==='assistant'));
    assert.equal(accepted.sceneAutonomous,false);
    assert.deepEqual(accepted.sceneTurns.map(t=>t.speakerId),[...invited,...invited].map(r=>r.actorId));
    assert.ok(accepted.sceneTurns.slice(0,2).every(t=>t.lines.length===1 && t.lines[0].toUser===true));
    assert.ok(accepted.sceneTurns.slice(2).every(t=>t.lines.every(l=>l.toUser!==true)));
    assert.equal(accepted.sceneTurns[3].replyTo,2);
    assert.ok(accepted.content.indexOf('可以，我愿意一起去。')<accepted.content.indexOf('信要一起带过去吗？'));
    assert.ok(accepted.content.indexOf('我一起去，但得先拿好信。')<accepted.content.indexOf('信要一起带过去吗？'));
    assert.equal(await page.locator('#ens-log .is-char').last().locator('.ens-char-name').count(),4);
    await page.locator('#ens-log .is-char').last().locator('.miss-entry-more').click();
    await page.locator('#popup-regen').click();
    await page.waitForFunction(()=>!_state.sending);
    assert.equal(requests.length,13);
    assert.ok(requests.slice(11).every(r=>r.system.includes(invitation) && r.system.includes('【先回应用户】')));
    const regenerated=await page.evaluate(id=>db.offlineChats.get(id),accepted.id);
    assert.equal(regenerated.sceneAutonomous,false);
    assert.equal(await page.locator('#ens-log .is-char').count(),count+1);
    record('collective-invitation',{bothAnswerUserBeforePeerExchange:true,onlyNamedRolesRespond:true,sharedScene:true,noPartialSave:true,retryKeepsInvitation:true,regenerationKeepsInvitation:true});
    await page.screenshot({path:OUT+'/ensemble-continued.png'});
    await page.evaluate(async()=>{await summarizeAndEnd(document.getElementById('ens-page'));});
    assert.equal(requests.length,16);
    const runs=await page.evaluate(async()=> (await db.memoryRuns.toArray()).filter(row=>row.sourceType==='ensemble'));
    assert.equal(runs.length,3);
    for(const run of runs) {
      const prompt=requests.find(r=>r.summary && r.body.messages.at(-1).content.includes('（ID '+run.charId+'）')).body.messages.at(-1).content;
      for(const tag of ['【当前状态】','【认知与变动】','【物品与伏笔】','【剧情总结】','【做的事情】']) assert.ok(prompt.includes(tag));
      if (run.charId===2) {
        assert.match(run.originalText,/A_HIDDEN_THOUGHT|A_TO_USER_ONLY/);
        assert.doesNotMatch(run.originalText,/B_HIDDEN_THOUGHT/);
      } else if (run.charId===7) {
        assert.match(run.originalText,/B_HIDDEN_THOUGHT/);assert.match(run.originalText,/A_TO_B_ONLY/);
        assert.doesNotMatch(run.originalText,/A_HIDDEN_THOUGHT|A_TO_USER_ONLY|USER_ONLY_NEW_MESSAGE/);
      } else {
        assert.doesNotMatch(run.originalText,/A_HIDDEN_THOUGHT|B_HIDDEN_THOUGHT|A_TO_USER_ONLY|A_TO_B_ONLY|USER_ONLY_NEW_MESSAGE/);
        assert.match(run.originalText,/为什么我在门口看到你/);
      }
    }
    const bRun=runs.find(run=>run.charId===7);
    await page.evaluate(id=>WanWanMemory.retrySummary(id),bRun.id);
    assert.equal(requests.length,17);
    const retry=requests[16].body.messages.at(-1).content;
    assert.match(retry,/【认知与变动】/);assert.match(retry,/B_HIDDEN_THOUGHT/);
    assert.doesNotMatch(retry,/A_HIDDEN_THOUGHT|A_TO_USER_ONLY/);
    record('actor-summaries',{viewpointCount:3,privateAudience:true,sameMeetingFormat:true,retryUsesSameSource:true});
    await ens.locator('#ens-back').click();
    await page.locator('#exit-save').click();
    await ens.waitFor({state:'detached'});
    assert.equal(await page.locator('#app').count(),1);
    record('back-navigation',{ensembleClosed:true,phoneStillOpen:true});
    assert.deepEqual(errors,[]);record('runtime-errors',{errors});await context.close();
  } finally { await browser.close(); }
})().then(()=>fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors},null,2)))
.catch(error=>{console.error(error);fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors,failure:String(error)},null,2));process.exitCode=1;})
.finally(()=>server.close());
