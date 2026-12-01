/* Home: live weather chip, hero photo carousel, expand-to-fullscreen */
(function(){
  // weather (Open-Meteo, no key). Falls back to the design values.
  const T=document.getElementById('temp'),S=document.getElementById('temp-state');
  if(T&&S&&window.fetch){
    fetch('https://api.open-meteo.com/v1/forecast?latitude=10.3157&longitude=123.8854&current_weather=true')
     .then(r=>r.json()).then(d=>{
       const c=d.current_weather,code=c.weathercode;
       T.firstChild.nodeValue=Math.round(c.temperature);
       S.textContent=code===0?'Sunny':code<4?'Partly cloudy':code<50?'Foggy':code<70?'Rainy':code<80?'Showers':'Stormy';
     }).catch(()=>{});
  }
  // carousel
  const slides=[...document.querySelectorAll('.hc.wide .slide')],bars=[...document.querySelectorAll('.bars span')];
  let i=0,timer;
  const show=n=>{i=(n+slides.length)%slides.length;slides.forEach((s,k)=>s.style.opacity=k===i?1:0);bars.forEach((b,k)=>b.classList.toggle('on',k===i));};
  const auto=()=>{clearInterval(timer);timer=setInterval(()=>show(i+1),5000);};
  document.querySelector('[data-prev]')?.addEventListener('click',()=>{show(i-1);auto();});
  document.querySelector('[data-next]')?.addEventListener('click',()=>{show(i+1);auto();});
  if(slides.length){show(0);auto();}
  // lightbox
  const lb=document.getElementById('lightbox');
  document.querySelectorAll('.expand').forEach(b=>b.addEventListener('click',()=>{
    const src=b.closest('.hc').querySelector('img').src;lb.querySelector('img').src=src;lb.classList.add('open');}));
  lb?.addEventListener('click',()=>lb.classList.remove('open'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')lb?.classList.remove('open');});
})();
