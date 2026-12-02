const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=process.env.WANWAN_QA_OUTPUT||path.join(ROOT,'.planning','memory-flow');fs.mkdirSync(OUT,{recursive:true});const requests=[],errors=[],results=[];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const server=http.createServer((req,res)=>{if(req.method==='POST'&&req.url.includes('/chat/completions')){let text='';req.on('data',c=>text+=c);req.on('end',()=>{requests.push(JSON.parse(text));res.writeHead(200,{'Content-Type':'application/json'});const turn={speakerId:7,targetId:2,lines:[{kind:'action',text:'小北保持着距离，攥紧了信。'},{kind:'speech',text:'阿月，你先解释清楚。'}]};
 const premise={situation:'两人在门口碰面，旧信仍未交出。',stances:[{from:2,to:7,stance:'不信任',goal:'守住那封信',basis:'曾经争执'},{from:7,to:2,stance:'防备',goal:'追问解释',basis:'尚未和解'}]};
 const response={speakerId:2,targetId:7,lines:[{kind:'speech',text:'你先把信交出来。'}]};
 const output=[
   {premise,turns:[turn],handoff:0},
   {turns:[{...response,replyTo:'previous'},{...turn,replyTo:0},{speakerId:2,lines:[{kind:'action',text:'阿月把信收回口袋。'}]}]},
   {premise,turns:[turn,{...response,replyTo:0}]},
   {turns:[{speakerId:7,lines:[{kind:'speech',text:'我只想跟你聊聊天。'}]}],
    relationshipUpdates:[{from:{kind:'character',id:7},to:{kind:'character',id:2},delta:5,reason:'不应保存',evidence:'我只想跟你聊聊天。',addLabels:['好友']}]}

 ][requests.length-1];
 res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(output)}}]}));});return;}const file=path.resolve(ROOT,'.'+(new URL(req.url,'http://local').pathname==='/'?'/index.html':decodeURIComponent(new URL(req.url,'http://local').pathname)));if(!file.startsWith(ROOT+'/'))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(b);});});
const record=(phase,data={})=>{results.push({phase,...data});console.log(JSON.stringify(results.at(-1)));};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;const cm=process.env.WANWAN_QA_CHROMIUM_MODULE;const runtime=cm?(require(cm).default||require(cm)):null;const browser=await chromium.launch(runtime?{executablePath:await runtime.executablePath(),headless:true,args:runtime.args}:{headless:true});try{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/index.html');await page.locator('#opening-enter').click();await page.waitForFunction(()=>!document.querySelector('#loading')&&window.MemoryChronology&&window.WanWanMemory);
 await page.evaluate(async origin=>{const now=TimeWorld.getNow(),earlier=now-4*864e5;await db.characters.bulkPut([{id:11,type:'user',name:'本人'},{id:2,type:'char',ownerUid:'11',name:'阿月',avatar:'/favicon-a.ico',description:'人物背景。'.repeat(180)+'鲜明特征尾部：对小北保持戒备，习惯先确认再表态。'},{id:7,type:'char',ownerUid:'11',name:'小北',avatar:'/favicon-b.ico',description:'谨慎而不轻易坦白。'},{id:9,type:'char',ownerUid:'11',name:'阿南',description:'爱看书。'},{id:22,type:'user',name:'其他账号'},{id:23,type:'char',ownerUid:'22',name:'SECRET_OTHER_ROLE'}]);
 await db.config.bulkPut([{key:'apiBaseUrl',value:origin+'/qa-ai'},{key:'apiKey',value:'fixture-not-real-key'},{key:'apiModel',value:'fixture'},{key:'relmap:views:11:'+RelationshipCore.personKey({kind:'character',id:2}),value:{entries:[{to:{kind:'character',id:7},portrait:'A眼中的B：我反感小北的挑衅，不愿坦诚相待。',knownFacts:[],unknowns:['他的私下想法'],sections:[{title:'我反感、警惕或不信任的地方',content:'仍然戒备，没有和解。'}]}]}},{key:'relmap:views:11:'+RelationshipCore.personKey({kind:'character',id:7}),value:{entries:[{to:{kind:'character',id:2},portrait:'B眼中的A：她不信任我，我也保持防备。',knownFacts:[],unknowns:[],sections:[]}]}}]);window._apiConfigCache=null;
 await db.memories.add({ownerUid:'11',charId:2,title:'之前的争执',content:'OLD_CRITICAL_RIFT：阿月明确表达了对小北的不信任。',importance:1,decayPercent:12,createdAt:earlier,status:'active',sourceAt:earlier,sourceStartTime:earlier,sourceEndTime:earlier});
 await db.memories.bulkAdd(Array.from({length:20},(_,i)=>({ownerUid:'11',charId:2,title:'用户的信'+i,content:'用户分享了今天收到的信。',importance:10,decayPercent:100,createdAt:now,status:'active',sourceAt:now})));
 const chatId=await db.chats.add({ownerUid:11,charId:7});
 await db.messages.add({chatId,role:'assistant',content:'PEER_PRIVATE_CHAT：我不会原谅阿月上次擅自扣下那封信。',createdAt:earlier});
 await db.offlineChats.bulkAdd([{ownerUid:'11',charId:2,mode:'offline',role:'assistant',content:'旧线下未完成剧情：信还没有交出去。',createdAt:earlier+100,ended:true},{ownerUid:'11',charId:2,mode:'ensemble',sessionId:'old',presentCharIds:[2,7],role:'assistant',content:'阿月\n（言）我还没有原谅你。\n小北\n（心）B_PRIVATE_HEART\n（言）那封信还没有给我。',createdAt:earlier+200,ended:true},{ownerUid:'22',charId:2,mode:'offline',role:'assistant',content:'SECRET_OTHER_ACCOUNT',createdAt:earlier+300}]);window._wechatUid='11';document.dispatchEvent(new Event('wanwan-wechat-identity-changed'));await showEnsemblePage();const page=document.getElementById('ens-page');enterMeet(page,'11',[{char:await db.characters.get(2)},{char:await db.characters.get(7)}],'qa-memory-session');await _state.historyReady;},origin);
 await page.locator('#ens-input').fill('小北，接着上一次那封信聊。');await page.locator('#ens-send').click();await page.waitForFunction(()=>!_state.sending);assert.equal(requests.length,1);const system=requests[0].messages.filter(m=>m.role==='system');assert.equal(system.length,1);const prompt=system[0].content;
 for(const text of ['A眼中的B','B眼中的A','鲜明特征尾部','旧线下未完成剧情','<story-clock>','发生日期尚未逐事件核实'])assert.ok(prompt.includes(text),text);assert.ok(!prompt.includes('SECRET_OTHER_ACCOUNT'));assert.ok(!prompt.includes('SECRET_OTHER_ROLE'));
 const actorABlock=prompt.slice(prompt.indexOf('阿月的记忆（'),prompt.indexOf('小北的记忆（'));assert.ok(actorABlock.includes('OLD_CRITICAL_RIFT'));assert.ok(!actorABlock.includes('B_PRIVATE_HEART'));assert.ok(!actorABlock.includes('PEER_PRIVATE_CHAT'));assert.ok(prompt.includes('PEER_PRIVATE_CHAT'));assert.match(prompt,/先写 premise/);assert.ok(prompt.includes('B_PRIVATE_HEART'));record('group-request',{requests:1,oneSystem:true,directedFeelings:true,fullPersonaTail:true,unfinishedStory:true,clock:true,privateHeartSeparated:true});
 const log=page.locator('#ens-log');const initial=log.locator('.is-char');
 assert.equal(await initial.locator('.ens-char-name').allTextContents().then(x=>x.join(',')),'小北');
 assert.equal(await initial.locator('.ens-char-avatar img').getAttribute('src'),'/favicon-b.ico');
 assert.equal(await initial.locator('.miss-entry-head').count(),0);
 const persisted=await page.evaluate(async()=> (await queryMsgRows()).find(r=>r.role==='assistant'));
 assert.equal(persisted.scenePremise.stances.length,2);assert.equal(persisted.sceneTurns[0].speakerId,7);assert.equal(persisted.sceneHandoff,0);
 await page.evaluate(async()=>{await Promise.all(_state.pendingWrites);document.getElementById('ens-page').remove();await showEnsemblePage();enterMeet(document.getElementById('ens-page'),'11',[{char:await db.characters.get(2)},{char:await db.characters.get(7)}],'qa-memory-session');await _state.historyReady;});assert.ok((await page.locator('#ens-log').textContent()).includes('保持着距离'));await page.waitForFunction(()=>Math.abs(document.getElementById('ens-page').getBoundingClientRect().top)<1);await page.screenshot({path:OUT+'/ensemble-continued.png'});assert.deepEqual(await log.locator('.is-char .ens-char-name').allTextContents(),['小北']);
 await page.locator('#ens-ai-gen').click();await page.waitForFunction(()=>!_state.sending);
 assert.equal(requests.length,2);assert.match(requests[1].messages[0].content,/两人在门口碰面/);
 assert.doesNotMatch(requests[1].messages[0].content,/先写 premise/);
 assert.match(requests[1].messages[0].content,/"from":7,"to":2,"cue":/);
 assert.match(requests[1].messages[0].content,/阿月，你先解释清楚/);
 const continued=await page.evaluate(async()=> (await queryMsgRows()).findLast(r=>r.role==='assistant'));
 assert.equal(continued.sceneTurns[0].replyTo,'previous');
 assert.deepEqual(await log.locator('.is-char').last().locator('.ens-char-name').allTextContents(),['阿月','小北','阿月']);
 record('reopen-same-group',{historyRestored:true,premiseReused:true,avatarById:true,alternatingSpeakers:true});
 await page.evaluate(async()=>{await clearChatHistory();renderChat(document.getElementById('ens-page'));await _state.historyReady;});
 await page.locator('#ens-ai-gen').click();await page.waitForFunction(()=>!_state.sending);
 assert.equal(requests.length,3);const newScene=requests[2].messages[0].content;
 assert.match(newScene,/先写 premise/);assert.match(newScene,/阿月把信收回口袋/);
 assert.equal(await log.locator('.is-char').count(),1);record('fresh-scene',{keepsArchivedScenesAsEvidence:true,newPremise:true});
 assert.doesNotMatch(newScene,/上一轮待回应的可见动作或台词/);
 await page.locator('#ens-ai-gen').click();await page.waitForFunction(()=>!_state.sending);
 assert.equal(requests.length,4);assert.equal(await log.locator('.is-char').count(),1);
 assert.equal(await page.evaluate(async()=> (await queryMsgRows()).filter(r=>r.role==='assistant').length),1);
 assert.equal(await page.evaluate(async()=> (await db.config.get('relmap:pending:11'))?.value?.length||0),0);
 record('role-to-role-guard',{handoffSurvivesReopen:true,invalidOutputNotStored:true,noAutomaticRetry:true});

 await page.evaluate(async()=>{document.getElementById('ens-page').remove();await showRelationshipPage();});if(await page.locator('.phone-gate-continue').count())await page.locator('.phone-gate-continue').click();const frame=page.frameLocator('#rel-v4-page iframe');await frame.locator('[data-route="graph"]').first().click();await frame.locator('#graph-stage .node').first().waitFor();assert.equal(await frame.locator('#graph-stage .node').count(),4);record('complete-roster',{nodes:4,includesUnknownCharacters:true});
 assert.deepEqual(errors,[]);record('runtime-errors',{errors});await context.close();
 }finally{await browser.close();}})().then(()=>fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors},null,2))).catch(e=>{console.error(e);fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors,failure:String(e)},null,2));process.exitCode=1;}).finally(()=>server.close());
