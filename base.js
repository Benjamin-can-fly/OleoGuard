// OleoGuard M1. Self-contained packed geometry from the project's M1 assembly.
// The plate, pitch, roller axes and compression samples share its coordinate system.
async function prepareHull(){
 const encoded=window.M1_Z;
 if(!encoded||typeof DecompressionStream!=='function')throw new Error('Packed model unavailable');
 const src=Uint8Array.from(atob(encoded),v=>v.charCodeAt(0));
 const raw=await new Response(new Blob([src]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
 window.M1_Z=null;return raw
}
function createHull(T,bytes){
 const db=window.M1_ASSEMBLY;
 const obj=new T.Group(),assembled=new T.Group(),pairs={},V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 obj.add(assembled);assembled.rotation.x=-Math.PI/2;
 const joint=new Float32Array(bytes,db.curve,769*5),parts=db.meshes;
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.42});
 const shell=metal.clone();
 const pathSet=new Set(['nose','main','carrier','pad','belt','press','pressFrame','pan','pipe','receiver']);
 const foam=new T.MeshStandardMaterial({vertexColors:true,metalness:.01,roughness:.85});
 const runUniform={value:0},wetUniform={value:0};
 obj.userData.surface={runUniform,wetUniform};
 function decode(layout){
  const [num,nTris,a,b,c,d]=layout,geom=new T.BufferGeometry();
  const data=new Int16Array(bytes,a,num*3),palette=new Uint8Array(bytes,c,num*5);
  const color=new Float32Array(num*3),spec=new Float32Array(num*2),xyz=new Float32Array(num*3);
  for(let j=0;j<num;j++){
   for(let k=0;k<3;k++){
    xyz[j*3+k]=data[j*3+k]*.00032;
    color[j*3+k]=(palette[j*5+k]/255)**2
   }
   spec[j*2]=(palette[j*5+3]/255)**2;spec[j*2+1]=(palette[j*5+4]/255)**2
  }
  geom.setAttribute('position',new T.BufferAttribute(xyz,3));
  geom.setAttribute('normal',new T.BufferAttribute(new Int8Array(bytes,b,3*num),3,true));
  geom.setAttribute('color',new T.BufferAttribute(color,3));
  geom.setAttribute('coat',new T.BufferAttribute(spec,2));
  geom.setIndex(new T.BufferAttribute(num<65536?new Uint16Array(bytes,d,nTris):new Uint32Array(bytes,d,nTris),1));
  geom.computeBoundingBox();geom.computeBoundingSphere();
  return geom
 }
 for(const [name,layout] of Object.entries(parts)){
  const geo=decode(layout),stack=name==='pad'||name==='carrier';
  const m=stack?new T.InstancedMesh(geo,name==='pad'?foam:metal,32):new T.Mesh(geo,metal);
  m.name=name;m.frustumCulled=false;
  m.userData.onPath=pathSet.has(name);
  if(!m.userData.onPath)m.material=shell;
  if(stack)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  if(db.shafts[name])m.position.set(...db.shafts[name]).multiplyScalar(3.2);
  m.userData.rest=m.position.clone();
  pairs[name]=m;assembled.add(m)
 }
 // Move related parts together. The web exhibit omits sealed electronics and
 // retains the visible transfer path instead of trying to display every fastener.
 const explode={
  floatL:[0,-.98,-.54],floatR:[0,.98,-.54],
  armL:[-1.04,-.78,0],armR:[-1.04,.78,0],frame:[0,0,.24],
  nose:[-.42,0,.90],main:[-.42,0,.90],carrier:[-.42,0,.90],pad:[-.42,0,.90],belt:[-.42,0,.90],
  press:[.28,0,1.28],pressFrame:[.28,0,1.28],pan:[.63,0,.58],pipe:[.68,0,.63],
  receiver:[1.07,0,1.0],pv:[1.14,0,2.08],head:[-.36,0,2.31],mast:[1.52,-.29,1.53],
  wire:[.0,0,.0],thrusterL:[1.09,-.98,-.54],thrusterR:[1.09,.98,-.54],
  propL:[1.43,-.98,-.54],propR:[1.43,.98,-.54]
 };
 // Isolate the intake chain as one assembly. Its shafts, tray, pipe and
 // receiver retain the original transforms and the moving belt stays aligned.
 const exterior=Object.values(pairs).filter(m=>!m.userData.onPath);
 let outerVisible=true,oldAlpha=1;
 obj.userData.expose=alpha=>{
  if(oldAlpha===alpha)return false;
  const visible=alpha>.001,blended=alpha<.999;
  if(blended!==shell.transparent){shell.transparent=blended;shell.depthWrite=!blended;shell.needsUpdate=true}
  shell.opacity=alpha;
  const changed=visible!==outerVisible;
  if(changed)for(const m of exterior)m.visible=visible;
  outerVisible=visible;oldAlpha=alpha;
  return changed
 };
 let prev=-1,prevHead=-1;
 obj.userData.separate=(value,inspect=0)=>{
  if(prev===value&&prevHead===inspect)return;
  prev=value;prevHead=inspect;
  for(const [name,m] of Object.entries(pairs)){
   const vec=explode[name]||[0,0,0];
   m.position.copy(m.userData.rest);
   m.position.x+=value*vec[0];m.position.y+=value*vec[1];m.position.z+=value*vec[2]
  }
  pairs.head.position.z+=1.56*inspect;pairs.head.position.y+=.62*inspect;
  pairs.wire.visible=value<.12&&outerVisible;
 };
 // The pressed film follows the lower circumference of the CAD roller,
 // rides the wiper and spreads in the tray. The line is continuous across
 // these three surfaces. No emitter or free-fall particles are used.
 const coatGroup=new T.Group();assembled.add(coatGroup);
 const slick=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{travel:runUniform},
  vertexShader:`
   varying vec2 texCoord;
   varying vec3 n;
   void main(){texCoord=uv;n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   uniform float travel;
   varying vec2 texCoord;
   varying vec3 n;
   void main(){
    vec2 u=texCoord;
    vec3 normal=normalize(n);
    float cap=sin(41.*u.x+4.4*sin(24.7*u.y-8.*travel))*.043+cos(12.*u.x-17.*u.y+5.1*travel)*.088;
    float gleam=pow(abs(dot(normalize(normal+vec3(.06,cap,.0)),normalize(vec3(-.33,.42,.86)))),12.);
    float ripple=.42+.35*sin(26.13*u.y-10.7*travel+sin(23.2*u.x));
    float edge=smoothstep(.41,.5,abs(u.x-.5));
    vec3 col=vec3(.0048,.0042,.0053)+vec3(.045,.039,.035)*ripple*.5+vec3(.45,.53,.63)*gleam*(.22+ripple)+vec3(.072,.062,.051)*edge;
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 });
 function filmStrip(profile,shift=0){
  const pts=[],faces=[],uv=[];
  for(let j=0;j<profile.length;j++){
   const [x,z,w]=profile[j];
   for(let i=0;i<25;i++){
    const a=i/24-.5;
    pts.push(x,w*2*a,z+.0043*Math.cos(a*15.8));
    uv.push(a+.5,shift+j/(profile.length-1));
    const k=j*25+i;
    if(j&&i)faces.push(k-26,k-25,k,k-26,k,k-1)
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals();
  const m=new T.Mesh(g,slick);m.name='transferredFilm';m.castShadow=false;m.userData.onPath=true;coatGroup.add(m)
 }
 const coverFilm=Array.from({length:27},(_,j)=>{
  const a=-2.596+j/26*1.151;
  return [.89078+.2015*Math.cos(a),2.11418+.2015*Math.sin(a),.536+.013*Math.sin(j*.21)]
 });
 coverFilm.push([.926,1.918,.562],[.972,1.858,.564],[.979,1.843,.561],[1.024,1.709,.566],[1.028,1.685,.566],[1.032,1.636,.568],[1.046,1.598,.565],[1.051,1.573,.574]);
 filmStrip(coverFilm);
 filmStrip([[.823,1.587,.663],[.852,1.58,.691],[.912,1.579,.703],[1.01,1.577,.699],[1.111,1.576,.684],[1.149,1.581,.669]],1);
 coatGroup.visible=false;
 const Q=new T.Quaternion(),yAxis=V(0,1,0),dot=V(),vec=V(1,1,1),matrix=new T.Matrix4();
 function updateBelt(t,wet){
  const distance=t/18,frame=(distance%1+1)%1*768;
  for(let i=0;i<32;i++){
   const f=(frame+24*i)%768,lo=Math.floor(f)*5,x=f-Math.floor(f);
   const interp=k=>joint[lo+k]+(joint[lo+5+k]-joint[lo+k])*x;
   dot.set(interp(0)*3.2,0,interp(1)*3.2);
   Q.set(0,interp(2),0,interp(3)).normalize();
   vec.set(1,1,1);
   matrix.compose(dot,Q,vec);pairs.carrier.setMatrixAt(i,matrix);
   dot.x+=.0256*matrix.elements[8];dot.z+=.0256*matrix.elements[10];
   vec.z=interp(4);matrix.compose(dot,Q,vec);pairs.pad.setMatrixAt(i,matrix)
  }
  pairs.carrier.instanceMatrix.needsUpdate=true;pairs.pad.instanceMatrix.needsUpdate=true;
  for(const k of ['main','nose','press']){
   pairs[k].quaternion.setFromAxisAngle(yAxis,distance*2536.01152364/(k==='press'?-61:64))
  }
  pairs.propL.rotation.x=distance*Math.PI*72;pairs.propR.rotation.x=-distance*Math.PI*72;
  coatGroup.visible=!!wet;
  wetUniform.value=wet?1:0;runUniform.value=t
 }
 obj.userData.drive=(t,wet)=>updateBelt(t*1.64,wet);
 obj.userData.separate(0);updateBelt(0,false);
 return obj;
}
