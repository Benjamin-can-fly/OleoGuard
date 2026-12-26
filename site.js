// Hold the last frame of a chosen step while the visitor reads. A scrub or
// explicit Play can leave step mode. Use the media clock, never a wall timer.
function clipStops(video,cuts,onStop){
 let part=-1,stopped=false;
 function select(i){part=i;stopped=false}
 function at(t){return cuts.reduce((n,k,i)=>t>=k?i:n,0)}
 function check(){
  const end=cuts[part+1];
  if(part<0||!end||stopped||video.seeking||video.currentTime<end-.055)return;
  stopped=true;
  onStop();
  video.pause();
  // Return to a frame before the cut even after a slow decode or background tab.
  if(video.currentTime>=end)video.currentTime=end-.065
 }
 video.addEventListener('timeupdate',check);
 video.addEventListener('seeked',check);
 return {select,check,at,release(){select(-1)},get stopped(){return stopped},
  index(t){return part<0?at(t):part}}
}

function createProcessView(){
 const root=document.getElementById('process'),q=s=>root.querySelector(s);
 const film=q('video'),scrub=q('#macroSlider'),toggle=q('#macroToggle'),time=q('time');
 const parts=[...root.querySelectorAll('[data-clip]')];
 const cuts=[0,6.5,10,16,21],duration=29,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const details=[
  ['油膜先碰到哪里？','First contact','看水线两侧。海绵端面先触油，侧壁随下探逐渐变深，水面的油膜随之收窄。提起后再浸一次，观察油留在了哪里。','Watch both sides of the waterline. Oil wets the end of the sponge, then darkens its sides as the film shrinks. A second dip shows where the oil stays.'],
  ['沿着孔隙，向里走','Inside the pores','镜头进入海绵内部。放大的孔壁彼此相连，浮油沿孔壁向内铺展。这段动画用来解释吸附过程，孔径和流速都经过放大处理。','In this magnified view, connected pores give oil a path into the sponge. The shape of the pores and the speed of flow are illustrative.'],
  ['从水面送上斜坡','Lifting the film','船头的带轮把一排排海绵送入浮油。转过下方的带轮，沾油的海绵沿斜坡上行。下一排随即接触水面。','Rows of sponge pads travel around the lower pulley. As one row lifts oil up the incline, the next reaches the water.'],
  ['海绵穿过辊隙','Under pressure','上方的压辊与带轮相向转动，海绵在辊隙中被压薄。油从孔隙里挤出，沿着辊面流向下方的刮液唇。','The pressure roller turns against the upper pulley. As each pad compresses, oil leaves its pores and moves down the roller towards the wiper.'],
  ['从集液盘到暂存罐','From tray to tank','刮液唇贴近辊面，把挤出的油引入下方的集液盘，再经弯管送到暂存罐。让油沿着结构流动，能否减少船体起伏带来的飞溅，还要用水槽实验验证。','A wiper guides oil from the roller into a tray. A bent pipe connects the tray to the reservoir. Tank trials will test how well this layout limits splash as the hull pitches.']
 ];
 let held=false,current=-1,en=false,active=false,ticket=0,paused=reduce.matches,drag=false;
 const stops=clipStops(film,cuts,()=>{paused=true});
 function labels(){
  const on=!film.paused&&!film.ended;
  toggle.setAttribute('aria-pressed',String(on));
  toggle.title=on?(en?'Pause':'暂停'):(en?'Play continuously':'连续播放');
  toggle.setAttribute('aria-label',toggle.title)
 }
 function paint(){
  const t=Math.min(duration,film.currentTime||0);
  const i=stops.index(t);
  if(current!==i){
   current=i;
   q('#macroPart').textContent='0'+(i+1)+' / 05';q('#macroTitle').textContent=details[i][+en];q('#macroText').textContent=details[i][2+Number(en)];
   parts.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
   if(!reduce.matches&&!drag&&active)for(const e of [q('#macroTitle'),q('#macroText')]){
    e.getAnimations().forEach(a=>a.cancel());
    e.animate([{opacity:.18,translate:'0 12px'},{opacity:1,translate:'0 0'}],{duration:390,easing:'cubic-bezier(.17,.8,.21,1)'})
   }
  }
  const note=q('#contactPhase');
  note.hidden=i!==0;
  if(!i){
   const label=t<1.12?['端面接近油膜','Approach']:t<2.70?['侧壁吸油','Uptake']:t<3.96?['提起海绵','Lift']:t<5.61?['再次浸入','Second dip']:['油留在孔隙里','Retention'];
   if(note.textContent!==label[+en])note.textContent=label[+en]
  }
  if(!drag)scrub.value=Math.round(t*1000);
  scrub.style.setProperty('--time',(100*t/duration)+'%');
  time.textContent='00:'+String(Math.floor(t)).padStart(2,'0');
 }
 function tick(){ticket=0;stops.check();paint();if(active&&!drag&&!film.paused&&!document.hidden)ticket=requestAnimationFrame(tick)}
 function sync(){
  if(!active||held||paused||document.hidden||drag){film.pause();cancelAnimationFrame(ticket);ticket=0}
  else if(film.paused)film.play()?.catch(()=>labels());
  if(!ticket)tick();labels()
 }
 film.addEventListener('play',()=>{labels();if(!ticket)tick()});
 film.addEventListener('pause',labels);film.addEventListener('seeked',paint);
 film.addEventListener('ended',()=>{paused=true;paint();labels()});
 function seek(i){stops.select(i);film.currentTime=cuts[i]+.025;paused=reduce.matches;paint();sync()}
 parts.forEach((b,i)=>b.onclick=()=>seek(i));
 film.onclick=toggle.onclick=()=>{
  paused=!film.paused;
  if(!paused){
   if(film.ended)film.currentTime=0;
   else if(stops.stopped)film.currentTime=cuts[current+1]+.025;
   stops.release()
  }
  sync()
 };
 scrub.addEventListener('pointerdown',()=>{drag=true;sync()});
 scrub.addEventListener('input',()=>{const t=Number(scrub.value)/1000;stops.select(stops.at(t));film.currentTime=t;paint()});
 function up(){if(drag){drag=false;sync()}}
 for(const e of ['change','pointerup','pointercancel','blur'])scrub.addEventListener(e,up);
 document.addEventListener('visibilitychange',sync);
 return {
  get part(){return Math.max(0,current)},
  visible(on,start=0){
    if(on===active)return;active=on;
    held=false;
    if(!on){sync();return}
    if(!film.hasAttribute('src')){
      film.poster=film.dataset.poster;
      film.src=film.dataset.file
    }
    current=-1;seek(start)
  },
  suspend(){held=true;sync()},resume(){held=false;sync()},seek,language(value){en=value;current=-1;labels();paint()}
 }
}
(()=>{
'use strict';
const $=q=>document.querySelector(q),all=q=>Array.from(document.querySelectorAll(q)),media=matchMedia('(max-width:760px)'),motion=matchMedia('(prefers-reduced-motion: reduce)');
let en=false,step=1,section='',studio,painted='';
const tr=(a,b)=>en?b:a;
const has=(el,a,on)=>on?el.setAttribute(a,'location'):el.removeAttribute(a);
function pressed(el,on){el.setAttribute('aria-pressed',String(on))}
function menu(open){$('#nav').classList.toggle('show',open);$('#menu').setAttribute('aria-expanded',String(open))}
$('#menu').onclick=()=>menu(!$('#nav').classList.contains('show'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu,#nav'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#nav').classList.contains('show')){menu(false);$('#menu').focus()}});

const fleet=createFormation(createFleet()),recovery=createRecovery(),processView=createProcessView(),bridge=createDispatch09();
function animate(el,frames,duration,delay=0){
 if(motion.matches)return;
 el.getAnimations().filter(a=>a.id==='story').forEach(a=>a.cancel());
 const anim=el.animate(frames,{duration,delay,easing:'cubic-bezier(.2,.7,.18,1)',fill:'backwards'});anim.id='story'
}
function expandLabel(){
 const on=!!document.fullscreenElement;
 $('#expand use').setAttribute('href',on?'#small':'#full');
 $('#expand').setAttribute('aria-label',on?tr('退出全屏','Exit full screen'):tr('全屏查看','Full screen'))
}
if(!document.fullscreenEnabled)$('#expand').hidden=true;
$('#expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){$('#expand').hidden=true}};
document.addEventListener('fullscreenchange',expandLabel);
function language(value){
 en=value;document.documentElement.lang=en?'en':'zh-CN';$('#lang').lang=en?'zh-CN':'en';$('#lang span').textContent=tr('EN','中文');
 document.title='OleoGuard · '+tr('海面浮油回收机器人','Marine oil recovery robot');
 for(const [attr,field] of [['en','textContent'],['label','aria-label'],['alt','alt']]){
  for(const el of all('[data-'+attr+']')){
   const prop='original'+attr;
   if(el[prop]===undefined)el[prop]=attr==='en'?el.textContent:el.getAttribute(field);
   const v=en?el.dataset[attr]:el[prop];
   if(attr==='en')el.textContent=v;else el.setAttribute(field,v);
  }
 }
 const url='assets/intake-plan'+(en?'':'-zh')+'.svg';
 $('#sourceDrawing img').src=url;$('#sourceDrawing').href=url;$('#drawingLink').href=url;
 bridge.language(en);fleet.language(en);recovery.language(en);processView.language(en);labelControl();expandLabel();showStep(step,false);stillLabels();update();underline();window.opening.labels()
}
$('#lang').onclick=()=>{language(!en);try{localStorage.setItem('og-white-language',en?'en':'zh')}catch(e){}};
function dialog(d){
 if(d.open)return;
 menu(false);halt();clearTimeout(T);bridge.suspend();fleet.suspend();recovery.suspend();processView.suspend();studio?.drive(false);
 d.showModal();d.scrollTop=0
}
function clearDialogs(){for(const d of all('dialog[open]').reverse())d.close()}
all('.film-open').forEach(b=>b.onclick=()=>{clearDialogs();menu(false);halt();studio?.drive(false);fleet.visible(false);recovery.visible(false);processView.visible(false);bridge.visible(false);clearTimeout(T);window.opening.replay()});
all('[data-dialog]').forEach(b=>b.onclick=()=>dialog(document.getElementById(b.dataset.dialog)));
all('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.addEventListener('close',()=>{
  if($('dialog[open]')||window.opening.active)return;
  if(index===7)bridge.resume();restartCycle();if(index===6)fleet.resume();if(index===5)recovery.resume();if(index===4)processView.resume();
  studio?.drive(!document.hidden&&index>0&&index<4)
 });
 d.addEventListener('click',e=>{if(e.target!==d)return;const q=d.getBoundingClientRect();if(e.clientX<q.left||e.clientX>q.right||e.clientY<q.top||e.clientY>q.bottom)d.close()})
});
// The fallback is rendered from the same moving mechanism and liquid shader.
let fallback=false,staticOverhead=false;
const landmarks=[
 ['导流臂','Guide arms',[-4.34,.205,2.21]],
 ['海绵吸油带','Sponge belt',[-1.32,1.277,0]],
 ['挤油压辊','Press roller',[.89,2.12,.68]],
 ['双浮筒','Pontoons',[-.52,.25,1.555]],
 ['暂存罐','Reservoir',[1.635,1.006,.71]],
 ['光伏板','Solar panel',[2.61,.66,-.34]],
 ['观测镜头','Camera',[2.76,2.50,1.38]],
 ['臂端浮子','Arm float',[-5.42,.12,-3.05]],
 ['带轮','Belt roller',[-2.50,.24,.674]],
 ['刮液唇与集液盘','Wiper & tray',[.967,1.82,.625]],
 ['分块海绵','Sponge pad',[-.704,1.60,.19]],
 ['汇流入口','Intake',[-2.72,.03,0]],
 ['输油弯管','Transfer pipe',[1.356,1.373,.046]],
 ['船尾推进器','Stern thrusters',[3.4304,-.4096,1.15]]
];
const selection=[[0,1,2,3,4,5,6],[0,7,11],[8,10,2],[4,9,2,12],[0,3,8,13]];
const stillAnchors=[[[0.444553,0.682295],[0.496472,0.450643],[0.638719,0.34741],[0.607362,0.552998],[0.677629,0.410879],[0.67912,0.377416],[0.764736,0.288779]],[[0.649886,0.758051],[0.293143,0.846728],[0.5,0.634291]],[[0.43852,0.563969],[0.539162,0.419684],[0.651847,0.374057]],[[0.703176,0.610953],[0.627496,0.506181],[0.606457,0.42237],[0.701424,0.512348]],[[0.290431,0.688679],[0.495252,0.49998],[0.645139,0.558006],[0.54951,0.632761],[0.695666,0.5606],[0.761792,0.470972],[0.771965,0.617754]],[[0.290431,0.311344],[0.495252,0.49998],[0.645139,0.441903],[0.54951,0.36726],[0.695666,0.439375],[0.761792,0.529024],[0.771965,0.382132]],[[0.42192,0.672305],[0.479615,0.4172],[0.621992,0.309205],[0.609838,0.599743],[0.686791,0.36221],[0.697348,0.274543],[0.782408,0.239456]]];

const brief=[
 ['浮体下方的挡板拦住表层浮油','An immersed skirt intercepts the film'],
 ['把油膜带离水面','Lifts the oil film'],
 ['把油从孔隙中挤出','Squeezes oil out of the pores'],
 ['支撑机身，保持浮态','Supports the hull'],
 ['暂存回收液','Holds collected fluid'],
 ['为设备补充电能','Provides auxiliary power'],
 ['观察前方水面','Looks ahead over the surface'],
 ['托住导流臂前端','Supports each arm tip'],
 ['带动海绵循环','Moves the sponge pads'],
 ['贴合辊面，导出回收液','Guides oil into the tray'],
 ['留出间距，让侧面也接触油膜','Gaps expose the pad sides to oil'],
 ['让油膜集中进入吸油带','Feeds the sponge belt'],
 ['将回收液送入暂存罐','Carries oil into the reservoir'],
 ['左右浮筒尾部各有一台','One at the stern of each pontoon']
];
const sequence=[[0,1,2,4,3,5,6],[0,11,7],[10,8,2],[2,9,12,4],[13,3,8,0]];
const rig=$('#rig'),leader=$('.leaders'),tag=$('.pinLabel'),hotspots=$('.spots');
leader.innerHTML='<path d="" pathLength="1"/><circle r="3.3"/>';
const leaderPath=leader.firstElementChild,tip=leader.lastElementChild;
let projection=null,notesOn=true,shownKey='',pins=[],modeKey='',currentPin=0,heldPin=false,cycleDue=0,lastLayout='',obstacles=[];
const border=document.createElement('canvas');border.width=112;border.height=88;
const probe=border.getContext('2d',{willReadFrequently:true});
function captureHull(w,h,k){
 // Sampling the silhouette only at rest keeps labels out of rendered geometry.
 const src=studio&&window.studioReady&&!fallback||rig.classList.contains('live')?$('#rig canvas'):$('#still');
 obstacles=[];
 try{
  if(!src.width||!src.height)return;
  border.width=112;probe.clearRect(0,0,112,88);
  let a=1,b=1;
  if(src.tagName==='IMG'){
   if(!src.naturalWidth)return;
   a=Math.min(1,h*900/(715*w));b=Math.min(1,715*w/(900*h))
  }
  probe.drawImage(src,(1-a)*56,(1-b)*44,112*a,88*b);
  const px=probe.getImageData(0,0,112,88).data;
  for(let j=0;j<88;j+=2)for(let i=0;i<112;i+=2)if(px[(i+j*112)*4+3]>75)obstacles.push([w*i/112,h*j/88])
 }catch(err){obstacles=[]}
}
function cycleSoon(ms=2950){cycleDue=performance.now()+ms}
function inspectPin(id,manual){
 currentPin=id;cycleSoon(manual?5100:section==='principle'?2310:2950);lastLayout='';placeCallout()
}
function placeCallout(){
 if(!projection||!notesOn||rig.classList.contains('turning')||rig.querySelector('.held'))return;
 const [w,h,k,top,points]=projection,mode=top?0:k,ids=selection[mode];
 let slot=ids.indexOf(currentPin);
 if(slot<0)slot=0;
 const ok=([x,y])=>x>4&&y>4&&x<w-5&&y<h-5;
 if(!ok(points[slot]))slot=points.findIndex(ok);
 if(slot===-1){tag.hidden=true;leader.style.display='none';return}
 const [x,y]=points[slot],id=ids[slot],labelKey=[+en,id,mode].join('.'),layoutKey=labelKey+'-'+[w,h,top,x,y].join('-');
 if(layoutKey===lastLayout)return;
 lastLayout=layoutKey;
 tag.hidden=false;leader.style.display='';
 const different=labelKey!==shownKey;
 if(different){
  tag.textContent=landmarks[id][+en];if(!mode||mode===4){const note=document.createElement('small');note.textContent=brief[id][+en];tag.appendChild(note)}
  shownKey=labelKey
 }
 const width=tag.offsetWidth,height=tag.offsetHeight,gap=12;
 captureHull(w,h,mode);
 let score=Infinity,best;
 const base=Math.max(40,Math.min(w,h)*.118);
 // Prefer the nearest patch of clear space, with a single straight leader.
 for(const length of [base,base*1.51,base*2.12,base*2.8,base*3.4]){
  for(const a of [-Math.PI*.5,Math.PI*.5,-2.35,-.79,2.35,.79,Math.PI,0]){
   const u=Math.cos(a),v=Math.sin(a),xx=x+u*length,yy=y+v*length;
   const ax=xx-width*.5+Math.sign(Math.round(u))*width*.5+gap*u,ay=yy-height*.5+Math.sign(Math.round(v))*height*.5+gap*v;
   const left=Math.max(10,Math.min(w-width-15,ax)),ty=Math.max(12,Math.min(h-height-12,ay));
   let cost=length+3*(Math.abs(left-ax)+Math.abs(ty-ay));
   for(const [sx,sy] of obstacles)if(sx>left-17&&sx<left+width+17&&sy>ty-12&&sy<ty+height+12)cost+=72;
   if(!obstacles.length){
    cost+=65*(1-u*(x/w-.5)-v*(y/h-.5));
    if([1,10].includes(id))cost+=Math.abs(a+2.35)*77+Math.max(0,base*1.46-length)*3;
    if(mode===3&&id===2)cost+=Math.abs(a+Math.PI*.5)*170;
    else if(mode===3&&id===12)cost+=Math.abs(a)*125;
    else if([2,5,6].includes(id))cost+=Math.abs(a+Math.PI*.5)*69;
    if(mode===3&&id===9)cost+=Math.abs(a-2.35)*147;
    if([3,4].includes(id))cost+=Math.abs(a-Math.PI*.5)*62
   }
   if(mode===1&&ty>h*.61&&left+width>w*.32&&left<w*.68)cost+=900;
   if(Math.abs(u)<.001)cost-=12;
   if(Math.abs(v)<.001)cost+=9;
   if(cost<score){best={left,ty,xx,yy};score=cost}
  }
 }
 const {left,ty,xx,yy}=best;
 tag.style.left=left+'px';tag.style.top=ty+'px';
 tag.style.textAlign=left+width*.5<x-25?'right':left+width*.5>x+25?'left':'center';
 leaderPath.setAttribute('d','M'+x+' '+y+'L'+xx+' '+yy);tip.setAttribute('cx',x);tip.setAttribute('cy',y);
 pins.forEach((p,i)=>p.classList.toggle('on',i===slot));
 if(different){
  animate(leaderPath,[{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],345);
  animate(tag,[{opacity:0,translate:'0 4px'},{opacity:1,translate:'0 0'}],405,115)
 }
}
function annotate(w,h,k,over,points){
 if(!w||!h)return;
 projection=[w,h,k,over,points];
 const mode=over?0:k,ids=selection[mode],key=mode+'-'+String(over);
 if(modeKey!==key){lastLayout='';shownKey='';
   modeKey=key;currentPin=mode===2&&step===2?8:sequence[mode][0];heldPin=false;hotspots.replaceChildren();cycleSoon(mode?2440:3300);
   pins=ids.map(id=>{
    const p=document.createElement('button');p.type='button';
    p.onpointerenter=()=>{if(!rig.classList.contains('turning')&&!rig.querySelector('.held')){heldPin=true;inspectPin(id,true)}};
    p.onpointerleave=()=>{heldPin=false;cycleSoon()};
    p.onfocus=()=>inspectPin(id,true);
    p.onclick=()=>{heldPin=false;inspectPin(id,true);studio?.inspect(id)};
    hotspots.appendChild(p);return p
   })
 }
 leader.setAttribute('viewBox','0 0 '+w+' '+h);
 points.forEach(([x,y],i)=>{
  const b=pins[i];b.style.left=x+'px';b.style.top=y+'px';b.hidden=x<10||x>w-10||y<10||y>h-10;
  b.setAttribute('aria-label',landmarks[ids[i]][+en]);
 });
 placeCallout()
}
function labelControl(){
 rig.classList.toggle('hideNotes',!notesOn);pressed($('#partsToggle'),notesOn);
 $('#partsToggle span').textContent=notesOn?tr('隐藏标注','Hide labels'):tr('显示标注','Show labels')
}
$('#partsToggle').onclick=()=>{notesOn=!notesOn;heldPin=false;labelControl();cycleSoon();lastLayout='';placeCallout()};
rig.addEventListener('lostpointercapture',()=>{lastLayout='';requestAnimationFrame(placeCallout)});
$('#still').addEventListener('load',()=>{if(!projection||!fallback)return;lastLayout='';stillLabels()});
setInterval(()=>{
 if(!projection||heldPin||!notesOn||performance.now()<cycleDue||motion.matches||document.hidden||window.opening.active||$('dialog[open]')||!['overview','principle'].includes(section))return;
 if(section==='principle'&&!auto||rig.classList.contains('turning')||rig.querySelector('.held'))return;
 const group=sequence[projection[3]?0:projection[2]];inspectPin(group[(group.indexOf(currentPin)+1)%group.length],false)
},180);
window.projectStudy=(V,cam,k,over,w,h)=>{
 if(rig.classList.contains('turning')||rig.querySelector('.held'))return;
 const below=cam.position.y<-.78&&k!==3&&!['exploded','top'].includes(over);
 rig.classList.toggle('belowHull',below);
 rig.classList.toggle('underStudy',below);
 if(below){over='';k=4}
 const pts=selection[over?0:k].map(i=>{
  let pt=landmarks[i][2].slice();
  if(k===4){
   if(i===0)pt=[-4.34,-.148,2.21];
   if(i===3)pt=[-.19,-.355,1.15];
   if(i===8)pt=[-2.52,.067,.58];
  }
  if(i===9&&k===3&&!over)pt=[1.065,1.602,.669];
  if(i===4&&k===3&&!over)pt=[1.702,1.044,.643];
  if(over==='exploded'){
   const d=[[-1.04,0,.78],[-.42,.90,0],[.28,1.28,0],[0,-.54,.98],[1.07,1.,0],[1.14,2.08,0],[1.52,1.53,.29]][i];pt=pt.map((a,j)=>a+d[j])
  }
  if((i===0||i===3||i===4||i===9||i===8&&k===4||i===13)&&cam.position.z<-.1)pt[2]*=-1;
  const loc=V(...pt).project(cam);return [(1+loc.x)*w*.5,(1-loc.y)*h*.5]
 });
 projection=[w,h,k,over,pts];annotate(...projection)
};
function stillLabels(){
 if(studio&&projection&&!fallback){annotate(...projection);return}
 const el=$('#still'),w=el.clientWidth,h=el.clientHeight,k=staticOverhead==='exploded'?6:staticOverhead==='bottom'?5:staticOverhead?4:painted||0;
 const dw=Math.min(w,h*900/715),dh=dw*715/900;
 annotate(w,h,staticOverhead?0:k,staticOverhead,(stillAnchors[k]||stillAnchors[4]).map(([x,y])=>[w*.5+(x-.5)*dw,h*.5+(y-.5)*dh]))
}
new ResizeObserver(stillLabels).observe($('#still'));

const stages=[
 ['双臂导流','Guide the slick','两只导流臂前端张开。加厚的浮体沿水面起伏，下方连续的挡板伸入水中。浮油碰到挡板后沿内侧向中间汇集，抵达正在转动的吸油履带。','The thicker floats ride the waves. A continuous skirt reaches below the surface, guiding the oil along each arm to the moving sponge belt.'],
 ['海绵吸油','Oil uptake','履带下端浸入水面，海绵块依次接触浮油。相邻海绵之间留有空隙，油膜能接触端面和侧壁。','As the belt turns around the lower pulley, the sponge pads dip into the slick. Gaps between the pads let oil reach their sides as well as their tips.'],
 ['履带向上送油','Lift the oil','看斜坡上的海绵。带轮转动，把吸附浮油的海绵送向上方的压辊。下一排海绵随即接触水面。','Follow the pads up the incline. The belt carries the oil to the press roller as the next row of pads reaches the water.'],
 ['挤油与暂存','Press and store','海绵在压辊和带轮之间被压薄。挤出的油沿辊面流向刮液唇，进入集液盘，再经弯管流入暂存罐。海绵离开辊隙后回弹，随履带返回水面。','The roller and pulley compress each pad. Oil follows the roller to a wiper, then passes through a tray and pipe into the reservoir. The pad springs back on its return to the water.']
];
// Old links to principle-3 still open the press. Absorption and lifting
// use different angles of the same operating belt.
const stageRoutes=['overview','principle','principle-2','principle-lift','principle-3'];
const stageModes=[0,1,2,2,3];
function aimStage(k,instant){
 if(!studio)return;
 if(k===2)studio.poses[2]=step===3?[-9,30,1,0,0,0]:[-38,18,1,0,0,0];
 studio.focus(k,instant)
}
function photo(n){
 const active=fallback&&!motion.matches&&n>=1&&n<=3;
 $('#still').src='assets/'+(active?'motion'+n:'angle-'+n)+'.webp';
 if(fallback||!projection)stillLabels()
}
function activeMode(k,instant=false,force=false){
 if(painted===k&&!force)return;
 painted=k;staticOverhead=false;rig.classList.remove('belowHull');
 for(const key of ['top','bottom','exploded'])pressed($('#views [data-view="'+key+'"]'),false);
 heldPin=false;currentPin=k===2&&step===2?8:sequence[k][0];cycleSoon(3600);lastLayout='';
 photo(k);aimStage(k,instant);
 if(fallback&&!instant)animate($('#still'),[{opacity:.44,scale:'.97'},{opacity:1,scale:'1'}],470)
}
function showStep(i,anim=true){
 const dir=i<step?-1:1;
 step=i;
 $('#chapter').textContent='0'+i+' / 04';
 $('#partName').textContent=stages[i-1][+en];$('#partInfo').textContent=stages[i-1][2+(+en)];
 $('[data-dialog="plan"]').hidden=i!==1;$('.processLink').hidden=i===1;
 $('.processLink span').textContent=i===2?tr('看海绵如何吸油','See oil enter the sponge'):i===3?tr('看履带如何送油','See the belt lift oil'):tr('看压辊如何取油','Watch the rollers up close');
 all('[data-step]').forEach((b,j)=>{pressed(b,j+1===i);b.classList.toggle('past',j+1<i);b.setAttribute('aria-label',stages[j][+en])});
 if(anim){
  animate($('#partName'),[{opacity:0,translate:'0 '+dir*19+'px'},{opacity:1,translate:'0 0'}],525);
  animate($('#partInfo'),[{opacity:0,translate:'0 '+dir*13+'px'},{opacity:1,translate:'0 0'}],540,72)
 }
}

// Chapter state is discrete. Only the outgoing and incoming DOM planes move.
// The four mechanical steps share the studio.
const nav=all('#nav a'),advance=$('#advance'),page=$('#page');
const ids=['overview','principle','principle-2','principle-3','process','tests','fleet','link','team'];
// Scroll, swipe, keyboard and the corner button follow the visible navigation.
const order=nav.map(a=>ids.indexOf(a.hash.slice(1)));
const shortTitles={overview:['回到概览','Overview'],process:['收油特写','Extraction']};
const clamp=x=>Math.max(0,Math.min(1,x));
const lab=$('.lab'),planes=[lab,...nav.slice(2).map(a=>$(a.hash))];
const ordinal=i=>order.indexOf(i>0&&i<4?1:i);
const toPage=i=>i<0?-1:Math.max(0,ordinal(i)-1);
const navLine=document.createElement('i');
navLine.setAttribute('aria-hidden','true');navLine.className='navLine';$('#nav').append(navLine);
const stage=$('#overview'),chapter=$('#principle');
let index=-1,processCue=0,transit=0,gestureAt=-Infinity,wheelSettled=true,queuedTurn=0,gestureSent=false,gestureDistance=0,wheelTimer=0,wheelGeneration=0;
let endTrip=0,T=0,auto=false,runElapsed=0;
function underline(){
 const node=$('#nav [aria-current]');
 if(!node||!node.offsetWidth)return;
 navLine.style.width=node.offsetWidth+'px';navLine.style.transform='translateX('+node.offsetLeft+'px)';
 navLine.dataset.shown='yes'
}
new ResizeObserver(underline).observe($('#nav'));document.fonts.ready.then(underline);
// Keep scrolling chapter-based. The corner control follows the visible sub-step.
function nextPart(){
 if(section==='principle')return $('[data-step="'+(step+1)+'"]');
 if(index===4)return $('[data-clip="'+(processView.part+1)+'"]');
 if(index===6)return $('[data-'+(fleet.inSimulation?'cue':'jump')+'="'+(fleet.part+1)+'"]');
 return null
}
const partObserver=new MutationObserver(()=>{if(index===4||index===6)controls()});
all('[data-clip],[data-jump],[data-cue]').forEach(b=>partObserver.observe(b,{attributes:true,attributeFilter:['aria-pressed']}));
function controls(){
 if(index<0||window.opening.active){advance.hidden=true;return}
 const onAux=index===6&&fleet.inSimulation;
 const k=onAux?6:order[(ordinal(index)+1)%order.length],last=k===0;
 const part=nextPart();
 const label=part?.textContent??shortTitles[ids[k]]?.[+en]??nav[ordinal(k)].textContent,verb=last?'':tr('下一步','Next');
 advance.hidden=false;
 advance.querySelector('.goVerb').textContent=verb;
 advance.classList.toggle('last',last);
 advance.setAttribute('aria-label',(verb?verb+' ':'')+label);
 advance.dataset.destination=part?(part.dataset.step?stageRoutes[+part.dataset.step]:onAux?'dispatch':ids[index]):ids[k];
 const name=advance.querySelector('strong');
 if(name.textContent!==label){
  name.textContent=label;
  animate(name,[{opacity:.15,translate:'0 5px'},{opacity:1,translate:'0 0'}],285)
 }
}
function halt(){
 clearTimeout(endTrip);
 for(const panel of [...planes,stage,chapter]) {
  panel.getAnimations().forEach(anim=>{if(anim.id==='travel')anim.cancel()});
  panel.classList.remove('arriving','departing')
 }
 transit=0
}
function movePlane(node,frames,ms,delay=0,ease='cubic-bezier(.18,.76,.22,1)'){
 if(motion.matches||!node||!node.animate)return;
 node.getAnimations().forEach(a=>{if(a.id==='travel')a.cancel()});
 const a=node.animate(frames,{duration:ms,delay,easing:ease,fill:'backwards'});
 a.id='travel'
}
function transition(old,n,dir,within){
 const dest=planes[n],from=planes[old];
 if(motion.matches||!from)return;
 const arrival=within?(n===0&&index===0?stage:chapter):dest;
 const leaving=within?(arrival===stage?chapter:stage):from;
 const ocean=index===6&&!fleet.inSimulation,macro=index===4;
 let dist=dir*(ocean?4.6:macro?3.6:7.2);
 const duration=within?562:ocean?704:630;
 transit=performance.now()+Math.round(duration*.81);
 leaving.classList.add('departing');arrival.classList.add('arriving');
 movePlane(leaving,[{opacity:1,transform:'none'},{opacity:0,transform:'translate3d(0,'+(-dir*(within?3.2:5.8))+'svh,0) scale('+(within?'1':'.983')+')'}],within?195:292,0,'cubic-bezier(.34,0,.48,1)');
 movePlane(arrival,[
   {opacity:0,transform:'translate3d(0,'+dist+'svh,0) scale('+(ocean?'1.055':macro?'1.018':'.994')+')',offset:0},
   {opacity:1,transform:'translate3d(0,'+(-dir*.34)+'svh,0) scale(1)',offset:.81,easing:'cubic-bezier(.25,.15,.21,1)'},
   {opacity:1,transform:'none',offset:1}
 ],duration-78,within?102:122,'cubic-bezier(.23,.76,.2,1)');
 if(!within&&!ocean){
   const content=dest.querySelector(n===0?(index===0?'.intro':'.caption'):'.detailCopy,.rc-display,.linkCopy,.mission,.teamCopy');
   if(content)animate(content,[{opacity:0,translate:'0 '+(dir*18)+'px'},{opacity:1,translate:'0 0'}],441,184);
   if(macro)animate($('.detailFrame video'),[{scale:'1.08'},{scale:'1'}],827,119)
 }
 endTrip=setTimeout(halt,duration+85)
}
function cycleLabel(){
 const btn=$('#cycle');pressed(btn,auto);
 btn.setAttribute('aria-label',auto?tr('暂停自动演示','Pause sequence'):tr('继续自动演示','Resume sequence'));
 btn.querySelector('use').setAttribute('href',auto?'#pauseMark':'#play')
}
function restartCycle(reset=false){
 clearTimeout(T);cycleLabel();
 if(reset){runElapsed=0;chapter.style.setProperty('--progress',0)}
 const span=[0,8100,6600,6600,10400][step]||8000;
 const ready=()=>section==='principle'&&auto&&!window.opening.active&&!document.hidden&&!$('dialog[open]');
 if(!ready())return;
 // Give the visitor the full reading time after each camera move. A slow shader
 // compile or closed tab cannot consume the next chapter in the background.
 let last=performance.now();
 function playStep(){
  if(!ready())return;
  const now=performance.now(),delta=Math.max(0,now-last);last=now;
  const busy=heldPin||rig.querySelector('.held')||rig.classList.contains('turning')||now<transit;
  if(!busy)runElapsed+=Math.min(140,delta);
  if(runElapsed>=span){setStep(step%stages.length+1,false);return}
  chapter.style.setProperty('--progress',clamp(runElapsed/span));
  T=setTimeout(playStep,60)
 }
 playStep()
}
function setStep(k,manual){
 if(section!=='principle'||k<1||k>stages.length)return;
 index=stageModes[k];page.dataset.phase=String(index);showStep(k,step!==k);activeMode(index,false,true);
 chapter.dataset.view=String(index);chapter.style.setProperty('--progress','0');
 const id='#'+stageRoutes[k];if(id!==location.hash)history.replaceState(null,'',id);
 if(manual)auto=false;
 restartCycle(true);controls();
}
$('#cycle').onclick=()=>{auto=!auto;restartCycle()};
all('[data-step]').forEach(b=>b.onclick=()=>setStep(Number(b.dataset.step),true));
function stopCamera(){
 if(section==='principle'&&auto){auto=false;restartCycle()}
}
rig.addEventListener('pointerdown',stopCamera,{passive:true});
rig.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey||e.altKey)stopCamera()},{passive:true,capture:true});
rig.addEventListener('keydown',stopCamera);
$('#views [data-view=reset]').addEventListener('click',()=>{
 if(section==='principle'){auto=false;restartCycle(true)}
 heldPin=false;currentPin=sequence[index<4?index:0][0];lastLayout='';cycleSoon(3680)
});
function update(){
 if(window.opening.active||index<0)return;
 const n=toPage(index),aux=index===6&&fleet.inSimulation;
 for(const [j,p] of planes.entries()){
  p.inert=n!==j;p.classList.toggle('present',n===j)
 }
 stage.inert=index!==0;chapter.inert=section!=='principle';
 stage.classList.toggle('present',index===0);
 chapter.classList.toggle('present',section==='principle');
 page.dataset.chapter=aux?'dispatch':section;
 page.dataset.phase=String(index);
 nav.forEach(a=>has(a,'aria-current',a.hash==='#'+(aux?'link':section)));
 underline();controls();cycleLabel();
}
function follow(i,{push=false,instant=false,aux=false,restart=false,lift=false}={}){
 clearTimeout(queuedTurn);queuedTurn=0;
 if(i<0||i>=ids.length||window.opening.active)return;
 const old=index,prevMode=fleet.inSimulation,prev=toPage(old),n=toPage(i);
 const path=aux?'#dispatch':'#'+ids[i];
 if(push&&location.hash!==path)history.pushState(null,'',path);
 const change=i===6&&prevMode!==aux;
 const stageNumber=i===3?4:lift?3:i;
 if(!restart&&prev===n&&prevMode===aux&&i===index&&(i!==2||step===stageNumber)){update();return}
 halt();menu(false);clearTimeout(T);
 index=i;section=i>0&&i<4?'principle':ids[i];
 if(i===6)fleet.switchTo(aux,restart);
 if(prev!==n)planes[n].scrollTop=0;
 if(i<4){
  startStudio();
  if(i>0){
   auto=false;chapter.dataset.view=String(i);
   showStep(stageNumber,false);chapter.style.setProperty('--progress',0)
  }
  activeMode(i,instant||prev!==0,restart||prev!==0||i===2)
 }
 studio?.drive(i>=1&&i<=3&&!document.hidden);
 fleet.visible(i===6);recovery.visible(i===5);bridge.visible(i===7);
 processView.visible(i===4,processCue);if(i===4)processCue=0;
 update();restartCycle(true);
 if(old>=0&&!instant&&!motion.matches){
  if(prev!==n||n===0&&!!old!==!!i)transition(prev,n,prev===n?Math.sign(i-old):Math.sign(n-prev),prev===n);
  else if(change)movePlane(aux?$('#dispatchView'):$('#formation'),[{opacity:.04,scale:'1.037'},{opacity:1,scale:'1'}],586);
 }
 if(document.activeElement?.closest('[inert]'))advance.focus({preventScroll:true});
}
function navigate(i,aux=false){follow(i,{push:true,aux,restart:true})}
function next(dir,wrap=false){
 if(window.opening.active){if(dir>0)window.opening.skip();return}
 if(index===0&&dir<0){$('.film-open').click();return}
 if(index===6&&fleet.inSimulation)return navigate(dir===1?6:7);
 const n=ordinal(index)+dir;
 if(n===order.length&&wrap)return navigate(0);
 if(n<0||n>=order.length)return;
 navigate(order[n])
}
advance.onclick=()=>{
 clearTimeout(queuedTurn);queuedTurn=0;
 const part=nextPart();
 if(!part)return next(1,true);
 part.click();
 controls()
};
// One gesture includes deceleration and brief direction changes. Check the
// input timestamp as well as a quiet event queue. A GPU-bound scene can miss
// several frames without a finger ever leaving the touchpad.
function keepGesture(){
 const mine=++wheelGeneration;
 clearTimeout(wheelTimer);
 wheelSettled=false;
 wheelTimer=setTimeout(()=>{
  if(mine!==wheelGeneration)return;
  // Yield once to older input tasks. Do not depend on the render cadence.
  wheelTimer=setTimeout(()=>{if(mine===wheelGeneration)wheelSettled=true},48)
 },224)
}
function moveByWheel(dir){
 const left=transit-performance.now();
 if(left<=0){next(dir);return}
 // A distinct second gesture at the end of a snap is retained once.
 const pageAtScroll=page.dataset.chapter;
 clearTimeout(queuedTurn);
 queuedTurn=setTimeout(()=>{
  queuedTurn=0;
  if(pageAtScroll!==page.dataset.chapter||document.hidden||window.opening.active||
     $('dialog[open]')||page.classList.contains('uncluttered'))return;
  next(dir)
 },Math.ceil(left)+2)
}
window.addEventListener('wheel',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||$('dialog[open]')||page.classList.contains('uncluttered'))return;
 if(!e.deltaY||Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
 const stamp=e.timeStamp||performance.now();
 if(wheelSettled&&stamp-gestureAt>=248){gestureSent=false;gestureDistance=0}
 gestureAt=stamp;
 const plane=planes[toPage(index)];
 if(media.matches&&plane?.scrollHeight>plane?.clientHeight+2&&!window.opening.active){
  if(e.deltaY<0&&plane.scrollTop>2||e.deltaY>0&&plane.scrollTop+plane.clientHeight<plane.scrollHeight-2){
   gestureSent=true;keepGesture();return
  }
 }
 e.preventDefault();
 if(!gestureSent&&!rig.querySelector('.held')){
  gestureDistance+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
  if(Math.abs(gestureDistance)>=.12){
   gestureSent=true;moveByWheel(Math.sign(gestureDistance))
  }
 }
 keepGesture()
},{passive:false});
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented||window.opening.active||e.ctrlKey||e.metaKey||e.altKey||$('dialog[open]')||page.classList.contains('uncluttered')||e.target.closest('input,select,textarea,[contenteditable]'))return;
 if(e.key===' '&&e.target.closest('button,a'))return;
 if(!['PageUp','PageDown',' ','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
 e.preventDefault();if(e.repeat)return;
 if(e.key==='Home'||e.key==='End')return navigate(e.key==='Home'?order[0]:order.at(-1));
 next((['PageUp','ArrowUp'].includes(e.key)||e.shiftKey)?-1:1)
});
let finger=null;
page.addEventListener('touchstart',e=>{
 finger=null;
 if(e.touches.length!==1||$('dialog[open]')||e.target.closest('input,button,a,canvas,#rig,select')||page.classList.contains('uncluttered'))return;
 const t=e.touches[0],p=planes[toPage(index)];
 finger={x:t.clientX,y:t.clientY,top:p.scrollTop<2,bottom:p.scrollTop+p.clientHeight>=p.scrollHeight-2}
},{passive:true});
page.addEventListener('touchend',e=>{
 if(!finger||!e.changedTouches.length)return;
 const t=e.changedTouches[0],x=finger.x-t.clientX,y=finger.y-t.clientY,ok=y>0?finger.bottom:finger.top;finger=null;
 if(ok&&Math.abs(y)>36&&Math.abs(y)>1.15*Math.abs(x)&&performance.now()>=transit)next(Math.sign(y))
},{passive:true});
page.addEventListener('touchcancel',()=>finger=null);
window.addEventListener('resize',()=>{halt();underline();lastLayout='';requestAnimationFrame(placeCallout)});
document.addEventListener('visibilitychange',()=>{
 studio?.drive(!document.hidden&&index>=1&&index<=3&&!$('dialog[open]'));
 restartCycle()
});
function syncHash(){
 if(window.opening.active)return;
 const k=location.hash.slice(1),lift=k==='principle-lift',i=k==='dispatch'?6:lift?2:ids.indexOf(k);
 if($('dialog[open]'))clearDialogs();
 follow(i<0?0:i,{instant:index<0,aux:k==='dispatch',lift})
}
window.addEventListener('load',()=>{if(!window.opening.active){update();underline()}});
window.addEventListener('hashchange',syncHash);
if('scrollRestoration'in history)history.scrollRestoration='manual';
all('#page a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
 const k=a.hash==='#dispatch'?6:ids.indexOf(a.hash.slice(1));if(k<0)return;
 e.preventDefault();clearDialogs();menu(false);
 if(k===4)processCue=a.classList.contains('rc-back')?4:a.classList.contains('processLink')?step-1:0;
 navigate(k,a.hash==='#dispatch')
}));
let liveViews;
function flat(){
 if(studio&&!fallback)liveViews=$('#views').onclick;
 fallback=true;rig.classList.remove('turning','live','belowHull','underStudy');$('.studio').classList.add('no3d');
 $('#views').onclick=e=>{
  const b=e.target.closest('[data-view]');if(!b)return;
  const mode=b.dataset.view;
  staticOverhead=(mode==='top'||mode==='bottom'||mode==='exploded')&&mode!==staticOverhead?mode:'';
  rig.classList.toggle('belowHull',staticOverhead==='bottom');
  for(const key of ['top','bottom','exploded'])pressed($('#views [data-view="'+key+'"]'),key===staticOverhead);
  photo(staticOverhead==='exploded'?6:staticOverhead==='bottom'?5:staticOverhead?4:painted||0);
 }
}
// The first view is independent of Three.js and the scene. Start it only when requested.
function loadPart(src){
 return new Promise((resolve,reject)=>{const s=document.createElement('script');s.onload=resolve;s.onerror=reject;s.src=src;document.head.append(s)})
}
async function beginStudio(){
 flat();
 try{
  await Promise.all([loadPart('assets/three.min.js'), loadPart('base.js'),loadPart('assets/m1-assembly.js'),loadPart('viewer.js?v=uhd1')]);
  studio=setupStage(await prepareHull());
  if(!studio){if(!staticOverhead)photo(painted||0);return}
  fallback=false;
  $('.studio').classList.remove('no3d');
  if(staticOverhead){$('#views [data-view="'+staticOverhead+'"]').click()}
  else aimStage(painted||0,true);studio.drive((index>=1&&index<=3)&&!document.hidden);update()
 }catch(err){flat();if(!staticOverhead)photo(painted||0);console.warn('Static views active',err.message)}
}
function startStudio(){
 if(beginStudio.started)return;
 beginStudio.started=true;setTimeout(beginStudio,55)
}
function onEntry(){
 halt();index=-1;section='';syncHash();
 if(studio){studio.focus(painted||0,true);studio.drive(index>=1&&index<=3)}
}
window.addEventListener('siteentry',onEntry);
if(!window.opening.active)onEntry();
$('#rig canvas').addEventListener('webglcontextlost',()=>{if(!fallback){flat();photo(painted||0);stillLabels()}});
$('#rig canvas').addEventListener('webglcontextrestored',()=>{
 if(studio&&liveViews){fallback=false;$('.studio').classList.remove('no3d');$('#views').onclick=liveViews;studio.focus(painted||0,true);update()}
});
// Keep the visitor's language choice. New and storage-restricted visits open in English.
let startInEnglish=true;
try{startInEnglish=localStorage.getItem('og-white-language')!=='zh'}catch(e){}
language(startInEnglish);update();

})();
