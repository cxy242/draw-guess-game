/* The original games now share the phone origin for local art and existing backend routes. */
(function(){
  'use strict';
  const kind=document.documentElement.dataset.phoneGame,origin=new URL(document.baseURI).origin;
  const nativeFetch=window.fetch.bind(window),prefix=kind==='bar'?'/bar-api':'/candy-api';
  const isAPI=path=>kind==='bar'?/^\/(?:bar(?:\/|$)|barfile(?:\/|$)|barflight(?:\/|$)|state(?:\/|$)|activities(?:\/|$))/.test(path):/^\/candyjar(?:\/|$)/.test(path);
  const report=(type,extra={})=>{if(parent!==window)parent.postMessage({type,kind,...extra},origin);};
  let paused=false;
  window.PhoneGameRuntime=Object.freeze({get paused(){return paused;}});
  window.fetch=async function(input,options){
    const request=input instanceof Request?input:null,url=new URL(request?request.url:String(input),document.baseURI);
    const mapped=url.origin===origin&&isAPI(url.pathname);if(mapped)url.pathname=prefix+url.pathname;
    try{
      const response=await nativeFetch(request?new Request(url,request):url.href,options);
      if(mapped&&!response.ok)report('phone-game:backend-error',{status:response.status});
      return response;
    }catch(error){if(mapped)report('phone-game:backend-error',{message:'游戏服务暂未连接'});throw error;}
  };
  addEventListener('load',()=>report('phone-game:ready'),{once:true});
  addEventListener('message',event=>{
    if(event.source!==parent||event.origin!==origin)return;
    if(event.data?.type==='phone-game:pause'){paused=true;dispatchEvent(new MessageEvent('message',{data:{type:'candyjar:sleep'}}));}
    if(event.data?.type==='phone-game:resume'){paused=false;dispatchEvent(new MessageEvent('message',{data:{type:'candyjar:wake'}}));}
  });
})();
