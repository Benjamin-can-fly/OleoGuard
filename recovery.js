// Interactive calculation example. The masses below are illustrative inputs only.
function createRecovery(){
 'use strict';
 const root=document.getElementById('tests');
 root.classList.add('recovery');
 root.innerHTML='<div class="rc-display">'+
 '<p class="rc-note"></p><h2 id="test-name"></h2><p class="rc-intro"></p>'+
 '<dl class="rc-metrics">'+['%','%','g/min'].map(unit=>'<div class="rc-figure"><dt><span></span><small class="rc-eq"></small></dt><dd><span>—</span><small>'+unit+'</small></dd></div>').join('')+'</dl>'+
 '<div class="rc-transport">'+
 '<button type="button" class="rc-play"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>'+
 '<svg aria-hidden="true" hidden viewBox="0 0 24 24"><path d="M6 3L21 12L6 21Z"/></svg>'+
 '<svg aria-hidden="true" class="rc-repeat" hidden viewBox="0 0 24 24"><path d="M4 4v6h6M4 10a8.4 8.4 0 1 1 .6 5"/></svg></button>'+
 '<input class="rc-scrub" type="range" min="0" max="120" step="1" value="0"><div class="rc-clock"><time>00:00</time> / 02:00</div>'+
 '</div><div class="rc-under"><span></span><a class="rc-back" href="#process"><svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M5 3v14l11-7z"/></svg><span></span></a></div></div><div class="rc-art"><canvas aria-hidden="true"></canvas>'+
 '<div class="rc-phase rc-oil"><span></span><b><span>0.0</span><small>g</small></b></div>'+
 '<div class="rc-phase rc-water"><span></span><b><span>0.0</span><small>g</small></b></div></div>';
 const $=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
 const play=$('.rc-play'),seek=$('.rc-scrub'),clock=$('.rc-clock time'),oilLabel=$('.rc-oil'),waterLabel=$('.rc-water');
 const equations=all('.rc-eq');
 const metrics=all('.rc-figure dd span'),phase=all('.rc-phase b span'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const tr=(a,b)=>en?b:a,pad=x=>String(x).padStart(2,'0');
 let en=false,active=false,playing=!reduced.matches,scrub=false,t=reduced.matches?120:0,ticket=0,previous=0;
 // One 150 g input, a continuous sample, and 60 g of net oil in 100 g of liquid after 120 s.
 // The sample contains progressively more water. Unit conversion is for vessel fill geometry only.
 function sample(sec){
  const x=sec/120;
  const oil=60*x*(1.48-.48*x),water=40*x*(.52+.48*x);
  return {oil,water}
 }
 const draw=recoveryCell($('canvas'));
 function digits(el,text){if(el.textContent!==text)el.textContent=text}
 function controls(){
   const state=t>=120?2:playing?0:1;
   all('.rc-play svg').forEach((el,i)=>el.toggleAttribute('hidden',i!==state));
   const label=tr(['暂停称量演示','继续称量演示','重播称量演示'],['Pause weighing','Continue weighing','Replay weighing'])[state];
   play.title=label;play.setAttribute('aria-label',label)
 }
 function language(value){
  en=!!value;
  digits($('.rc-note'),tr('计算示例 · 非实测','Illustrative calculation · Not test data'));
  digits($('#test-name'),tr('能回收多少油？','How much oil is recovered?'));
  digits($('.rc-under>span'),tr('演示速度 10×','10× playback'));
  digits($('.rc-back span'),tr('回看集液盘与弯管','See the collection tray'));
  digits($('.rc-intro'),tr('假设水面上有 150 g 浮油，持续收油两分钟。\n把回收液静置分层，扣除水的质量，得到净油量。','Start with 150 g of floating oil and collect for two minutes. Separate the water and weigh the oil alone.'));
  const names=tr(['回收率','回收液含油率','净油回收速率'],['Oil recovered','Oil fraction','Net oil rate']);
  all('.rc-figure dt span').forEach((el,i)=>digits(el,names[i]));
  digits($('.rc-oil > span'),tr('净油','Net oil'));digits($('.rc-water > span'),tr('水','Water'));
  seek.title=tr('拖动查看不同时刻的回收量','Drag to see the recovered mass at each time');
  seek.setAttribute('aria-label',seek.title);controls();if(active)render()
 }
 function render(){
   const sec=Math.round(t),m=sample(sec);
   m.oil=+m.oil.toFixed(1);m.water=+m.water.toFixed(1);
   const percent=sec?m.oil/(m.oil+m.water)*100:0;
   const totals=[100*m.oil/150,percent,sec?m.oil*60/sec:0];
   metrics.forEach((el,i)=>digits(el,!sec&&i>0?'—':totals[i].toFixed(1)));
   const netMass=m.oil.toFixed(1),totalMass=(m.oil+m.water).toFixed(1);
   const eq=[netMass+' g ÷ 150 g',netMass+' g ÷ '+totalMass+' g',netMass+' g ÷ '+(sec===120?'2 min':sec+' s')];
   equations.forEach((el,i)=>digits(el,!sec&&i>0?'—':eq[i]+(i===2&&sec!==120?' × 60':'')));
   phase.forEach((el,i)=>digits(el,(i?m.water:m.oil).toFixed(1)));
   const current=pad(Math.floor(sec/60))+':'+pad(sec%60);
   digits(clock,current);
   if(!scrub)seek.value=String(sec);
   seek.setAttribute('aria-valuetext',current);
   seek.style.setProperty('--progress',(100*t/120).toFixed(2)+'%');
   const level=draw(t,t/10);
   const gap=Math.max(85,760*67/Math.max(1,$('.rc-art').clientWidth));
   const b=Math.min(631,level.water),a=Math.min(b-gap,level.oil);
   oilLabel.style.setProperty('--lit',String(Math.min(1,t/18)));
   waterLabel.style.setProperty('--lit',String(Math.min(1,t/24)));
   oilLabel.style.top=(a/7.6).toFixed(2)+'%';waterLabel.style.top=(b/7.6).toFixed(2)+'%'
 }
 function frame(now){
   ticket=0;
   if(!active||document.hidden||scrub||!playing)return;
   if(previous&&now-previous<32){ticket=requestAnimationFrame(frame);return}
   if(previous)t=Math.min(120,t+Math.max(0,now-previous)/100);
   previous=now;render();
   if(t>=120){playing=false;controls();return}
   ticket=requestAnimationFrame(frame)
 }
 function sync(){
   if(ticket)cancelAnimationFrame(ticket);
   previous=ticket=0;controls();
   if(active&&!document.hidden&&!scrub&&playing)ticket=requestAnimationFrame(frame)
 }
 function visible(on){
   if(active===!!on)return;active=!!on;
   if(active){
     if(t>=120&&!reduced.matches){playing=true;t=0}
     render();
     if(!reduced.matches){
       const nodes=[$('.rc-note'),$('#test-name'),$('.rc-intro'),$('.rc-metrics'),$('.rc-transport')];
       nodes.forEach((el,i)=>{
         el.getAnimations().forEach(anim=>anim.cancel());
         el.animate([{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'none'}],{duration:730,delay:80*i,easing:'cubic-bezier(.22,.7,.23,1)',fill:'backwards'})
       });
       const art=$('.rc-art');art.getAnimations().forEach(anim=>anim.cancel());
       art.animate([{opacity:.24,scale:'.91'},{opacity:1,scale:'1'}],{duration:940,easing:'cubic-bezier(.2,.68,.18,1)'})
     }
   }
   sync()
 }
 play.addEventListener('click',()=>{if(t>=120){t=0;playing=true}else playing=!playing;sync();if(active)render()});
 seek.addEventListener('pointerdown',()=>{scrub=true;sync()});
 seek.addEventListener('input',()=>{t=+seek.value;if(t>=120)playing=false;controls();if(active)render()});
 for(const name of ['pointerup','pointercancel','blur','change'])seek.addEventListener(name,()=>{if(scrub){scrub=false;sync()}});
 document.addEventListener('visibilitychange',sync);
 new ResizeObserver(()=>{if(active)render()}).observe($('.rc-art'));
 let prepared=false;
 function warm(){if(!active&&!prepared&&root.clientWidth){prepared=true;render()}}
 function planWarm(){
  if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:1700});
  else setTimeout(warm,250)
 }
 window.addEventListener('siteentry',planWarm,{once:true});
 if(!window.opening?.active)planWarm();
 new IntersectionObserver(items=>{if(items[0].isIntersecting)warm()},{rootMargin:'52% 0px'}).observe(root);
 language(false);
 return {visible,language,suspend(){cancelAnimationFrame(ticket);previous=ticket=0},resume(){if(active)sync()}};
// The sample cell is rendered in its own 760-unit coordinate system.
// Refracted bands and static glass are cached, with live menisci and droplet trajectories.
function recoveryCell(canvas){
 const W=760,X=331,R=166,r=153,base=623,pi=Math.PI,sin=Math.sin,cos=Math.cos;
 let c,front,back,unit=0;
 
 const lerp=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
 const smooth=t=>t*t*(3-2*t);
 function gradient(g,list){for(let i=0;i<list.length;i+=2)g.addColorStop(list[i],list[i+1]);return g}
 const hor=(list,l=-R,w=2*R)=>gradient(c.createLinearGradient(l,0,l+w,0),list);
 const vert=(list,y,h)=>gradient(c.createLinearGradient(0,y,0,y+h),list);
 const dot=(x,y,rad,list)=>gradient(c.createRadialGradient(x,y,0,x,y,rad),list);
 function ellipse(x,y,w,h,col,stroke=0,rot=0){
  c.beginPath();c.ellipse(x,y,w,h,rot,0,pi*2);
  if(stroke){c.lineWidth=stroke;c.strokeStyle=col;c.stroke()}else{c.fillStyle=col;c.fill()}
 }
 function halo(x,y,w,h,col){
  c.save();c.translate(x,y);c.scale(w,h);
  ellipse(0,0,1,1,dot(0,0,1,[0,col,.36,col.slice(0,7)+'52',1,col.slice(0,7)+'00']));c.restore()
 }
 function path(d,col,stroke=0){
  if(stroke){c.lineWidth=stroke;c.strokeStyle=col;c.stroke(new Path2D(d))}
  else{c.fillStyle=col;c.fill(new Path2D(d))}
 }
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function line(x,y,u,v,col,l=.9){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=l;c.stroke()
 }
 // A turned ring has a convex front edge and a differently lit upper face.
 function ring(rad,y,depth,h,material,face){
  c.beginPath();c.moveTo(-rad,y);c.ellipse(0,y,rad,depth,0,pi,2*pi);
  c.lineTo(rad,y+h);c.ellipse(0,y+h,rad,depth,0,0,pi);c.closePath();c.fillStyle=material;c.fill();
  if(face)ellipse(0,y,rad,depth,face)
 }
 const polished=[0,'#263746',.014,'#9fb1bf',.026,'#f9fcff',.049,'#798b99',.077,'#536879',.107,'#f5fbff',.14,'#aeb9c1',.24,'#edf2f6',.322,'#fff',.39,'#c0cbd5',.49,'#7c8e9f',.56,'#9eaeb9',.69,'#d8e2e9',.73,'#abbac6',.81,'#586c7d',.847,'#253747',.87,'#536677',.883,'#b4c5d1',.95,'#f6faff',.986,'#adbec9',.999,'#43566a'];
 const carbon=[0,'#030c13',.06,'#192936',.18,'#0d1c27',.25,'#526370',.33,'#273946',.62,'#182432',.72,'#283745',.86,'#030914',.933,'#455764',1,'#0e1c2a'];
 const glass=[0,'#6c8699',.009,'#ecfcff',.022,'#4b6378',.047,'#d1e4ee',.064,'#8198a9',.089,'#edf8ff',.17,'#9eb5c5',.3,'#f6fcff',.5,'#c3d7e5',.807,'#eff9ff',.87,'#607488',.915,'#a1b5c4',.94,'#f5ffff',.977,'#809eb1',.997,'#dff6ff',1,'#476073'];
 function background(){
  // Broad floor reflections and the thin contact shadow below the glass foot.
  halo(31,671,332,68,'#5374857c');halo(1,667,227,43,'#415a7497');
  halo(-2,666,179,30,'#2947648c');
  halo(80,691,164,15,'#ffffff99');
  ring(162,615,43,14,hor(glass),'#dceaf2');
  ring(R,103,21,522,hor(glass));
  ring(R-1,105,21,518,hor([0,'#395363',.004,'#a5b5c3',.009,'#f9ffff',.018,'#d3e0e8',.024,'#8b9ead',.032,'#6e8395',.04,'#eff7fb',.099,'#d6e6ef',.23,'#fbfdff',.37,'#f2f8fc',.64,'#dde9f2',.78,'#e5f0f7',.889,'#ccdae4',.945,'#a9bdcc',.965,'#758e9f',.981,'#bed0e0',.993,'#fff',1,'#476275']));
  ellipse(0,base,r,34,hor(glass));
  ellipse(0,base-1,r-1,29,vert([0,'#859faf',.28,'#dfe9ee',.91,'#aebbc5',1,'#7895ab'],base-31,61));
  // The inlet is suspended inside the receiving vessel, independent of the robot's geometry.
  rect(-r,101,2*r,89,vert([0,'#12233199',.42,'#1a293b2e',1,'#36435800'],112,78));
  ellipse(0,116,151,15,'#25334080');
  const collar=(rad,y,h,d=.18)=>ring(rad,y,rad*d,h,hor(polished,-rad,2*rad));
  collar(35,86,46);collar(26,131,13);collar(18,144,12);collar(12,153,12);
  ellipse(0,166,10,2.2,'#01050a');
 }
 function cover(){
  const glaze=hor([0,'#071b32a0',.005,'#34435907',.011,'#ffffffd4',.017,'#ffffff11',.023,'#23456755',.028,'#f3feff98',.034,'#efffff04',.044,'#2530497a',.048,'#93cade1f',.064,'#d4ebff8a',.072,'#ffffff8a',.084,'#eafaff18',.106,'#e6f6ff40',.126,'#ffffff00',.192,'#f1faff00',.201,'#ffffff20',.22,'#ffffff17',.239,'#ffffff0a',.263,'#ffffff00',.69,'#e0f2ff00',.75,'#c2e6ff18',.801,'#b9d8e411',.824,'#a7c6dc00',.855,'#19365721',.897,'#264a640e',.92,'#f4faff63',.93,'#ffffff50',.938,'#b9d9f625',.95,'#0c2d4688',.955,'#d7e5e626',.97,'#eff8ffe2',.978,'#283d510d',.984,'#85919dbe',.996,'#ffffffaa',1,'#a7d3ea18']);
  c.save();c.beginPath();c.moveTo(-R,102);c.lineTo(R,102);c.lineTo(R,625);c.ellipse(0,625,R,43,0,0,pi);c.closePath();c.clip();
  rect(-R,103,2*R,581,glaze);
  // Vertical studio softboxes reflected off the front glass.
  rect(-108,130,6,514,vert([0,'#fff1',.24,'#ffffff18',.72,'#ffffff13',1,'#ffffff05'],130,514));
  rect(-143,123,3.5,504,vert([0,'#ffffff63',.4,'#ffffff23',1,'#ffffff41'],123,504));
  rect(123,130,1.3,500,vert([0,'#ffffff33',.4,'#ffffff18',1,'#ffffff03'],130,500));
  // Graduations etched directly into the outer wall. They do not encode mass.
  for(let i=0;i<=50;i++){
   const y=609-8.7*i,x=-124,len=i%10===0?25:i%5===0?16:8;
   const y2=y+len*(.15+y*.00021);
   line(x,y+.75,x+len,y2+.75,'#17304355',.91);
   line(x,y,x+len,y2,'#ffffffca',i%5===0?1.45:.82)
  }
  c.restore();
  for(let i=0;i<7;i++){
   const a=[0,1.5,2.3,4.8,5.4,7.3,8.6][i];
   c.beginPath();c.ellipse(0,624+a,165-i*.7,41,0,.08,pi-.08);
   c.strokeStyle=['#23486099','#def8ff98','#2b566d6c','#8cabbce8','#f5fbffd0','#849eb1b8','#e8faffef'][i];c.lineWidth=i===3?2.5:1;c.stroke()
  }
  // Gasket, brushed steel cap and inlet fitting.
  ring(168,96,24,11,hor(carbon));
  ring(169,88,24,8,hor(polished));
  ring(171,81,24,8,hor(carbon));
  ring(172,65,23,16,hor(polished),hor([0,'#edf4f9',.19,'#b8c5cd',.39,'#eef3f6',.76,'#cbd8e2',1,'#97aab8']));
  ellipse(0,65,171.5,23,'#fafcff',1.4);
  ellipse(0,65,155,19,'#768c9b',1.1);
  ellipse(0,66,154,19,'#fff',.8);
  // Faint linear grain on turned metal.
  for(let i=0;i<17;i++){
   c.beginPath();c.ellipse(0,65+.91*i,171,23,0,0,pi);c.strokeStyle=i%3?'#173a4a0d':'#ffffff21';c.lineWidth=.7;c.stroke()
  }
  ellipse(0,65,59,9,'#19385538');
  function collar(rad,y,h,mat=polished,face='#d3dde4'){ring(rad,y,.134*rad,h,hor(mat,-rad,2*rad),face)}
  collar(51,60,6,carbon);collar(49,54,6);collar(38,47,7);collar(36,43,5,carbon);collar(36,26,17);
  ellipse(0,26,36,4.5,'#fff',.9);ellipse(0,26,29,3.6,hor(carbon,-29,58));
  ellipse(0,26.9,26,2.7,'#0b1927');
 }
 function layer(fn){
  const el=document.createElement('canvas');el.width=el.height=canvas.width;c=el.getContext('2d');
  c.setTransform(unit,0,0,unit,X*unit,0);fn();return el
 }
 function resize(){
  const target=Math.max(650,Math.min(2048,Math.round(canvas.clientWidth*Math.max(devicePixelRatio,1.65))));
  if(canvas.width===target&&front)return;
  canvas.width=canvas.height=target;unit=target/W;
  back=layer(background);front=layer(cover);c=canvas.getContext('2d');
  c.setTransform(unit,0,0,unit,X*unit,0)
 }
 let seed=5090837;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pearls=Array.from({length:110},()=>({x:286*rand()-143,p:rand(),w:rand()**4*3.5+.36,v:rand()*.2+.14,b:rand()}));
 const specks=Array.from({length:112},()=>({x:274*rand()-137,y:168+rand()*438,p:rand()*.9,w:.36+rand()**5*1.3}));
 function bead(x,y,radius,oil=false){
  if(radius<1){ellipse(x,y,radius,radius,oil?'#0b2230bf':'#d1faffac');return}
  const col=oil?'#0a121d':vert([0,'#07466d50',.3,'#0e609a40',.67,'#bae9fb66',1,'#fbffffd6'],y-radius,2*radius);
  ellipse(x,y,radius,radius*1.06,col);
  ellipse(x-radius*.33,y-radius*.52,radius*.38,radius*.14,'#e3fafecc',0,-.5);
  if(oil)ellipse(x+radius*.35,y+radius*.62,radius*.33,radius*.084,'#a2bbd588',0,-.4)
 }
 const depth=y=>17+.029*y;
 function water(t,split,h,flow){
  if(h<.02)return;
  const d=depth(split);
  c.save();c.beginPath();c.moveTo(-r,split-2);
  c.lineTo(-r,base);c.ellipse(0,base,r,depth(base),0,pi,0,true);
  c.lineTo(r,split-2);c.closePath();c.clip();
  rect(-r,split-2,2*r,h+42,hor([0,'#06416d',.015,'#0079a8',.052,'#70d6ef',.094,'#035884',.124,'#0388ae',.212,'#087fac',.316,'#169bc4',.559,'#64c5dd',.77,'#a4e5f5',.861,'#4aaacf',.909,'#065b89',.946,'#3cbbd6',.98,'#07507b',1,'#042942'],-r,2*r));
  rect(-r,split-2,2*r,h+42,vert([0,'#001020aa',.3,'#00335565',.54,'#84d9f111',.84,'#73e1f421',.965,'#063e6f78',1,'#0d3d58bb'],split,h+37));
  ellipse(0,base-2,r-1,depth(base),vert([0,'#0174ac07',.45,'#148fc866',.78,'#125f885e',1,'#062847a8'],base-37,70));
  ellipse(0,base+3,r-4,depth(base)-5,'#76effd72',1.3);
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=.28;
  for(let j=0;j<8;j++){
   c.beginPath();
   for(let k=-15;k<=15;k++){
    const x=k*10,y=base+18*Math.sqrt(1-(k/15)**2)-5-3*cos(k*.27+j*.41+t*.85)+6*sin(k*.12-j*.17+t);
    if(k===-15)c.moveTo(x,y);else c.lineTo(x,y)
   }
   c.strokeStyle='#d1faff4a';c.lineWidth=.9+j%3*.32;c.stroke()
  }
  c.restore();
  for(const p of pearls){
   const u=(p.p+p.v*t)%1,env=Math.min(1,Math.min(u,1-u)*9);
   const x=p.x+4*sin(u*11+p.b*21),curve=Math.sqrt(Math.max(0,1-(x/r)**2));
   const y=base+22*curve-u*(h+6);
   if(y<split+curve*d+1)continue;
   const oil=p.b>.69;
   if(oil&&!flow)continue;
   const aug=oil?flow:1;
   c.globalAlpha=env*(oil?.95:.65)*aug;bead(x,y,p.w*env,oil)
  }
  c.globalAlpha=1;c.restore()
 }
 function oil(t,y,split,flow){
  const d=depth(y),d2=depth(split);
  const wave=(u,f)=>flow*(1.9*sin(5*u-t*2.66+f)+1.32*sin(9.6*u+t*2.79+f)+.54*cos(23*u-t*3.03));
  const lineY=(u,q,v,f)=>q+Math.sqrt(Math.max(0,1-u*u))*v+wave(u,f)-4*Math.pow(Math.abs(u),30);
  function trace(q,v,f,off=0){
   for(let i=0;i<=100;i++){
    const u=cos(pi*i/100);c.lineTo(r*u,lineY(u,q,v,f)+off)
   }
  }
  // Hydrocarbon layer and its heavy front meniscus.
  c.save();c.beginPath();c.moveTo(-r,y+wave(-1,0));c.lineTo(r,y+wave(1,0));trace(split,d2,1);c.closePath();
  c.fillStyle=hor([0,'#101822',.024,'#202731',.07,'#04080d',.124,'#0e141c',.212,'#060a10',.263,'#0c1017',.388,'#11151b',.52,'#080b10',.72,'#010307',.832,'#0b121c',.899,'#151922',.946,'#020609',.976,'#162433',1,'#060b10'],-r,2*r);c.fill();c.clip();
  rect(-r,y-4,2*r,split-y+45,vert([0,'#0a101e77',.5,'#161c2512',1,'#00060aa0'],y,split-y+35));
  for(const p of specks){
   if(p.y<y+20||p.y>split+30)continue;
   c.globalAlpha=p.p*.26;ellipse(p.x,p.y,p.w,p.w,'#bdd9e7')
  }
  // Droplets of entrained water settle below the descending mixture.
  for(const p of pearls){
    if(p.b>.32||!flow)continue;
    const u=(t*p.v+p.p)%1,x=p.x*.66+sin(6*u+p.p*6.28)*4,level=y+d+u*(split-y+1);
    const rad=p.w*.84*Math.min(1,Math.max(0,Math.min(u,1-u)*6));
    if(rad<.45)continue;
    c.globalAlpha=flow*.48;
    ellipse(x,level,rad,rad*1.36,'#202f393b');
    ellipse(x-.27*rad,level+.88*rad,.52*rad,.26*rad,'#b7e8f3a9');
    ellipse(x+.28*rad,level-.72*rad,.24*rad,.17*rad,'#a7cccc90')
  }
  c.restore();
  c.beginPath();trace(split,d2,1);c.lineWidth=1.15;c.strokeStyle='#020a11';c.stroke();
  c.beginPath();trace(split,d2,1,1.26);c.lineWidth=1.32;c.strokeStyle='#9ef9ff97';c.stroke();
  c.beginPath();trace(split,d2,1,-1.23);c.lineWidth=.8;c.strokeStyle='#677d88b3';c.stroke();
  // Reflect a softbox across nested waves at the free surface.
  c.save();c.beginPath();c.ellipse(0,y,r,d,0,pi,pi*2);trace(y,d,0);c.closePath();
  c.fillStyle=vert([0,'#374754',.09,'#19232d',.2,'#02070c',.46,'#141b23',.6,'#090e15',.93,'#05080b',1,'#152331'],y-d,2*d);c.fill();c.clip();
  const splash=(x,u)=>{
   let dist=Math.hypot(x,u),a=Math.atan2(u,x);
   const phase=dist*.195-t*6.7+sin(a*4-t*.94)*.37;
   return flow*(3.84*sin(phase)*Math.exp(-dist*.014)+.68*sin(x*.15+t*.9+u*.04)+1.1*sin(x*.056-t*2.23+u*.14)+3.49*Math.exp(-dist*.14))
  };
  for(let i=-21;i<=20;i++){
   const u=i*7.65;
   c.beginPath();
   for(let a=-48;a<=48;a++){
    const x=a*3.29,j=y+u*d/r+splash(x,u);
    if(a===-48)c.moveTo(x,j);else c.lineTo(x,j)
   }
   c.lineWidth=.55+cos(i*1.65)*.31;
   c.strokeStyle=hor([0,'#cedce33b',.16,'#fafcff4d',.31,'#a4b5ba03',.46,'#c2d5df1f',.54,'#8496a816',.73,'#d1e4ed08',.93,'#e6f9ff59',1,'#d9f7f944'],-r,2*r);c.stroke()
  }
  for(let j=0;j<7;j++){
   const phase=(j+t*1.08)%7,rad=phase*19+3;
   c.globalAlpha=(1-phase/7)*flow;
   c.beginPath();c.ellipse(0,y,rad,rad*d/r+.85,0,0,2*pi);c.lineWidth=.65+1.45*(1-phase/7);
   c.strokeStyle=hor([0,'#fcffffe0',.23,'#a9c5d01d',.4,'#aac0d2ae',.69,'#b4bcca05',.93,'#e6f2ffa0',1,'#1118227e'],-rad,rad*2);c.stroke()
  }
  c.restore();c.beginPath();trace(y,d,0);c.strokeStyle='#7f8f9b6e';c.lineWidth=1.04;c.stroke()
 }
 function pour(t,y,flow){
  if(flow<=.003||t===0)return;
  // A viscous jet leaves the inlet, narrows as it falls and spreads on impact.
  const z=165,fall=y-z,speed=Math.min(1,t/.16);
  const pump=.84+.11*cos(t*4.1)+.045*cos(t*9);
  const taper=Math.min(1,Math.sqrt(flow)*1.7);
  function profile(p){
    const twist=sin(t*3.1-p)*1.21+sin(t*12-p*6)*.28;
    const breadth=(8.4-3.55*Math.sqrt(p))*pump*(1+.066*sin(t*18-p*14));
    return [twist*p,taper*(breadth+6*Math.pow(p,28))]
  }
  const n=Math.min(45,Math.max(16,Math.round(fall/7)));
  const points=Array.from({length:n+1},(_,i)=>{
    const p=i*speed/n,[mx,w]=profile(p);
    return [mx,w,z+p*fall]
  });
  c.beginPath();
  for(const [x,w,d] of points)c.lineTo(x-w,d);
  for(let j=n;j>=0;j--){const [x,w,d]=points[j];c.lineTo(x+w,d)}
  c.closePath();c.fillStyle=hor([0,'#03050d',.16,'#151d28',.31,'#25303b',.39,'#030b14',.53,'#26313a',.62,'#0a1015',.87,'#050a12',1,'#1e3047'],-8,16);c.fill();
  for(const f of [-.71,-.42,.72]){
   c.beginPath();
   for(const [x,w,d] of points)c.lineTo(x+f*w,d);
   c.strokeStyle=f<-.5?'#e7f2ffbd':f>0?'#a1c6d5b0':'#caedff59';c.lineWidth=f<-.5?.84:.51;c.stroke()
  }
  for(let i=0;i<6;i++){
   const p=(t*1.13+i*.169)%1,h=z+p*fall,[x,w]=profile(p);
   if(p<speed)line(x-w*.67,h,x-w*.67+.28,h+Math.min(1-p,.052)*fall,'#f8fdffcd',.58)
  }
 }
 return (sec,clock)=>{
  resize();c.clearRect(-X,0,W,W);c.drawImage(back,-X,0,W,W);
  const m=sample(sec),fill=m.oil/.86+m.water;
  const h=m.water*3.72,split=base-h,y=base-fill*3.72;
  const flow=smooth(lerp(120-sec,0,5));
  if(sec>.02){
   water(clock,split,h,flow);
   oil(clock,y,split,flow*smooth(lerp(sec,0,12)));
  }
  pour(clock,y,flow);
  c.drawImage(front,-X,0,W,W);
  return {oil:(y+split)*.5+11,water:(base+split)*.5+17}
 }
}
}

