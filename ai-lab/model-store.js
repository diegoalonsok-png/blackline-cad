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
 try{const r=await fetch('/ai-lab/'+n+'.json',{credentials:'same-origin',cache:'force-cache'});if(!r.ok)throw Error('Model asset unavailable');model=check(n,await r.json());}
 catch(e){let p;try{p=JSON.parse(localStorage.getItem(key(n))||'null');}catch(_){}if(!p)throw Error('Neural weights not installed. Open the local AI laboratory and import the model bundle.');model=check(n,p);}
 cache.set(n,model);return model;
}
root.BlacklineLocalModels=Object.freeze({load,install});
})(globalThis);
