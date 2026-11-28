const fs=require('fs'),cp=require('child_process');
for(const name of fs.readdirSync('js').filter(x=>x.endsWith('.js'))){const r=cp.spawnSync(process.execPath,['--check','js/'+name],{stdio:'inherit'});if(r.status)process.exit(r.status||1)}
for(const name of fs.readdirSync('verification').filter(x=>/^check-.*\.mjs$/.test(x))){const r=cp.spawnSync(process.execPath,['verification/'+name],{stdio:'inherit'});if(r.status)process.exit(r.status||1)}
console.log('All local project checks passed');
