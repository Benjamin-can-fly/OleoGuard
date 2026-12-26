/* The aerial film and its hit points share the same projected CAD coordinates.
   The adjacent five-robot exercise has its own state and its own clock. */
function createFormation(sim){
 'use strict';
 const root=document.getElementById('fleet'),q=s=>root.querySelector(s);
 const page=document.getElementById('page'),screen=q('#formation'),chart=q('#dispatchView'),
       film=q('#formationFilm'),group=q('#formations'),frame=q('#horizon'),seek=q('#flyTime'),
       toggle=q('#flyToggle'),clock=q('#flyWatch'),note=q('#fleetText'),title=q('#wideTitle'),
       summary=q('#wideCopy'),ratio=q('.count b'),units=q('.count span'),tag=q('#focusTag');
 const close=q('#resumeFlight'),open=q('#toDispatch'),full=q('#watchSea'),restore=q('#restorePanel');
 const frames=window.FLEET_FRAMES||[],jumps=Array.from(root.querySelectorAll('[data-jump]'));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),end=19.2;
 const pad=i=>String(i).padStart(2,'0'),clamp=(a,v,b)=>Math.min(b,Math.max(a,v));
 let live=false,held=false,en=false,dispatch=location.hash==='#dispatch',play=!reduced.matches;
 let drag=false,selected=-1,hover=-1,clean=false,chapter=-1,view='',fallback=false,player=0,coordTime=0,ready=false;
 let railWidth=1,railHeight=1,tagY=0,mediaTicket=0,openOnce=false,idleTimer=0;
 const stops=clipStops(film,[0,6.05,11.33],()=>{play=false});
 stops.select(0);
 const tr=(zh,eng)=>en?eng:zh;
 // Short message pulses between projected decks. The lines are a communication
 // legend, never oil, cleared area or path-planning guides.
 const plate=q('#radio'),signal=plate.getContext('2d');
 // Repaint only the old signal paths, even on a full 4K overlay.
 const traces=[];
 function transmit(t){
  const w=railWidth,h=railHeight;
  for(const rect of traces)signal.clearRect(...rect);
  traces.length=0;
  if(reduced.matches||!w||clean||selected>=0||hover>=0||t<.51||t>10.98)return;
  const pix=Math.min(2.5,Math.max(1.45,window.devicePixelRatio||1),Math.sqrt(8294400/(w*h)));
  if(plate.width!==Math.round(w*pix)||plate.height!==Math.round(h*pix)){plate.width=Math.round(w*pix);plate.height=Math.round(h*pix)}
  signal.setTransform(pix,0,0,pix,0,0);
  const pen=Math.min(1.42,Math.max(.68,w/1660));
  function wave(a,b,birth,life){
   const u=(t-birth)/life;if(u<=0||u>=1||boats[a].hidden||boats[b].hidden)return;
   const x=xy[a][0]*w,y=xy[a][1]*h,X=xy[b][0]*w,Y=xy[b][1]*h;
   const arc=Math.min(.049*h,Math.hypot(X-x,Y-y)*.247);
   traces.push([Math.min(x,X)-32,Math.min(y,Y)-arc-32,Math.abs(X-x)+64,Math.abs(Y-y)+arc+64]);
   function at(z){return [x+(X-x)*z,y+(Y-y)*z-4*z*(1-z)*arc]}
   const head=at(u),tail=at(Math.max(0,u-.34)),alpha=Math.min(1,6*u,4*(1-u));
   signal.save();signal.globalAlpha=alpha;
   signal.lineCap='round';signal.lineWidth=pen*.96;signal.strokeStyle='rgba(255,255,255,.64)';
   signal.beginPath();signal.moveTo(x,y);signal.quadraticCurveTo((x+X)*.5,(y+Y)*.5-2*arc,X,Y);signal.stroke();
   const path=signal.createLinearGradient(...tail,...head);path.addColorStop(0,'#fff0');path.addColorStop(1,'#fff');
   signal.beginPath();signal.lineWidth=pen*1.72;signal.strokeStyle=path;signal.moveTo(...tail);
   for(let i=0;i<=12;i++)signal.lineTo(...at(Math.max(0,u-.34+.34*i/12)));signal.stroke();
   signal.shadowColor='#f5ffff';signal.shadowBlur=pen*8;signal.fillStyle='#fff';
   signal.beginPath();signal.arc(...head,pen*2.36,0,Math.PI*2);signal.fill();signal.restore()
  }
  wave(2,3,.64,.68);wave(3,2,1.79,.72);
  for(let j=0;j<4;j++){
   wave(j,j+1,6.08+.294*j,.495);
   wave(9-j,8-j,6.13+.283*j,.489)
  }
  wave(5,4,7.44,.455);wave(3,5,8.25,.515);wave(6,5,8.43,.548);
  for(let j=0;j<3;j++){
   wave(5+j,6+j,9.02+.315*j,.484);
   wave(j?4-j:5,3-j,9.04+.31*j,.501)
  }
  wave(4,5,10.18,.571)
 }
 const slides=[
  ['在交界处让行','Giving way','03 号放慢航速，让 04 号先行。\n两台错开导流臂，继续沿油带推进。','Robots 03 and 04 approach the same strip. 03 eases back, lets 04 pass, then rejoins the line.'],
  ['交接协调权','Sharing the lead','白光表示艇间通信。05 号失联后，成员确认由 06 号接替。05 号重连，按原航道继续。','White pulses carry reports to 05. When contact drops, members confirm 06 as lead. Robot 05 rejoins as a member.'],
  ['错位补收','A second pass','后排错开半个间距。看 16 号，它正沿着 05 和 06 之间留下的油带补收。','The second row shifts half a lane. Watch 16 collect the strip left between 05 and 06.']
 ];
 // Assignment describes the shot, never a live sensor reading.
 const teams=[['前排左组','Front left'],['前排右组','Front right'],['后排左组','Rear left'],['后排右组','Rear right']];
 const assignments=[
  ['沿主油带左缘前进，保持外侧的油膜在导流臂之间。','Follows the left edge, keeping the outer film between the guide arms.'],
  ['跟在 01 号右侧，接住左缘与主油带之间的浮油。','Covers the strip between 01 and the denser centre.'],
  ['与 04 号的路线靠近时减速，等它先行，再回到两条航迹之间。','Yields as 04 draws closer, then moves back between the neighbouring tracks.'],
  ['在交界处先行，越过与 03 号相邻的油带后回到原位。','Goes first at the shared edge, then settles back into line.'],
  ['守住第一组右边界，和 06 号相邻作业。','Holds the first team’s right edge, next to 06.'],
  ['从右侧接近 05 号，接管第二组最左边的航段。','Approaches 05 and takes the leftmost strip of the second team.'],
  ['跟着油带向右展开，负责 06 号和 08 号之间的航段。','Works in the gap between 06 and 08 as the front widens.'],
  ['沿第二组中线向前，回收右半段的浮油。','Works the centre of the second team’s section.'],
  ['跟进右侧油带较靠前的部分，与 10 号并行。','Follows the forward edge on the right, alongside 10.'],
  ['贴着主油带最右侧推进，负责前排的外缘。','Skims the far right edge of the leading slick.'],
  ['在 01 号左侧向外错开半个间距，接住导流臂外侧留下的浮油。','Travels half a lane to the left of 01 to collect the unswept outer edge.'],
  ...Array.from({length:9},(_,k)=>{
    const a=pad(k+1),b=pad(k+2);
    return ['沿 '+a+' 和 '+b+' 号之间留下的油带前进。开口到达的位置才计入补收范围。','Follows the strip left between '+a+' and '+b+'. Only the water that passes between the arm tips counts towards the second sweep.']
  })
 ];
 const boats=Array.from({length:20},(_,i)=>{
   const btn=document.createElement('button');btn.type='button';btn.hidden=true;btn.dataset.unit=i+1;
   btn.setAttribute('aria-pressed','false');
   const enter=()=>{hover=i;followTime(coordTime)};
   const leave=()=>{if(hover===i){hover=-1;followTime(coordTime)}};
   btn.onpointerenter=e=>{if(e.pointerType!=='touch')enter()};btn.onpointerleave=leave;
   btn.onfocus=enter;btn.onblur=leave;
   btn.onclick=()=>inspect(i===selected?-1:i);
   group.append(btn);return btn
 });
 let xy=boats.map(()=>[-1,-1]);
 const cueA=q('#yieldTag'),cueB=q('#passTag');
 function pin(){
   const i=selected>=0?selected:hover;
   if(i<0||boats[i].hidden||clean){tag.hidden=true;return}
   const [x,y]=xy[i];
   const tail=x>.9?-.028:0;
   tag.style.transform='translate3d('+Math.round((x+tail)*railWidth)+'px,'+Math.round(y*railHeight-tagY)+'px,0)';
   const msg=tr(pad(i+1)+' 号','No. '+pad(i+1));
   if(tag.firstElementChild.textContent!==msg)tag.firstElementChild.textContent=msg;
   tag.hidden=false
 }
 function followTime(t){
   if(!frames.length||!live||dispatch)return;
   const p=clamp(0,t*20,frames.length-1),k=Math.floor(p),dt=p-k;
   const a=frames[k],b=frames[Math.min(k+1,frames.length-1)];
   // Derive the selectable area from the spacing as the camera climbs.
   const span=Math.hypot((a[2]-a[0])*railWidth,(a[3]-a[1])*railHeight)/10000;
   const diameter=clamp(26,span*.79,railWidth*.109);
   const size=Math.round(diameter);
   if(group.lastSize!==size){group.style.setProperty('--pick',size+'px');group.lastSize=size}
   tagY=diameter*.23+4;
   for(let i=0;i<20;i++){
    const x=(a[2*i]+(b[2*i]-a[2*i])*dt)/10000;
    const y=(a[2*i+1]+(b[2*i+1]-a[2*i+1])*dt)/10000;
    xy[i]=[x,y];
    const off=x<.008||y<.015||x>.992||y>.985;
    const btn=boats[i];if(btn.hidden!==off)btn.hidden=off;
    if(!off)btn.style.transform='translate3d('+Math.round(x*railWidth)+'px,'+Math.round(y*railHeight)+'px,0)';
   }
   transmit(t);
   const hint=!clean&&selected<0&&hover<0&&railWidth>660;
   cueA.style.opacity=cueB.style.opacity='0';
   function call(cue,i,a,b,zh,eng,off=-.004){
    if(!hint||t<a||t>=b)return;
    cue.style.opacity=String(clamp(0,Math.min((t-a)/.24,(b-t)/.24),1));
    const msg=tr(zh,eng);
    if(cue.firstElementChild.textContent!==msg)cue.firstElementChild.textContent=msg;
    const [x,y]=xy[i];
    cue.style.transform='translate3d('+Math.round((x+off)*railWidth)+'px,'+Math.round(y*railHeight-tagY-10)+'px,0)'
   }
   call(cueA,2,.32,4.43,'03  减速','03  Yielding',-.014);call(cueB,3,.96,4.43,'04  先行','04  Passing',-.014);
   call(cueA,4,6.1,7.96,'05  汇总','05  Aggregating');
   call(cueA,4,7.96,9.29,'05  未响应','05  No reply');
   call(cueB,5,9.05,10.58,'06  接替','06  Takes over');
   call(cueA,4,10.38,11.86,'05  归队','05  Rejoins');
   call(cueB,15,13.13,16.94,'16  补收','16  Second pass');
   pin()
 }
 function layout(){
   railWidth=frame.clientWidth;railHeight=frame.clientHeight;
   if(!railWidth||!railHeight)return;
   followTime(coordTime)
 }
 new ResizeObserver(layout).observe(frame);
 function textFor(n,force=false){
   const state=[n,selected,en].join('-');
   if(state===view&&!force)return;
   const same=chapter===n;
   view=state;chapter=n;
   const custom=selected!==-1,copy=slides[n],team=teams[Math.floor(selected/5)];
   const slug=custom?pad(selected+1):[5,10,20][n];
   ratio.textContent=slug;units.textContent=custom?tr('号','ID'):tr('台','robots');
   title.textContent=custom?team[+en]:copy[+en];
   summary.textContent=custom?assignments[selected][+en]:copy[2+Number(en)];
   jumps.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
   open.hidden=custom;close.hidden=!custom;
   boats.forEach((b,i)=>b.setAttribute('aria-pressed',String(selected===i)));
   if(!reduced.matches&&!drag&&live&&!dispatch&&!force){
     for(const [i,el] of [ratio,title,summary].entries()){
       el.getAnimations().forEach(a=>a.cancel());
       el.animate([{opacity:0,transform:'translateY('+(same?8:i?15:24)+'px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:same?290:560,delay:i*55,fill:'backwards',easing:'cubic-bezier(.16,.76,.24,1)'})
     }
   }
 }
 function labels(){
   const on=!film.paused&&!film.ended,ended=film.ended||coordTime>end-.027;
   const key=ended?'#spin':on?'#pauseMark':'#play';
   const use=toggle.querySelector('use');if(use.getAttribute('href')!==key)use.setAttribute('href',key);
   toggle.title=ended?tr('重播协作短片','Replay fleet film'):on?tr('暂停协作短片','Pause fleet film'):tr('连续播放','Play continuously');
   toggle.setAttribute('aria-label',toggle.title);
   toggle.setAttribute('aria-pressed',String(on));
   screen.classList.toggle('hasEnded',ended)
 }
 function paint(t){
   t=clamp(0,t||0,end);coordTime=t;
   if(!drag)seek.value=Math.round(t*1000);
   seek.style.setProperty('--elapsed',(100*t/end).toFixed(3)+'%');
   const code='00:'+pad(Math.floor(t))+' / 00:19';
   if(clock.textContent!==code)clock.textContent=code;
   textFor(stops.index(t));followTime(t)
 }
 function tick(now,meta){
   player=0;
   if(!(live&&!dispatch&&!held&&!document.hidden&&!drag&&!film.paused))return;
   stops.check();
   if(film.paused){paint(film.currentTime);return}
   paint(meta?.mediaTime??film.currentTime);
   player=film.requestVideoFrameCallback?film.requestVideoFrameCallback(tick):requestAnimationFrame(tick)
 }
 function stop(){
   if(player){
    if(film.cancelVideoFrameCallback)film.cancelVideoFrameCallback(player);else cancelAnimationFrame(player);
    player=0
   }
   film.pause()
 }
 function run(){
   if(!live||dispatch||held||document.hidden||drag||selected!==-1||!play||fallback||document.querySelector('dialog[open]')){
    stop();labels();return
   }
   if(film.paused){
    const ticket=++mediaTicket;
    film.play()?.catch(e=>{
      if(ticket!==mediaTicket||e.name==='AbortError')return;
      if(e.name==='NotAllowedError'&&!film.muted){film.muted=true;run();return}
      play=false;labels()
    })
   }
   if(!player)tick();
   labels()
 }
 function inspect(i){
   selected=i;if(i!==-1)hover=-1;
   run();paint(fallback?coordTime:film.currentTime);
 }
 function jump(t,advance=play){
   stops.select(stops.at(t));
   selected=hover=-1;play=advance;
   if(fallback)film.poster='assets/formation'+(t>=11.22?'-20':t>=5.97?'-10':'')+'.jpg?v=uhd1';
   else{film.currentTime=t}
   paint(t);run()
 }
 function switchPlay(){
   if(!live||fallback||dispatch)return;
   if(film.ended||coordTime>end-.03){jump(0,true);stops.release();return}
   if(selected>=0){play=true;inspect(-1);return}
   play=film.paused;
   if(play)stops.release();
   run()
 }
 function pointerMoved(){
   if(!clean)return;
   screen.classList.remove('stillWatching');clearTimeout(idleTimer);
   idleTimer=setTimeout(()=>{if(clean)screen.classList.add('stillWatching')},1500)
 }
 screen.addEventListener('pointermove',pointerMoved,{passive:true});
 function onlyMovie(on){
   clean=on;clearTimeout(idleTimer);screen.classList.remove('stillWatching');
   if(clean)pointerMoved();
   page.classList.toggle('uncluttered',on);
   screen.classList.toggle('onlyMovie',on);full.setAttribute('aria-pressed',String(on));
   for(const el of [q('.roster'),q('.wideDock'),group,document.querySelector('header')])el.inert=on;
   restore.hidden=!on;
   if(on){hover=-1;selected=-1;play=true;if(coordTime>end-.03&&!fallback)jump(0);stops.release();run();restore.focus({preventScroll:true})}
   else if(live&&!dispatch&&full.offsetWidth)full.focus({preventScroll:true});
   paint(coordTime)
 }
 jumps.forEach((b,k)=>b.onclick=()=>jump((fallback?[0,7.44,15.66]:[0,6.43,12.57])[k],!reduced.matches));
 toggle.onclick=switchPlay;film.onclick=()=>{if(clean)onlyMovie(false);else switchPlay()};
 full.onclick=()=>onlyMovie(true);restore.onclick=()=>onlyMovie(false);close.onclick=()=>{inspect(-1);if(open.offsetWidth)open.focus({preventScroll:true})};
 seek.addEventListener('pointerdown',e=>{if(fallback)return;drag=true;selected=hover=-1;seek.setPointerCapture?.(e.pointerId);run()});
 seek.addEventListener('input',()=>{if(fallback)return;selected=-1;const t=Number(seek.value)/1000;stops.select(stops.at(t));film.currentTime=t;paint(t)});
 function release(){if(!drag)return;drag=false;run()}
 for(const kind of ['pointerup','pointercancel','lostpointercapture','change','blur'])seek.addEventListener(kind,release);
 film.addEventListener('play',()=>{if(!player)tick();labels()});film.addEventListener('pause',()=>{if(live&&!dispatch&&!drag&&!fallback)paint(film.currentTime);labels()});
 film.addEventListener('seeked',()=>{if(!fallback&&!drag)paint(film.currentTime);labels()});
 film.addEventListener('ended',()=>{play=false;paint(end);labels();if(clean)onlyMovie(false)});
 film.addEventListener('error',()=>{
   fallback=true;screen.classList.add('stillFlight');q('#missingFilm').hidden=false;
   const t=[0,7.44,15.66][Math.max(chapter,0)];jump(t,false)
 });
 function showScene(){
   if(clean&&(!live||dispatch))onlyMovie(false);
   const ocean=live&&!dispatch;
   page.classList.toggle('onOcean',ocean);
   screen.hidden=dispatch;chart.hidden=!dispatch;
   sim.visible(live&&dispatch);
   if(held)sim.suspend();else if(live&&dispatch)sim.resume();
   if(ocean&&!ready){
     ready=true;film.poster=film.dataset.poster;film.muted=!document.getElementById('music').matches('[aria-pressed=true]');film.src=film.dataset.file;film.load()
   }
   if(ocean){
     layout();paint(fallback?coordTime:film.currentTime);
     if(!openOnce){openOnce=true;if(!reduced.matches)q('.roster').animate([{opacity:0,translate:'0 14px'},{opacity:1,translate:'0 0'}],{duration:685,easing:'cubic-bezier(.16,.76,.24,1)'})}
   }
   run()
 }
 document.addEventListener('visibilitychange',run);
 document.addEventListener('keydown',e=>{
   if(!live||dispatch||e.defaultPrevented||document.querySelector('dialog[open]'))return;
   if(e.key==='Escape'){
    if(clean){onlyMovie(false);e.preventDefault()}else if(selected>=0){inspect(-1);e.preventDefault()}
   }else if(e.code==='Space'&&(!e.target.closest('a,button,input')||clean)){e.preventDefault();if(!e.repeat)switchPlay()}
 });
 return {
   visible(on){
    if(live===on)return;
    live=on;held=false;
    if(!live){drag=false;selected=hover=-1;openOnce=false}
    else if(!dispatch&&!fallback&&ready&&(film.ended||film.currentTime>=end-.03)){
     stops.select(0);film.currentTime=0;coordTime=0;play=!reduced.matches
    }
    showScene()
   },
   language(value){
    en=value;sim.language(en);labels();
    cueA.firstElementChild.textContent=tr('03  减速','03  Yielding');
    cueB.firstElementChild.textContent=tr('04  先行','04  Passing');
    boats.forEach((b,i)=>b.setAttribute('aria-label',tr('查看 '+pad(i+1)+' 号分工','Inspect robot '+pad(i+1))));
    textFor(Math.max(chapter,0),true);followTime(coordTime)
   },
   switchTo(next,reset=false){
    if(!next&&reset&&ready)jump(0,!reduced.matches);
    if(next===dispatch)return;
    dispatch=next;showScene();
   },
   get inSimulation(){return dispatch},
   get part(){return dispatch?sim.part:Math.max(0,chapter)},
   suspend(){held=true;sim.suspend();run()},
   resume(){held=false;sim.resume();run()}
 }
}

