// Track the inner tips in the frame used by the chart. Port and starboard
// are recorded together, so a turn never creates a round brush or a floating
// cone of cleared oil. The field used for reassignment uses these same quads.
function intakeTips09(x,y,ang,beam){
 const ax=Math.sin(ang),ay=-Math.cos(ang),f=.651*beam,half=.449*beam;
 const a=x+ax*f,b=y+ay*f;
 return [a,b,a+ay*half,b-ax*half,a-ay*half,b+ax*half]
}
function swept09(segment){
 const path=new Path2D();
 function triangle(ax,ay,bx,by,cx,cy){
  path.moveTo(ax,ay);
  if((bx-ax)*(cy-ay)>(by-ay)*(cx-ax)){path.lineTo(bx,by);path.lineTo(cx,cy)}
  else{path.lineTo(cx,cy);path.lineTo(bx,by)}
  path.closePath()
 }
 for(let j=1;j<segment.length;j++){
  const p=segment[j-1],q=segment[j];
  triangle(p[2],p[3],p[4],p[5],q[2],q[3]);
  triangle(q[2],q[3],q[4],q[5],p[4],p[5])
 }
 return path
}
// Storyboarded fleet simulation. All positions use a 900 × 600 chart.
// Each station provides a start, a search window and sparse bends in the
// visible plume. Sampling and duplicate resolution run on the rendered field.
function fleetMission(index){
 const key=['early','mid','late'][index],field=window.SLICK[key];
 const {min,max,hypot,atan2,round,sin,cos,PI}=Math;
 const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]),clamp=v=>min(1,max(v,0));
 const mix=(a,b,t)=>a+(b-a)*t,blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
 const smooth=t=>(t=clamp(t),t*t*(3-2*t));
 const marks=[
  [
   [[285,193],[366,136],[409,144],[447,185],[452,203]],
   [[434,357],[510,311],[550,377],[597,426],[665,439],[724,429]],
   [[609,236],[531,219],[516,152],[484,86]],
   [[663,307],[665,391],[734,382],[788,358],[806,341]],
   [[717,523],[806,463],[854,447],[856,417]]
  ],[
   [[262,355],[235,244],[171,184],[109,145],[56,124]],
   [[286,125],[322,211],[403,175],[435,176],[467,248],[511,317],[582,370]],
   [[410,302],[385,397],[436,435],[464,487],[493,551]],
   [[594,201],[591,300],[628,372],[677,409],[783,390],[838,346]],
   [[814,542],[755,486],[678,496],[633,470],[621,446]]
  ],[
   [[156,379],[232,310],[328,365],[398,382],[444,461],[484,548]],
   [[377,179],[317,248],[286,200],[185,116]],
   [[431,306],[428,381],[517,422],[547,477],[567,537]],
   [[599,111],[510,183],[534,258],[579,298],[607,344]],
   [[791,399],[731,481],[675,469],[646,423]]
  ]
 ][index];
 function center(p,r){
  let sx=0,sy=0,sw=0;
  for(let j=max(0,Math.floor((p[1]-r)/6));j<min(100,(p[1]+r)/6);j++)
   for(let i=max(0,Math.floor((p[0]-r)/6));i<min(150,(p[0]+r)/6);i++){
    const x=i*6+3,y=j*6+3,q=1-((x-p[0])**2+(y-p[1])**2)/(r*r);
    if(q<=0)continue;
    const w=q*field[j*150+i]**1.6;
    sx+=w*x;sy+=w*y;sw+=w
   }
  return sw?[sx/sw,sy/sw]:p
 }
 const stations=marks.map(row=>row[0]);
 const jobs=marks.map(row=>row.slice(1).map((p,i)=>center(p,i?32:43)));
 // Two overlapping fields of view. Neither assigned route takes precedence.
 const reports=marks.map((row,i)=>center(index===1&&i===2?blend(row[0],marks[1][1],.91):row[1],39));
 const groups=[];
 reports.forEach((spot,id)=>{
  let group=groups.find(g=>dist(g.at,spot)<40);
  if(!group)groups.push(group={at:spot,ids:[]});
  group.ids.push(id);group.at=blend(group.at,spot,1/group.ids.length)
 });
 const vacant=new Set(jobs.keys()),assigned=[],shared=groups.find(g=>g.ids.length>1);
 const nearest=(a,p,items)=>[...items].sort((i,j)=>dist(p,a[i])-dist(p,a[j]))[0];
 for(const g of groups){
  const task=nearest(jobs.map(x=>x[0]),g.at,vacant);
  assigned[nearest(stations,g.at,g.ids)]=task;
  vacant.delete(task)
 }
 stations.forEach((p,i)=>{if(assigned[i]==null){
  assigned[i]=nearest(jobs.map(j=>j[0]),p,vacant);vacant.delete(assigned[i])
 }});
 const winner=shared?nearest(stations,shared.at,shared.ids):0,other=shared?shared.ids.find(i=>i!==winner):2;
 const duration=[20,23,21][index],beam=49;
 // Smooth the bends and parameterize by distance, so turns do not change speed.
 function build(id){
  const task=assigned[id],track=[stations[id],...jobs[task]],path=[track[0]],len=[0];
  function push(p){len.push(len.at(-1)+dist(path.at(-1),p));path.push(p)}
  let start=track[0];
  for(let j=1;j<track.length;j++){
   const corner=track[j],end=j===track.length-1?corner:blend(corner,track[j+1],.5);
   const steps=Math.ceil((dist(start,corner)+dist(corner,end))/2);
   for(let k=1;k<=steps;k++){
    const t=k/steps;push(blend(blend(start,corner,t),blend(corner,end,t),t))
   }
   start=end
  }
  const length=len.at(-1),begin=index===0?[4.1,6.3,7.4,7.8,8.1][id]:index===1?7.45+[.32,0,.76,.14,.58][id]:[6.1,5.2,6.85,6.0,6.35][id],
   finish=duration-1-[.8,.25,0,.7,.38][id];
  function at(d){
   if(d<=0)return path[0];
   if(d>=length)return path.at(-1);
   let lo=0,hi=len.length-1;
   while(lo<hi-1){const m=(lo+hi)>>1;if(len[m]>d)hi=m;else lo=m}
   return blend(path[lo],path[hi],(d-len[lo])/(len[hi]-len[lo]))
  }
  function heading(d){const a=at(d-18),b=at(d+18);return atan2(b[0]-a[0],a[1]-b[1])}
  function intake(d){
   const [x,y]=at(d),angle=heading(d);
   return intakeTips09(x,y,angle,beam)
  }
  const swept=[];
  for(let d=0;d<length;d+=3)swept.push(intake(d));
  const look=reports[id],initial=atan2(look[0]-path[0][0],path[0][1]-look[1]);
  function state(t){
   const u=clamp((t-begin)/(finish-begin)),r=.13;
   const d=length*(u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-.5*r)/(1-r);
   const turn=smooth((t-(index===1&&id===2?5.55:Math.min(5.78,begin-1.46)))/(index===1&&id===2?2.53:1.46));
   const yaw=initial+((heading(d)-initial+3*PI)%(2*PI)-PI)*turn;
   const [x,y]=at(d),power=clamp(min(u,1-u)/r);
   return {x,y,yaw,power,d,at:intake(d)}
  }
  return {task,state,swept,target:jobs[task][0],length,finish}
 }
 return {key,tracks:stations.map((p,i)=>build(i)),duration,beam,winner,other,shared:shared?.at,reports}
}

function createFleet(){
 'use strict';
 const root=document.getElementById('fleet'),$=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
 const area=$('.survey'),canvas=$('#operation'),ctx=canvas.getContext('2d');
 const scrub=$('#scrub'),toggle=$('#fleetToggle'),compare=$('#compare'),box=$('#unitInfo'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const swipe=$('#waterCompare'),split=$('#waterSplit');
 function comparePosition(){
  const offset=Number(split.value)/10;
  swipe.style.setProperty('--split',offset+'%');
  swipe.classList.toggle('mostlyDone',offset<15);
  swipe.classList.toggle('mostlyBefore',offset>78);
  split.setAttribute('aria-valuetext',lang('左侧 '+Math.round(offset)+'% 显示原始油膜',Math.round(offset)+'% of the original slick visible'))
 }
 split.addEventListener('input',()=>{comparePosition();paint()});
 const scenes=['early','mid','late'].map((_,i)=>fleetMission(i)),cues=[0,3.35,5.76,8.45];
 let norm=1,model=scenes[norm],en=false,show=false,held=false,running=!reduced.matches;
 let t=reduced.matches?1:0,last=0,token=0,compareMode=false,selected=-1,phase=-1,reading='',cycle=0;
 let singleStep=true;
 const lang=(a,b)=>en?b:a,num=i=>String(i+1).padStart(2,'0'),clamp=x=>Math.max(0,Math.min(1,x));
 let branch=null,noteTimer=0,pinned=false;
 const manual=()=>branch!==null;
 const craft=new Image();let drawShip;
 craft.onload=()=>{drawShip=createCraft(craft);paint()};craft.src='assets/craft-top.webp';
 const hits=Array.from({length:5},(_,i)=>{
  const b=document.createElement('button');b.type='button';b.dataset.ship=i;
  b.onclick=()=>{selected=selected===i?-1:i;update(true);playback()};
  $('#shipHits').appendChild(b);return b
 });
 // Freeze both plates on the same frame. On a decode failure, fall back
 // to the matched still pair; never mix two different wave phases.
 const plates=new Map();
 function plate(key){
  if(plates.has(key))return plates.get(key);
  const poster=new Image(),v=document.createElement('video');
  poster.onload=paint;poster.src='assets/'+key+'.jpg?v=uhd1';
  v.muted=true;v.loop=true;v.playsInline=true;v.preload='auto';v.disablePictureInPicture=true;
  v.setAttribute('aria-hidden','true');v.src='assets/'+key+'.mp4?v=uhd1';
  v.onloadeddata=paint;v.onseeked=paint;
  $('.sea').appendChild(v);
  const a={poster,v};plates.set(key,a);return a
 }
 const live=()=>show&&!document.hidden&&!held;
 const motion=()=>running&&live()&&!compareMode&&selected<0;
 function seekFilm(){
  if(!live())return;
  for(const key of ['clean',model.key]){
   const {v}=plate(key);
   if(v.duration&&Number.isFinite(v.duration))v.currentTime=t%v.duration
  }
 }
 function playback(){
  cancelAnimationFrame(token);last=0;
  if(live()){plate('clean');plate(model.key)}
  const on=motion();
  for(const [key,{v}] of plates){
   if(on&&(key==='clean'||key===model.key)){
    if(v.paused)v.play().catch(()=>{})
   }else if(!v.paused)v.pause()
  }
  if(on)token=requestAnimationFrame(tick);
  update();paint()
 }
 function label(el,str){if(el.textContent!==str)el.textContent=str}
 const lines=[
  [
   ['先找油源','Locate the source','油膜还在向外伸展。01 号沿着上游的厚油搜索，另外四台在下游寻找刚分开的细流。','The spill is spreading. Unit 01 follows the thick oil near its source while the others look for branches downstream.'],
   ['从上游开始','Start upstream','油带从西北侧的浓油区伸向下游。01 号先沿源头回收，其他机器在油带两边确认分叉的位置。','A thick patch feeds the slick from the northwest. 01 works near the source while the other robots locate the forks.'],
   ['分头守住两侧','Cover both edges','02 号沿主油带向下游收油。03 号接手北侧细流，04 和 05 号分别从弯道内外侧靠近。','02 takes the main ribbon. 03 moves to the northern thread while 04 and 05 approach opposite sides of the bend.'],
   ['沿着分叉收油','Follow the split','01 号从源头往下游收油。02 号顺着弯道前进，03 号沿细流回溯，04 和 05 号接住下游两端。','01 works downstream from the source. 02 follows the bend, 03 traces the offshoot and 04 and 05 cover the far edge.']
  ],[
   ['五台协同探测','Five views of a spill','五台机器分别观察附近的海面，依次报告油带的位置。留意 02 号和 03 号，它们在不同方向看见了同一处厚油。','Currents draw the slick into ribbons of different thicknesses. Each robot reports where it finds oil to the rest of the fleet.'],
   ['同一处，两次报告','Two views, one slick','02 号和 03 号从两侧发现了厚油。把两台探头报告的位置叠在一起，可以看出它们指向同一段油带。','02 and 03 see the same patch of thick oil from opposite sides. Their reports overlap, so the fleet keeps a single target.'],
   ['03 号转向支流','03 takes the branch','02 号离主油带更近，接下这段任务。03 号随即转向，去回收南侧无人负责的薄油。','02 has a shorter run to the main slick. 03 turns away to cover a thin southern branch that would otherwise be missed.'],
   ['沿油带分头回收','Follow the slick','02 号顺着主油带向东南收油，05 号从另一端迎上来。03 号沿南侧支流前进，进油口扫过的地方露出海水。','02 follows the main slick southeast. 05 approaches from the other end while 03 works the southern branch. Open water appears behind each intake.']
  ],[
   ['寻找残留油膜','Find the remnants','大片浮油已经散开。船队重新检查几处断开的油迹，寻找藏在波纹里的薄油。','The slick has broken apart. Each robot looks for fine traces of oil among the ripples.'],
   ['找到断开的油迹','Trace the gaps','西侧油迹断成几段，东侧还留着一条细长的油带。02 号先去西北侧检查那段孤立的残油。','The western ribbon has split into fragments. A thin thread remains in the east. 02 goes first to check the isolated northwestern patch.'],
   ['从两端靠近','Work from both ends','04 和 05 号从相反方向沿着东侧长油迹靠近。01 和 03 号分开，分别补收南边两段断开的薄油。','04 and 05 close in from opposite ends of the eastern thread. 01 and 03 take separate patches to the south.'],
   ['逐段清理残油','Recover the traces','01 和 03 号分别沿两条细流向南。04 和 05 号从长油迹的两端靠近，02 号回收西北侧的碎片。','01 and 03 follow separate threads south. 04 and 05 work from either end of the long trace, while 02 clears the northwest.']
  ]
 ];
 const roles=[
  [['回溯源头','沿上游厚油向下游收集。','Source','Work downstream from the thick patch.'],['主油带','负责弯道到下游之间的浓油。','Main slick','Collect along the primary bend.'],['北侧分叉','沿北侧细流回溯新分出的薄油。','North fork','Trace the thinner offshoot.'],['内弯','从内侧截住沿弯道漂来的浮油。','Inner bend','Skim the inside edge.'],['外缘','从东侧收拢下游的碎片。','Outer edge','Recover fragments to the east.']],
  [['西侧油带','从弯道逆向回收西侧的浮油。','West','Follow the western bend upstream.'],['主油带','接手重叠目标，沿厚油带向东南前进。','Main slick','Take the shared target and work southeast.'],['南侧支流','把重叠目标交给 02 号，转向南侧支流。','South fork','Leave the shared target to 02 and turn south.'],['东侧分叉','沿北侧细流追踪至东侧边界。','Eastern fork','Trace the northern branch to the east.'],['下游接应','从下游逆向回收，向 02 号靠拢。','Downstream','Work back up the slick toward 02.']],
  [['西侧残油','沿西侧断续的油迹搜索。','West','Follow the broken western trace.'],['西北残油','检查与主油带分开的弯折。','Northwest','Check the isolated bend.'],['南侧断口','追踪南侧断续的第二条油迹。','South','Trace a second thread to the south.'],['东侧上段','由北向南回收边缘的残油。','Upper reach','Trace the eastern thread south.'],['东侧下段','沿油迹末端向北，接近 04 号。','Lower reach','Work north toward 04.']]
 ];
 function update(force=false){
  const step=cues.reduce((a,b,i)=>t>=b?i:a,0),event=(compareMode?'before':selected>=0?'selected'+selected:'')+(manual()&&t>=model.duration?'done':'');
  if(phase!==step||force||reading!==event){
   phase=step;reading=event;
   const unit=num(model.unit??0);
   const msg=!manual()?lines[norm][phase]:t>=model.duration?
    [unit+' 号已完成补收','Pass complete','进油口扫过的区域已经露出海水。再点一处残油，船队会根据现在的位置重新选船。','Select another patch to continue, or return to the fleet sequence.']:
    model.auto?[unit+' 号转向残油','A second pass','再检查一次刚才的航迹。船队把进油口扫过的范围扣除，比较余油分布、航程和转角，派 '+unit+' 号补收。','The fleet masks out the area already covered. It weighs the remaining oil along each clear route against travel and turning cost, then sends '+unit+'.']:
    [unit+' 号前往补收','Unit '+unit+' responds','其他四台原地等候。排除会靠近其他船只的路线后，船队比较航程和转向角，派出 '+unit+' 号前往你选中的油膜。','The other four hold position. Of the clear routes to your target, unit '+unit+' has the lowest combined travel and turning cost.'];
   $('#missionNote').hidden=!manual();label($('#missionNote'),model.auto?lang('下一种情景','Next scenario'):lang('返回五机演示','Resume fleet sequence'));
   root.classList.toggle('manual',manual());
   root.classList.toggle('before',compareMode);
   swipe.hidden=!compareMode; if(compareMode)comparePosition();
   label($('#phase'),num(phase)+' / 04');
   const lastTitle=$('#role').textContent;
   label($('#role'),compareMode?lang('哪里收过油？','What changed?'):msg[+en]);
   label($('#duty'),compareMode?lang('左侧是原始油膜，右侧是这轮航行结束后的海面。左右拖动分界线，看哪些油带已被进油口扫过，哪些残油还需要补收。','Drag the divider to compare the original slick on the left with the completed pass on the right. Untouched patches remain for another pass.'):msg[2+Number(en)]);
   if(lastTitle!==$('#role').textContent&&live()&&!reduced.matches&&running){
    $('#dossier').animate([{opacity:.48,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:300,easing:'cubic-bezier(.19,.66,.2,1)'})
   }
   all('[data-case]').forEach((b,i)=>b.setAttribute('aria-pressed',i===norm));
   all('[data-cue]').forEach((b,i)=>{
    b.setAttribute('aria-pressed',i===step);
    label(b,lang([['探测','溯源','分流','回收'],['探测','合并','改派','回收'],['探测','查漏','合围','回收']][norm][i],[['Detect','Trace','Split','Collect'],['Detect','Merge','Reassign','Collect'],['Detect','Check','Close in','Collect']][norm][i]))
   });
   compare.setAttribute('aria-pressed',compareMode);
   label(compare.querySelector('span'),compareMode?lang('返回当前进度','Back to fleet'):lang('对比作业前后','Compare'));
   label($('#legend'),compareMode?lang('左右拖动分界线','Drag the divider'):lang('点油膜派船补收，点船查看分工','Select oil to dispatch, or a robot to inspect it'));
   hits.forEach((b,i)=>{
    b.hidden=compareMode;b.setAttribute('aria-pressed',selected===i);
    b.setAttribute('aria-label',lang(num(i)+' 号 · ','Unit '+num(i)+' · ')+(manual()?(i===model.unit?lang('补收','Targeted pass'):lang('保持位置','Hold')):roles[norm][model.tracks[i].task][en?2:0]))
   });
   box.hidden=selected<0;
   if(selected>=0){
    const text=!manual()?roles[norm][model.tracks[selected].task]:selected===model.unit?['补收',model.auto?'沿剩余油带再次收集。':'前往所选的油膜。','Targeted pass',model.auto?'Revisits a remaining strip.':'Assigned to the selected oil.']:['保持位置','等待补收任务完成。','Hold','Waiting for the targeted pass.'];
    label($('#unitInfo strong'),num(selected)+'  ·  '+text[en?2:0]);label($('#unitInfo p'),text[en?3:1])
   }
  }
  const play=running&&!compareMode&&selected<0;
  if(toggle.getAttribute('aria-pressed')!==String(play)||force){
   toggle.setAttribute('aria-pressed',play);
   toggle.setAttribute('aria-label',play?lang('暂停演示','Pause simulation'):lang('播放演示','Play simulation'))
  }
  scrub.value=Math.round(t*1000);scrub.style.setProperty('--pct',t*100/model.duration+'%');
  label($('.missionClock time'),'00:'+String(Math.floor(t)).padStart(2,'0'))
 }


 // Branch from the visible frame. Index the remaining film on the same grid
 // used to make the three plates. Earlier passes survive successive requests.
 function footprint(now){
  const mask=new Uint8Array(window.SLICK[model.key]),prior=(model.prior||[]).slice();
  model.tracks.forEach(job=>{
   const s=job.state(now);if(s.d<=0)return;
   prior.push([...job.swept.slice(0,Math.ceil(s.d/3)),s.at])
  });
  const plate=document.createElement('canvas');plate.width=900;plate.height=600;
  const surface=plate.getContext('2d',{willReadFrequently:true});
  for(const seg of prior)surface.fill(swept09(seg));
  const bitmap=surface.getImageData(0,0,900,600).data;
  for(let y=0;y<100;y++)for(let x=0;x<150;x++){
   if(bitmap[4*((y*6+3)*900+x*6+3)+3]>=128)mask[y*150+x]=0
  }
  return {prior,mask}
 }
 // Rank residual strips by the amount of visible oil in the swept width,
 // then penalise transit through clear water and changes of heading.
 function routeTo(boats,tx,ty){
   return boats.map(({x,y,yaw},id)=>{
    const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy),angle=Math.atan2(dx,-dy);
    const diff=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));
    const blocked=boats.some((boat,k)=>{
     if(k===id)return false;
     const q=clamp(((boat.x-x)*dx+(boat.y-y)*dy)/(len*len||1));
     // Allow for the opposing arm tips or the narrower transom.
     const distance=Math.hypot(boat.x-x-dx*q,boat.y-y-dy*q);
     const fore=(boat.x-x-dx*q)*Math.sin(boat.yaw)-(boat.y-y-dy*q)*Math.cos(boat.yaw);
     return distance<(fore>0?83:77)
    });
    return {id,dx,dy,len,diff,blocked,score:len+Math.abs(diff)*24}
   }).filter(r=>r.len>33&&!r.blocked).sort((a,b)=>a.score-b.score)
 }
 function resurvey(){
   const {mask}=footprint(t),boats=model.tracks.map(job=>job.state(t));
   let best=0,target=null;
   for(let j=10;j<90;j+=2)for(let i=10;i<140;i+=2){
    if(mask[i+j*150]<85)continue;
    const x=i*6+3,y=j*6+3,choice=routeTo(boats,x,y)[0];
    if(!choice||choice.len<98||choice.len>305)continue;
    const {dx,dy,len,id,diff}=choice,ox=boats[id].x,oy=boats[id].y;
    let load=0;
    for(let d=12;d<len+6;d+=6){
     for(const q of [-14,-7,0,7,14]){
       const a=Math.floor((ox+(dx*d-dy*q)/len)/6),b=Math.floor((oy+(dy*d+dx*q)/len)/6);
       load+=(mask[a+b*150]||0)/255;
     }
    }
    const score=load-.122*len-4.1*Math.abs(diff);
    if(score>best){target=[x,y];best=score}
   }
   if(target&&best>6){remap(...target,true);return manual()}
   return false
 }
 function remap(x,y,auto=false){
  if(compareMode)return;
  const {mask,prior}=footprint(t);
  let best=-Infinity,spot=null;
  for(let row=8;row<92;row++)for(let col=8;col<142;col++){
   const px=3+col*6,py=3+row*6,distance=Math.hypot(px-x,py-y),value=mask[row*150+col];
   const score=value*.074-distance;
   if(value>20&&distance<53&&score>best){spot=[px,py];best=score}
  }
  const boats=model.tracks.map(job=>({...job.state(t),d:0,power:0}));
  if(auto)spot=[x,y];
  const choices=spot?routeTo(boats,...spot):[];
  clearTimeout(noteTimer);
  if(!choices.length){
   label($('#legend'),spot?lang('船体间距不足，请选另一处','Too close to a hull. Try a different spot.'):lang('这里没有检测到浮油，请点油带','No oil detected here. Select a slick.'));
   noteTimer=setTimeout(()=>update(true),1850);return
  }
  const {id,dx,dy,len,diff}=choices[0],from=boats[id],turn=.62+Math.abs(diff)*.65;
  const duration=+(turn+1.5+len/78).toFixed(2),travel=duration-turn-.42;
  const point=d=>intakeTips09(from.x+dx*d/len,from.y+dy*d/len,from.yaw+diff,model.beam);
  const swept=[];for(let d=0;d<len;d+=3)swept.push(point(d));
  const smooth=x=>x*x*(3-2*x);
  const tracks=boats.map((boat,i)=>({
   task:i,target:spot,swept:i===id?swept:[],state(time){
    if(i!==id)return boat;
    const u=clamp((time-turn)/travel),q=smooth(u),d=q*len;
    return {x:boat.x+q*dx,y:boat.y+q*dy,yaw:boat.yaw+diff*smooth(clamp(time/turn)),power:4*u*(1-u),d,at:point(d)}
   }
  }));
  if(!manual())branch={at:t,running};else if(model.auto)branch={at:scenes[norm].duration,running:false};
  reset();model={key:model.key,beam:49,prior,tracks,duration,unit:id,spot,turn,auto};
  t=reduced.matches?duration:0;running=!reduced.matches;scrub.max=Math.round(duration*1000);
  update(true);playback()
 }
 function leaveBranch(){
  if(!manual())return;
  const back=branch;branch=null;model=scenes[norm];t=back.at;running=back.running;
  scrub.max=model.duration*1000;reset();update(true);playback()
 }
 $('#missionNote').onclick=()=>{if(model.auto)choose((norm+1)%3);else leaveBranch()};
 canvas.addEventListener('click',e=>{
  const r=canvas.getBoundingClientRect();remap(900*(e.clientX-r.x)/r.width,600*(e.clientY-r.y)/r.height)
 });

 function cut(state){
  const sheet=new Path2D();
  for(const seq of model.prior||[])sheet.addPath(swept09(seq));
  for(let i=0;i<state.length;i++){
   const {d,at}=state[i];if(d<=0)continue;
   const seg=model.tracks[i].swept.slice(0,Math.ceil(d/3));
   seg.push(at);sheet.addPath(swept09(seg))
  }
  ctx.save();ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=1;
  ctx.fillStyle='white';ctx.fill(sheet);ctx.restore()
 }
 function leaders(state){
  const at=model.shared;
  const independent=t<3.35,merged=t>=3.35&&t<5.76,split=t>=5.76&&t<8.45;
  const starts=[.10,.65,1.26,1.91,2.36];
  const focus=(i)=>manual()?model.unit===i:selected>=0?selected===i:independent?t>starts[i]&&t<starts[i]+1.22:
   merged?(norm===0?i===0:norm===2?i===1:i===model.other||i===model.winner):split?(norm===0?i===1||i===2:norm===2?i>2:i===model.other):false;
  ctx.save();
  ctx.shadowColor='rgba(0,23,34,.94)';ctx.shadowBlur=3.6;ctx.shadowOffsetY=1;
  state.forEach(({x,y,yaw},i)=>{
   if(!focus(i)||(!manual()&&phase===3))return;
   const dest=manual()?model.spot:independent?model.reports[i]:(merged&&norm===1&&(i===model.other||i===model.winner))?at:model.tracks[i].target;
   const start=independent?starts[i]:merged?3.35:5.96;
   const a=manual()?1:selected>=0?1:clamp((t-start)*3.8);
   if(Math.hypot(dest[0]-x,dest[1]-y)<48)return;
   if(a<=0)return;
   ctx.globalAlpha=a;
   const v=[x+Math.sin(yaw)*7,y-Math.cos(yaw)*7];
   const end=[v[0]+(dest[0]-v[0])*a,v[1]+(dest[1]-v[1])*a];
   ctx.strokeStyle='rgba(255,255,255,.91)';ctx.lineWidth=1.38;
   ctx.beginPath();ctx.moveTo(...v);ctx.lineTo(...end);ctx.stroke();
   ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(...end,3.5,0,2*Math.PI);ctx.fill()
  });
  ctx.restore();
  return focus
 }
 function paint(){
  if(!live()||!area.clientWidth)return;
  const salt=plates.get('clean'),oil=plates.get(model.key);
  if(!salt||!oil)return;
  const ww=Math.round(Math.min(2400,Math.max(900,area.clientWidth*Math.max(1.65,window.devicePixelRatio))));
  if(canvas.width!==ww){canvas.width=ww;canvas.height=Math.round(ww/1.5)}
  ctx.setTransform(ww/900,0,0,canvas.height/600,0,0);
  const pair=[salt,oil],ok=pair.every(p=>p.v.readyState>=2&&!p.v.error);
  if(!ok&&pair.some(p=>!p.poster.naturalWidth))return;
  if(ok&&motion()&&!salt.v.seeking){
   const offset=Math.abs(salt.v.currentTime-oil.v.currentTime);
   if(offset>.10&&offset<oil.v.duration-.10)salt.v.currentTime=oil.v.currentTime
  }
  const state=model.tracks.map(j=>j.state(compareMode?model.duration:t));
  ctx.globalCompositeOperation='copy';ctx.drawImage(ok?oil.v:oil.poster,0,0,900,600);
  ctx.globalCompositeOperation='source-over';
  if(model.prior?.length||state.some(x=>x.d>0)){
   cut(state);
   ctx.globalCompositeOperation='destination-over';ctx.drawImage(ok?salt.v:salt.poster,0,0,900,600);
   ctx.globalCompositeOperation='source-over'
  }
  if(compareMode){
   const x=900*Number(split.value)/1000;
   ctx.save();ctx.beginPath();ctx.rect(0,0,x,600);ctx.clip();
   ctx.drawImage(ok?oil.v:oil.poster,0,0,900,600);
   ctx.restore();return
  }
  const focus=leaders(state);
  state.forEach(({x,y,yaw,power},i)=>{
   if(drawShip)drawShip(ctx,x,y,model.beam,yaw,t,power,i);
   const b=hits[i];b.style.width='7.65%';b.style.height='12%';
   b.style.left=(x/9)+'%';b.style.top=(y/6)+'%'
  });
  // Numbers stay attached to the boats. A single short callout explains
  // each change of responsibility, then clears the view for collection.
  ctx.save();ctx.fillStyle='#fff';ctx.shadowColor='rgba(0,18,27,1)';ctx.shadowBlur=4;ctx.shadowOffsetY=1;
  state.forEach(({x,y},i)=>{
   const on=focus(i),a=i===model.other,b=i===model.winner;
   let text=num(i);
   if(manual()){if(i===model.unit)text+=t>=model.duration?lang('  完成','  Done'):lang('  补收','  Targeted')}
   else if(selected===i)text+='  '+roles[norm][model.tracks[i].task][en?2:0];
   else if(on&&phase===0){
    const flags=[
      [['源头有厚油','Source'],['主带弯折','Main bend'],['北侧分叉','North fork'],['内侧有油','Inner edge'],['下游碎片','Fragments']],
      [['西侧有油','West'],['厚油带','Thick oil'],['厚油带','Thick oil'],['东侧分叉','East fork'],['下游有油','Downstream']],
      [['西侧断口','Fragment'],['孤立残油','Isolated'],['南侧薄油','Thin film'],['长油带','Long strip'],['油带末端','End of strip']]
    ];
    text+='  '+flags[norm][i][+en]
   }
   else if(phase===1&&on&&norm===0&&i===0)text+=lang('  源头','  Source');
   else if(phase===1&&on&&norm===2&&i===1)text+=lang('  残油','  Remnant');
   else if(phase===1&&on&&a&&norm===1)text+=lang('  同一目标','  Same target');
   else if(phase===2&&on&&norm===2)text+=lang('  合围','  Closing');
   else if(phase===2&&on&&norm===0)text+=i===1?lang('  主流','  Main'):lang('  支流','  Branch');
   else if(phase===2&&a&&norm===1)text+=lang('  改派','  Diverting');
   else if(phase===2&&b&&norm===1)text+=lang('  接手','  Assigned');
   ctx.font=(on?'650 17':'620 16')+'px Manrope, "Microsoft YaHei", sans-serif';
   const width=ctx.measureText(text).width;
   let tx=Math.max(8,Math.min(890-width,x-width/2)),ty=y>73?y-42:y+56;
   // Keep the label on the opposite side of the sensor sightline.
   if(on&&ty<y){
    const p=manual()?model.spot:phase===0?model.reports[i]:phase===1&&norm===1?model.shared:model.tracks[i].target;
    if(p[1]<y-32&&y<528&&Math.abs(48*(p[0]-x)/(p[1]-y))<width*.5+20)ty=y+56
   }
   if(state.some((s,k)=>k!==i&&s.x>tx-37&&s.x<tx+width+37&&Math.abs(s.y-ty+6)<43)){
    ty=y<522?y+58:y; if(ty===y)tx=x>450?x-45-width:x+45
   }
   ctx.globalAlpha=(selected>=0&&selected!==i) ? .55 : 1;
   ctx.lineWidth=2.2;ctx.strokeStyle='rgba(6,29,39,.46)';
   ctx.strokeText(text,tx,ty);ctx.fillText(text,tx,ty)
  });
  ctx.restore()
 }
 function tick(now){
  if(!motion())return;
  token=requestAnimationFrame(tick);
  if(last&&now-last<1000/38)return;
  const dt=last?Math.min(.15,(now-last)/1000):0;last=now;
  t=Math.min(model.duration,t+dt);
  if(singleStep&&!manual()&&phase>=0&&t>=cues[phase+1]){
   t=cues[phase+1]-.01;running=false;playback();return
  }
  if(t>=model.duration){
   if((manual()&&!model.auto)||pinned){running=false;playback();return}
   cycle+=dt;
   if(cycle>1.7){
    if(!manual()&&resurvey())return;
    running=false;playback();update(true);paint();return
   }
  }
  update();paint()
 }
 function reset(){cycle=0;selected=-1;compareMode=false}
 function choose(i,lock=false){
  pinned=lock;branch=null;
  reset();norm=i;model=scenes[norm];t=reduced.matches?1:0;singleStep=true;
  scrub.max=model.duration*1000;running=!reduced.matches;
  if(live()){plate(model.key);plate('clean');seekFilm()}
  update(true);playback()
 }
 function seek(s){
  reset();t=s;seekFilm();update(true);playback()
 }
 all('[data-case]').forEach((b,i)=>b.onclick=()=>choose(i,true));
 all('[data-cue]').forEach((b,i)=>b.onclick=()=>{leaveBranch();singleStep=true;running=!reduced.matches;seek(cues[i]+(reduced.matches?[1,.7,1.26,5.6][i]:0))});
 toggle.onclick=()=>{
  const shouldPlay=selected>=0||compareMode||!running;running=shouldPlay;reset();
  if(running)singleStep=false;
  if(t>=model.duration&&running){t=0;seekFilm()}
  playback()
 };
 scrub.addEventListener('input',()=>{running=false;seek(Number(scrub.value)/1000)});
 compare.onclick=()=>{
  selected=-1;compareMode=!compareMode;
  if(compareMode)split.value=500;
  playback();
  if(compareMode&&!reduced.matches){
   swipe.animate([{opacity:.1},{opacity:1}],{duration:300});
   const start=performance.now();let token;
   const reveal=now=>{
    const t=clamp((now-start)/820),q=t*t*(3-2*t);
    if(!compareMode||swipe.matches(':active')||document.activeElement===split)return;
    split.value=Math.round(1000-500*q);comparePosition();paint();
    if(t<1)token=requestAnimationFrame(reveal)
   };
   token=requestAnimationFrame(reveal);
   split.onpointerdown=()=>cancelAnimationFrame(token)
  }
 };
 $('#releaseShip').onclick=()=>{selected=-1;playback()};
 root.addEventListener('keydown',e=>{if(e.key==='Escape'){if(selected<0&&!compareMode)leaveBranch();reset();playback()}});
 document.addEventListener('visibilitychange',playback);window.addEventListener('resize',paint);
 scrub.max=model.duration*1000;update(true);
 return {
  get part(){return manual()?3:phase},
  visible(on){if(show===on)return;show=on;if(!on)held=false;playback()},
  language(on){en=on;update(true);paint()},
  suspend(){held=true;playback()},resume(){held=false;playback()}
 }
}
