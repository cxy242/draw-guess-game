/* V15 Canvas host. App readiness and asset readiness are independent. */
(function () {
  'use strict';
  var host=document.getElementById('loading');if(!host)return;
  var enter=document.getElementById('opening-enter'),status=document.getElementById('opening-status');
  var player=null,entering=false,pending=false,started=false,closed=false;
  var version='6.12.0';
  function message(text){status.textContent=text;}
  function stop(){closed=true;player?.destroy();}
  function enterApp(){
    if(entering)return;
    pending=true;
    if(!window._openingAppReady){message('小手机正在准备，请稍候…');return;}
    entering=true;enter.disabled=true;
    message('正在进入小手机…');
    Promise.resolve().then(function(){if(typeof window.startWanWanApp!=='function')throw Error('手机入口尚未就绪');return window.startWanWanApp();}).then(function(){
      stop();host.classList.add('hidden');setTimeout(function(){host.remove();},600);
    }).catch(function(error){
      console.error('[代码开屏] 手机启动失败',error);entering=false;enter.disabled=false;pending=false;
      message('启动未完成，请重新加载小手机');enter.textContent='重新加载';enter.onclick=function(){window.location.reload();};
    });
  }
  window._enterApp=enterApp;
  enter.addEventListener('click',enterApp);
  window.addEventListener('wanwan:opening-ready',function(){if(pending)enterApp();});
  window.addEventListener('pagehide',stop,{once:true});
  host.addEventListener('yueyue:opening:start',function(){host.classList.remove('opening-finished');enter.textContent='跳过并进入';});
  host.addEventListener('yueyue:opening:complete',function(event){
    host.classList.add('opening-finished');enter.textContent='轻触进入';message('');
    if(event.detail.reason==='skip')enterApp();
  });
  host.addEventListener('yueyue:opening:error',function(event){
    if(event.detail.stage==='audio'){message('声音暂时无法开启，画面继续播放，可再点声音重试');return;}
    host.classList.add('opening-failed');message('开屏素材未能载入，可直接进入小手机');
  });
  function load(path){return new Promise(function(resolve,reject){
    var script=document.createElement('script');script.src=path+'?v='+version;script.onload=resolve;script.onerror=function(){reject(Error('开屏源码载入失败'));};document.head.appendChild(script);
  });}
  // The entry button works even if a script or image request never finishes.
  Promise.resolve().then(function(){return load('assets/opening/v15/assets.js');})
    .then(function(){return load('assets/opening/v15/scene.js');})
    .then(function(){return load('assets/opening/v15/player.js');})
    .then(function(){
      if(closed||entering)return;
      player=window.YueyueOpening.mount({container:host});
      window.YueyueOpeningHost={get player(){return player;},enter:enterApp};
      return player.ready.then(function(ready){if(!ready||closed||entering||started||player.completed)return;started=true;message('');return player.play({sound:false});});
    }).catch(function(error){console.warn('[代码开屏]',error);host.classList.add('opening-failed');message('开屏加载失败，可直接进入小手机');});
})();
