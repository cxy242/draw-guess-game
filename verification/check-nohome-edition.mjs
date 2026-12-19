import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
assert.equal(fs.existsSync('home3d'),false);
const html=fs.readFileSync('index.html','utf8');assert.doesNotMatch(html,/home3d\//i);assert.match(html,/opening-code/);
assert.doesNotMatch(fs.readFileSync('js/home.js','utf8'),/id: 'home3d'/);
assert.doesNotMatch(fs.readFileSync('js/settings.js','utf8'),/Home3DPhoneApp/);
// Execute the real DB declarations without opening IndexedDB: v23 must survive
// uninstalling the optional app, along with all pre-existing phone stores.
const stores={},versions=[];const fake={version:n=>{versions.push(n);return{stores:s=>{Object.assign(stores,s);return{upgrade(){}}}}}};
const window={addEventListener(){}};const context=vm.createContext({window,console,Dexie:class{constructor(){context.db=fake;return fake}},document:{addEventListener(){}}});
vm.runInContext(fs.readFileSync('js/db.js','utf8'),context);
assert.deepEqual(versions.slice(-2),[23,24]);
assert.equal(Math.max(...versions),24);
for(const name of ['characters','chats','messages','memories','offlineChats','relationships','gifts','home3dItems','xingeLetters','xingeDiaries','xingeSettings'])assert.ok(stores[name],name);
console.log('PASS 无小家启动资源/入口/AI接入；保留 v23 兼容结构并追加 v24 信格表');
