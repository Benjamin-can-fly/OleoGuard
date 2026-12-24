// Local waterline renderer. Dimensions in units of the source image width.
// No pixel reads from the source, so local file playback works without CORS.
function createCraft(image){
 'use strict';
 const PI=Math.PI, tau=2*PI, sin=Math.sin, cos=Math.cos;
 const clamp=x=>Math.min(1,Math.max(0,x));
 const bell=x=>Math.max(0,1-x*x)**2;
 const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const deck=sheet(160,220),shadow=sheet(208,268);
 let ready=false;
 function bakeDeck(){
  if(!image||!image.naturalWidth)return;
  const g=deck.getContext('2d');
  g.imageSmoothingQuality='high';g.drawImage(image,0,0,160,220);
  // Cool indirect light on the outboard sides, with the upper deck left white.
  g.globalCompositeOperation='source-atop';
  const fill=g.createLinearGradient(0,90,160,90);
  fill.addColorStop(0,'#15446370');fill.addColorStop(.22,'#28506b2c');
  fill.addColorStop(.37,'#1654770d');fill.addColorStop(.76,'#d9eeff09');
  fill.addColorStop(1,'#326d8726');g.fillStyle=fill;g.fillRect(0,0,160,220);
  const s=shadow.getContext('2d');
  s.shadowBlur=8;s.shadowOffsetY=300;s.shadowColor='#001424d9';
  s.drawImage(deck,24,24-300);ready=true
 }
 // A seeded periodic bubble field. Each layer is advected aft at a slightly
 // different scale, changing the foam structure as it leaves the pontoons.
 const N=256,idx=(u,v)=>(u&255)+((v&255)<<8);
 const random=new Float32Array(N*N),field=new Float32Array(N*N);
 let seed=621901;
 for(let j=0;j<random.length;j++){
  seed=Math.imul(1664525,seed)+1013904223|0;
  random[j]=seed/2147483648
 }
 function noise(x,y,k){
  const i=x&-k,j=y&-k,s=(x-i)/k,t=(y-j)/k;
  const a=s*s*(3-2*s),b=t*t*(3-2*t);
  return (1-b)*((1-a)*random[idx(i,j)]+a*random[idx(i+k,j)])+
    b*((1-a)*random[idx(i,j+k)]+a*random[idx(i+k,j+k)])
 }
 function sampleRow(y){
  for(let x=0;x<N;x++){
   const uv=idx(x,y);
   field[uv]=noise(x,y,16)*.42+noise(x+4,y,8)*.33+noise(x,y+5,4)*.33+random[uv]*.31
  }
 }
 // At x=±.163 are the two waterjets. At rest there is no wake.
 // The prop wash and bow disturbance are separated at the transom to let
 // a turning boat leave a short wash on its previous heading.
 const scale=104,W=160,H=296,base=74,cut=base+59,cycle=32;
 const points=[],tops=[],frames=new Array(cycle);
 function prepareRow(j){
  const y=(j-base)/scale,behind=y-.58,age=clamp(behind/1.43);
  const bowAge=(y+.19)/1.67,tipAge=(y+.622)/.74;
  const trail=behind<-.031?0:bell(age)*clamp(1.085-1.029*age);
  const bowFactor=.92*bell((bowAge-.01)/1.02)*clamp(17*(bowAge+.02));
  const tipFactor=.7*bell(tipAge)*clamp(19*(tipAge+.046));
  const nearTip=tipAge>-.066&&tipAge<1;
  for(let i=0;i<W;i++){
   const x=(i-W*.5)/scale,u=Math.abs(x),side=x<0?-1:1;
   if((y>1.66&&u>.64)||(y<-.22&&u<.117))continue;
   // Tilt each crest out from its actual contact point.
   const angle=.04*sin(20*y+2*x)*sin(9*y+4*x);
   const sideWave=bowFactor*bell((u-(.211+.295*bowAge+angle*bowAge))/(.046+.093*clamp(bowAge)));
   const tipWave=nearTip?tipFactor*bell((u-(.434+.171*tipAge+.025*sin(10*y+side)))/(.049+.07*clamp(tipAge))):0;
   const armFront=-.193-(u-.162)*1.55;
   const arm=u<.135||u>.477?0:bell((y-armFront)/.115)*.23;
   const bow=.78*bell((u-.168)/.101)*bell((y+.185)/.123);
   const propOrigin=.16+.021*sin(5*behind+side)*age;
   
   const jets=trail*bell((u-propOrigin)/(.064+.165*age));
   const churn=trail*bell(x/(.305+age*.338));
   const flow=Math.min(1.25,sideWave+tipWave+arm+bow+1.115*jets+.50*churn);
   const subsurface=churn*.54+jets*.31+sideWave*.23+tipWave*.17;
   const fleck=.46*bow+.34*arm+.108*tipWave+.24*sideWave;
   if(flow<.001&&fleck<.001)continue;
   const twist=(18*angle+6*sin(y*21+u*13)+9*sin(12*x+14*y))*age;
   const p={off:4*(j*W+i),u:Math.round(2*i+twist),v:Math.round(j*1.23+Math.abs(x)*16),flow,subsurface,fleck};
   points.push(p);if(fleck>.008)tops.push(p)
  }
 }
 function bake(n){
  if(frames[n])return frames[n];
  const main=sheet(W,H),cap=sheet(W,cut);
  const g=main.getContext('2d'),h=cap.getContext('2d');
  const a=g.createImageData(W,H),b=h.createImageData(W,cut);
  const q=a.data,r=b.data,vn=n*8;
  for(let i=0;i<points.length;i++){
   const p=points[i],u=p.u,v=p.v,off=p.off;
   const swirl=field[idx(u+43,v-vn*2+74)];
   const k=idx(u+Math.round(swirl*4),v-vn),f=field[k];
   const edge=clamp((f+.10+.12*swirl)*2.75),lace=clamp(1-Math.abs(f-.12)*5);
   const white=clamp(.093+.55*edge+.172*lace+.301*random[k]);
   q[off]=74+181*white;q[off+1]=151+104*white;q[off+2]=174+81*white;
   q[off+3]=255*clamp(p.flow*(.006+.91*white*white)+p.subsurface*(.44+.28*f))
  }
  for(let i=0;i<tops.length;i++){
   const p=tops[i],k=idx(p.u+63,p.v-vn),off=p.off;
   const f=field[k],s=clamp(.63+.87*f+.42*random[k]);
   r[off]=41+209*s;r[off+1]=89+166*s;r[off+2]=113+142*s;
   r[off+3]=255*p.fleck*clamp(.38+f*.91+.55*random[k])
  }
  g.putImageData(a,0,0);h.putImageData(b,0,0);
  return frames[n]={main,cap}
 }
 // Request the texture rows in small background batches. An immediate jump
 // to the scene can also finish the remaining rows on demand.
 let row=0;
 function batch(){
  const end=Math.min(N+H,row+16);
  for(;row<end;row++)if(row<N)sampleRow(row);else prepareRow(row-N)
 }
 const idle=window.requestIdleCallback?cb=>window.requestIdleCallback(cb,{timeout:360}):cb=>setTimeout(cb,18);
 function warm(){
  if(!ready&&image&&image.naturalWidth)bakeDeck();
  const start=performance.now();
  if(row<N+H){
   do{batch()}while(row<N+H&&performance.now()-start<4);
   if(row<N+H)idle(warm)
  }
 }
 idle(warm);
 const memory=new Map();
 return function paintCraft(ctx,x,y,beam,yaw,t,power,id){
  if(!(beam>0))return;
  if(!ready){bakeDeck();if(!ready)return}
  while(row<N+H)batch();
  const speed=clamp(power),seed=(id|0)*2.39996;
  const phase=(t*22.7+seed*2.687)%cycle,n=Math.floor(phase);
  const layer=bake((n+cycle)%cycle),next=bake((n+1+cycle)%cycle),mix=phase-n;
  const bob=sin(t*2.7+seed)+.48*sin(t*4.37+seed*2);
  const tilt=.009*bob+.004*sin(t*7.82+seed);
  const heading=yaw+tilt;
  const prev=memory.get(id),dt=prev?t-prev.t:0;
  const lag=prev&&dt>=0&&dt<.24?Math.atan2(sin(prev.angle-heading),cos(prev.angle-heading))*Math.exp(-5.86*dt):0;
  const drift=Math.max(-.45,Math.min(.45,lag));
  if(!prev||dt)memory.set(id,{angle:heading+drift,t});
  const opacity=ctx.globalAlpha,water=opacity*(.06+.94*speed);
  ctx.save();ctx.translate(x,y);ctx.rotate(heading);
  const pixel=beam/scale,ox=-.5*W*pixel,oy=-base*pixel;
  // Turbulence lingers aft but shortens on slow approach.
  if(speed>.03){
   ctx.save();ctx.translate(0,(cut-base-1)*pixel);ctx.rotate(drift);
   const tailH=(H-cut)*pixel*(.42+.58*speed);
   ctx.globalAlpha=water*(1-.79*mix);
   ctx.drawImage(layer.main,0,cut,W,H-cut,ox,0,W*pixel,tailH);
   ctx.globalAlpha=water*.92*mix;
   ctx.drawImage(next.main,0,cut,W,H-cut,ox,0,W*pixel,tailH);
   ctx.restore()
  }
  ctx.globalAlpha=water*(1-.84*mix);
  ctx.drawImage(layer.main,0,0,W,cut,ox,oy,W*pixel,cut*pixel);
  ctx.globalAlpha=water*.94*mix;
  ctx.drawImage(next.main,0,0,W,cut,ox,oy,W*pixel,cut*pixel);
  const unit=beam/160;
  ctx.translate(beam*.004*sin(2.37*t+seed),beam*.007*bob);
  ctx.scale(1+.006*sin(t*2.13+seed),1-.006*bob);
  ctx.globalAlpha=opacity*(.79+.043*bob);
  ctx.drawImage(shadow,(-104+4*sin(heading)-2*cos(heading))*unit,(-134+4*cos(heading)+2*sin(heading))*unit,208*unit,268*unit);
  ctx.globalAlpha=opacity;
  ctx.drawImage(deck,-beam*.5,-beam*.6875,beam,beam*1.375);
  ctx.globalAlpha=opacity*(.59+.41*speed);
  ctx.drawImage(layer.cap,ox,oy,W*pixel,cut*pixel);
  ctx.restore()
 }
}
