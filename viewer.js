/* Local Three.js viewer. Orthographic studio camera, keyed views, demand rendering. */
function setupStage(packed){
const root=document.querySelector('#rig'),canvas=root.querySelector('canvas'),T=window.THREE;
if (!T) return;
const sc=new T.Scene(),cam=new T.OrthographicCamera(-5,5,5,-5,.1,110),V=(...a)=>new T.Vector3(...a);
const settings={alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true};
const context=canvas.getContext('webgl2',settings)||canvas.getContext('webgl',settings);
if(!context)return;
const renderer=new T.WebGLRenderer({canvas,context,...settings});
renderer.setClearColor(0xffffff,0);renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const body=createHull(T,packed);sc.add(body);
// Use one physical scale and one turntable pivot for all bearings.
// Radial bins retain actual exterior points of merged meshes instead of empty box corners.
const pivot=V(-1.25,.59,0),cutPivot=V(-.37,1.07,.06),bins=new Map(),cutBins=new Map();
body.userData.drive?.(0,false);body.updateMatrixWorld(true);
body.traverse(m=>{
 if(!m.isMesh)return;
 if(!m.material.transparent){m.castShadow=true;m.receiveShadow=true;}
 const pos=m.geometry.attributes.position,p=V();
 for(let i=0;i<pos.count;i++){
  p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).sub(pivot);
  const l=p.length();if(l<.01)continue;
  const k=65536*Math.round(23*p.x/l)+256*Math.round(23*p.y/l)+Math.round(23*p.z/l);
  if(m.userData.onPath){
   const entry=cutBins.get(k);
   if(!entry||entry.lengthSq()<l*l)cutBins.set(k,p.clone())
  }
  const old=bins.get(k);if(!old||old.lengthSq()<l*l)bins.set(k,p.clone())
 }
});
const cloud=[...bins.values()];bins.clear();
const collected=[...cutBins.values()].map(v=>v.add(pivot).sub(cutPivot));cutBins.clear();
for(const x of [-2.87,.86])for(const y of [-.14,.65])for(const z of [-.65,.65])collected.push(V(x,x<0?y:y+1.6,z).sub(cutPivot));
const cutRadius=collected.reduce((max,p)=>Math.max(max,p.length()),0)+.019;
const aim=V();
const radius=cloud.reduce((max,p)=>Math.max(max,p.length()),0)+.035;
// Photographic studio reflection bands
const src=document.createElement('canvas');src.width=768;src.height=384;
const ctx=src.getContext('2d'),gr=ctx.createLinearGradient(0,0,0,384);
for(const [k,c] of [[0,'#f9fcff'],[.31,'#e7eff5'],[.45,'#798895'],[.48,'#34404c'],[.55,'#232a32'],[.63,'#8f9da8'],[.78,'#dae0e4'],[1,'#e9eff4']])gr.addColorStop(k,c);
ctx.fillStyle=gr;ctx.fillRect(0,0,768,384);
for(const [x,y,w,h,c] of [[125,15,99,155,'#fff'],[595,80,45,136,'#fff'],[350,38,86,96,'#272e35'],[20,122,40,46,'#11161b'],[422,127,105,52,'#fff'],[280,180,260,27,'#13171a']]){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
const env=new T.CanvasTexture(src);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
sc.environment=env;
const visited=new Set();
body.traverse(m=>{
 if(!m.isMesh||!m.material.isMeshStandardMaterial||visited.has(m.material)) return;
 visited.add(m.material); const porous=m.name==='pad';
 m.material.envMapIntensity=.81;
 m.material.customProgramCacheKey=()=>porous?'M1.carbon':'M1.frame';
 m.material.onBeforeCompile=program=>{
  program.uniforms.wet=body.userData.surface.wetUniform;
  program.vertexShader='attribute vec2 coat; varying vec3 pObject; varying vec2 surface; varying vec3 localPoint;\n'+program.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 xyzLocal=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     xyzLocal=instanceMatrix*xyzLocal;
    #endif
    pObject=(modelMatrix*xyzLocal).xyz;surface=coat;localPoint=position;
  `);
  program.fragmentShader='varying vec3 pObject; varying vec2 surface; varying vec3 localPoint; uniform float wet;\n'+program.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(surface.x,.155,.99);
    ${porous?'roughnessFactor=mix(roughnessFactor,.263,absorb);':''}
   `)
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    metalnessFactor=clamp(surface.y,.012,.974);
   `)
   .replace('#include <color_fragment>',`#include <color_fragment>
    ${porous?`
    vec3 grid=floor(localPoint*290.);
    float variation=fract(52.982*fract(dot(grid,vec3(.06711,.00584,.0973))));
    float absorb=wet*smoothstep(.01,.35,pObject.y-.542*pObject.x-1.08)*(1.-smoothstep(.1,.69,pObject.x));
    float strand=sin(localPoint.z*103.+localPoint.x*65.)*.02;
    diffuseColor.rgb*=vec3(.71+variation*.56+strand)*mix(1.,.36,absorb);
    `:' '}`)
   .replace('#include <opaque_fragment>',`
    vec3 p=pObject;
    float z=abs(p.z),y=p.y;
    float a=1.;
    a*=1.-.24*(1.-smoothstep(.0,.35,abs(y-.5)))*(1.-smoothstep(.68,1.16,z))*smoothstep(-2.3,-.4,p.x);
    a*=1.-.24*(1.-smoothstep(.18,.67,abs(p.x-1.58)))*(1.-smoothstep(.0,.53,abs(y-.59)));
    a*=1.-.23*(1.-smoothstep(.0,.31,abs(z-.632)))*(1.-smoothstep(.07,.31,abs(y-(p.x+2.5)*.5433)))*(1.-smoothstep(.65,.86,p.x));
    a*=1.-.14*(1.-smoothstep(.0,.39,distance(p,vec3(2.96,.68,1.18))));
    outgoingLight*=mix(vec3(.91,.94,.965),vec3(1.),smoothstep(.0,.42,y))*a;
    outgoingLight=outgoingLight/(vec3(1.)+max(vec3(0.),outgoingLight-.68)*.734);
    #include <opaque_fragment>`);
 }
});
// Waterline study. The meniscus is evaluated in hull coordinates so a camera
// orbit never detaches the liquid from the skirt or the lower belt roller.
function inletSurface(){
 const field=new T.PlaneGeometry(4.72,7.46,112,144);
 const noise=new Uint8Array(256*256*4);let seed=235055;
 for(let i=0;i<noise.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;noise[i]=seed>>>24}
 const tile=new T.DataTexture(noise,256,256,T.RGBAFormat);
 tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter;tile.generateMipmaps=true;tile.needsUpdate=true;
 const uniforms={seconds:{value:0},strength:{value:0},tile:{value:tile},eyeDir:{value:V()}};
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
  vertexShader:`
   uniform float seconds;
   varying vec3 point;
   void main(){
    float x=position.x-4.73,z=position.y,t=seconds;
    float wave=.013*sin(7.2*x+2.6*z-t*3.)+.009*sin(4.2*z-3.3*x+t*2.5)+.008*sin(9.*z+6.6*x-t*1.35);
    point=vec3(x,.026+wave,z);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
   }`,
  fragmentShader:`
   uniform float strength;
   uniform float seconds;
   uniform sampler2D tile;
   uniform vec3 eyeDir;
   varying vec3 point;
   float ease(float a,float b,float x){float u=clamp((x-a)/(b-a),0.,1.);return u*u*(3.-2.*u);}
   vec4 field(vec2 p){vec2 f=fract(p);return texture2D(tile,(floor(p)+f*f*(3.-2.*f)+.5)/256.);}
   float hill(float n){return n*n;}
   void main(){
    float x=point.x,z=point.z,t=seconds;
    // Free arrivals keep their transverse coordinate ahead of the tips.
    // Between the arms the same streamlines contract and accelerate.
    float inlet=clamp(x+5.56,0.,3.15);
    float rim=ease(-5.7,-5.48,x);
    float width=3.198-.79*inlet-.058*ease(-3.17,-2.58,x);
    float side=abs(z)/max(width,.52),r=z/max(.5,width);
    float s=3.13*(x+6.91)-.327*inlet*inlet;
    float u=s-2.12*t;
    vec2 q=vec2(2.8*r,u);
    vec4 f0=field(q*.66+vec2(.26*sin(.49*u),.14*cos(3.3*r)));
    vec4 f1=field(q*vec2(2.42,1.33)+1.42*f0.zw+vec2(.097*sin(.8*t),.14*t));
    vec4 f2=field(q*vec2(6.7,3.51)+1.41*f1.zy+.69*f0.rg);
    vec4 f3=field(vec2(z*32.,u*9.3)+f0.xz*4.+f1.yx*2.+1.36*f2.zw);
    vec4 f4=field(vec2(r*151.,u*18.7)+f3.ga*1.9+3.75*f0.yz+2.4*f1.xw);
    float body=dot(vec4(f0.y,f1.r,f2.x,f3.g),vec4(.47,.31,.142,.078));
    // The leading edge is free and uneven. From first contact onward
    // it follows the inner side of the skirt all the way to the pulley.
    float shore=-6.224+.068*sin(2.4*z+.71*t)+.063*sin(6.4*z-t*.63)+.022*sin(15.1*z+t)+.44*(f1.g-.5)+.22*(f2.b-.5)+.142*(f3.z-.5)+.071*(f4.z-.5)+.282*pow(min(side,1.),5.);
    float dr=x-shore;
    float wavefront=dr+.014*(f4.x-.5);
    float creases=side+(1.-rim)*(.07*(f1.z-.4)+.042*(f2.x-.5)+.019*(f3.g-.5));
    float waterEdge=ease(-.41,.076,dr+.07*(f3.x-.5))*ease(1.093-.046*rim,.941,creases);
    float boundary=ease(1.022,1.-mix(.057,.012,rim),creases);
    float front=ease(-.068,.044,wavefront);
    float alpha=max(.47*waterEdge,front*boundary)*ease(-2.365,-2.604,x)*strength;
    if(alpha<.004)discard;
    float film=ease(.046,.506,dr+.36*(body-.50));
    float fraction=ease(.15,.36,body+.29*film+.092*side-.16*(1.-front));
    float line=ease(.896,1.,side)*rim;
    // The long swell carries a tight capillary glint. Viscous oil damps
    // the short waves while clear water keeps a broader reflection.
    float h=.079*sin(5.7*x+2.5*z-2.4*t)+.041*sin(7.65*z+6.6*x-1.35*t);
    float sheen=(f0.r-.5)*.20+(f1.y-.5)*.128+(f2.a-.5)*.059+(f3.r-.5)*.037;
    float scatter=(f3.x-.5)*.034+(f4.a-.5)*.029;
    vec3 normal=normalize(vec3(h+sheen+scatter,1.,(f1.r-.5)*.21+(f2.g-.5)*.115+.034*cos(5.46*z+2.1*t)+sign(r)*.108*line+scatter));
    vec3 dir=reflect(-eyeDir,normal);
    float fres=.043+.84*pow(1.-max(.0,dot(normal,eyeDir)),4.);
    float key=exp2(-29.*hill(dir.x+.31*dir.z-.215))*(.17+.83*ease(.82,.16,abs(dir.z+.23)));
    float rimKey=exp2(-86.*hill(dir.z+.61*dir.x-.39));
    float fleck=exp2(-1650.*hill(dir.x+.31*dir.z-.189))*(.32+.79*f4.r);
    float spec=pow(max(0.,dot(normal,normalize(vec3(.059,.95,.087)))),813.);
    float ripple=dot(vec4(f1.z,f2.g,f3.r,f4.b),vec4(.39,.25,.21,.15));
    float sky=.22+.74*ease(-.52,.74,dir.z+.4*dir.x);
    vec3 cool=vec3(.67,.83,1.);
    vec3 water=mix(vec3(.014,.082,.132),vec3(.104,.27,.368),.63*ripple+.37*key);
    vec3 black=mix(vec3(.021,.010,.006),vec3(.00175,.00275,.0042),.4*fraction+.6*film);
    black+=cool*vec3(.98,1.,.98)*(.011*sky+.317*key+.169*rimKey)*(.61+.64*ripple)*min(.22,.011+fres);
    black+=cool*(.44*fleck+1.173*spec)*(.044+fres)*(.23+f4.b);
    float farLine=dir.z-.352*dir.x-.159+.033*(f2.r-.5);
    black+=cool*(.019*exp2(-418.*hill(farLine))+.034*exp2(-1834.*hill(farLine)))*(.08+f4.g*.38+.76*f2.r)*ease(.1,.69,f0.x);
    black+=cool*(.051*exp2(-937.*hill(farLine+.195)))*(.04+.51*f4.r)*ease(.67,.28,f1.x);
    black+=vec3(.017,.006,.0019)*(1.-film)*ease(.49,.83,body);
    black+=cool*(.0045*hill(f2.r)+.003*hill(f3.r));
    black+=cool*.009*ease(.977,.999,side)*rim;
    vec3 color=mix(water,black,fraction*mix(.88,1.,film));
    color+=cool*.019*ease(.038,.0,abs(dr-.046))*front;
    color*=(1.-.58*line)*(1.-.45*ease(-3.22,-2.49,x));
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
   }`});
 const surface=new T.Mesh(field,mat);surface.frustumCulled=false;surface.visible=false;surface.renderOrder=2;
 sc.add(surface);
 return function surfaceFrame(when,eye,level){
  surface.visible=level>.005;
  uniforms.seconds.value=when;uniforms.strength.value=level;uniforms.eyeDir.value.copy(eye)
 }
}
const waterStudy=inletSurface();
const light=(pos,pow,color)=>{const l=new T.DirectionalLight(color,pow);l.position.set(...pos);sc.add(l);return l};
sc.add(new T.HemisphereLight(0xf7fbff,0xbedcf1,.64));
const key=light([-4,9,.9],1.51,0xfffefa);
light([2,3,-6],1.24,0xd8f0ff);light([-6,2,-1],.48,0xffffff);
key.castShadow=true;Object.assign(key.shadow.camera,{left:-7,right:6,bottom:-6,top:6,near:.1,far:28});key.shadow.camera.updateProjectionMatrix();
key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00025;key.shadow.normalBias=.008;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
// Feathered light under each part. The shape follows the projected longitudinal axis.
let shade=document.createElement('canvas');shade.width=512;shade.height=512;
let cx=shade.getContext('2d'),r=cx.createRadialGradient(256,256,3,256,256,256);
for(const [x,a] of [[0,.92],[.34,.56],[.62,.19],[.83,.036],[1,0]])r.addColorStop(x,'rgba(28,44,51,'+a+')');cx.fillStyle=r;cx.fillRect(0,0,512,512);
let map=new T.CanvasTexture(shade);map.colorSpace=T.SRGBColorSpace;
const shadows=new T.Group();sc.add(shadows);
function shadow(x,z,w,h,a,rot=0){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,opacity:a,depthWrite:false}));
 m.position.set(x,-.96,z);m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,rot,0);shadows.add(m)
}
shadow(.17,0,10,5.6,.074);for(const s of [-1,1]){
 shadow(.4,1.12*s,8,2.3,.06);shadow(-4.1,2.2*s,4.63,1.25,.029,s*.667);
}
let lastLift=-1;let separation=0;const rad=Math.PI/180,initial=[-42,29,1,0,0,0];
const poses=[initial,[-90,69,1,0,0,0],[-22,23,1,0,0,0],[29,25,1,0,1,1]];
const pinAngles=[[-75,47],[-35,31],[35,16],[-15,13],[65,31],[81,44],[-16,27],[-105,51],[-36,18],[42,17],[-29,24],[-84,42],[25,14]];
const ui=document.getElementById('views'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
const meter=document.getElementById('scaleMeter');
let W=0,H=0,state=initial.slice(),wanted=state.slice(),from,at=0,time=0,id=0,ready=false;
let turnAge=0,alt='',mode=0,driving=false,driveTime=0,prev=0,moving=false,oilOn=false,zoomHide=0;
const pointers=new Map();
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function edgeFade(on){root.classList.toggle('turning',on)}
function schedule(){if(!id)id=requestAnimationFrame(tick)}
function stopTween(){if(time&&state[5]!==wanted[5]){state[4]=wanted[4];state[5]=wanted[5]}if(time&&state[3]!==wanted[3])state[3]=wanted[3];time=0;wanted=state.slice();edgeFade(false)}
function toggleTop(value){
 alt=value;
 for(const key of ['top','bottom','exploded'])ui.querySelector('[data-view="'+key+'"]')?.setAttribute('aria-pressed',String(alt===key))
}
function drive(on){
 if(on===driving)return;
 driving=on;prev=0;schedule()
}
function indicate(){
 if(!meter)return;
 meter.textContent=Math.round(state[2]*100)+'%';meter.hidden=false;
 clearTimeout(zoomHide);zoomHide=setTimeout(()=>{meter.hidden=true},955)
}
function draw(){
 if(!W||!H||context.isContextLost())return;
 const phase=state[5]||0,apart=state[3]||0;
 const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
 const cut=smooth((phase-.33)/.67),alpha=1.-smooth((phase-.026)/.31);
 if(body.userData.expose(alpha))renderer.shadowMap.needsUpdate=true;
 body.userData.separate(apart,(state[4]||0)*(1-phase*.63));
 if(state[4]!==lastLift){if(!time||state[4]===1||state[4]===0)renderer.shadowMap.needsUpdate=true;lastLift=state[4]}
 if(apart!==separation){if(apart===1||apart===0)renderer.shadowMap.needsUpdate=true;separation=apart}
 const yaw=state[0]*rad,pitch=state[1]*rad;
 const eye=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 aim.copy(pivot).lerp(cutPivot,cut);
 cam.position.copy(eye).multiplyScalar(30).add(aim);cam.lookAt(aim);cam.updateMatrixWorld();
 const span=Math.min(W,H),ppm=(.944+.021*cut)*span/(2*(radius+(cutRadius-radius)*cut));
 const px=ppm*state[2]/(1+.302*apart+.067*(state[4]||0)*(1-cut)),dy=H*.5/px,dx=W*.5/px;
 const shiftX=offsetX*W/ppm,shiftY=offsetY*H/ppm;
 cam.left=shiftX-dx;cam.right=shiftX+dx;cam.top=shiftY+dy;cam.bottom=shiftY-dy;
 cam.updateProjectionMatrix();
 shadows.visible=state[1]>5&&state[1]<75&&phase<.336;
 for(const sh of shadows.children){
  sh.userData.os??=sh.material.opacity;sh.material.opacity=sh.userData.os*alpha
 }
 const fieldOn=(mode===1||mode===2)&&!alt&&state[1]>6;
 const level=fieldOn?Math.min(1,Math.max(0,(state[1]-6)/18)):0;
 waterStudy(driveTime,eye,level*(mode===2?.966:1)*alpha);
 renderer.render(sc,cam);
 if(!ready){ready=true;root.classList.add('live');window.studioReady=true}
 window.projectStudy?.(V,cam,mode,alt,W,H);
}
// Camera offsets are expressed in units of the unzoomed viewport.
let targetZoom=null,zoomAt=0,anchorX=0,anchorY=0,offsetX=0,offsetY=0,startX=0,startY=0;
function tick(now){
 id=0;
 if(time>0){
  turnAge+=clamp(now-at,0,124);at=now;
  const p=clamp(turnAge/time,0,1),t=p*p*(3-2*p);
  offsetX=startX*(1-t);offsetY=startY*(1-t);
  state=wanted.map((v,i)=>from[i]+(v-from[i])*t);
  if(p===1){time=0;edgeFade(false)}else schedule()
 }
 const zooming=targetZoom!==null;
 if(zooming){
  const before=state[2],d=Math.min(180,Math.max(1,now-zoomAt));zoomAt=now;
  const done=quiet.matches||Math.abs(targetZoom-before)<.002;
  state[2]=done?targetZoom:before*Math.pow(targetZoom/before,1-Math.exp(-d/60));
  const delta=1/before-1/state[2],limit=Math.max(0,.5-.5/state[2]);
  offsetX=clamp(offsetX+delta*anchorX,-limit,limit);
  offsetY=clamp(offsetY+delta*anchorY,-limit,limit);
  if(done)targetZoom=null;else schedule();
  indicate()
 }
 const wet=driving&&mode>0&&alt!=='bottom'&&alt!=='exploded';
 const run=wet&&!quiet.matches&&!document.hidden&&!window.opening.active;
 if(run){
  schedule();
  if(!time&&!moving&&!zooming&&now-prev<32)return;
  driveTime+=Math.min(.12,prev?(now-prev)/1000:0);prev=now
 }
 if(oilOn!==wet||run){body.userData.drive?.(driveTime,wet,.033*Math.sin(1.77*driveTime));oilOn=wet}
 draw()
}
function go(p,d=640){
 targetZoom=null;startX=offsetX;startY=offsetY;
 from=state.slice();wanted=[p[0],p[1],p[2],p[3]||0,p[4]||0,p[5]||0];
 wanted[0]=from[0]+((wanted[0]-from[0])%360+540)%360-180;
 time=quiet.matches?0:d;
 if(wanted.every((v,i)=>Math.abs(v-from[i])<.0002))time=0;
 if(meter){clearTimeout(zoomHide);meter.hidden=true;meter.textContent=Math.round(wanted[2]*100)+'%'}
 edgeFade(time>230);at=performance.now();turnAge=0;if(!time){offsetX=offsetY=0;state=wanted.slice()}schedule()
}
function focus(i,instant=false){
 mode=i;prev=0;toggleTop('');go(poses[i],instant?0:[815,850,875,1030][i])
}
function inspect(i){
 const low=state[1]<-3&&mode!==3;
 const below={0:[-65,-33],3:[32,-52],8:[-45,-38],13:[57,-22]};
 const p=low&&below[i]?below[i]:pinAngles[i];if(!p)return;
 toggleTop('');go([p[0],p[1],1,0,mode===3||i===2||i===9?1:0,mode===3?1:0],670)
}
function zoom(factor,x,y){
 if(time)stopTween();
 if(targetZoom===null)zoomAt=performance.now()-12;
 targetZoom=clamp((targetZoom??state[2])*factor,.64,8);
 const r=canvas.getBoundingClientRect();
 anchorX=x==null?0:clamp((x-r.left)/r.width-.5,-.5,.5);
 anchorY=y==null?0:clamp(.5-(y-r.top)/r.height,-.5,.5);
 schedule()
}
ui.onclick=e=>{
 const b=e.target.closest('[data-view]');if(!b)return;
 const key=b.dataset.view;
 if(key==='exploded'){
  toggleTop(alt==='exploded'?'':'exploded');go(alt?[-37,28,1,1,0]:poses[mode],820);
 }else if(key==='top'||key==='bottom'){
   toggleTop(alt===key?'':key);
   go(alt?[0,key==='top'?89.98:-89.98,1]:poses[mode],690)
 }else if(key==='reset')focus(mode)
 else if(key==='enlarge'||key==='reduce')zoom(key==='enlarge'?1.13:1/1.13)
};
let lastDensity=0;
function resize(){
 const w=Math.round(canvas.clientWidth),h=Math.round(canvas.clientHeight);
 const density=window.devicePixelRatio||1;
 if(!w||!h||(w===W&&h===H&&density===lastDensity))return;
 lastDensity=density;
 W=w;H=h;
 // Supersample thin rails and panel seams. The orthographic frustum stays
 // in CSS units, so a denser buffer never changes framing or hit targets.
 const px=Math.min(2.6,Math.max(1.55,density*1.14),Math.sqrt(5242880/(w*h)),4096/w,3072/h);
 renderer.setSize(Math.round(w*px),Math.round(h*px),false);schedule()
}
window.addEventListener('resize',resize);
new ResizeObserver(resize).observe(canvas);resize();
let gesture=null;
function basis(){
 const [a,b]=[...pointers.values()];
 if(!a){gesture=null;return}
 gesture={a,b,base:state.slice(),gap:b?Math.max(12,Math.hypot(a.x-b.x,a.y-b.y)):0}
}
canvas.onpointerdown=e=>{
 if(e.button!==0)return;
 targetZoom=null;stopTween();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);basis()
};
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId)||!gesture)return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 const [a,b]=[...pointers.values()],g=gesture;
 if(b&&g.b){
  const dist=Math.max(8,Math.hypot(b.x-a.x,b.y-a.y));
  const delta=(g.a.y+g.b.y-a.y-b.y)*.5;
  const factor=Math.abs(dist-g.gap)<6&&Math.abs(delta)>6?Math.exp(delta*.005):dist/g.gap;
  zoom(g.base[2]*factor/(targetZoom??state[2]),(a.x+b.x)/2,(a.y+b.y)/2)
 }else{
  const dx=a.x-g.a.x,dy=a.y-g.a.y;
  if(Math.abs(dx)+Math.abs(dy)<2)return;
  if(alt!=='exploded')toggleTop('');state[0]=g.base[0]-dx/W*265;state[1]=clamp(g.base[1]+dy/H*197,-89.95,89.95)
 }
 moving=true;canvas.classList.add('held');schedule()
};
function release(e){
 if(!pointers.delete(e.pointerId))return;
 basis();if(!pointers.size){moving=false;canvas.classList.remove('held');schedule()}
}
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=release;
// Precision touchpads send pinch as a ctrl-wheel stream. Native two-contact
// touch screens use Pointer Events above; WebKit reports a separate gesture.
function onWheel(e){
 if(!e.deltaY||!(e.ctrlKey||e.metaKey||e.altKey))return;
 e.preventDefault();e.stopPropagation();zoom(Math.exp(-clamp(e.deltaY,-72,72)*.009),e.clientX,e.clientY)
}
root.addEventListener('wheel',onWheel,{passive:false});
let prevScale=1;
root.addEventListener('gesturestart',e=>{e.preventDefault();prevScale=1},{passive:false});
root.addEventListener('gesturechange',e=>{e.preventDefault();if(e.scale>0){zoom(e.scale/prevScale);prevScale=e.scale}},{passive:false});
canvas.onkeydown=e=>{
 if(['+','=','-','_'].includes(e.key)){e.preventDefault();zoom(e.key==='-'||e.key==='_'?1/1.13:1.13);return}
 if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
 e.preventDefault();if(e.key==='Home'){focus(mode);return}
 if(e.key==='End'){ui.querySelector('[data-view=bottom]').click();return}
 const p=state.slice();if(alt!=='exploded')toggleTop('');
 p[0]+=e.key==='ArrowLeft'?15:e.key==='ArrowRight'?-15:0;
 p[1]=clamp(p[1]+(e.key==='ArrowDown'?-15:e.key==='ArrowUp'?15:0),-89.95,89.95);go(p,210)
};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();root.classList.remove('live');ready=false});
canvas.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=true;schedule()});
return {focus,draw,go,poses,drive,inspect};
}
