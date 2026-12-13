// Native horizontal scrolling, plus equivalent controls for a mouse or keyboard.
(() => {
  const categories=document.getElementById('cats');
  const track=(rail,prev,next,byCard)=>{
    if (!rail||!prev||!next) return;
    const sync=()=>{
      const end=rail.scrollWidth-rail.clientWidth;
      prev.disabled=rail.scrollLeft<=1;
      next.disabled=rail.scrollLeft>=end-1;
      prev.hidden=next.hidden=end<=1;
    };
    const move=sign=>{
      const first=rail.querySelector('article:not([hidden])');
      const step=byCard&&first?first.offsetWidth+parseFloat(getComputedStyle(rail).gap):rail.clientWidth*.8;
      rail.scrollBy({left:step*sign,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    };
    prev.onclick=()=>move(-1);
    next.onclick=()=>move(1);
    rail.addEventListener('scroll',sync,{passive:true});
    rail.addEventListener('load',()=>requestAnimationFrame(sync),true);
    const size=new ResizeObserver(sync);
    size.observe(rail);
    const rows=new MutationObserver(sync);
    rows.observe(rail,{childList:true,subtree:true,attributeFilter:['hidden']});
    sync();
    return ()=>{size.disconnect();rows.disconnect()};
  };
  const cats=categories.parentNode;
  track(categories,cats.firstElementChild,cats.lastElementChild,false);
  // Reconnect when the plan results are rebuilt, including after an async catalogue arrives.
  const grid=document.getElementById('grid');
  let stop;
  const connect=()=>{
    if(stop)stop();
    const rail=grid.querySelector('.patio-rail'),nav=grid.querySelector('.rail-nav');
    stop=rail&&nav?track(rail,nav.firstElementChild,nav.lastElementChild,true):null;
  };
  if(document.getElementById('groups')){
    new MutationObserver(connect).observe(grid,{childList:true});
    connect();
  }
})();
