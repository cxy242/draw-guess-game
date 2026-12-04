const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const chromiumModule=process.env.WANWAN_QA_CHROMIUM_MODULE;
const chromium=chromiumModule?(require(chromiumModule).default||require(chromiumModule)):null;
const {chromium:playwright}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const OUT=process.env.WANWAN_QA_OUTPUT||path.join(ROOT,'.planning','browser-checks-6.9.5');fs.mkdirSync(OUT,{recursive:true});
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.mp4':'video/mp4','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=http.createServer((req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(ROOT,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(ROOT+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(e,b)=>{if(e){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(b);});});
const results=[],errors=[];
function record(phase,data){results.push({phase,...data});console.log(JSON.stringify(results.at(-1)));}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await playwright.launch(chromium?{executablePath:await chromium.executablePath(),args:chromium.args,headless:true}:{headless:true});
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 if(!process.argv.includes('--games')&&!process.argv.includes('--relations')){
 const page=await context.newPage();page.on('pageerror',e=>errors.push({area:'opening',message:e.message}));
 await page.goto(origin+'/index.html');
 const canvas=page.locator('#opening-canvas');
 await page.waitForSelector('#loading.opening-video, #loading.opening-live');
 const start=await page.locator('#loading').evaluate(el=>({
   hiddenControls:!el.querySelector('video').controls,text:el.querySelector('#opening-enter').textContent,
   video:!!el.querySelector('video'), hit:document.elementFromPoint(4,4)?.id
 }));
 assert.deepEqual(start,{hiddenControls:true,text:'',video:true,hit:'opening-enter'});record('opening-start',start);
 await page.mouse.click(12,12);
 await page.waitForFunction(()=>!document.querySelector('#loading'));
 const apps=await page.locator('.app-icon,.dock-item').count();assert.ok(apps>20);record('opening-desktop',{apps});
 await page.setViewportSize({width:320,height:640});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(origin+'/index.html');
 await canvas.waitFor({state:'visible'});
 await page.screenshot({path:OUT+'/opening-finale.png'});
 await page.mouse.click(301,610);
 await page.waitForFunction(()=>!document.querySelector('#loading'));
 record('opening-small-tap',{overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});
 }
 if(!process.argv.includes('--relations')){
 const game=await context.newPage();await game.setViewportSize({width:1100,height:1100});game.on('pageerror',e=>errors.push({area:'game',message:e.message}));
 await game.addInitScript(fs.readFileSync(ROOT+'/verification/minigame-backend-fixture.js','utf8'));
 await game.goto(origin+'/verification/minigame-browser.html');await game.locator('[data-game="candy"]').click();
 const candy=game.frameLocator('.og-frame');await candy.locator('#c').waitFor();await game.waitForFunction(()=>document.querySelector('.og-frame')?.contentWindow?.__cjStats,{timeout:30000});
 let c=await candy.locator('body').evaluate(()=>({ready:!!window.__cjStats,frames:window.__cjStats?.frames,canvas:[document.querySelector('#c').width,document.querySelector('#c').height],error:document.querySelector('.candy-graphics-error')?.textContent||null}));record('candy-3d',c);assert.equal(c.error,null);
 await game.locator('#app').screenshot({path:OUT+'/candy-390.png'});
 for(const size of ['320x640','360x800','390x844','430x932']){await game.locator('#size').selectOption(size);await game.waitForFunction(w=>document.querySelector('.og-frame').contentWindow.innerWidth===w,Number(size.split('x')[0]));await candy.locator('body').evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const dimensions=await candy.locator('body').evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,height:innerHeight,style:document.body.style.cssText}));assert.equal(dimensions.scroll,dimensions.width);record('candy-layout',{size,dimensions});}
 await game.locator('[data-og-act="chat"]').click();await game.waitForFunction(()=>document.querySelector('.og-frame').contentWindow.__cjStats.asleep());const before=await candy.locator('body').evaluate(()=>window.__cjStats.frames);await game.waitForTimeout(200);const after=await candy.locator('body').evaluate(()=>({frames:window.__cjStats.frames,asleep:window.__cjStats.asleep()}));assert.equal(before,after.frames);record('candy-chat-overlay',{before,after});
 await game.locator('[data-og-sheet="chat"] [data-og-sheet-close]').click();await game.waitForFunction(n=>document.querySelector('.og-frame').contentWindow.__cjStats.frames>n,before);
 await game.locator('[data-game="bar"]').click();const bar=game.frameLocator('.og-frame');await bar.locator('body').waitFor();await game.waitForFunction(()=>!!document.querySelector('.og-frame')?.contentWindow?.MamoDice,{timeout:20000});
 const dice=await bar.locator('body').evaluate(async()=>{const stage=document.createElement('div');stage.style.cssText='width:160px;height:160px';document.body.append(stage);const d=await MamoDice.create(stage);await d.roll(6);const result={face:stage.dataset.face,canvas:!!stage.querySelector('canvas'),size:[stage.querySelector('canvas').width,stage.querySelector('canvas').height]};d.dispose();d.dispose();result.disposed=!stage.querySelector('canvas');stage.remove();return result;});assert.equal(dice.face,'6');assert.equal(dice.canvas,true);assert.equal(dice.disposed,true);record('dice-3d',dice);
 await bar.locator('#open-menu').click();await bar.locator('.bar-screen:not([hidden])').getByRole('button',{name:'游戏',exact:true}).click();await bar.getByRole('button',{name:'真心话',exact:true}).click();await bar.getByRole('button',{name:'开局 · 掷骰',exact:true}).click();await bar.locator('.gg-play:not([disabled])').waitFor();await bar.locator('.gg-play').click();await bar.locator('.gg-result').waitFor({timeout:15000});const faces=await bar.locator('.gg-dice-stage').evaluateAll(stages=>stages.map(s=>Number(s.dataset.face)));assert.equal(faces.length,2);assert.ok(faces.every(n=>n>=1&&n<=6));record('dice-gameplay',{faces,result:await bar.locator('.gg-result h2').textContent()});await game.locator('#app').screenshot({path:OUT+'/bar-430.png'});

 const tarot=await context.newPage();await tarot.setViewportSize({width:390,height:844});tarot.setDefaultTimeout(12000);tarot.on('pageerror',e=>errors.push({area:'tarot',message:e.message}));
 await tarot.goto(origin+'/verification/minigame-browser.html');await tarot.locator('#tarot').click();await tarot.evaluate(()=>{const app=document.querySelector('#app');app.style.margin='0';app.style.width='390px';app.style.height='844px';document.querySelector('#tools').style.display='none';});
 await tarot.locator('#tq-input').fill('我的学习计划接下来如何调整？');await tarot.locator('#tq-submit').click();await tarot.locator('.tarot-arc-card').first().waitFor();
 assert.equal(await tarot.locator('[data-card-src]').count(),21);assert.equal(await tarot.locator('.tarot-arc-card img[src]').count(),0);
 for(let n=1;n<=3;n++){const point=await tarot.locator('.tarot-arc-card:not(.tarot-arc-picked)').evaluateAll(nodes=>{for(const node of nodes){const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;const hit=document.elementFromPoint(x,y)?.closest('.tarot-arc-card');if(hit===node)return{x,y};}return null;});assert.ok(point,'an unpicked card must be reachable');await tarot.mouse.click(point.x,point.y);await tarot.waitForFunction(n=>document.querySelector('#tfan-prog')?.textContent.includes('已选 '+n+' / 3'),n);}
 await tarot.locator('#tarc-view').click();await tarot.waitForFunction(()=>[...document.querySelectorAll('.tarot-reveal-card img')].length===3&&[...document.querySelectorAll('.tarot-reveal-card img')].every(i=>i.complete&&i.naturalWidth>0));record('tarot-draw',{deferredBefore:21,revealed:3,overflow:await tarot.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});await tarot.screenshot({path:OUT+'/tarot-390.png'});
 }
 const relations=await context.newPage();await relations.setViewportSize({width:1100,height:1100});relations.setDefaultTimeout(12000);relations.on('pageerror',e=>errors.push({area:'relations',message:e.message}));await relations.goto(origin+'/verification/garden-browser.html');await relations.locator('#init').click();await relations.waitForFunction(()=>document.querySelector('#result').textContent.startsWith('PASS'));await relations.locator('#open').click();await relations.locator('.phone-gate-continue').click();
 const graph=relations.frameLocator('#rel-v4-page iframe');await graph.locator('.home-generate [data-route="people"]').click();await graph.locator('[data-action="generate-relations"]').first().click();await graph.locator('.person-card').filter({hasText:'林夏'}).first().waitFor({timeout:15000});await relations.locator('[data-page="impressions"]').click();await graph.locator('.subjective-section').first().waitFor();record('relation-generation',{sections:await graph.locator('.subjective-section').count(),portraits:await graph.locator('.subjective-portrait').count()});
 await relations.locator('#app').screenshot({path:OUT+'/relationship-impressions.png'});
 for(const route of ['home','people','graph','detail','stories','timeline','memories','secrets','repair','ripple','circles','travel','analysis','ranking','events','manage','settings','boundaries','impressions','plans','edit','event-edit','more']){await relations.locator('[data-page="'+route+'"]').click();await graph.locator('#phone[data-page="'+route+'"]').waitFor({timeout:10000});}
 record('relation-pages',{routes:23});const beforeViews=await relations.evaluate(async()=>JSON.stringify(await RelationshipKnowledge.perspectives('11',{kind:'character',id:2})));await relations.locator('#chat-change').click();await relations.waitForFunction(()=>document.querySelector('#result').textContent.includes('亲密度增加2'));const relationship=await relations.evaluate(async()=>{const lin=(await db.npcCharacters.toArray()).find(x=>x.name==='林夏');const row=(await db.relationships.toArray()).find(x=>x.targetId===lin.id);const opts=await RelationshipContextRouter.prepare(db,[{role:'user',content:'林夏来了。'}],{charId:2});return{affinity:row.affinity,nextContext:opts.system.includes('挚友'),views:JSON.stringify(await RelationshipKnowledge.perspectives('11',{kind:'character',id:2}))};});assert.equal(relationship.affinity,74);assert.equal(relationship.nextContext,true);assert.equal(relationship.views,beforeViews);record('relation-chat-update',{affinity:relationship.affinity,stableImpression:relationship.views===beforeViews});await relations.locator('#switch').click();await relations.locator('#rel-v4-page').waitFor({state:'detached'});record('account-switch',{closed:true});
 record('runtime-errors',{errors});assert.deepEqual(errors,[]);
 await context.close();
 }finally{await browser.close();}
})().then(()=>fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors},null,2))).catch(e=>{console.error(e);fs.writeFileSync(OUT+'/results.json',JSON.stringify({results,errors,failure:String(e)},null,2));process.exitCode=1;}).finally(()=>server.close());
