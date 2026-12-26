// Exercise the actual submit and privacy handlers with a small offline DOM.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync('search/'+file,'utf8');
function page(fetch, suffix="?lang=es"){
 const html=read('index.html'),nodes={};
 function element(tag){
   return {tagName:tag.toUpperCase(),value:"",checked:false,hidden:false,dataset:{},children:[],attrs:{},listeners:{},
     textContent:"",style:{removeProperty(){},setProperty(){}},getContext:()=>({clearRect(){},drawImage(){}}),classList:{add(){},remove(){},toggle(){}},
     setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},hasAttribute(k){return k in this.attrs},
     append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children;this.textContent=""},
     querySelector(selector){for(const child of this.children){if(child?.tagName?.toLowerCase()===selector.toLowerCase())return child;const found=child?.querySelector?.(selector);if(found)return found}return null},
     showModal(){this.open=true},close(){this.open=false},addEventListener(k,cb){this.listeners[k]=cb},focus(){},click(){return this.onclick?.()},
     dispatchEvent(e){this['on'+e.type]?.(e);return this.listeners[e.type]?.(e)},
     requestSubmit(){return this.listeners.submit({preventDefault(){}})},reset(){nodes.q.value=""}
   };
 }
 for(const [,tag,id] of html.matchAll(/<(\w+)[^>]*\sid="([^"]+)"/g))nodes[id]=element(tag);
 nodes.palPreview.append(element('canvas'));
 const tabs=[...html.matchAll(/data-scope="(\w+)"/g)].map(m=>Object.assign(element("button"),{dataset:{scope:m[1]}}));
 const document={getElementById:id=>nodes[id],createElement:element,createDocumentFragment:()=>element('div'),
   createElementNS:(_,tag)=>element(tag),documentElement:element("html"),body:element("body"),
   querySelectorAll:s=>s==="[data-scope]"?tabs:[],addEventListener(){}};
 const location=new URL("https://blackline-cad.org/search/"+suffix);
 const history={state:null,replaceState(state,_,url){this.state=state;location.href=new URL(url,location).href}};
 const ctx=vm.createContext({document,location,history,navigator:{language:"es-AR"},
   fetch,Event,URL,AbortSignal,innerWidth:1200,URLSearchParams,AbortController,setTimeout,clearTimeout,performance,addEventListener(){},matchMedia:()=>({matches:true,addEventListener(){}})});
 vm.runInContext("this.window=this;",ctx);
 for(const [,file] of html.matchAll(/<script defer src="\.\/([\w.-]+)\?/g))vm.runInContext(read(file),ctx,{filename:file});
 const tab=s=>tabs.find(b=>b.dataset.scope===s);
 const search=q=>{nodes.q.value=q;return nodes.form.requestSubmit()};
 const first=()=>{const c=nodes.catalogue.children.find(n=>n.className==="cad-grid")?.children[0];return c?.className==="cad-item"?c.children[0]:c};
 return {nodes,tab,search,first,ctx};
}
test("language button switches the interface and guide without submitting the query or changing the filter",()=>{
 const {nodes,ctx,tab}=page(()=>assert.fail("unexpected request"),"?lang=en&source=cad#help");
 const language=()=>ctx.document.documentElement.lang;
 assert.equal(language(),"en");
 tab("blocks").click();
 nodes.q.value="puerta privada";
 nodes.lang.click();
 assert.equal(language(),"es");
 assert.equal(nodes.langTarget.textContent,"English");
 assert.equal(nodes.searchGuide.getAttribute("href"),"/search/guia");
 assert.equal(nodes.q.value,"puerta privada");
 assert.equal(tab("blocks").attrs["aria-pressed"],"true");
 assert.equal(ctx.location.href,"https://blackline-cad.org/search/?lang=es&source=cad#help");
 const reopened=page(()=>assert.fail("unexpected request"),ctx.location.search);
 assert.equal(reopened.ctx.document.documentElement.lang,"es");
 nodes.lang.click();
 assert.equal(language(),"en");
 assert.equal(nodes.langTarget.textContent,"Español");
 assert.equal(nodes.searchGuide.getAttribute("href"),"/search/guide");
 assert.equal(ctx.location.href,"https://blackline-cad.org/search/?source=cad#help");
});
test("the language still switches when the browser disallows changing the address",()=>{
 const {nodes,ctx}=page(()=>assert.fail("unexpected request"),"");
 ctx.history.replaceState=()=>{throw new Error("unavailable")};
 nodes.lang.click();
 assert.equal(ctx.document.documentElement.lang,"es");
 assert.equal(nodes.searchGuide.getAttribute("href"),"/search/guia");
});
test("choosing Spanish changes only the current link and resetting it returns to the English default",()=>{
 const offline=()=>assert.fail("unexpected request");
 const {nodes,ctx}=page(offline,"");
 assert.equal(ctx.document.documentElement.lang,"en");
 nodes.lang.click();
 assert.equal(ctx.location.search,"?lang=es");
 assert.equal(page(offline,"").ctx.document.documentElement.lang,"en");
 nodes.erase.click();
 nodes.wipeLang.checked=true;
 nodes.wipeGo.click();
 assert.equal(ctx.location.search,"");
 assert.equal(ctx.document.documentElement.lang,"en");
});
test("private search uses no requests or remote previews and clears state",async()=>{
 let calls=0;
 const {nodes,search,first,tab}=page(()=>{calls++;throw Error("offline")});
 nodes.privateToggle.click();assert.equal(tab("web").disabled,true);
 await search("casa de 90 m² con 2 dormitorios");
 assert.match(first().href,/plans\/\?sheet=T-2D-L-090e&lang=es/);
 assert.equal(first().children[0].children.length,0);
 await search("inodoro DWG");assert.match(first().href,/blocks\/\?block=sel-inodoro&lang=es&dimension=2D#results/);
 await search("convertir dwg a dxf");
 assert.match(nodes.results.children[0].children[0].children[1].href,/\/convert\/dwg-a-dxf$/);
 await search("comando recortar");assert.equal(first().className,"command-match");
 nodes.erase.click();nodes.wipeGo.click();assert.equal(nodes.catalogue.hidden,true);assert.equal(nodes.q.value,"");
 assert.equal(nodes.results.children.length,0);assert.equal(calls,0);
});
test("local filters, language switching, typo and alternate formats never resubmit externally",async()=>{
 let calls=0;
 const {nodes,search,tab,first}=page(()=>{calls++;throw Error("offline")});
 tab("blocks").click();
 await search("puerta corrediza 3D");
 assert.match(first().href,/block=bl-arch3d-sliding-door/);
 assert.equal(first().children[0].children[0].tagName,"SVG");
 nodes.lang.click();assert.match(first().href,/lang=en/);
 await search("ventanas 3D DWG");
 assert.match(nodes.correction.children[0].textContent,/DXF/);
 await search("blpques de inodoros");
 assert.match(nodes.correction.children[0].textContent,/bloques de inodoros/i);
 tab("all").click();assert.equal(calls,0);
});
test("when a provider fails, the local results remain and retry is offered",async()=>{
 const {nodes,search,first}=page(async()=>new Response(null,{status:502}));
 await search("planta de casa de 90 m² con 3 dormitorios");
 assert.equal(nodes.retry.hidden,false);assert.match(first().href,/sheet=T-3D-B-095a/);
 assert.match(nodes.status.textContent,/Servicio web no disponible/);
});
test("cancellation and superseding searches discard stale remote results",async()=>{
 const pending=[];
 const {nodes,search,first}=page((url,opts)=>new Promise(resolve=>{
   pending.push({url,opts,resolve:()=>resolve(Response.json({results:[{title:"Old",url:"https://old.example/"}]}))});
 }));
 const a=search("casa de 90 m2");
 const b=search("ventana 3D");
 assert.equal(pending.length,2);assert.ok(pending[0].opts.signal.aborted);
 assert.equal(pending[0].url,"/search/api");assert.equal(pending[0].opts.credentials,"omit");
 nodes.cancel.click();assert.ok(pending[1].opts.signal.aborted);
 pending.forEach(r=>r.resolve());await Promise.all([a,b]);
 assert.match(first().href,/dimension=3D/);assert.match(nodes.status.textContent,/detenida/);
 assert.equal(nodes.results.children[0].children.length,0);
});
test("only excerpts present in their cited result appear, and unsafe links are discarded",async()=>{
 const url="https://studio.example/plan",content="La vivienda en L es una planta organizada en torno a un patio.";
 const {nodes,search}=page(async()=>Response.json({
   results:[{title:"Plan",content,url,kind:"web"},{title:"Bad",url:"javascript:alert(1)"}],
   answer:[{text:"This invented answer cannot be found in the original snippet at all.",url},{text:content,url}]
 }));
 await search("¿Qué es una vivienda en L?");assert.equal(nodes.research.children.length,3);
 assert.equal(nodes.research.children[1].textContent.trim(),content);
 assert.equal(nodes.research.children[1].children[0].href,url);
});
test("compound answers, focused encyclopedia lookup and a follow-up keep the same subject",async()=>{
 const sent=[],titles=[];
 const {nodes,search}=page(async(url,opts)=>{
   if(url!=="/search/api"){
     const b=JSON.parse(opts.body);if(url==="/search/topic"&&b.q)titles.push(b.q);
     return Response.json({related:[],pages:[]});
   }
   sent.push(JSON.parse(opts.body).q);
   return Response.json({results:[
     {kind:"web",title:"Villa Savoye",content:"La Villa Savoye fue proyectada por Le Corbusier y Pierre Jeanneret.",url:"https://studio.example/"},
     {kind:"web",title:"Villa Savoye",content:"La Villa Savoye está situada en Poissy, cerca de París.",url:"https://museum.example/"}]});
 });
 await search("¿Me podés decir quién fue el arquitecto que proyectó la Villa Savoye y dónde está ubicada?");
 assert.equal(titles[0],"Villa Savoye");assert.equal(nodes.correction.children.length,0);
 assert.equal(nodes.research.children[1].attrs["data-facet"],"Autoría");
 assert.equal(nodes.research.children[2].attrs["data-facet"],"Ubicación");
 await search("¿Y cuándo se construyó?");
 assert.equal(sent[1],"¿Cuándo se construyó Villa Savoye?");
 nodes.erase.click();nodes.wipeGo.click();await search("¿Y cuándo se construyó?");
 assert.equal(sent[2],"¿Y cuándo se construyó?");
});
test("web image search has its own results and never discloses a private query",async()=>{
 let calls=0;
 const {nodes,search,tab}=page(async(url,opts)=>{
   calls++;assert.equal(url,"/search/topic");assert.equal(JSON.parse(opts.body).want,"pictures");assert.equal(opts.credentials,"omit");
   return Response.json({pages:[{title:"File:Villa Savoye.JPG",imageinfo:[{mime:"image/jpeg",descriptionurl:"https://commons.wikimedia.org/wiki/File:Villa_Savoye.JPG",thumburl:"https://upload.wikimedia.org/thumb.jpg",extmetadata:{LicenseShortName:{value:"CC BY 4.0"}}}]}]});
 });
 tab("images").click();await search("Villa Savoye");
 assert.equal(nodes.photos.hidden,false);assert.equal(calls,1);
 nodes.privateToggle.click();tab("images").click();await search("Panteón de Roma");
 assert.equal(calls,1);assert.equal(nodes.photos.hidden,true);assert.equal(nodes.catalogue.hidden,false);
 nodes.erase.click();nodes.wipeGo.click();assert.equal(nodes.photos.children.length,0);
});
test("image matching, changing collection and text refinement do not call a provider",async()=>{
 let calls=0;
 const {nodes,ctx,first,tab,search}=page(()=>{calls++;throw Error("offline")});
 const hash=ctx.BlacklineVisualData.blocks["bl-arch3d-sliding-door"];
 ctx.BlacklineReference.inspect=async()=>({hash,canvas:{}});
 nodes.imageFile.onchange({target:{files:[{}]}});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes.reference.hidden,false);assert.match(first().href,/bl-arch3d-sliding-door/);
 assert.ok(tab("web").disabled);
 tab("plans").click();assert.match(first().href,/plans\//);
 tab("blocks").click();await search("puerta corrediza 3d");assert.match(first().href,/bl-arch3d-sliding-door/);
 nodes.removePhoto.click();assert.equal(nodes.reference.hidden,true);assert.equal(tab("web").disabled,false);
 assert.equal(calls,0);
});
test("late photo decoding cannot repopulate a cleared search",async()=>{
 const {nodes,ctx}=page(()=>{throw Error("unexpected network")});
 let resolve;
 ctx.BlacklineReference.inspect=()=>new Promise(r=>{resolve=r});
 nodes.imageFile.onchange({target:{files:[{}]}});
 nodes.erase.click();nodes.wipeGo.click();resolve({hash:"x".repeat(49),canvas:{}});
 await new Promise(r=>setImmediate(r));
 assert.equal(nodes.reference.hidden,true);assert.equal(nodes.catalogue.hidden,true);
});
test("reuse evidence immediately for a follow-up and clear it on an unrelated query",async()=>{
 const content="La Villa Savoye fue diseñada por Le Corbusier y Pierre Jeanneret. La Villa Savoye está situada en Poissy, cerca de París.";
 let first=true;
 const pending=[];
 const {nodes,search}=page(async url=>{
   if(first){
     if(url!=="/search/api")return Response.json({query:{pages:[]}});
     return Response.json({results:[{kind:"web",title:"Villa Savoye",url:"https://studio.example/",content}]});
   }
   return new Promise(resolve=>pending.push(()=>resolve(Response.json({results:[],query:{pages:[]}}))));
 });
 await search("¿Quién diseñó la Villa Savoye?");first=false;
 const follow=search("¿Y dónde está?");
 assert.match(nodes.research.children[1].textContent,/Poissy/);
 assert.match(nodes.status.textContent,/Primera respuesta en/);
 const other=search("¿Dónde está el Partenón?");
 assert.equal(nodes.research.children.length,0);
 pending.forEach(f=>f());await Promise.all([follow,other]);
 assert.equal(nodes.research.children.length,0);
});
