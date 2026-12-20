import {meter} from './m0-phone-meter.mjs';
const iframe=document.querySelector('iframe'),panel=document.querySelector('#panel');
const clock=meter(),ua=navigator.userAgent,ios=/iPhone OS ([\d_]+)/.exec(ua)?.[1].replaceAll('_','.');
const safari=/Version\/([\d.]+).*Safari\//.exec(ua)?.[1];
const device=location.hostname==='127.0.0.1'?'LOOPBACK · NOT DEVICE PROOF':ios&&safari&&navigator.maxTouchPoints>0?`iPhone · iOS ${ios} · Safari ${safari}`:null;
const loading=performance.now();let game,anchor,canvas,ready=false,started=0,finished=false,lastFrame,lastChange;
function show(mode,title,body){
 panel.dataset.mode=mode;panel.firstElementChild.textContent=title;panel.lastElementChild.textContent=body;
}
function stop(reason){
 if(finished)return;finished=true;clearInterval(timer);
 show('invalid','No valid measurement',`${reason}\nScreenshot this message. Reload for a fresh walk.`);
}
function visible(){return document.visibilityState==='visible'&&game.document.visibilityState==='visible'}
function hidden(){if(started&&!visible())stop('Page hidden during walk')}
addEventListener('pagehide',()=>stop('Page left during test'));
document.addEventListener('visibilitychange',hidden);
function bind(){
 game=iframe.contentWindow;canvas=game.document.querySelector('body > canvas');
 if(!canvas||!game.earthStats)throw Error('Missing game telemetry');
 game.document.addEventListener('visibilitychange',hidden);
 game.addEventListener('pagehide',()=>stop('Game navigation'));
 game.addEventListener('error',()=>stop('Game error'),true);
 game.addEventListener('unhandledrejection',()=>stop('Game load error'));
 canvas.addEventListener('webglcontextlost',()=>stop('Graphics context lost'));
 game.addEventListener('pointerdown',e=>{
  if(finished||!ready||!e.isTrusted||e.pointerType!=='touch')return;
  if(e.target!==canvas){if(started)stop('A menu or action interrupted the walk');return}
  if(e.clientX<game.innerWidth*.42){
   if(started)return stop('Second left-hand touch');
   anchor={id:e.pointerId,y:e.clientY};
  }
 },true);
 game.addEventListener('pointermove',e=>{
  if(finished||!e.isTrusted||anchor?.id!==e.pointerId)return;
  const forward=anchor.y-e.clientY;
  if(started&&forward<20)return stop('Stick released');
  if(!started&&forward>=40){
   started=performance.now();lastChange=started;lastFrame=game.state.frames;
   try{clock.add(game.state,visible(),true,game.earthStats)}catch(err){stop(err.message)}
  }
 },true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])game.addEventListener(type,e=>{
  if(anchor?.id!==e.pointerId)return;
  anchor=null;if(started)stop('Touch ended before 60 seconds');
 },true);
 ready=true;
 show('ready','Low · Ready for a 60 s walk','Start on open ground at lower left.\nSlide up a thumb-width and keep holding until the result appears.');
}
function tick(){
 const now=performance.now();
 if(!device)throw Error('Open this link in Safari on an iPhone');
 const w=iframe.contentWindow,s=w.state;
 if(!ready){
  if(now-loading>60000)throw Error('Game did not start · check Safari and Wi-Fi');
  if(!s||s.frames<12)return;
  if(s.quality!=='low')throw Error('Low not selected');
  bind();return;
 }
 if(!started)return;
 if(!s||game!==w||!canvas.isConnected||s.width!==canvas.width||s.height!==canvas.height||Math.abs(s.width-w.innerWidth*.8)>1.1||Math.abs(s.height-w.innerHeight*.8)>1.1)throw Error('Low canvas changed');
 if(s.frames!==lastFrame){lastFrame=s.frames;lastChange=now}
 if(now-lastChange>3000)throw Error('Game stopped rendering');
 const r=clock.add(s,visible(),!!anchor,game.earthStats);
 if(!r.frames){show('active',`Low · ${Math.floor(r.elapsed/1000)} / 60 s`,'Keep holding forward');return}
 if(Math.abs(now-started-r.elapsed)>1000)throw Error('Wall and game clocks disagree');
 finished=true;clearInterval(timer);
 if(!r.pass)panel.dataset.fail='';
 show('done',`${r.pass?'PASS':'BELOW 30'} · ${r.fps.toFixed(2)} fps`,[
  'M0 · Delta · Low · 1d43e0c',device,`${s.width} × ${s.height} render · ${r.frames} frames`,
  `${(r.elapsed/1000).toFixed(2)} s moving · ${r.metres.toFixed(1)} m`,
  `p95 ${r.p95.toFixed(1)} ms · worst ${r.worst.toFixed(1)} ms`,new Date().toISOString().slice(0,19).replace('T',' ')+' UTC',
  '\nLift your thumb. Screenshot this result.'
 ].join('\n'));
 // Stop rendering after the measurement; leave the result available for a screenshot.
 iframe.remove();
}
const timer=setInterval(()=>{try{tick()}catch(err){stop(err.message)}},250);
