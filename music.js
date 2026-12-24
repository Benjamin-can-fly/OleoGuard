// One sound preference for the opening and the rest of the site.
// Never start an audible track until a visitor selects the sound control.
(()=>{
 const q=s=>document.querySelector(s),btn=q('#music'),bed=q('#score'),film=q('#introFilm'),tone=q('#audio');
 const sea=q('#formationFilm');
 sea.volume=.57;
 function tide(){sea.muted=!on||inside||document.hidden}
 let on=false,inside=window.opening.active,fade=0,dip=0,unlocked=false;
 const en=()=>document.documentElement.lang==='en';
 const smooth=x=>x*x*(3-2*x);
 const level=.66;
 function label(){
  const text=en()?(on?'Mute music':'Play music'):(on?'关闭背景音乐':'开启背景音乐');
  btn.title=text;btn.setAttribute('aria-label',text);btn.setAttribute('aria-pressed',String(on));
  btn.querySelector('.music-state').textContent=en()?(on?'Music on':'Music off'):(on?'音乐开':'音乐关')
 }
 function tween(el,target,ms,finish){
  const i=el===bed,from=el.volume,t0=performance.now();
  cancelAnimationFrame(i?fade:dip);
  function step(now){
   const f=Math.max(0,Math.min(1,(now-t0)/ms));
   el.volume=Math.max(0,Math.min(1,from+(target-from)*smooth(f)));
   if(f===1){if(finish)finish();return}
   const id=requestAnimationFrame(step);if(i)fade=id;else dip=id
  }
  step(t0)
 }
 function begin(){
  if(!on||document.hidden)return;
  if(!unlocked)bed.volume=0;
  if(bed.paused)bed.play().then(()=>{unlocked=true}).catch(err=>{if(err.name==='NotAllowedError'){on=false;label()}});
  if(!inside)tween(bed,level,710)
 }
 function choice(yes){
  on=yes;film.muted=!on;tide();label();
  if(on){if(inside)bed.volume=0;begin()}
  else tween(bed,0,270,()=>{if(!on)bed.pause()})
 }
 tone.addEventListener('click',()=>choice(!film.muted));
 btn.onclick=()=>choice(!on);
 film.addEventListener('timeupdate',()=>{
  if(!inside||!on||film.paused)return;
  const f=Math.max(0,Math.min(1,(film.currentTime-9.55)/2.38));
  if(f>0){cancelAnimationFrame(fade);bed.volume=level*smooth(f);film.volume=1-.69*smooth(f)}
 });
 window.addEventListener('siteentry',()=>{inside=false;tide();if(on)begin();label()});
 window.oceanScore={
  fadeOut(){tween(film,0,680,()=>{film.pause();film.volume=1})},
  opening(){inside=true;tide();cancelAnimationFrame(dip);film.volume=1;
   if(on){film.muted=false;tween(bed,0,840)}
  }
 };
 document.addEventListener('visibilitychange',()=>{tide();if(document.hidden)bed.pause();else if(on)begin()});
 new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});label()
})();
