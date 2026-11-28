// Fixed local game services. No user-supplied upstream URL or asset re-fetching.
const http=require('http');
function proxyGame(req,res){
  const match=/^\/(bar-api|candy-api)(\/[^#]*)$/.exec(req.url||'');if(!match)return false;
  if(!['GET','POST','HEAD'].includes(req.method)){res.writeHead(405);res.end();return true;}
  const upstream=http.request({hostname:'127.0.0.1',port:match[1]==='bar-api'?8766:8765,path:match[2],method:req.method,headers:{...(req.headers['content-type']?{'Content-Type':req.headers['content-type']}:{}),...(req.headers['content-length']?{'Content-Length':req.headers['content-length']}:{}),'Accept':'application/json'},timeout:240000},remote=>{
    if(res.writableEnded){remote.destroy();return;}
    res.writeHead(remote.statusCode,{'Content-Type':remote.headers['content-type']||'application/json; charset=utf-8','Cache-Control':'no-store'});
    remote.on('error',()=>res.destroy());remote.pipe(res);
  });
  function fail(status){if(res.writableEnded||res.destroyed)return;if(res.headersSent){res.destroy();return;}res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({ok:false,error:'游戏服务暂未连接，请稍后重试'}));}
  upstream.on('error',()=>fail(502));upstream.on('timeout',()=>{fail(504);upstream.destroy();});
  let size=0;req.on('data',chunk=>{size+=chunk.length;if(size>2*1024*1024){fail(413);upstream.destroy();}});req.on('aborted',()=>upstream.destroy());req.pipe(upstream);return true;
}
module.exports={proxyGame};
