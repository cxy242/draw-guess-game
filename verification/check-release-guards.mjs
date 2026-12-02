import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const v=JSON.parse(fs.readFileSync('version.json')).version;assert.match(v,/^\d+\.\d+\.\d+$/);
for(const file of ['js/about.js','about.js'])assert.equal(fs.readFileSync(file,'utf8').match(/APP_VERSION = '([^']+)'/)[1],v,file);
assert.equal(JSON.parse(fs.readFileSync('package.json')).version,v);
for(const file of ['index.html','relmap-v4-full/index.html','games/bar/index.html','games/candy/index.html','js/relmap-v4-entry.js','js/orig-games.js','games/game-runtime.js','js/opening-code.js','assets/opening/v15/assets.js','assets/opening/v15/player.js']){
 const source=fs.readFileSync(file,'utf8');for(const match of source.matchAll(/[?&]v=([\w.\-]+)/g))assert.equal(match[1],v,file);
}
const sms=fs.readFileSync('js/imessage.js','utf8');let enabled=null,identities=0,api=0;
const ctx=vm.createContext({localStorage:{getItem:()=>enabled},ANON_SMS_ENABLED_KEY:'anonSmsEnabled',WanWanIdentity:{currentUser:async()=>{identities++;throw Error('identity reached')}},document:{hidden:false},console:{warn(){},error(){}},callAI:()=>{api++;},_smsTaskStates:new Map()});
const a=sms.indexOf('async function sendAnonymousCharSMS('),b=sms.indexOf('// =====',a+50);vm.runInContext(sms.slice(a,b),ctx);
const start=sms.indexOf('async function checkAnonymousSmsDue()'),end=sms.indexOf('_smsCheckTimer=setInterval',start);vm.runInContext(sms.slice(start,end),ctx);
for(const off of [null,undefined,'false','0','',true,false]){enabled=off;const out=await ctx.sendAnonymousCharSMS({id:11});assert.equal(out.skipped,true);await ctx.checkAnonymousSmsDue();}
assert.equal(identities,0);assert.equal(api,0);enabled='true';await ctx.sendAnonymousCharSMS({id:11});assert.equal(identities,1,'only explicitly saved true reaches delivery');
assert.match(sms,/var enabled = localStorage.getItem\(ANON_SMS_ENABLED_KEY\) === 'true'/);assert.match(sms,/!_smsSessionTriggered && localStorage.getItem\(ANON_SMS_ENABLED_KEY\) === 'true'/);
for (const name of fs.readdirSync('.github/workflows')) {
 const source=fs.readFileSync('.github/workflows/'+name,'utf8');
 assert.doesNotMatch(source,/\bcurl\b|git\s+log[^\n]*\s-p\b|secrets\s*[.\[]|fetch-depth:\s*0|contents:\s*['"]?write/i,name);
 assert.match(source,/contents:\s*read\b/,name);
 assert.match(source,/persist-credentials:\s*false\b/,name);
}
const settings=fs.readFileSync('js/settings.js','utf8');
assert.match(settings,/RelationshipContextRouter\.prepare\(window\.db, messages, opts\)/);
for (const name of ['callAI','callGameAI']) {
 const start=settings.indexOf('window.'+name+' = async function');
 assert.ok(start>=0,name);
 const source=settings.slice(start,settings.indexOf('\n}',start));
 assert.match(source,/RelationshipV4Bridge\.enrichOptions\(window\.db, opts\)/,name);
 assert.match(source,/fetchAI\(/,name);
}
for (const name of ['about.js','js/about.js']) {
 assert.match(fs.readFileSync(name,'utf8'),/fetch\([^\n]*\/version\.json[^\n]*no-store/,name);
}
console.log('PASS 语义版本同步、生产资源缓存版本、匿名短信默认关/显式开启、工作流无外传');

const about=fs.readFileSync('js/about.js','utf8'),fn=about.slice(about.indexOf('function isNewerAppVersion'),about.indexOf('function isNewerAppVersion')+about.slice(about.indexOf('function isNewerAppVersion')).indexOf('\n}')+2);const ac=vm.createContext({});vm.runInContext(fn,ac);assert.equal(ac.isNewerAppVersion('6.9.10','6.9.4'),true);assert.equal(ac.isNewerAppVersion('6.9.3','6.9.4'),false);assert.equal(ac.isNewerAppVersion('6.9.4','6.9.4'),false);assert.equal(ac.isNewerAppVersion('20261127-r5','6.9.4'),false);
