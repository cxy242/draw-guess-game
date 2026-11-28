import fs from 'node:fs';import cp from 'node:child_process';import vm from 'node:vm';
for(const p of ['core.js','bridge.js','phone-adapter.js','app.js']){const r=cp.spawnSync(process.execPath,['--check','relmap-v4-full/'+p],{stdio:'inherit'});if(r.status)process.exit(r.status);}
const r=cp.spawnSync(process.execPath,['--test','verification/garden-tests/core.test.cjs','verification/garden-tests/bridge.test.cjs','verification/garden-tests/host.test.cjs','verification/garden-tests/world.test.cjs','verification/garden-tests/generation-runtime.test.cjs'],{stdio:'inherit'});if(r.status)process.exit(r.status);
const app=fs.readFileSync('relmap-v4-full/app.js','utf8');const routes=Object.keys(vm.runInNewContext('('+app.match(/const routes=(\{[^\n]+\});/)[1]+')'));
if(routes.length!==23)throw Error('23 route contract changed');
for(const route of routes)if(!fs.existsSync('relmap-v4-full/assets/'+route+'-v2.webp'))throw Error('Missing scene: '+route);
console.log('PASS 关系花园 23 页资源、原有核心规则及最新小手机数据桥回归');
