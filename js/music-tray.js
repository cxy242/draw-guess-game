(function () {
  'use strict';
  let frame, media, observer;
  let actions = {};
  const pull = document.createElement('button');
  pull.type='button';pull.className='music-pull';pull.hidden=true;pull.textContent='♫ 音乐';pull.setAttribute('aria-label','下拉音乐控制');
  const tray=document.createElement('div');
  tray.className='music-tray';tray.hidden=true;
  tray.innerHTML='<section class="music-panel" role="dialog" aria-label="音乐控制"><div class="music-panel-top"><span>正在聆听</span><button type="button" data-close aria-label="收起音乐控制">×</button></div><button type="button" class="music-track" aria-label="进入网易云音乐"><span class="music-track-art">♫</span><span><strong>网易云音乐</strong><small>继续你的音乐</small></span><span>›</span></button><input type="range" min="0" max="1000" value="0" aria-label="播放进度"><div class="music-time"><span data-elapsed>0:00</span><span data-duration>0:00</span></div><div class="music-controls"><button type="button" data-command="previoustrack" aria-label="上一首">│◀</button><button type="button" data-command="play" aria-label="播放">▶</button><button type="button" data-command="nexttrack" aria-label="下一首">▶│</button></div><p class="music-panel-message" role="status"></p></section>';
  document.body.append(pull,tray);
  const closeTray=()=>{tray.hidden=true;pull.setAttribute('aria-expanded','false');};
  function openTray(){tray.hidden=false;pull.setAttribute('aria-expanded','true');sync();}
  pull.onclick=openTray;
  let start;
  pull.addEventListener('pointerdown',e=>{start=e.clientY;pull.setPointerCapture?.(e.pointerId);});
  pull.addEventListener('pointerup',e=>{if(start!=null&&e.clientY-start>18)openTray();start=null;});
  // Swiping from the top edge is also available while another phone app is open.
  let edgeStart;
  document.addEventListener('touchstart',e=>{const t=e.touches[0];edgeStart=!pull.hidden&&t.clientY<72?{x:t.clientX,y:t.clientY}:null;},{passive:true});
  document.addEventListener('touchend',e=>{const t=e.changedTouches[0];if(edgeStart&&t.clientY-edgeStart.y>55&&Math.abs(t.clientX-edgeStart.x)<90)openTray();edgeStart=null;},{passive:true});
  tray.querySelector('[data-close]').onclick=closeTray;
  tray.onclick=e=>{if(e.target===tray)closeTray();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTray();});
  tray.querySelector('.music-track').onclick=()=>{closeTray();window.showMusicPage?.();};
  const clock=v=>Number.isFinite(v)?Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0'):'0:00';
  function frameDoc(){try{return frame?.contentDocument;}catch(_){return null;}}
  function trackButton(action){
    const pattern=action==='nexttrack'?/下一首|next(?:track|[-_ ]song)?/i:/上一首|previous|prev(?:track|[-_ ]song)?/i;
    return [...(frameDoc()?.querySelectorAll('button,[role=button]') || [])].find(b=>!b.disabled&&pattern.test([b.getAttribute('aria-label'),b.title,b.dataset.action,b.id,b.className,b.textContent].join(' ')));
  }
  function sync(){
    const doc=frameDoc();
    const candidate=doc?.querySelector('audio:not([data-wanwan-ignore]),video:not([data-wanwan-ignore])');
    if(candidate!==media)media=candidate;
    let metadata;
    try{metadata=frame?.contentWindow.navigator.mediaSession?.metadata;}catch(_){}
    const title=metadata?.title || doc?.querySelector('[data-song-name],.song-name,.song-title,.player-title')?.textContent?.trim();
    const artist=metadata?.artist || doc?.querySelector('[data-song-artist],.song-artist,.player-artist')?.textContent?.trim();
    tray.querySelector('strong').textContent=title || '网易云音乐';
    tray.querySelector('small').textContent=artist || (media?'音乐正在陪伴你':'打开音乐后选择歌曲');
    const cover=metadata?.artwork?.[0]?.src;
    const art=tray.querySelector('.music-track-art');
    if(cover&&/^https?:/i.test(new URL(cover,location.href).href)){
      if(art.dataset.src!==cover){art.textContent='';const img=document.createElement('img');img.src=cover;img.alt='';img.style.cssText='width:100%;height:100%;border-radius:inherit;object-fit:cover';art.appendChild(img);art.dataset.src=cover;}
    }else if(art.dataset.src){art.textContent='♫';delete art.dataset.src;}
    const play=tray.querySelector('[data-command=play]');
    play.textContent=media&&!media.paused?'Ⅱ':'▶';play.setAttribute('aria-label',media&&!media.paused?'暂停':'播放');
    play.disabled=!media&&!actions.play&&!actions.pause;
    for(const action of ['nexttrack','previoustrack'])tray.querySelector('[data-command='+action+']').disabled=!actions[action]&&!trackButton(action);
    const slider=tray.querySelector('input');slider.disabled=!media||!Number.isFinite(media.duration)||media.duration<=0;
    if(document.activeElement!==slider)slider.value=!slider.disabled?Math.round(media.currentTime/media.duration*1000):0;
    tray.querySelector('[data-elapsed]').textContent=clock(media?.currentTime || 0);
    tray.querySelector('[data-duration]').textContent=clock(media?.duration || 0);
  }
  tray.querySelector('input').oninput=e=>{if(media&&Number.isFinite(media.duration))media.currentTime=media.duration*Number(e.target.value)/1000;sync();};
  tray.querySelectorAll('[data-command]').forEach(button=>button.onclick=async()=>{
    const command=button.dataset.command;
    try{
      if(command==='play'){
        const intent=media&&!media.paused?'pause':'play';
        if(actions[intent])await actions[intent]();else if(media)await media[intent]();
      }else if(actions[command])await actions[command]();else trackButton(command)?.click();
      tray.querySelector('[role=status]').textContent='';sync();
    }catch(_){tray.querySelector('[role=status]').textContent='暂时无法播放，请打开网易云查看歌曲状态。';}
  });
  function attach(iframe){
    frame=iframe;pull.hidden=false;
    function connect(){
      actions={};observer?.disconnect();
      const doc=frameDoc();
      if(!doc)return;
      const session=iframe.contentWindow.navigator.mediaSession;
      if(session&&!session._wanwanBridge){
        const original=session.setActionHandler.bind(session);
        session.setActionHandler=(name,handler)=>{if(handler)actions[name]=handler;else delete actions[name];return original(name,handler);};
        session._wanwanBridge=true;
      }
      observer=new MutationObserver(sync);observer.observe(doc.documentElement || doc,{childList:true,subtree:true});
      for(const event of ['play','pause','loadedmetadata','durationchange','timeupdate','emptied'])doc.addEventListener(event,sync,true);
      sync();
    }
    iframe.addEventListener('load',connect);connect();
  }
  setInterval(()=>{if(frame?.isConnected)sync();else pull.hidden=true;},1200);
  window.WanWanMusic={attach,closeTray,openTray};
})();
