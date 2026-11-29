/* Local-only model registry. Hosted weights are same-origin static assets; imported
   packages are optional development fallback, validated before storage. */
(function(root){
'use strict';
const names={plant:'arq-ranker-62',general:'sketch-cnn-11',facade:'sketch-cnn-11'};
const key=n=>'blackline-local-neural-v1-'+n;
const cache=new Map();
function check(n,p){if(!Object.hasOwn(names,n))throw Error('Unknown model');return root.BlacklineLocalAI.decode(p,names[n]);}
function install(bundle){
 if(!bundle||bundle.version!==1||!bundle.models)throw Error('Invalid Blackline model bundle');
 for(const n of Object.keys(names))check(n,bundle.models[n]);
 for(const n of Object.keys(names)){localStorage.setItem(key(n),JSON.stringify(bundle.models[n]));cache.delete(n);}
}
async function load(n){
 if(!Object.hasOwn(names,n))throw Error('Unknown model');
 if(cache.has(n))return cache.get(n);
 let model;
 // Prefer the fixed version shipped with the site. Local model packs are an explicit laboratory fallback.
 try{const r=await fetch('/ai-lab/'+n+'.z64',{credentials:'same-origin',cache:'force-cache'});if(!r.ok)throw Error('Model asset unavailable');const s=(await r.text()).trim();const expected={plant:[9316,0x0f918fb8],general:[3808,0x4cc1a30c],facade:[3820,0x88b9ba57]}[n];let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;if(s.length!==expected[0]||h!==expected[1])throw Error('Model checksum mismatch');const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).text();model=check(n,JSON.parse(decoded));}
 catch(e){let p;try{p=JSON.parse(localStorage.getItem(key(n))||'null');}catch(_){}if(!p)throw Error('Neural weights not installed. Open the local AI laboratory and import the model bundle.');model=check(n,p);}
 cache.set(n,model);return model;
}
root.BlacklineLocalModels=Object.freeze({load,install});
})(globalThis);
