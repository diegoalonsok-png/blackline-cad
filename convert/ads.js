/* AdSense: solo en /convert/. Nunca se carga en CAD2D3D ni en el Portal. */
(function(){'use strict';
const CONFIG={enabled:true,client:'ca-pub-3749469018894262',slot:'6792539286',europe:true};
/* slot: número del bloque manual creado en AdSense. europe: activado el 17 dic 2026, con el mensaje de consentimiento de AdSense (reglamentos europeos) publicado para blackline-cad.org. */
if(!CONFIG.enabled||!/^\/convert\/(?:index\.html)?$/.test(location.pathname)||location.hostname!=='blackline-cad.org')return;
let zone='';try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch{}
if(!CONFIG.europe&&(!zone||/^(Europe|Arctic|GMT|UTC|Etc)\b|^Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe)|^Asia\/(Nicosia|Famagusta)|^Africa\/Ceuta|^Indian\/(Reunion|Mayotte)|^America\/(Martinique|Guadeloupe|Cayenne)/.test(zone)))return;
const s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+CONFIG.client;document.head.append(s);
if(!CONFIG.slot)return;
const box=document.getElementById('ad-guide');if(!box)return;box.hidden=false;/* El bloque necesita ancho para medirse; el rótulo "Publicidad" solo aparece cuando Google lo llena. */const tag=box.querySelector('p');if(tag)tag.hidden=true;const show=()=>{const f=box.querySelector('ins[data-ad-status="filled"]');if(f&&f.offsetHeight>0&&tag)tag.hidden=false};new MutationObserver(show).observe(box,{subtree:true,attributes:true,attributeFilter:['data-ad-status','style']});if('ResizeObserver' in window)new ResizeObserver(show).observe(box);const ins=document.createElement('ins');ins.className='adsbygoogle';ins.style.display='block';Object.assign(ins.dataset,{adClient:CONFIG.client,adSlot:CONFIG.slot,adFormat:'auto',fullWidthResponsive:'true'});box.append(ins);(window.adsbygoogle=window.adsbygoogle||[]).push({});
})();
