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
const server=http.createServer((req,res)=>{
  if (req.method==='POST' && req.url.includes('/chat/completions')) {
    let raw=''; req.on('data',chunk=>raw+=chunk);
    req.on('end',()=>{
      const body=JSON.parse(raw);
      const system=body.messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
      const summary=body.messages.some(m=>m.content.includes('你是一个线下见面记忆整理器'));
      requests.push({body,system,summary});
      let reply;
      if (summary) {
        const prompt=body.messages.at(-1).content;
        const charId=Number(/目标角色：.*?（ID (\d+)）/.exec(prompt)?.[1]);
        reply={memories:[{charId,title:'见面',
          content:'2026年12月2日上午8点\n【当前状态】当面交谈。\n【认知与变动】双方交流。\n【物品与伏笔】一封信。\n【剧情总结】两人核对线索。\n【做的事情】到场交谈。',
          keywords:['信'],importance:5}],pendingItems:[]};
      } else {
        const roster=JSON.parse(system.match(/在场角色 (\[.*?\])，用户身份/u)[1]);
        const first=JSON.parse(system.match(/本轮首位 ([^。]+)。/u)[1]);
        const actors=roster.map(p=>p.id);
        const other=actors.find(id=>id!==first);
        const plans=Object.fromEntries([...system.matchAll(/"due":(\{[^}]+\})/g)].map(m=>{
          const plan=JSON.parse(m[1]);
          return [actors.find(id=>id!==plan.targetId),plan];
        }));
        const toUser={...speech('记得这件事，我听着。'),toUser:true};
        const userText=JSON.parse(system.split('【用户本轮发言或剧情要求】')[1].split('\n')[0]);
        const whispers=actors.length === 1;
        const pending=system.includes('上一轮待答');
        const groupQuestion=userText==='大家怎么看？';
        const low=userText==='故意过短。';
        const starts=groupQuestion ? actors.sort((a,b)=>Number(b===first)-Number(a===first))
          .map(speakerId=>({speakerId,lines:[toUser]})) : [];
        const exchanges=whispers ? [{speakerId:first,lines:[speech('WHISPER_PRIVATE：这件事只告诉你。')]}] : [
          {speakerId:first,targetId:other,...(pending ? {replyTo:'previous'} : {}),
            lines:[...(!groupQuestion ? [toUser] : []),speech('昨晚你说一直在礼堂，为什么我在门口看到你？'),thought('SECRET_OF_'+first)]},
          {speakerId:other,targetId:first,replyTo:starts.length,lines:[speech('那封信的封口谁碰过？先对一对。'),thought('SECRET_OF_'+other)]},
          {speakerId:first,targetId:other,replyTo:starts.length+1,lines:[action('把那封信翻到背面。'),speech('看这里的日期。')]}
        ];
        const turns=[...starts,...exchanges];
        const planOutcomes=Object.entries(plans).map(([id,plan])=>{
          const turn=turns.find(t=>t.speakerId===Number(id)&&t.targetId===plan.targetId);
          const evidence=turn?.lines.find(l=>l.kind==='speech'&&!l.toUser)?.text;
          return {actorId:Number(id),id:plan.id,status:'attempted',evidence};
        });
        const count=turns.flatMap(t=>t.lines).reduce((n,l)=>n+Array.from(l.text.replace(/\s/g,'')).length,0);
        const min=Number(system.match(/必须为 (\d+)–/u)[1]);
        if (!low) turns.at(-1).lines.push(action('文'.repeat(Math.max(1,min-count))));
        reply={turns,planOutcomes,briefs:roster.map(actor=>({actorId:actor.id,focus:'那封信',stance:'仍在观察',next:'核对日期',evidence:[],
          people:[{targetId:null,feeling:'愿意告诉这位用户'}]}))};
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
        {id:2,type:'char',ownerUid:'11',name:'阿月',speakingStyle:'A_OWN_VOICE',avatar:'/a.png',description:'A_ONLY_BACKGROUND'},
        {id:7,type:'char',ownerUid:'11',name:'小北',speakingStyle:'B_OWN_VOICE',avatar:'/b.png',description:'B_ONLY_BACKGROUND'},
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
    const submit=async(text,count=1,accepted=true)=>{
      const requestStart=requests.length;
      const savedStart=await page.locator('#ens-log .is-char').count();
      if (text) await page.locator('#ens-input').fill(text);
      await page.locator(text?'#ens-send':'#ens-ai-gen').click();
      await page.waitForFunction(()=>!_state.sending);
      assert.equal(requests.length,requestStart+count);
      assert.equal(await page.locator('#ens-log .is-char').count(),savedStart+Number(accepted));
      return requests.at(-1);
    };
    const lastRow=()=>page.evaluate(async()=> (await queryMsgRows()).at(-1));
    const whisper=await submit('我悄悄对阿月说：USER_ONLY_NEW_MESSAGE，等明早再说。');
    assert.match(whisper.system,/USER_ONLY_NEW_MESSAGE/);
    assert.doesNotMatch(whisper.system,/B_ONLY_BACKGROUND|B_OWN_VIEW/);
    assert.deepEqual((await lastRow()).sceneTurns[0].lines[0].privateTo,[]);
    await ens.locator('#ens-back').click();
    for (const id of ['exit-save','exit-delete','exit-temp']) assert.equal(await page.locator('#'+id).count(),1);
    await page.locator('#exit-temp').click();
    await ens.waitFor({state:'detached'});
    const openSame=async()=>{
      await page.evaluate(()=>showEnsemblePage());
      await identity('本人').click();
      for (const name of ['阿月','小北','阿南']) await role(name).click();
      await ens.locator('#ens-confirm').click();
    };
    await openSame();
    await ens.locator('#ens-input').waitFor();
    assert.match((await lastRow()).content,/WHISPER_PRIVATE/);
    const beforeMorning=requests.length;
    await page.evaluate(()=>{window.qaStoryClock=Date.parse('2026-12-02T08:00:00+08:00');});
    const morning=await submit('现在是早上。');
    assert.equal(requests.length,beforeMorning+1);
    assert.match(morning.system,/【仅限角色 2 使用】/);
    assert.match(morning.system,/【仅限角色 7 使用】/);
    assert.match(morning.system,/【同一场见面】\{"location":"教室","timeOfDay":"早上"\}/);
    assert.match(morning.system,/A_OWN_VIEW/);
    assert.match(morning.system,/B_OWN_VIEW/);
    const morningRow=await lastRow();
    assert.deepEqual(morningRow.sceneTurns.map(t=>t.speakerId),[2,7,2]);
    assert.equal(morningRow.storyPlanUpdates.length,2);
    assert.equal(morningRow.sceneBriefs.length,2);
    assert.deepEqual(await page.locator('#ens-log .is-char').last().locator('.ens-char-name').allTextContents(),['阿月','小北','阿月']);
    await submit('大家怎么看？');
    const collective=await lastRow();
    assert.equal(new Set(collective.sceneTurns.slice(0,3).map(t=>t.speakerId)).size,3);
    assert.ok(collective.sceneTurns.slice(0,3).every(t=>t.lines[0].toUser));
    await submit('故意过短。',1,false);
    await ens.locator('#ens-settings-btn').click();
    await page.locator('#ens-min-words').fill('300');
    await page.locator('#ens-max-words').fill('400');
    await page.locator('#ens-settings-save').click();
    await page.evaluate(()=>_state.historyReady);
    await submit('我们谈谈。');
    assert.equal(await page.evaluate(async()=>EnsembleScene.wordCount((await queryMsgRows()).at(-1).sceneTurns)),300);
    record('one-request-round',{alternating:[2,7,2],roleBriefs:2,privateWhisper:true,collectiveAnswer:true,wordLimit:true,automaticRetries:0});
    await ens.locator('#ens-back').click();
    const beforeSummary=requests.length;
    await page.locator('#exit-save').click();
    await ens.waitFor({state:'detached'});
    const summaryRequests=requests.slice(beforeSummary);
    assert.equal(summaryRequests.length,3);
    assert.ok(summaryRequests.every(r=>r.summary));
    const runs=await page.evaluate(()=>db.memoryRuns.toArray());
    assert.equal(runs.filter(r=>r.sourceType==='ensemble'&&r.status==='success').length,3);
    for (const run of runs) {
      if (run.charId!==2) assert.doesNotMatch(run.originalText,/USER_ONLY_NEW_MESSAGE|WHISPER_PRIVATE/);
      assert.match(run.originalText,new RegExp('SECRET_OF_'+run.charId));
      for (const id of [2,7,9].filter(id=>id!==run.charId)) assert.doesNotMatch(run.originalText,new RegExp('SECRET_OF_'+id));
    }
    record('summarize-and-exit',{threeViewpoints:true,archived:true,privateContentScoped:true});
    await openSame();
    await ens.locator('[data-mode="meet"]').click();
    await submit('这次准备丢弃。');
    const beforeDelete=requests.length;
    page.once('dialog',dialog=>dialog.accept());
    await ens.locator('#ens-back').click();
    await page.locator('#exit-delete').click();
    await ens.waitFor({state:'detached'});
    assert.equal(requests.length,beforeDelete);
    const afterDelete=await page.evaluate(()=>db.offlineChats.toArray());
    assert.ok(afterDelete.length>0 && afterDelete.filter(r=>r.mode==='ensemble' && String(r.ownerUid)==='11').every(r=>r.ended));
    assert.ok(afterDelete.every(r=>!r.content.includes('这次准备丢弃')));
    await openSame();
    await ens.locator('[data-mode="meet"]').click();
    await ens.locator('#ens-settings-btn').click();
    const archive=ens.locator('.ens-history-clickable').first();
    await archive.waitFor();
    const bounds=await archive.boundingBox();
    await page.mouse.move(bounds.x+20,bounds.y+10);
    await page.mouse.down();
    await page.locator('.ens-history-overlay').getByText('管理见面记录',{exact:false}).waitFor();
    await page.mouse.up();
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('.ens-history-delete').click();
    await page.locator('.ens-history-overlay').waitFor({state:'detached'});
    const remaining=await page.evaluate(async()=>({
      rows:await db.offlineChats.toArray(),runs:await db.memoryRuns.toArray(),memories:await db.memories.toArray()
    }));
    assert.equal(remaining.rows.length,2);
    assert.ok(remaining.rows.some(r=>r.sessionId==='old'));
    assert.ok(remaining.rows.some(r=>String(r.ownerUid)==='22'));
    assert.equal(remaining.runs.filter(r=>r.sourceType==='ensemble').length,0);
    assert.equal(remaining.memories.filter(m=>m.sourceType==='ensemble').length,0);
    assert.equal(requests.length,beforeDelete);
    record('discard-and-history-delete',{discardNoAPI:true,longPress:true,linkedMemoriesRemoved:true,otherEncounterPreserved:true});
    assert.deepEqual(errors,[]);
    await context.close();
  } finally { await browser.close(); }
})().then(()=>fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors},null,2)))
.catch(error=>{console.error(error);fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors,failure:String(error)},null,2));process.exitCode=1;})
.finally(()=>server.close());
