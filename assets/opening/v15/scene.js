/* V15: engraved silver dial, flat water / rule, continuous Moonlight Sea finale. */
const OPENING_TIMING=Object.freeze({duration:24.5,finishPose:24,splashRate:4,peakHold:.03,artLead:.6,world:14.95,worldEnd:19.25,moveStart:1.15,moveEnd:3.25,spinStart:3.25,stop:5.65,strands:5.78,drop:6.55,impact:11.3,piano:11.8,pianoEnd:15.45,arc:15.2,arcEnd:15.95,cn:16.0,en:16.5,titleEnd:17.4});
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,p)=>a+(b-a)*p;
const ss=v=>{v=clamp(v);return v*v*v*(v*(v*6-15)+10)},sm=v=>{v=clamp(v);return v*v*(3-2*v)},bt=(t,a,b)=>ss((t-a)/(b-a));
const PI=Math.PI,TAU=PI*2,STOP_ANGLE=TAU*(23+1/6),ORIGIN={x:20+410*Math.sin(PI/3),y:590-410*Math.cos(PI/3)};
const bez=(a,b,c,d,t)=>a*(1-t)**3+3*b*(1-t)**2*t+3*c*(1-t)*t*t+d*t**3;
const HALVES=[-1,1].map(side=>Array.from({length:81},(_,i)=>{let q=i/80;return q<.5?[side*bez(0,8,18,18,2*q),bez(-32,-14,0,10,2*q)]:[side*bez(18,18,8,0,2*q-1),bez(10,22,28,28,2*q-1)]}));
function sceneState(t){let m=bt(t,1.15,3.25),u=clamp((t-3.25)/2.4),f=bt(t,6.55,11.3);return {time:t,geometry:{x:mix(360,20,m),y:590,r:mix(295,470,m)},moonAlpha:bt(t,0,.85)*(1-bt(t,1.98,3.3)),clockAlpha:bt(t,1.85,3.2)*(1-bt(t,5.88,6.25)),angle:STOP_ANGLE*(.035*u+.085*u*u+.88*u**4),angularVelocity:t>=3.25&&t<5.65?STOP_ANGLE/2.4*(.035+.17*u+3.52*u**3):0,dropX:360,dropY:t<11.15?520+105*bt(t,6.55,11.15):625+10*clamp((t-11.15)/.15)**2,dropScale:1+.6*f,waterY:t<11.15?mix(1450,760,bt(t,9.7,11.15)):mix(760,679.8,clamp((t-11.15)/.15)**2)};}
class OpeningScene{
 constructor(ctx,moon,piano,canvasFactory){this.ctx=ctx;this.moon=moon;this.piano=piano;this.factory=canvasFactory||globalThis.__openingCanvasFactory||(()=>document.createElement('canvas'));this.mask=this.factory();this.mask.width=1280;this.mask.height=1280;this.ink=this.factory();this.ink.width=1280;this.ink.height=1280;this.mc=this.mask.getContext('2d');this.ic=this.ink.getContext('2d');this.cn=OPENING_ASSETS.cn.map(g=>g.paths.map(d=>new Path2D(d)));this.en=OPENING_ASSETS.en.map(g=>new Path2D(g.d));this.romanPaths=Object.fromEntries(Object.entries(OPENING_ASSETS.roman).map(([n,gs])=>[n,gs.map(g=>new Path2D(g.d))]));}
 stroke(points,p=1,width=1,alpha=1,c=this.ctx){if(p<=0||alpha<=0)return;c.save();c.globalAlpha*=alpha;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';let n=(points.length-1)*clamp(p),k=Math.floor(n);c.beginPath();c.moveTo(...points[0]);for(let i=1;i<=k;i++)c.lineTo(...points[i]);if(k<points.length-1)c.lineTo(mix(points[k][0],points[k+1][0],n-k),mix(points[k][1],points[k+1][1],n-k));c.stroke();c.restore();}
 ellipse(x,y,rx,ry,a=1,w=1){const c=this.ctx;if(a<=0)return;c.save();c.globalAlpha*=a;c.lineWidth=w;c.beginPath();c.ellipse(x,y,Math.max(.001,rx),Math.max(.001,ry),0,0,TAU);c.stroke();c.restore();}
 draw(t,w,h,dpr=1){const c=this.ctx;this.state=sceneState(t);c.setTransform(dpr,0,0,dpr,0,0);c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,w,h);const s=Math.min(w/720,h/1280);c.translate((w-720*s)/2,(h-1280*s)/2);c.scale(s,s);c.strokeStyle='#f1f2f4';c.fillStyle='#f1f2f4';c.lineCap='round';c.lineJoin='round';const artT=t>=OPENING_TIMING.impact?t+OPENING_TIMING.artLead:t;this.drawStars(artT);this.drawMoon(t);this.drawClock(t);this.drawStrands(t);this.drawDrop(t);this.drawWater(t);this.drawWorld(artT);this.drawPiano(artT);this.drawReflection(artT);this.drawArc(artT);this.drawType(artT);return this.state;}
 drawMoon(t){const s=this.state;if(s.moonAlpha<=0)return;const c=this.ctx,{x,y,r}=s.geometry;c.save();c.globalAlpha=s.moonAlpha;c.beginPath();c.arc(x,y,r,0,TAU);c.clip();if(this.moon)c.drawImage(this.moon,96,94,1048,1048,x-r,y-r,r*2,r*2);c.restore();}
 roman(label,x,y,alpha=1){const c=this.ctx,gs=OPENING_ASSETS.roman[label];c.save();c.translate(x,y+18);c.globalAlpha*=alpha;c.fillStyle='#f0f1f2';gs.forEach((g,i)=>{c.save();c.translate(g.x,0);c.scale(g.s,-g.s);c.fill(this.romanPaths[label][i]);c.restore();});c.restore();}
 drawClock(t){const c=this.ctx,s=this.state;if(s.clockAlpha<=0)return;let {x,y,r}=s.geometry,k=r/470;c.save();c.translate(x,y);c.scale(k,k);c.globalAlpha=s.clockAlpha;
  // Chased silver bezel and deterministic guilloche, all fixed to the dial.
  const metal=c.createRadialGradient(0,0,459,0,0,478);metal.addColorStop(0,'#24292f');metal.addColorStop(.25,'#bdc6ce');metal.addColorStop(.45,'#313a42');metal.addColorStop(.78,'#e5eaee');metal.addColorStop(1,'#3a444d');
  c.save();c.strokeStyle=metal;this.ellipse(0,0,470,470,.82,11);c.restore();
  this.ellipse(0,0,479,479,.8,.7);this.ellipse(0,0,461,461,.9,.8);this.ellipse(0,0,448,448,.65,.65);this.ellipse(0,0,428,428,.25,.6);
  const engraving=[];for(let i=0;i<=1440;i++){let a=i*TAU/1440,r=454+3.1*Math.sin(96*a);engraving.push([Math.cos(a)*r,Math.sin(a)*r]);}this.stroke(engraving,1,.65,.62);
  for(let i=0;i<120;i++){let a=i*TAU/120-PI/2,major=i%10===0,medium=i%5===0,inner=major?431:medium?434:439;this.stroke([[Math.cos(a)*inner,Math.sin(a)*inner],[Math.cos(a)*447,Math.sin(a)*447]],1,major?2:.9,major?1:.7);}
  // Engraved leaf/scroll medallions bring ornament to the otherwise empty face.
  for(let i=0;i<12;i++){let a=i*PI/6;c.save();c.rotate(a);c.translate(0,-367);c.globalAlpha*=.58;c.lineWidth=.8;
   c.beginPath();c.moveTo(0,-16);c.bezierCurveTo(-4,-8,-23,-3,-22,8);c.bezierCurveTo(-20,19,-5,15,-10,7);c.bezierCurveTo(-13,1,-20,7,-14,10);c.moveTo(0,-16);c.bezierCurveTo(4,-8,23,-3,22,8);c.bezierCurveTo(20,19,5,15,10,7);c.bezierCurveTo(13,1,20,7,14,10);c.stroke();
   this.stroke([[0,-18],[-3,-12],[0,-7],[3,-12],[0,-18]],1,.7,.9);c.restore();}
  this.ellipse(0,0,346,346,.23,.65);this.ellipse(0,0,341,341,.12,.6);
  ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>{if(i===2)return;let a=i*PI/6;this.roman(n,410*Math.sin(a),-410*Math.cos(a),.9);});
  // Tail is an actual angular history, not a clock-face spin.
  const tail=t<5.65?sm((t-4.25)/1.4):Math.exp(-(t-5.65)*24),omega=t<5.65?s.angularVelocity:STOP_ANGLE/2.4*3.725;
  const exposure=clamp(omega*.013,0,TAU*.82);
  if(tail>.001){for(let j=0;j<4;j++){c.save();c.globalAlpha*=tail*(.06-j*.009);c.lineWidth=1+j*.6;c.beginPath();c.arc(0,0,365-j*52,s.angle-PI/2-exposure,s.angle-PI/2);c.stroke();c.restore();}}
  for(let i=24;i>=1;i--){c.save();c.rotate(s.angle-i*.00085*omega);this.stroke([[0,-40],[0,-397]],1,1.1,.075*tail*(1-i/27));c.restore();}
  this.needle(s.angle,398,1);this.needle(s.angle*.0833-.48,218,.85);
  for(let a=0;a<TAU;a+=TAU/12){c.save();c.rotate(a);this.stroke([[0,11],[-2,17],[0,22],[2,17],[0,11]],1,.8,.9);c.restore();}this.ellipse(0,0,10,10,1,1.1);this.ellipse(0,0,4,4,1,1.5);c.restore();
  if(t<5.78){const a=s.clockAlpha;for(let side of [-1,1]){const sx=x+(410*Math.sin(PI/3)+side*10)*k,sy=y-410*Math.cos(PI/3)*k;this.stroke([[sx,sy-18*k],[sx,sy+18*k]],1,2.8,a*.95);this.stroke([[sx-6*k,sy-18*k],[sx+6*k,sy-18*k]],1,.9,a);this.stroke([[sx-6*k,sy+18*k],[sx+6*k,sy+18*k]],1,.9,a);}}
 }
 needle(a,len,alpha){const c=this.ctx;c.save();c.rotate(a);c.globalAlpha*=alpha;const g=c.createLinearGradient(0,10,0,-len);g.addColorStop(0,'#a0a4a8');g.addColorStop(.4,'#f0f1f2');g.addColorStop(1,'#fff');c.fillStyle=g;c.beginPath();c.moveTo(-2.6,35);c.lineTo(-2.4,-len*.72);c.lineTo(0,-len);c.lineTo(2.4,-len*.72);c.lineTo(2.6,35);c.closePath();c.fill();this.stroke([[0,39],[0,54]],1,.65,.8);c.restore();}
 strandPoints(t,side){let u=bt(t,5.78,6.55),curl=Math.sin(PI*u),cx=mix(ORIGIN.x,360,u),cy=mix(ORIGIN.y,520,u);const target=HALVES[side<0?0:1];return target.map((v,i)=>{let q=i/80;return[cx+mix(side*10,v[0],u)+side*curl*Math.sin(q*PI)*19,cy+mix(mix(-18,18,q),v[1],u)+Math.sin(q*TAU)*curl*13];});}
 drawStrands(t){if(t<5.78||t>=6.55)return;const u=bt(t,5.78,6.55);for(let side of [-1,1]){this.stroke(this.strandPoints(t,side),1,mix(2.8,1.5,u),1);const x=mix(ORIGIN.x,360,u)+side*10,y=mix(ORIGIN.y,520,u);for(let yy of [-18,18])this.stroke([[x-6,y+yy],[x+6,y+yy]],1,.9,1-bt(t,5.78,5.94));}this.dropShape(mix(ORIGIN.x,360,u),mix(ORIGIN.y,520,u),1,bt(t,6.35,6.55),false);}
 dropShape(x,y,sy,alpha=1,outline=true,scaleX=1){if(alpha<=0)return;const c=this.ctx;c.save();c.translate(x,y);c.scale(scaleX,sy);c.globalAlpha*=alpha;const pts=[...HALVES[0],...[...HALVES[1]].reverse()];c.beginPath();c.moveTo(...pts[0]);pts.slice(1).forEach(p=>c.lineTo(...p));c.closePath();let g=c.createLinearGradient(-18,0,18,0);g.addColorStop(0,'rgba(234,243,250,.55)');g.addColorStop(.25,'rgba(177,194,207,.06)');g.addColorStop(.75,'rgba(226,240,248,.21)');g.addColorStop(1,'rgba(255,255,255,.72)');c.fillStyle=g;c.fill();if(outline){c.lineWidth=1.5;c.stroke();this.stroke([[-11,-1],[-13,5],[-13,11]],1,1.4,.85);}c.restore();}
 drawDrop(t){if(t<6.55||t>11.44)return;const elapsed=t-6.55,p=clamp(elapsed/4.75),fade=1-bt(t,11.305,11.35),speed=200+4400*(1-Math.exp(-elapsed/.7)),distance=200*elapsed+4400*(elapsed-.7*(1-Math.exp(-elapsed/.7)))+360*clamp((t-11.14)/.16)**3;
  for(let i=0;i<42;i++){const side=i%2?-1:1,x=360+side*(52+(i*71)%290),depth=.58+(i%7)*.115,y=((i*193-distance*depth)%2400+2400)%2400-520,len=(80+(i%9)*34)*sm(elapsed/.85);this.stroke([[x,y],[x+side*(i%3),y+len]],1,i%6===0?1.15:.65,(.17+(i%4)*.065)*sm(elapsed/.48)*fade);}
  const s=this.state,q=bt(t,11.3,11.326),sy=s.dropScale*mix(1,.16,q),cy=t>=11.3?679.8-28*sy:s.dropY;this.dropShape(360,cy,sy,fade,true,mix(1,2.25,q));}
 splashClock(age){return age<=.035?age:age<.065?.035:age-.03;}
 splashState(t){const realAge=t-OPENING_TIMING.impact,u=this.splashClock(realAge)*OPENING_TIMING.splashRate,height=u>=0&&u<.65?56*(1-Math.exp(-u/.018))*Math.exp(-u/.28):0,radius=9+140*(1-Math.exp(-Math.max(0,u)/.06)),crownAlpha=bt(u,0,.014)*(1-bt(u,.38,.65));
  const drops=OPENING_ASSETS.splash.map(p=>{const q=u-p.launch,alive=q>=0&&q<=p.flight,x=360+p.x0+p.vx*Math.max(0,q),y=679.8+p.y0+p.vy*Math.max(0,q)+.5*p.g*Math.max(0,q)**2,landedAt=p.launch+p.flight;return{...p,q,alive,x,y,velocityY:p.vy+p.g*Math.max(0,q),alpha:alive?bt(q,0,.012)*(1-bt(q,p.flight-.02,p.flight)):0,landedAt,landingX:360+p.x0+p.vx*p.flight};});return{u,realAge,height,radius,crownAlpha,drops};}
 splashDrop(x,y,r,angle,alpha){if(alpha<=0)return;const c=this.ctx;c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=alpha;c.lineWidth=.95;c.beginPath();c.moveTo(0,-1.7*r);c.bezierCurveTo(-.4*r,-.7*r,-r,-.1*r,-r,.45*r);c.bezierCurveTo(-r,1.65*r,r,1.65*r,r,.45*r);c.bezierCurveTo(r,-.1*r,.4*r,-.7*r,0,-1.7*r);c.closePath();c.stroke();c.restore();}
 drawSplash(t){const s=this.splashState(t),c=this.ctx,plane=679.8;if(s.u<0||s.u>1.35)return;
  // Crown sheet: curved scallops with thin radial walls, rooted at the contact plane.
  if(s.crownAlpha>0&&s.height>.01){const R=s.radius,H=s.height,n=7,peak=i=>{const q=i/n+.025*Math.sin(PI*i/n)*Math.sin(i*1.6+.8);return{x:360-R+2*R*q,y:plane-H*(.55+.25*Math.sin(PI*q)+.18*Math.sin(i*2.1+.7))}};c.save();c.globalAlpha=s.crownAlpha;c.lineWidth=1.85;c.beginPath();c.moveTo(360-R*.52,plane+1);const first=peak(0);c.quadraticCurveTo(360-R*.93,plane-H*.25,first.x,first.y);
   for(let i=0;i<n;i++){const a=peak(i),b=peak(i+1),w=b.x-a.x;c.bezierCurveTo(a.x+w*.24,a.y+H*.30,b.x-w*.24,b.y+H*.30,b.x,b.y);}c.quadraticCurveTo(360+R*.93,plane-H*.25,360+R*.52,plane+1);c.stroke();
   for(const side of[-1,1]){c.beginPath();c.moveTo(360+side*R*.20,plane);c.quadraticCurveTo(360+side*R*.57,plane-H*.03,360+side*R*.78,plane-H*.26);c.globalAlpha=s.crownAlpha*.28;c.lineWidth=.65;c.stroke();}c.restore();}
  // Thin rebound jet appears while the outer sheet collapses.
  const jet=40*Math.sin(PI*clamp((s.u-.30)/.46)),ja=bt(s.u,.30,.35)*(1-bt(s.u,.65,.79));if(ja>0&&jet>0){c.save();c.globalAlpha=ja*.8;c.lineWidth=1.1;c.beginPath();c.moveTo(354,plane);c.bezierCurveTo(357,plane-jet*.2,356,plane-jet*.82,360,plane-jet);c.bezierCurveTo(364,plane-jet*.82,363,plane-jet*.2,366,plane);c.stroke();c.restore();}
  // Each separate water bead has a stable trajectory and returns to this same plane.
  for(const p of s.drops){if(p.alive){this.splashDrop(p.x,p.y,p.r,Math.atan2(p.velocityY,p.vx)+PI/2,p.alpha*.95);}const age=s.u-p.landedAt;if(age>=0&&age<.22){const d=age*108,a=(1-age/.22)*.42;for(const side of[-1,1])this.stroke([[p.landingX+side*d,plane+.8],[p.landingX+side*(d+10),plane+.8]],1,.65,a);}}
 }
 drawWater(t){if(t<9.7||t>12.6)return;const s=this.state,fade=1-bt(t,11.8,12.4),shock=t>=11.3?Math.exp(-(t-11.3)/.035):0;this.stroke([[20,s.waterY],[700,s.waterY]],1,1+shock*1.4,bt(t,9.7,11.3)*(.8+.2*shock)*fade);
  if(t>=11.3){let u=t-11.3;for(let j=0;j<3;j++){let q=clamp((u-j*.012)/.28),x=350*(1-(1-q)**3),length=18+50*(1-q),a=(1-q)*(.8-j*.16);for(let side of[-1,1])this.stroke([[360+side*x,679.8+j*1.4],[360+side*(x+length),679.8+j*1.4]],1,j===0?1.2:.65,a);}}
  this.drawSplash(t);
  // Returning droplets give the water time to settle before it becomes the first piano stroke.
  if(t>=11.64){const p=this.pianoPose(12.4),endX=p.x+699/1280*p.w,endY=p.y+888/1280*p.w,pts=Array.from({length:100},(_,i)=>{let q=i/99;return[bez(360,346,380,endX,q),bez(679.8,655,635,endY,q)]});this.stroke(pts,bt(t,11.64,11.8),1.25,1-bt(t,11.95,12.25));}}
 pianoPose(t){const q=bt(t,16.0,19.45);return{x:mix(30,90,q),y:mix(130,200,q),w:mix(660,540,q)};}
 waterPlane(t){return mix(733,708,bt(t,16.0,19.45));}
 drawStars(t){const reveal=bt(t,15.55,19.25);if(reveal<=0)return;const c=this.ctx;
  // Fixed positions and independent slow phases: a quiet field, never random per frame.
  for(let i=0;i<170;i++){const x=18+((i*137.508+i*i*3.71)%684),y=35+((i*91.173+i*i*1.43)%830),phase=i*2.3999632297,tw=.18+.82*(.5+.5*Math.sin(t*(.85+(i%7)*.19)+phase))**2,quiet=y>700?.35:1,alpha=reveal*tw*quiet*(i%11===0?1:.78),r=i%17===0?2.4:i%5===0?1.5:1.05;c.save();c.globalAlpha=alpha;c.fillStyle='#e9eff8';c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
   if(i%17===0){c.strokeStyle='#dce4ee';this.stroke([[x-4.5,y],[x+4.5,y]],1,.55,.55);this.stroke([[x,y-4.5],[x,y+4.5]],1,.55,.55);}c.restore();}
 }
 watchPose(t){return{x:224+4*Math.sin((t-17)*.34),y:220+3*Math.sin((t-17)*.41),roll:.08+(t-18.15)*.12,yaw:.32*Math.sin((t-18.15)*.48),alpha:bt(t,16.15,19.35)};}
 drawPocketWatch(t){const c=this.ctx,p=this.watchPose(t);if(p.alpha<=0)return;const sx=Math.cos(p.yaw),anchorX=p.x+135*Math.sin(p.roll),anchorY=p.y-135*Math.cos(p.roll),chain=[];
  for(let i=0;i<=80;i++){let q=i/80;chain.push([bez(anchorX,70,86,122,q),bez(anchorY,38,150,316,q)]);}c.save();c.globalAlpha=p.alpha*.65;
  // Each little chain link follows the same moving crown anchor.
  for(let i=0;i<chain.length-1;i+=2){const a=chain[i],b=chain[i+1];c.save();c.translate(a[0],a[1]);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));this.ellipse(0,0,3.7,1.65,.85,.65);c.restore();}c.restore();
  c.save();c.globalAlpha=p.alpha;c.translate(p.x,p.y);c.rotate(p.roll);c.scale(sx,1);c.fillStyle='#000';c.beginPath();c.arc(0,0,87,0,TAU);c.fill();
  this.ellipse(2,1,88,88,.35,.9);this.ellipse(0,0,86,86,.95,1.3);this.ellipse(0,0,81.5,81.5,.9,.75);this.ellipse(0,0,76,76,.65,.7);this.ellipse(0,0,72.5,72.5,.4,.55);
  const rim=[];for(let i=0;i<=480;i++){const a=i*TAU/480,r=79+1.2*Math.sin(60*a);rim.push([Math.cos(a)*r,Math.sin(a)*r]);}this.stroke(rim,1,.55,.65);
  // Stem, grooved winding crown and bow are part of the rotating case.
  this.stroke([[-5,-86],[-5,-98],[5,-98],[5,-86]],1,.85,1);this.stroke([[-11,-98],[-11,-106],[11,-106],[11,-98],[-11,-98]],1,.85,1);for(let x=-8;x<=8;x+=3)this.stroke([[x,-105],[x,-99]],1,.5,.7);this.ellipse(0,-120,17,17,.9,.9);this.ellipse(0,-120,13.5,13.5,.55,.5);
  for(let i=0;i<60;i++){const a=i*TAU/60-PI/2,inner=i%5===0?66:69;this.stroke([[Math.cos(a)*inner,Math.sin(a)*inner],[Math.cos(a)*71,Math.sin(a)*71]],1,i%5===0?.9:.5,.8);}
  ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>{const a=i*PI/6;c.save();c.scale(.30,.30);this.roman(n,60*Math.sin(a)/.30,-60*Math.cos(a)/.30,.9);c.restore();});
  const hands=[{angle:(t-18.15)*.20+1.4,length:51,width:.85},{angle:(t-18.15)*.047-.65,length:34,width:1.35}];for(const h of hands){c.save();c.rotate(h.angle);this.stroke([[0,8],[0,-h.length]],1,h.width,1);this.stroke([[-2,-h.length+8],[0,-h.length],[2,-h.length+8]],1,.6,.85);c.restore();}this.ellipse(0,0,3,3,1,.8);
  // A small seconds register adds line detail without a photographic texture.
  this.ellipse(0,31,11,11,.6,.55);c.save();c.translate(0,31);c.rotate((t-18.15)*.9);this.stroke([[0,3],[0,-8]],1,.6,.8);c.restore();c.restore();}
 drawWorld(t){if(t<15.55)return;const c=this.ctx,reveal=bt(t,15.55,18.95),plane=this.waterPlane(t);this.drawPocketWatch(t);
  c.save();c.globalCompositeOperation='screen';for(let i=0;i<56;i++){let d=i/55,yy=plane+3+d*172,phase=t*(.7+i%3*.15)+i*2.399,span=(20+d*100)*(.62+.38*Math.sin(phase)**2),cx=360+Math.sin(phase*.7)*(.8+d*7);this.stroke([[cx-span,yy],[cx+span,yy]],1,.5+(i%4===0?.5:0),reveal*(.065+.11*Math.sin(phase)**2)*(1-d)**1.6);}c.restore();
  const edge=c.createLinearGradient(24,0,696,0);edge.addColorStop(0,'rgba(222,232,240,0)');edge.addColorStop(.28,'rgba(222,232,240,.42)');edge.addColorStop(.72,'rgba(222,232,240,.58)');edge.addColorStop(1,'rgba(222,232,240,0)');c.save();c.globalAlpha=reveal;c.strokeStyle=edge;this.stroke([[24,plane],[696,plane]],1,.8,1);c.restore();
  const ribbonPoint=q=>q<.55?[bez(190,54,130,280,q/.55),bez(520,410,130,105,q/.55)]:[bez(280,580,690,525,(q-.55)/.45),bez(105,100,580,699,(q-.55)/.45)];
  const phase=((t-16.75)/6)%1,envelope=phase>=0?Math.sin(PI*phase)**.65:0;if(phase>=0){for(let i=0;i<42;i++){let q=phase-i*.005;if(q<=0)break;const a=ribbonPoint(q),b=ribbonPoint(Math.max(0,q-.005)),alpha=reveal*envelope*Math.sin(q*PI)**.8*(1-i/42)**1.5;this.stroke([a,b],1,1.05,alpha*.78);this.stroke([[a[0]-5,a[1]+5],[b[0]-5,b[1]+5]],1,.6,alpha*.16);}const p=ribbonPoint(phase);c.save();c.globalAlpha=reveal*Math.sin(PI*phase)**1.4*.9;c.fillStyle='#f3f7fa';c.beginPath();c.arc(p[0],p[1],1.8,0,TAU);c.fill();c.restore();}}
 drawReflection(t){if(t<16.0)return;const c=this.ctx,p=this.pianoPose(t),plane=this.waterPlane(t),a=bt(t,16.0,19.25);c.save();c.beginPath();c.rect(24,plane,672,174);c.clip();c.globalCompositeOperation='screen';for(let dy=0;dy<171;dy+=3){let sourceY=(plane-dy/.32-p.y)/p.w*1280,sourceH=3/.32/p.w*1280;if(sourceY<0||sourceY+sourceH>1280)continue;let shift=Math.sin(t*1.7+dy*.16)*(.8+dy*.015)+Math.sin(t*.6+dy*.037)*1.2;c.globalAlpha=a*.70*(1-dy/174)**1.2;c.drawImage(this.piano,0,sourceY,1280,sourceH,p.x+shift,plane+dy,p.w,3.15);}c.restore();}
 pianoOcclusion(p){const c=this.ctx;c.save();c.translate(p.x,p.y);c.scale(p.w/1280,p.w/1280);c.fillStyle='#000';c.fill(new Path2D('M378 482L816 85L984 85L1143 304Q1163 368 1015 431L636 554Z'));c.fill(new Path2D('M94 690L155 566L328 489L637 526Q943 412 1120 448L1158 478L1150 674L977 785L699 888L116 742Z'));c.restore();}
 drawPiano(t){if(t<12.4||!this.piano)return;const c=this.ctx,mc=this.mc,ic=this.ic,p=this.pianoPose(t);if(t>=16.25){this.pianoOcclusion(p);c.save();c.globalCompositeOperation='screen';c.drawImage(this.piano,p.x,p.y,p.w,p.w);c.restore();return;}mc.clearRect(0,0,1280,1280);mc.strokeStyle='#fff';mc.fillStyle='#fff';mc.globalAlpha=1;
  for(const trace of OPENING_ASSETS.traces){let p=clamp((t-trace.at)/(trace.end-trace.at)),total=trace.parts.reduce((n,a)=>n+a.length-1,0),left=total*p;for(const points of trace.parts){this.stroke(points,clamp(left/(points.length-1)),trace.width*2.5,1,mc);left-=points.length-1;}}
  // Fine strings / bevels arrive through a soft completion mask, without a hard full-image cut.
  const detail=bt(t,15.65,16.25);if(detail>0){mc.globalAlpha=detail;mc.fillRect(0,0,1280,1280);mc.globalAlpha=1;}
  ic.globalCompositeOperation='source-over';ic.clearRect(0,0,1280,1280);ic.drawImage(this.piano,0,0,1280,1280);ic.globalCompositeOperation='destination-in';ic.drawImage(this.mask,0,0);ic.globalCompositeOperation='source-over';c.save();c.globalCompositeOperation='screen';c.drawImage(this.ink,p.x,p.y,p.w,p.w);c.restore();
 }
 drawArc(t){if(t<15.8)return;const u=bt(t,15.8,16.55),span=250*u;this.stroke([[360-span,906],[360+span,906]],1,1.1,.8);
  // A small moving highlight stays ON the straight rule; the rule itself never bends.
  const q=((t-15.8)*.16)%1,x=110+500*q;this.stroke([[x-11,906],[x+11,906]],1,1.4,.20*Math.sin(q*PI)**2*u);}
 drawType(t){const c=this.ctx,cnA=bt(t,16.6,17.45),enA=bt(t,17.1,18.0);if(cnA>0){const widths=OPENING_ASSETS.cn.map(g=>g.w),tracking=24,total=widths.reduce((a,b)=>a+b,0)+4*tracking;c.save();c.globalAlpha=cnA;c.translate(360-total/2,945);c.strokeStyle='#f4f5f5';c.lineWidth=2.15;c.lineCap='butt';c.lineJoin='miter';for(let i=0;i<5;i++){for(const p of this.cn[i])c.stroke(p);c.translate(widths[i]+tracking,0);}c.restore();}
  if(enA>0){c.save();c.translate(360,1097);c.globalAlpha=enA;c.fillStyle='#d9dce0';for(let i=0;i<this.en.length;i++){const g=OPENING_ASSETS.en[i];c.save();c.translate(g.x,0);c.scale(g.s,-g.s);c.fill(this.en[i]);c.restore();}c.restore();}}
}
globalThis.OpeningScene=OpeningScene;globalThis.OPENING_TIMING=OPENING_TIMING;globalThis.sceneState=sceneState;
