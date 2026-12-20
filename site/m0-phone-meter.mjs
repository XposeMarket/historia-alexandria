// Polling is NOT the clock. Every delta comes from the game's post-render counter
// and corresponding unclamped game-frame times (including slow frames).
export function meter(){
 let prev,first,elapsed=0,done;
 const times=[];
 return {add(state,visible,held,history){
  if(done)return done;
  if(!visible||!held)throw Error('Page hidden or thumb lifted');
  const s=state;
  if(s?.quality!=='low'||!(s.health>0)||!(s.width>0&&s.height>0)||!Number.isInteger(s.frames)||s.frames<7||!Number.isFinite(s.time+s.walk))throw Error('Invalid Low game state');
  if(!prev){first=prev=s;return {elapsed:0}}
  if(s.width!==first.width||s.height!==first.height)throw Error('Screen size changed');
  const n=s.frames-prev.frames;
  if(!n)return {elapsed};
  const tail=history().slice(-n);
  if(n<0||tail.length!==n||tail.some(ms=>!Number.isFinite(ms)||ms<=0))throw Error('Missing game frames');
  const dt=tail.reduce((a,b)=>a+b,0)/1000,sim=s.time-prev.time,d=s.walk-prev.walk;
  if(!(sim>0&&sim<=dt+.04&&d>=.4*dt&&d<=6*sim+.05))throw Error('Stopped moving or game clock changed');
  for(const ms of tail){elapsed+=ms;times.push(ms)}
  prev=s;
  if(elapsed<60000-1e-6)return {elapsed};
  const fps=1000*times.length/elapsed;
  times.sort((a,b)=>a-b);
  return done={elapsed,frames:times.length,metres:s.walk-first.walk,fps,p95:times[Math.ceil(times.length*.95)-1],worst:times.at(-1),pass:fps>=30-1e-10};
 }};
}
