/* Fleet Link. World-space planning functions shared by the standalone demonstration
   and its headless verification. Never connects to a vessel. */
'use strict';
const FleetGeometry = (()=>{
const hypot=Math.hypot,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),
  mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u), dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
const span=P=>{const x=P.map(v=>v[0]),y=P.map(v=>v[1]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]};
const point=(p,u)=>{u=clamp(u)*(p.length-1);let i=Math.min(p.length-2,Math.floor(u));return mix(p[i],p[i+1],u-i)};
function heading(p,u){let a=point(p,u-.004),b=point(p,u+.004);return Math.atan2(b[1]-a[1],b[0]-a[0])}
function ranges(poly,k,axis=0){
  const n=1-axis,h=[];
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i];
    if((a[axis]>k)!=(b[axis]>k))h.push(a[n]+(b[n]-a[n])*(k-a[axis])/(b[axis]-a[axis]));
  }
  h.sort((a,b)=>a-b);
  const out=[]; for(let i=0;i+1<h.length;i+=2)if(h[i+1]-h[i]>.0001)out.push([h[i],h[i+1]]);
  return out;
}
const contains=(v,p)=>ranges(p,v[0]).some(([a,b])=>v[1]>=a&&v[1]<=b);
const delta=.25,W=448,H=352,X=-56,Y=-44;
function raster(poly){
  let g=new Uint8Array(W*H);
  for(let j=0;j<H;j++){
    const y=Y+(j+.5)*delta;
    for(const [a,b] of ranges(poly,y,1)){
      const l=clamp(Math.ceil((a-X)/delta-.5),0,W),r=clamp(Math.ceil((b-X)/delta-.5),0,W);
      if(r>l)g.fill(1,j*W+l,j*W+r);
    }
  }
  return g;
}
function component(input){
  // Treat opposite corners as disconnected; retain the largest connected selection.
  const g=input.slice(),q=new Int32Array(g.length),result=new Uint8Array(g.length);
  let largest=0,total=0;
  for(let i=0;i<g.length;i++){
    if(!g[i])continue;
    g[i]=0;let head=0,end=1;q[0]=i;
    while(head!==end){
      let t=q[head++];
      for(let k of [t-1,t+1,t-W,t+W])if(g[k]===1){g[k]=0;q[end++]=k}
    }
    if(end>largest){largest=end;result.fill(0);for(let e=0;e<end;e++)result[q[e]]=1}
    total+=end;
  }
  return {g:result,largest,total};
}
function signedArea(poly){
  let s=0;for(let i=0,j=poly.length-1;i<poly.length;j=i++)s+=poly[j][0]*poly[i][1]-poly[i][0]*poly[j][1];return s/2;
}
function boundary(g){
  // Follow the exterior half edges on the actual intersection of the oil
  // footprint and the operator's stroke. World coordinates increase north.
  const nxt=new Map(),l=W+1;
  const edge=(u,v)=>{let a=nxt.get(u);if(a)a.push(v);else nxt.set(u,[v])};
  for(let n=0;n<g.length;n++){
    if(!g[n])continue;
    let j=(n/W)|0,a=n+j,b=a+1,c=b+l,d=a+l;
    if(!g[n-W])edge(a,b);if(!g[n+1])edge(b,c);if(!g[n+W])edge(c,d);if(!g[n-1])edge(d,a);
  }
  let best=[],area=0;
  while(nxt.size){
    const first=nxt.keys().next().value,poly=[];let u=first;
    do{
      const opt=nxt.get(u);if(!opt)break;
      poly.push([X+delta*(u%l),Y+delta*Math.floor(u/l)]);
      let k=opt.pop();if(!opt.length)nxt.delete(u);
      u=k;
    }while(u!==first);
    let s=signedArea(poly);if(s>area){area=s;best=poly}
  }
  return best.filter((p,i,A)=>{
    const a=A[(i+A.length-1)%A.length],b=A[(i+1)%A.length];
    return (p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0]);
  });
}
function erode(g,r){
  // Two-pass Euclidean chamfer approximation in the same model coordinates.
  let d=Float32Array.from(g,x=>x?1e6:0);
  const s=Math.SQRT2;
  for(let i=W+1;i<d.length-W-1;i++)if(d[i])d[i]=Math.min(d[i-1]+1,d[i-W]+1,d[i-W-1]+s,d[i-W+1]+s);
  for(let i=d.length-W-2;i>W;i--)if(d[i])d[i]=Math.min(d[i],d[i+1]+1,d[i+W]+1,d[i+W+1]+s,d[i+W-1]+s);
  return Uint8Array.from(d,x=>x>r/delta?1:0);
}
function resampleRing(p,N){
  let L=[0];for(let j=0;j<p.length;j++)L.push(L[j]+dist(p[j],p[(j+1)%p.length]));
  let i=0;return Array.from({length:N},(_,j)=>{
    let a=L[L.length-1]*j/N;
    while(i+2<L.length && a>L[i+1])i++;
    return mix(p[i],p[(i+1)%p.length],clamp((a-L[i])/Math.max(.00001,L[i+1]-L[i])));
  });
}
function smoothed(p){
  let ring=resampleRing(p,600);
  for(const k of [3,5,7,9,10])ring=ring.map((v,i)=>mix(v,mix(ring[(i+600-k)%600],ring[(i+k)%600],.5),.67));
  ring=resampleRing(ring,600);
  let start=0,score=-1e5;
  ring.forEach(([x,y],j)=>{const s=.41*x-.91*y;if(s>score){start=j;score=s}});
  ring=[...ring.slice(start),...ring.slice(0,start)];
  return [ring.slice(0,301),[...ring.slice(300),ring[0]]];
}
function selection(data,trace){
 if(!trace||trace.length<3)return {full:true,outline:data.outline,arcs:data.arc_centers,partial:false};
 const g=raster(trace),h=raster(data.outline);
 for(let i=0;i<g.length;i++)g[i]&=h[i];
 const c=component(g);
 if(c.largest*delta*delta<49)throw new Error('圈选内的浮油范围太小，请沿深色油区扩大选择。');
 const outline=boundary(c.g);
 if(outline.length<3)throw new Error('这次没有闭合作业区，请再圈一次。');
 // Keep holes in a stroke from being silently filled. Redrawing is
 // preferable to commanding a boat across a deliberately excluded zone.
 const check=raster(outline);
 for(let i=0;i<c.g.length;i++)if(c.g[i]!==check[i])throw new Error('选区里有空洞，请在油区内重新圈一条不交叉的边界。');
 const inside=component(erode(c.g,2.38));
 const cut=boundary(inside.g);
 let arcs=[];
 if(cut.length>=4 && inside.largest>=.96*inside.total){
  arcs=smoothed(cut);
  let min=Infinity,valid=true;
  for(let j=0;j<arcs[0].length;j++){
   min=Math.min(min,dist(arcs[0][j],arcs[1][j]));
   if(!contains(arcs[0][j],outline)||!contains(arcs[1][j],outline))valid=false;
  }
  if(min<11.2||!valid)arcs=[];
 }
 return {full:false,outline,arcs,partial:c.total-c.largest>42};
}
function plan(data,zone,asked){
 let warning=zone.partial?'只规划圈选中的最大连通油区。':'';
 let kind=asked;
 if(['both','rim'].includes(kind)&&zone.arcs.length!==2){
  kind='inside';warning+='双机沿边间距不足，已改用分道方案。';
 }
 const pair=kind==='both'||kind==='rim',rows=kind!=='rim',line=kind==='line';
 const all=zone.full,outline=zone.outline,[xmin,ymin,xmax,ymax]=span(outline);
 const points=[],arcs=[],idle=[];
 const used=new Set();
 if(pair)for(let k=0;k<2;k++){
  const id=k?10:1,path=zone.arcs[k],tip=path[path.length-1],peer=zone.arcs[1-k].at(-1);
  const right=tip[0]===peer[0]?k===1:tip[0]>peer[0];
  const hold=[right?46.5:-46.5,clamp(tip[1]+(right?4.7:-4.7),-30.,30.)];
  // The release manoeuvre starts tangent to the last working segment.
  // Its final heading is horizontal, facing away from the crossing lanes.
  const e=heading(path,1),m=dist(tip,hold),l=Math.min(12.,.351*m);
  const p1=[tip[0]+Math.cos(e)*l,tip[1]+Math.sin(e)*l],p2=[hold[0]+(right?-1:1)*l,hold[1]];
  const leave=kind==='both'?Array.from({length:141},(_,j)=>{
   const a=j/140,b=1-a;
   return tip.map((v,i)=>b*b*b*v+3*a*b*b*p1[i]+3*a*a*b*p2[i]+a*a*a*hold[i]);
  }):[];
  arcs.push({id,path,hold,leave});used.add(id)
 }
 if(rows){
  const pitch0=line?8.74:7.53, limit=line?10:8,loId=line?1:2;
  let n=all?limit:clamp(1+Math.floor((xmax-xmin-5.94)/6.92),1,limit);
  let mid=all?0:(xmin+xmax)*.5,pitch=all?pitch0:n<=1?0:clamp((xmax-xmin-5.94)/(n-1),6.92,pitch0);
  for(let j=0;j<n;j++){
   let x=mid+pitch*(j-(n-1)/2);
   let segments;
   if(!line&&all){
    const tr=data.transects[j];x=tr[0][0];segments=[[tr[0][1]+data.nose,tr[1][1]+data.nose]];
   }else{
    segments=ranges(outline,x).filter(([a,b])=>b-a>1.84).map(([a,b])=>{
     const inset=line?.27:Math.min(pair?4.04:.75,(b-a)*.22);
     return [a+inset,b-inset]
    });
   }
   if(!segments.length)continue;
   const start=segments[0][0]-data.nose,end=segments.at(-1)[1]-data.nose,id=loId+j;
   const stage=Math.min(-42.75,start-1.6);
   points.push({id,x,segments,start,end,stage});used.add(id)
  }
  if(!points.length)throw new Error('圈选内缺少连续的作业带，请调整范围。');
 }
 for(let id=1;id<=10;id++)if(!used.has(id))idle.push({id,p:[id%2?-58.:58.,-31.3+Math.floor((id-1)/2)*13.42]});
 const part=[];
 if(pair)part.push({type:'edge',duration:10.4});
 if(pair&&rows)part.push({type:'clear',duration:2.9});
 if(rows)part.push({type:'approach',duration:2.7},{type:'inner',duration:8.5});
 const out={all,kind,points,arcs,idle,outline,part,warning,participants:used.size,lo:points.length?Math.min(...points.map(a=>a.start)):0,hi:points.length?Math.max(...points.map(a=>a.end)):0};
 return out;
}
function shape(data,plan,type,u){
 const a=clamp(u),ease=a*a*(3.-2.*a);
 const boats=[];
 for(const rim of plan.arcs){
  const path=rim.path;let p=point(path,type==='edge'?a:1.);
  let rot=heading(path,type==='edge'?a:1.);
  if(type!=='edge'&&plan.kind==='both'){
   const t=type==='clear'?ease:1.;
   p=point(rim.leave,t);
   const angle=heading(rim.leave,t);
   rot+=Math.atan2(Math.sin(angle-rot),Math.cos(angle-rot))*clamp(70*t);
  }
  boats.push({id:rim.id,p,rot,on:type==='edge',type:'edge'});
 }
 for(const lane of plan.points){
   const line=plan.kind==='line',start=line?plan.lo:lane.start,end=line?plan.hi:lane.end;
   let y=lane.stage;
   if(type==='approach')y=mix([y],[start],ease)[0];else if(type==='inner')y=start+(end-start)*a;
   const on=type==='inner'&&lane.segments.some(([v,w])=>y+data.nose>=v-.0000001&&y+data.nose<=w+.0000001);
   boats.push({id:lane.id,p:[lane.x,y],rot:Math.PI*.5,on,type:'inner'});
 }
 for(const q of plan.idle)boats.push({id:q.id,p:q.p,rot:Math.PI*.5,on:false,type:'idle'});
 return boats.sort((a,b)=>a.id-b.id);
}
function mouth(data,boat){
 const dx=Math.cos(boat.rot),dy=Math.sin(boat.rot),x=boat.p[0]+dx*data.nose,y=boat.p[1]+dy*data.nose;
 return [[x-dy*data.jaw,y+dx*data.jaw],[x+dy*data.jaw,y-dx*data.jaw]];
}
// Convex plan profile measured from M1 mesh vertices in clearance10.py.
// Local axes x-starboard and y-forward rotate with the vessel. This is a
// conservative planar model; it is not a collision-safety certification.
const defaultHull=[[-1.6,-3.63],[1.6,-3.63],[3.30,5.21],[3.30,5.70],[-3.30,5.70],[-3.30,5.21]];
function footprint(data,b){
 const c=Math.cos(b.rot),s=Math.sin(b.rot),x=b.p[0],y=b.p[1];
 return (data.envelope||defaultHull).map(([a,u])=>[x+a*s+u*c,y-a*c+u*s]);
}
function clearance(a,b) {
 // Both footprints are anticlockwise. A supporting edge normal from
 // either polygon gives a conservative lower bound on their separation.
 let best=-Infinity;
 for(let swap=0;swap<2;swap++){
  for(let i=0,j=a.length-1;i<a.length;j=i++){
   const x=a[j][0],y=a[j][1],ax=a[i][1]-y,ay=x-a[i][0];
   let d=Infinity;
   for(let k=0;k<b.length;k++)d=Math.min(d,(b[k][0]-x)*ax+(b[k][1]-y)*ay);
   best=Math.max(best,d/Math.sqrt(ax*ax+ay*ay));
  }
  const t=a;a=b;b=t;
 }
 return best;
}
function closest(data,boats,report){
 let hulls=new Array(boats.length);
 for(let b=0;b<boats.length;b++){
   const o=boats[b],p=o.p;
   if(!Number.isFinite(p[0]+p[1]+o.rot))throw new Error('航线中存在无效点。');
   for(let c=b+1;c<boats.length;c++){
    const v=boats[c],d=dist(p,v.p);
    report.min=Math.min(report.min,d);
    if(d-13.19>report.clearance)continue;
    const gap=clearance(hulls[b]??=footprint(data,o),hulls[c]??=footprint(data,v));
    if(gap<report.clearance){
      report.clearance=gap;report.between=[o.id,v.id];
      report.nearestAt=report.samples;
    }
   }
 }
 report.samples++;
}
const tested=new WeakMap();
function audit(data,plan){
 if(tested.has(plan))return tested.get(plan);
 const report={min:Infinity,repeated:0,samples:0,clearance:Infinity,mode:'projected hull and booms, sampled in scene units'};
 for(const phase of plan.part){
  const n=phase.type==='edge'?620:phase.type==='clear'?480:210;
  for(let k=0;k<=n;k++){
   const boats=shape(data,plan,phase.type,k/n);
   if(new Set(boats.map(x=>x.id)).size!==10)report.repeated++;
   closest(data,boats,report);
   if(report.nearestAt===report.samples-1){report.phase=phase.type;report.parameter=k/n}
  }
 }
 tested.set(plan,report);return report;
}
function acceptable(data,plan){
 const q=audit(data,plan);
 return q.min>=6.59 && !q.repeated && q.clearance>=.201;
}
return {plan,selection,shape,point,mouth,ranges,contains,dist,mix,clamp,audit,span,acceptable,closest,footprint,clearance};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=FleetGeometry;

/* Per-vessel progress in a local simulation. Communication loss freezes
   the last confirmed position of a member, never its entire group. The
   single shared display clock is an average over the active part only. */
const FleetClock=(()=>{
 const sum=(p)=>p.part.reduce((x,k)=>x+k.duration,0),ids=(p,k)=>(k==='edge'||k==='clear'?p.arcs:p.points).map(r=>r.id);
 function init(plan){
  return {plan,index:0,ends:Array(10).fill(0),time:0,total:sum(plan),finished:false};
 }
 function units(data,clock,G){
  const pl=clock.plan,cache=new Map();
  // A disconnected vessel keeps its last pose, including during approach.
  // Independently spaced lanes may cross the start gate at different times.
  function byTime(t){
   if(cache.has(t))return cache.get(t);
   let local=t,phase;
   for(const stage of pl.part){
    phase=stage;
    if(local<stage.duration-1e-8||stage===pl.part.at(-1))break;
    local-=stage.duration;
   }
   const pose=G.shape(data,pl,phase.type,G.clamp(local/phase.duration));
   cache.set(t,pose);
   return pose;
  }
  return clock.ends.map((t,i)=>byTime(t)[i]);
 }
 function step(data,c,dt,online,G){
  const pl=c.plan;
  if(c.finished||dt<=0)return;
  const phase=pl.part[c.index],actors=ids(pl,phase.type),a=pl.part.slice(0,c.index).reduce((x,k)=>x+k.duration,0);
  const edge=phase.type==='edge'||phase.type==='clear',b=edge?a+phase.duration:c.total;
  // A pair using a shared boundary must not run into a stationary peer.
  if(edge && actors.some(id=>!online[id-1]))return;
  for(let id of actors){
   if(!online[id-1])continue;
   c.ends[id-1]=Math.min(b,c.ends[id-1]+dt)
  }
  const done=actors.every(id=>c.ends[id-1]>=b-1e-8);
  c.time=done?b:actors.reduce((z,id)=>z+c.ends[id-1],0)/actors.length;
  if(done){
   c.ends.fill(b);
   if(edge&&c.index<pl.part.length-1)c.index++;
   else{c.finished=true;c.index=pl.part.length-1;c.time=c.total}
  }else if(phase.type==='approach' && c.time>=a+phase.duration)c.index++;
 }
 return {init,step,units,ids};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=FleetClock;

