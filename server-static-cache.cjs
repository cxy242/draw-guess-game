const fs=require('fs'),zlib=require('zlib');
const cache=new Map();let cacheBytes=0;
function staticPayload(filePath,relative,ext,mime,req){
  const stat=fs.statSync(filePath),etag='"'+stat.size.toString(16)+'-'+Math.trunc(stat.mtimeMs).toString(16)+'"';
  const headers={'Content-Type':mime,'Access-Control-Allow-Origin':'*',ETag:etag,Vary:'Accept-Encoding','Cache-Control':ext==='.html'?'no-cache':/\.(js|css)$/.test(ext)?'public, max-age=0, must-revalidate':ext==='.json'&&!relative.startsWith('games/')?'no-cache':'public, max-age=86400'};
  if(req.headers?.['if-none-match']===etag)return{status:304,headers};
  const gzip=/\bgzip\b/.test(req.headers?.['accept-encoding']||'')&&['.js','.css','.html','.json','.svg'].includes(ext)&&stat.size>1024;
  const key=filePath+':'+etag+':'+gzip;let data=cache.get(key);
  if(!data){data=fs.readFileSync(filePath);if(gzip)data=zlib.gzipSync(data,{level:6});if(data.length<8*1024*1024){while(cacheBytes+data.length>24*1024*1024&&cache.size){const [old,value]=cache.entries().next().value;cacheBytes-=value.length;cache.delete(old);}cache.set(key,data);cacheBytes+=data.length;}}
  if(gzip)headers['Content-Encoding']='gzip';headers['Content-Length']=data.length;
  return{status:200,headers,data};
}
module.exports={staticPayload};
