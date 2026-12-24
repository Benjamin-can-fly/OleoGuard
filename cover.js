/* Entry is an ordinary link, ready before the video has loaded. */
(()=>{
'use strict';
const doc=document.documentElement,$=s=>document.querySelector(s),cover=$('#cover'),enter=$('#enter');
const movie=$('#introFilm'),tone=$('#audio'),toggle=$('#toggleFilm'),line=$('.time-line b'),theme=$('meta[name="theme-color"]');

const quiet=matchMedia('(prefers-reduced-motion: reduce)');
let active=false,cycle=0,raf=0,dragY=null,cleanup=0,backstage=false,exitAnimation=[];
function labels(){
 const en=doc.lang==='en',silent=movie.muted,idle=movie.paused||movie.ended;
 const a=en?(silent?'Unmute':'Mute'):(silent?'开启声音':'静音');
 const t=en?(idle?'Play opening':'Pause opening'):(idle?'播放开场':'暂停开场');
 toggle.setAttribute('aria-label',t);toggle.title=t;
 tone.setAttribute('aria-label',a);tone.title=a;tone.setAttribute('aria-pressed',String(!silent));
 toggle.classList.toggle('paused',idle)
}
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*x*(x*(6*x-15)+10)};
function compose(){
 const t=movie.currentTime||0;
 line.style.transform='scaleX('+Math.min(1,t/(movie.duration||12))+')';
 cover.classList.toggle('at-sea',t>=6.87);
 cover.classList.toggle('bright',t>=4.06&&t<6.88);
 const aspect=innerWidth/innerHeight;
 if(aspect<1.30){
  // Use the black sky above and below the globe at the start of a portrait crop.
  const first=Math.min(1,aspect*1.53);
  const framing=50+2.4*smooth((t-6.44)/4.6);
  const zoom=first+(1-first)*smooth((t+.002)/4.4);
  cover.style.setProperty('--scale',zoom.toFixed(5));
  cover.style.setProperty('--framing',framing.toFixed(2)+'%');
 }else{cover.style.removeProperty('--scale');cover.style.removeProperty('--framing')}
}
function frame(){
 cancelAnimationFrame(raf);raf=0;
 if(!active)return;
 compose();if(!movie.paused&&!movie.ended&&!document.hidden)raf=requestAnimationFrame(frame)
}
function play(){
 if(!active)return;
 if(!movie.hasAttribute('src'))movie.src=movie.dataset.file;
 const id=cycle;
 const p=movie.play();
 if(p)p.catch(()=>{if(id===cycle&&active)labels()});
 labels();frame()
}
function pause(){movie.pause();labels();frame()}
function replay(fromControl=true){
 if(active)return;
 cycle++;active=true;backstage=false;movie.volume=1;window.oceanScore?.opening();
 for(const animation of exitAnimation)animation.cancel();
 exitAnimation=[];
 clearTimeout(cleanup);cover.classList.remove('leaving','fault');
 theme.content='#010305';doc.classList.add('cinematic');
 cover.inert=false;cover.setAttribute('aria-hidden','false');

 window.scrollTo({top:0,behavior:'instant'});
 if(fromControl)enter.focus({preventScroll:true});
 if(movie.hasAttribute('src'))movie.currentTime=0;
 labels();compose();
 if(fromControl||(!quiet.matches&&!navigator.connection?.saveData))play()
}
function finish(){
 if(active)return;
 cover.classList.remove('leaving');
 cover.querySelector('.air')?.remove();
 // Stop the transfer when a visitor skips very early, as well as audio and decoding.
 if(movie.hasAttribute('src')){movie.removeAttribute('src');movie.load()}
}
function leave(reason='skip'){
 if(!active)return;
 active=false;cycle++;backstage=false;cancelAnimationFrame(raf);
 if(!movie.muted&&!movie.paused){window.oceanScore?.fadeOut()}else movie.pause();

 const instant=quiet.matches||reason==='link';
 if(!instant)cover.classList.add('leaving');
 doc.classList.remove('cinematic');theme.content='#ffffff';
 if(reason!=='link'){
  history.replaceState(null,'',location.pathname+location.search+'#overview');
  window.scrollTo({top:0,behavior:'instant'});
  $('#name').focus({preventScroll:true})
 }
 cover.inert=true;cover.setAttribute('aria-hidden','true');
 if(!instant&&typeof cover.animate==='function'){
  const end=reason==='end',offset=innerWidth<761?'translateY(14px)':('translateX('+(end?'-18%':'-4%')+')');
  exitAnimation.push($('#rig').animate([{transform:offset},{transform:'none'}],{duration:end?1050:555,easing:'cubic-bezier(.22,.7,.26,1)'}));
  exitAnimation.push($('.intro').animate([{opacity:.26},{opacity:1}],{duration:end?780:380,easing:'ease-out'}))
 }
 if(instant)finish();else cleanup=setTimeout(finish,810);
 window.dispatchEvent(new Event('siteentry'))
}
enter.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();leave()});
toggle.onclick=()=>{if(movie.paused)play();else pause()};
tone.onclick=()=>{
 movie.muted=!movie.muted;
 if(!movie.muted&&movie.paused)play();labels()
};
movie.addEventListener('error',()=>{if(active&&movie.error){cover.classList.add('fault');labels();compose()}});
movie.addEventListener('ended',()=>leave('end'));
for(const event of ['play','playing','pause','seeked','loadedmetadata','volumechange'])movie.addEventListener(event,()=>{labels();frame()});
window.addEventListener('keydown',e=>{
 if(!active||e.ctrlKey||e.metaKey||e.altKey)return;
 const control=e.target===tone||e.target===toggle;
 if(e.key==='Escape'||e.key==='ArrowDown'||e.key==='PageDown'||(!control&&e.key==='Enter')){
  e.preventDefault();leave()
 }else if(!control&&e.code==='Space'){e.preventDefault();if(movie.paused)play();else pause()}
});
cover.addEventListener('touchstart',e=>{dragY=e.touches.length===1&&!e.target.closest('button,a')?e.touches[0].clientY:null},{passive:true});
cover.addEventListener('touchend',e=>{if(dragY!=null&&e.changedTouches.length&&dragY-e.changedTouches[0].clientY>58)leave();dragY=null},{passive:true});
cover.addEventListener('touchcancel',()=>{dragY=null});
window.addEventListener('resize',()=>{if(active)compose()});
window.addEventListener('hashchange',()=>{if(location.hash==='#opening')replay();else if(active&&location.hash)leave('link')});
document.addEventListener('visibilitychange',()=>{
 if(!active)return;
 if(document.hidden){backstage=!movie.paused;if(backstage)pause()}
 else if(backstage){backstage=false;play()}
});
window.opening={replay,labels,skip:()=>leave(),get active(){return active}};
if(doc.classList.contains('cinematic'))replay(false);else cover.inert=true;
})();
