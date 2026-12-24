/* The site's interactive view uses exactly the local mission geometry from
   the film chart. No network requests, vessel controls or live telemetry. */
function createDispatch09(){
 'use strict';
 const R=document.getElementById('link'),q=k=>R.querySelector(k);
 const C=q('#linkCanvas'),g=C.getContext('2d',{alpha:false});
 const D=Chart09,G=FleetGeometry,K=FleetClock,{mix,clamp,dist,mouth}=G;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const send=q('#linkSend'),fail=q('#linkLoss'),modes=q('#linkMode');
 const initial=G.selection(D),unitNote=q('#unitNote');
 const deck=new Image(),sea=new Image(),clear=new Image();
 // Each frame carries a pair of exposures of exactly the same waves.
 const waves=document.createElement('video');
 waves.muted=true;waves.loop=true;waves.playsInline=true;waves.preload='metadata';
 let streaming=false,videoIssue=false,withLight=false;
 function tide(){
  const wanted=!!(active()&&job&&!reduced.matches&&!videoIssue&&(playing||clock.finished||armed));
  if(wanted===streaming)return;
  streaming=wanted;
  if(!wanted){waves.pause();return}
  if(!waves.hasAttribute('src'))waves.src='assets/chart09.mp4';
  waves.play().catch(()=>{if(streaming&&waves.error)videoIssue=true})
 }
 waves.addEventListener('error',()=>{videoIssue=true;streaming=false;paint()});
 // Resting routes keep their surface motion without a busy polling loop.
 if(waves.requestVideoFrameCallback){
  const present=()=>{if(streaming&&active()&&!movement()&&!drag)paint();waves.requestVideoFrameCallback(present)};
  waves.requestVideoFrameCallback(present)
 }
 const fmt=i=>String(i).padStart(2,'0'),TAU=2*Math.PI;
 const white='#fff',warning='#f2c79a';
 const tr=(z,e)=>en?e:z;
 const set=(k,s)=>{let el=typeof k==='string'?q(k):k;if(el.textContent!==s)el.textContent=s};
 let en=false,visible=false,held=false,drag=null,selected=0,notice='',expiry=0;
 let time=0,epoch=1,task=0,leader=5,network,loss=null,mode='both',zone=initial;
 let job,clock,arcs,outline,stone=null,elapsed=0,armed=true,playing=false,demo=false,happened=false;
 let W=1,H=1,dpr=1,s=1,cx,cy,frameId=0,prev=0,boats=[],lastLabel='';
 const map=([x,y])=>[cx+s*x,cy-s*y],world=([x,y])=>[(x-cx)/s,(cy-y)/s];
 const active=()=>visible&&!held&&!document.hidden&&!window.opening?.active;
 const movement=()=>playing&&!drag&&(!clock.finished||loss||armed);
 const durationOf=type=>job.part.find(x=>x.type===type)?.duration||0;
 const startOf=type=>{let a=0;for(const p of job.part){if(p.type===type)break;a+=p.duration}return a};
 const runningEdge=()=>clock.plan.part[clock.index].type;
 const online=id=>network[id-1].online;
 const linkPair=()=>!online(1)||!online(10);
 const assignments=()=>network.map(u=>u.online);
 function role(id){
  if(!online(id))return tr('失联，保留上次报告的位置','Offline. Last reported position.');
  const owner=leader===id?tr('协调机 · ','Coordinator · '):'';
  if(job.arcs.some(a=>a.id===id)){
   const waiting=runningEdge()==='edge'&&linkPair();
   return owner+(waiting?tr('等待搭档重连','Waiting for partner'):runningEdge()==='edge'?tr('沿边界负责半圈','One half of the perimeter'):runningEdge()==='clear'?tr('驶离分道入口','Leaving the entrance'):tr('沿边作业已交接','Perimeter complete'))
  }
  const lane=job.points.findIndex(a=>a.id===id);
  if(lane===-1)return owner+tr('待命，仍参与通信','Standing by and sharing reports');
  if(clock.ends[id-1]>=clock.total-1e-5)return owner+tr('本航道结束','Lane complete');
  return owner+tr('第 '+(lane+1)+' 道','Lane '+(lane+1))+' · '+(['edge','clear'].includes(runningEdge())?tr('等待入口空出','Waiting for access'):boats[id-1]?.on?tr('收油中','Collecting'):tr('转场','In transit'))
 }
 function explain(){
  const n=job.points.length,p=job.participants;
  const intro={
   both:tr('两台先沿油区外缘各走半圈。等它们让出入口，'+(n===8?'另八台':n+' 台')+'再沿各自的航道进入。航道长短取决于油膜的轮廓。','Two robots each trace half the boundary. Once they leave the entrance, '+n+' more take separate lanes. The outline of the slick sets each lane’s length.'),
   rim:tr('01 和 10 从边界两端出发，同向前进。它们互报已走过的弧段。如果一台失联，另一台就在原地等它。','Robots 01 and 10 start at opposite ends of the boundary. They report how far each has travelled. If one loses contact, its partner waits.'),
   line:tr(p+' 台沿同一方向推进，相邻两台共享位置和间距。只有进入两臂之间的浮油才被收走。相邻机器之间留下的油带，交给下一排。',p+' robots advance in parallel and share their positions. Oil between the guide arms is collected. Gaps between neighbours stay visible for the next pass.'),
   inside:tr('把油膜边界与平行航线相交，得到 '+n+' 条长短不同的作业带。经过空白水面时暂停收油，进入下一段再继续。','The chart intersects the boundary with parallel tracks to form '+n+' lanes. Each robot collects on its assigned intervals and travels between them.')
  };
  set('#linkLead',intro[job.kind]);
 }
 function message(){
  const phase=runningEdge(),n=network.filter(u=>u.online).length;
  const status=tr(n+' 台在线',n+' online')+'   ·   '+tr(fmt(leader)+' 协调','Lead '+fmt(leader));
  set('#linkStats',loss&&!loss.elected?tr('等待确认 · '+n+' 台在线','Confirming · '+n+' online'):status);
  let a='',b='';
  const guide=tr('拖动圈选浮油，点选船查看分工。','Draw over oil to plan. Select a robot for its role.');
  if(notice&&time<expiry){a=tr('海图','Chart');b=notice}
  else if(loss){
   const last=fmt(loss.id);
   if(!loss.elected){
    a=tr(last+' 未响应',last+' offline');
    b=tr('成员核对任务版本，已收到 '+loss.votes+' 份确认，至少需要 6 份。','Checking the shared plan. '+loss.votes+' of 6 confirmations received.')
   }else{
    a=tr(fmt(leader)+' 接替',fmt(leader)+' takes over');
    b=tr(last+' 停在上次报告的位置。'+(phase==='edge'&&linkPair()?'沿边搭档等待重连。':'独立航道继续作业。'),last+' holds its position. '+(phase==='edge'&&linkPair()?'Its partner waits.':'Independent lanes continue.'))
   }
  }else if(clock.finished){
   a=tr('本轮结束','Pass complete');
   b=job.kind==='rim'?tr('两台已沿外缘各走半圈。还需分道处理内部浮油。','The rim is complete. Oil inside still needs a lane sweep.'):tr('油区内露出蓝色航迹。深色油带留给错位的后排补收。','Blue tracks mark the sweep. Dark strips remain for the next row.')
  }else if(armed){
   a=tr(job.participants+' 台待命',job.participants+' ready');
   b=job.warning?tr(job.warning,'Plan adjusted for the selected area.'):guide
  }else if(phase==='clear'){
   a=tr('让出入口','Yielding');b=tr('两台都驶出入口后，内部组才会出发。','The lanes open after both perimeter robots leave.')
  }else if(phase==='approach'){
   a=tr('进入航道','Approach');b=tr('各机前往入场点，转场不计入作业。','Approach travel does not count as recovery.')
  }else{
   a=phase==='edge'?tr('沿边作业','Perimeter'):tr('分道作业','Collecting');
   b=phase==='edge'?tr('01 与 10 互报进度。可在油区内拖动，圈选新任务。','01 and 10 share progress. Draw a new zone on the chart.'):tr('仅清除两臂之间的浮油。点选一台，查看分工。','Only the intake width clears. Select a robot to see its role.')
  }
  set('#linkPhase',a);set('#linkHint',b);
  const finished=clock.finished&&!loss,icon=finished?'spin':playing?'pauseMark':'play';
  if(lastLabel!==icon){send.querySelector('use').setAttribute('href','#'+icon);lastLabel=icon}
  set(send.querySelector('span'),finished?tr('重播方案','Replay'):playing?tr('暂停演示','Pause'):armed?tr('下发航线','Dispatch'):tr('继续演示','Resume'));
  set(fail,loss?loss.elected?loss.extend?tr(fmt(loss.id)+' 归队','Reconnect '+fmt(loss.id)):tr('延长失联','Keep offline'):tr('核对任务中','Checking plan'):tr('模拟失联','Simulate loss'));
  fail.disabled=!!(loss&&!loss.elected)||finished;
  q('#mapProgress i').style.transform='scaleX('+clamp(clock.time/clock.total)+')';
  if(selected){set(unitNote.querySelector('span'),fmt(selected)+'   '+role(selected))}
  R.dataset.mission=job.kind;R.dataset.phase=finished?'done':armed?'ready':phase;R.dataset.leader=String(leader);
  R.dataset.online=String(n);R.dataset.sent=String(!armed);R.dataset.units=job.participants;
 }
 function flash(txt,t=3.2){notice=txt;expiry=time+t;message();request()}
 function queue(z,k,preview=false){
  let p;
  try{
   p=G.plan(D,z,k);
   if(!G.acceptable(D,p)&&['both','rim'].includes(p.kind)){
    p=G.plan(D,z,'inside');p.warning='选区不够宽，已改用分道。'
   }
   if(!G.acceptable(D,p))throw new Error('船体或导流臂间距不足，请扩大选区。')
  }catch(error){modes.value=mode;flash(tr(error.message,'Choose a larger area with room for the guide arms.'));return false}
  job=p;mode=p.kind;zone=z;modes.value=mode;
  clock=K.init(job);time=0;elapsed=0;leader=5;epoch=1;loss=null;happened=false;
  armed=true;demo=preview;playing=preview;notice='';expiry=0;
  network=Array.from({length:10},(_,i)=>({id:i+1,online:true,epoch,version:task,ack:0}));
  selected=0;unitNote.hidden=true;
  arcs=job.arcs.map(({id,path})=>{
   const strip=[];
   for(let j=0;j<=860;j++){const B=G.shape(D,job,'edge',j/860);strip.push(intake(mouth(D,B[id-1])))}
   return strip
  });
  outline=job.outline;stone=null;explain();paint();request();return true
 }
 function issue(){
  task++;armed=false;playing=true;notice='';elapsed=0;
  for(const u of network)if(u.online){u.version=task;u.epoch=epoch;u.ack=u.id}
  message();request()
 }
 function interrupt(){
  if(armed)issue();
  happened=true;network[leader-1].online=false;
  loss={id:leader,at:time,elected:false,extend:false,votes:0};
  playing=true;notice='';request()
 }
 function reconnect(){
  if(!loss||!loss.elected)return;
  const id=loss.id,u=network[id-1];u.version=task;u.epoch=epoch;u.ack=leader;u.online=true;
  loss=null;flash(tr(fmt(id)+' 已同步任务，作为成员归队。',fmt(id)+' syncs the plan and rejoins as a member.'),2.36)
 }
 function election(){
  if(!loss)return;
  const t=time-loss.at;
  if(!loss.elected){
   const peers=network.filter(u=>u.online&&u.version===task&&u.epoch===epoch);
   loss.votes=Math.min(peers.length,Math.floor(t/.245));
   if(loss.votes>=6){
    const candidate=peers.sort((a,b)=>((a.id-leader+10)%10)-((b.id-leader+10)%10))[0];
    leader=candidate.id;epoch++;
    for(const u of peers){u.epoch=epoch;u.ack=leader}
    loss.elected=true
   }
  }
  if(t>=4.19&&loss.elected&&!loss.extend)reconnect()
 }
 function loop(now){
  frameId=0;if(!active())return;
  let dt=prev?Math.min(.10,Math.max(0,(now-prev)*.001)):0;prev=now;
  if(movement()){
   time+=dt;elapsed+=dt;
   if(armed&&time>1.92)issue();
   if(!armed){
    if(demo&&!happened&&runningEdge()==='inner'&&clock.time>startOf('inner')+.87)interrupt();
    election();
    K.step(D,clock,dt*1.21,assignments(),G);
    if(clock.finished&&!loss)playing=false
   }
  }else if(!playing&&notice&&time<expiry)time+=dt;
  paint();
  if(movement()||(!playing&&notice&&time<expiry))request();else prev=0
 }
 function request(){tide();if(active()&&!frameId)frameId=requestAnimationFrame(loop)}
 function fit(){
  W=C.clientWidth;H=C.clientHeight;if(!W||!H)return;
  dpr=Math.min(2,Math.max(1,Math.sqrt(2260000/(W*H))),Math.max(1.38,window.devicePixelRatio||1));C.width=Math.round(W*dpr);C.height=Math.round(H*dpr);
  s=Math.min(W/134,H/102);cx=W*.5;cy=H*.473;stone=null;paint();request()
 }
 // Geometry is always plotted in the same chart space, including across
 // display resizes. Restore a cell only if its actual intake swept it.
 function polygon(points,close=false){
  let path=new Path2D();
  points.forEach((p,i)=>i?path.lineTo(...map(p)):path.moveTo(...map(p)));
  if(close)path.closePath();return path
 }
 function line(points,color,width=1,pattern=[],close=false){
  if(points.length<2)return;
  g.beginPath();g.setLineDash(pattern);g.lineWidth=width;g.strokeStyle=color;g.stroke(polygon(points,close));g.setLineDash([])
 }
 function photo(img){
  if(withLight){
   const h=waves.videoHeight/2;
   g.drawImage(waves,0,img===sea?0:h,waves.videoWidth,h,cx-104*s,cy-58.5*s,208*s,117*s);return true
  }
  if(!img.naturalWidth)return false;
  g.drawImage(img,cx-104*s,cy-58.5*s,208*s,117*s);return true
 }
 function unmask(p){
  g.save();g.clip(p);
  if(!photo(clear)&&sea.naturalWidth){
   // The clear margin is the same ocean. This fallback is only visible
   // if the matching second exposure has not decoded yet.
   const w=sea.naturalWidth;
   g.drawImage(sea,w*.756,0,w*.19,sea.naturalHeight,cx-104*s,cy-58.5*s,208*s,117*s)
  }
  g.restore()
 }
 // Ragged fringes belong to the water parcel. They are inset from the
 // registered mouth, and never regenerated as time or the view changes.
 function margin(x,y){
  const n=Math.sin(2.75*y-.81*x+Math.sin(1.79*x+.68*y)*2.1);
  const b=Math.sin(1.215*x-1.25*y+n*.71);
  const f=Math.sin(6.08*y+4.8*x+2.67*b)*.073+Math.sin(13.9*y-3.27*x)*.072;
  return Math.max(.005,.157+.124*n+.164*b+f)
 }
 function intake([a,b]){
  const w=Math.max(.01,dist(a,b));
  return [mix(a,b,margin(...a)/w),mix(b,a,margin(...b)/w)]
 }
 function lanes(){
  const band=new Path2D();
  for(const row of job.points)for(const [a,b]of row.segments){
   const n=Math.ceil((b-a)*6),l=[],r=[];
   for(let j=0;j<=n;j++){
    const t=a+(b-a)*j/n,u=row.x-D.jaw,v=row.x+D.jaw;
    l.push([u+margin(u,t),t]);r.push([v-margin(v,t),t])
   }
   band.addPath(polygon(l.concat(r.reverse()),true))
  }
  return band
 }
 function swept(){
  if(armed||clock.time<=0)return;
  g.save();g.clip(polygon(outline,true));
  for(let k=0;k<job.arcs.length;k++){
   const n=job.arcs[k].id-1,u=clamp(clock.ends[n]/durationOf('edge')),v=arcs[k];
   if(!u)continue;
   let strip=v.slice(0,1+Math.floor(u*(v.length-1)));
   if(u<1)strip.push(intake(mouth(D,boats[n])));
   const band=polygon([...strip.map(a=>a[0]),...strip.map(a=>a[1]).reverse()],true);
   unmask(band)
  }
  const panels=new Path2D(),inlets=new Path2D();inlets.rect(0,0,W,H);let wet=false;
  for(const row of job.points){
   const u=clamp((clock.ends[row.id-1]-startOf('inner'))/durationOf('inner'));if(!u)continue;
   const y=(job.kind==='line'?job.lo+(job.hi-job.lo)*u:row.start+(row.end-row.start)*u)+D.nose;
   // On a straight lane oil stays inside the V until the converging
   // skirts deliver it to the belt. Already cleared areas stay clear.
   const x=row.x;
   inlets.addPath(polygon([[x-D.jaw,y],[x+D.jaw,y],[x+.76,y-2.76],[x-.76,y-2.76]],true));
   for(const [a,b]of row.segments){
    const tip=Math.min(b,y);if(tip<=a)continue;
    const [x0,y0]=map([row.x-D.jaw,tip]);
    panels.rect(x0,y0,2*D.jaw*s,(tip-a)*s);wet=true
   }
  }
  if(wet){g.clip(inlets,'evenodd');g.clip(stone??=lanes());unmask(panels)}
  g.restore()
 }
 function course(){
  const pen=Math.max(1,.202*s);
  const edge=runningEdge()==='edge';
  if(clock.finished)return;
  g.save();
  if(!zone.full){
   g.fillStyle='#0620316d';const p=polygon(outline,true);p.rect(-1,-1,W+2,H+2);g.fill(p,'evenodd')
  }
  if(!zone.full||armed||edge)line(outline,zone.full?'#ddf3ff75':'#f5fdffdf',.8*pen,[],true);
  if(edge)for(const p of job.arcs){
   const i=Math.floor(clamp(clock.ends[p.id-1]/durationOf('edge'))*(p.path.length-1));
   const ps=p.path.slice(i);
   if(ps.length>1)line(ps,'#ffffffcd',1.16*pen,[2.54*pen,3.05*pen])
  }
  if(runningEdge()==='clear')for(const p of job.arcs){
    const u=clamp((clock.ends[p.id-1]-durationOf('edge'))/durationOf('clear'));
    line(p.leave.slice(Math.floor(u*(p.leave.length-1))),'#fff8',pen,[1.82*pen,3.4*pen])
  }
  g.globalAlpha=armed?.86:edge?.15:1;
  for(const row of job.points){
   const y=boats[row.id-1].p[1]+D.nose;
   for(const [a,b]of row.segments){
    const stop=Math.max(y,a);if(b<=stop+.03)continue;
    line([[row.x,stop],[row.x,b]],'#ffffff94',pen,[2.55*pen,3.19*pen]);
    if(b-stop>3.3&&!edge)line([[row.x-.69,b-1.3],[row.x,b],[row.x+.69,b-1.3]],'#fffefaeb',pen)
   }
  }
  g.restore()
 }
 function messageArc(a,b,u){
  if(!boats[a-1]||!boats[b-1]||u<=0||u>=1||!online(a)||!online(b))return;
  const p=map(boats[a-1].p),r=map(boats[b-1].p),h=Math.min(dist(p,r)*.21,s*6.2);
  const q=[(p[0]+r[0])/2,(p[1]+r[1])/2-h];
  const pt=t=>mix(mix(p,q,t),mix(q,r,t),t);
  const k=Math.sin(Math.PI*u)**.5;
  g.save();g.globalAlpha=k;g.lineCap='round';g.lineWidth=Math.max(.82,s*.16);g.strokeStyle='rgba(255,255,255,.58)';
  g.beginPath();g.moveTo(...p);g.quadraticCurveTo(...q,...r);g.stroke();
  let j=pt(Math.max(0,u-.19)),tip=pt(u);
  const trail=g.createLinearGradient(...j,...tip);trail.addColorStop(0,'#fff0');trail.addColorStop(1,'#fff');
  g.strokeStyle=trail;g.lineWidth=1.57;g.beginPath();g.moveTo(...j);
  for(let k=1;k<=8;k++)g.lineTo(...pt(Math.max(0,u-.19+.19*k/8)));g.stroke();
  g.shadowColor='#c2f1ff';g.shadowBlur=7;g.fillStyle=white;g.beginPath();g.arc(...tip,Math.max(1.6,.386*s),0,TAU);g.fill();g.restore()
 }
 function radios(){
  if(reduced.matches||clock.finished)return;
  if(loss){
   const peers=network.filter(a=>a.online&&a.id!==(loss.elected?leader:loss.id)).map(q=>q.id);
   const target=loss.elected?leader:peers.slice().sort((a,b)=>((a-loss.id+10)%10)-((b-loss.id+10)%10))[0];
   const near=peers.filter(a=>a!==target);
   for(let i=0;i<near.length;i++){
    const u=(time-loss.at-(loss.elected?1.55:0)-.14*i)/.51;
    if(loss.elected)messageArc(target,near[i],u);else messageArc(near[i],target,u)
   }
  }else if(armed){
   for(let j=0;j<4;j++){messageArc(1+j,2+j,(time-j*.27)/.68);messageArc(10-j,9-j,(time-j*.27)/.68)}
  }else if(runningEdge()==='edge'){
   const t=elapsed%4.24;messageArc(1,10,t/1.18);messageArc(10,1,(t-2.12)/1.18)
  }else if(job.points.length>1){
   const k=Math.floor(elapsed/1.06)%(job.points.length-1);
   const a=job.points[k].id,b=job.points[k+1].id;messageArc(a,b,(elapsed%1.06)/.86)
  }
 }
 function ship(b){
  const [x,y]=map(b.p),r=Math.PI*.5-b.rot,dis=!online(b.id),focus=selected===b.id;
  const standby=b.type==='idle';
  const v=clock.ends[b.id-1],go=!dis&&!armed&&v>0&&v<clock.total&&
   (b.type==='edge'?['edge','clear'].includes(runningEdge())&&!(runningEdge()==='edge'&&linkPair()):b.type==='inner'&&v>=startOf('approach'));
  g.save();g.translate(x,y);g.rotate(r);g.scale(s,s);
  if(go&&!reduced.matches){
   // Pausing freezes the wake where it was. No light triangles
   // or moving lines are used to mark the cleared part of the sea.
   const t=time+3.17*b.id;
   for(const side of [-1,1]){
    const wave=g.createLinearGradient(0,3.2,0,8.77);
    wave.addColorStop(0,'#ebfcffb5');wave.addColorStop(.3,'#d5f7ff30');wave.addColorStop(1,'#8bdbf000');
    g.strokeStyle=wave;g.lineWidth=.39;
    for(let j=-1;j<=1;j++){
     g.beginPath();
     for(let u=0;u<=19;u++){
      let d=.26*u;
      const v=side*(1.15+.092*d+.086*d*j+.122*Math.sin(j*3.11+d*2.-t*5.1));
      g.lineTo(v,3.24+d+.13*Math.sin(d*2.+j+t*3.3))
     }
     g.stroke()
    }
    for(let j=0;j<24;j++){
     let a=(t*.86+j*.149517)%1;
     const v=1.15+a*(.54+.85*Math.sin(j*1.65+side*2.27))+.137*Math.cos(j*4.2+side);
     g.globalAlpha=(1-a)*.73;g.fillStyle='#f1fbff';g.beginPath();g.arc(side*v,3.46+a*4.9,.051+.095*(1-a),0,TAU);g.fill()
    }
    g.globalAlpha=1
   }
  }
  g.globalAlpha=dis?.49:standby&&!focus?.65:1;
  if(deck.naturalWidth){
   g.shadowColor='#041825ce';g.shadowBlur=1.9*dpr;g.shadowOffsetY=1.38*dpr;g.drawImage(deck,-3.31,-5.69,6.62,9.34)
  }else{
   g.fillStyle='#eee';g.fillRect(-1.5,-2.77,3,6.4);g.beginPath();g.moveTo(-3,-5.5);g.lineTo(-1,-2.7);g.lineTo(1,-2.7);g.lineTo(3,-5.5);g.strokeStyle=white;g.lineWidth=.41;g.stroke()
  }
  g.restore();
  const flag=loss&&!loss.elected?0:leader;
  g.save();g.fillStyle=dis?warning:focus||b.id===flag?'#b2f6ff':'#fff';
  g.font=(focus||b.id===flag?'760 ':'590 ')+Math.max(9,Math.min(15,s*2.22))+'px Manrope,Arial,sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.shadowColor='#03101b';g.shadowBlur=4*dpr;g.shadowOffsetY=dpr;
  const u=Math.min(H-9,y+Math.max(4.85*s,Math.abs(Math.sin(r))*5.65*s)+Math.max(s*1.16,5.4));
  if(!standby||focus||b.id===flag||dis)g.fillText(fmt(b.id),x,u);
  if(!standby&&(dis||focus||b.id===flag)){
   g.fillRect(x-1.05*s,u+Math.max(6,s*1.64),2.1*s,1.56)
  }
  g.restore()
 }
 function paint(){
  if(!job)return;
  boats=K.units(D,clock,G);message();
  if(!active()||!W||!H||!cx)return;
  withLight=!videoIssue&&!reduced.matches&&waves.readyState>=2&&waves.videoWidth>0;
  if(withLight!==!!(R.dataset.sea==='moving'))R.dataset.sea=withLight?'moving':'still';
  g.setTransform(dpr,0,0,dpr,0,0);g.globalAlpha=1;g.fillStyle='#21556b';g.fillRect(0,0,W,H);photo(sea);
  g.lineCap='round';g.lineJoin='round';swept();
  if(!drag){course();radios()}
  for(const b of boats)ship(b);
  if(drag&&drag.points.length>1){
   const p=polygon(drag.points,true);g.fillStyle='#eafaff1f';g.fill(p);line(drag.points,'#ffffff',1.86);
   line([drag.points[0],drag.points.at(-1)],'#fff8',1,[2,4])
  }
 }
 function chosen(j){selected=j;unitNote.hidden=!j;paint()}
 function pointer(e){const f=C.getBoundingClientRect();return world([e.clientX-f.left,e.clientY-f.top])}
 function hit(p){return boats.reduce((a,b)=>dist(b.p,p)<Math.max(4.5,14/s)&&(!a||dist(b.p,p)<dist(a.p,p))?b:a,null)}
 C.addEventListener('pointerdown',e=>{
  if(!active()||e.button!==0||drag)return;
  C.setPointerCapture(e.pointerId);drag={id:e.pointerId,points:[pointer(e)],ran:playing};prev=0;
 });
 C.addEventListener('pointermove',e=>{
  const p=pointer(e);
  if(!drag){C.style.cursor=hit(p)?'pointer':'crosshair';return}
  if(e.pointerId===drag.id&&dist(drag.points.at(-1),p)>.62){drag.points.push(p);paint()}
 });
 function endStroke(e,cancel){
  if(!drag||e.pointerId!==drag.id)return;
  const path=drag.points;drag=null;prev=0;
  if(!cancel){
   if(path.length<4||Math.max(...path.map(x=>dist(x,path[0])))<2.9){
    const b=hit(path[0]);if(b)chosen(selected===b.id?0:b.id);
    else if(selected)chosen(0);
    else flash(tr('按住并拖动，圈出想清理的浮油。','Drag around the oil you want to collect.'))
   }else try{
     const z=G.selection(D,path);queue(z,mode,false)
   }catch(err){flash(tr(err.message,'Draw a larger closed area inside the oil slick.'))}
  }
  paint();request()
 }
 C.addEventListener('pointerup',e=>endStroke(e,false));
 for(const k of ['pointercancel','lostpointercapture'])C.addEventListener(k,e=>endStroke(e,true));
 C.addEventListener('keydown',e=>{
   if(e.key==='Escape'){chosen(0);return}
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();const n=/Left|Up/.test(e.key)?-1:1;chosen(selected?(selected+9+n)%10+1:n>0?1:10)
   }
 });
 unitNote.querySelector('button').onclick=()=>chosen(0);
 modes.onchange=()=>queue(zone,modes.value,false);
 send.onclick=()=>{
  if(clock.finished&&!loss){queue(zone,mode,false);issue()}
  else if(!playing&&armed)issue();
  else{playing=!playing;prev=0;message();request()}
 };
 fail.onclick=()=>{
  if(!loss)interrupt();
  else if(loss.elected){if(loss.extend)reconnect();else loss.extend=true}
  paint()
 };
 q('#linkReset').onclick=()=>queue(initial,'both',false);
 function schedule(){tide();prev=0;cancelAnimationFrame(frameId);frameId=0;if(active()){fit();request()}}
 new ResizeObserver(fit).observe(C);
 document.addEventListener('visibilitychange',schedule);
 function prepare(){
  if(job)return;
  for(const [im,src] of [[sea,'soundings.jpg'],[clear,'water09.jpg'],[deck,'craft-top.webp']]){
   im.onload=()=>{if(active())paint()};im.src='assets/'+src
  }
  queue(initial,'both',!reduced.matches);
 }
 return {
  visible(on){if(on===visible)return;visible=on;held=false;if(on)prepare();else{drag=null;selected=0;unitNote.hidden=true}schedule()},
  language(v){en=v;if(job){notice='';explain();paint()}},
  suspend(){held=true;schedule()},resume(){held=false;schedule()}
 }
}

