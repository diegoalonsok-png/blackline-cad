const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const a=source.indexOf('function hideObjectContextMenu(){'),b=source.indexOf('function bindCanvas(el){',a);
assert(a>=0&&b>a,'Context menu functions must exist');
const segment=source.slice(a,b);
const defaults={cad3dNavigationTool:'select',viewMode:'ortho',draftModes:{osnap:true},cad3dDraftProfile:[],window:{}};
test('Right click opens contextual Properties and identifies a selected window',()=>{
 const menu={hidden:true,innerHTML:'',offsetWidth:160,offsetHeight:100,style:{}};
 const view={getBoundingClientRect(){return {left:10,top:20,width:800,height:550}}};
 const root={querySelector(s){if(s==='.cad3dContextMenu')return menu;if(s==='.view')return view;if(s==='#cad3dCommand')return {value:''};}};
 const ctx={...defaults,root,placing:null,selected:[1],selectedOpeningId:21,records:[{id:1,type:'wall',openings:[{id:21,kind:'window'}]}],escapeHtml:String};
 vm.runInNewContext(segment,ctx);ctx.showObjectContextMenu({clientX:450,clientY:210});
 assert.equal(menu.hidden,false);assert.match(menu.innerHTML,/Window #21/);
 assert.match(menu.innerHTML,/data-context-action="properties"/);
 assert.match(menu.innerHTML,/data-context-action="wall"/);
 ctx.hideObjectContextMenu();assert.equal(menu.hidden,true);
});
test('Unselected right click exposes the 3D toolbar list and no object-specific actions',()=>{
 const menu={hidden:true,innerHTML:'',offsetWidth:160,offsetHeight:100,style:{}},view={getBoundingClientRect(){return {left:0,top:0,width:800,height:600}}};
 const root={querySelector(s){return s==='#cad3dCommand'?{value:''}:s==='.view'?view:menu}};
 const ctx={...defaults,root,placing:null,selected:[],selectedOpeningId:null,records:[],escapeHtml:String};
 vm.runInNewContext(segment,ctx);ctx.showObjectContextMenu({clientX:10,clientY:10});
 assert.equal(menu.hidden,false);assert.match(menu.innerHTML,/data-context-action="toolbars"/);assert.doesNotMatch(menu.innerHTML,/data-context-action="properties"/);assert.match(source,/else if\(cmd==='toolbars'\)cad3dToolbarMenu\?\.open\(e\)/);
});
test('Secondary click dispatches once on release, right-drag still pans',()=>{
 const bind=source.slice(source.indexOf('function bindCanvas(el){'),source.indexOf('function rayAt(e){'));
 assert(bind.includes('if(click&&e.button===2)cad3dHandleSecondary(e,elapsed);'));
 assert.equal((bind.match(/cad3dHandleSecondary\(e,elapsed\)/g)||[]).length,1);
 assert(bind.includes('if(e.button===0&&!dragging)cad3dHandleSecondary(e,0,true);'));
 assert(bind.includes("if(dragging.pan)panView(dx,dy,el)"));
 assert(bind.includes('hideObjectContextMenu()'));
 assert(bind.includes("el.addEventListener('contextmenu'"));
});
test('Properties action focuses selected carpentry edit fields',()=>{
 assert(segment.includes('renderProps();highlight()'));
 assert(segment.includes('select[data-opening-style],input[data-opening]'));
 assert(segment.includes("button('properties','Properties · Ctrl+1')"));
 assert(source.includes("if(cmd==='properties')focus3DProperties()"));
});

test('Active command right-click exposes Enter and Cancel without selecting another object',()=>{
 const menu={hidden:true,innerHTML:'',offsetWidth:160,offsetHeight:100,style:{}},view={getBoundingClientRect(){return {left:0,top:0,width:800,height:600}}};
 const ctx={...defaults,root:{querySelector(s){return s==='#cad3dCommand'?{value:''}:s==='.view'?view:menu}},placing:'line',selected:[],records:[],escapeHtml:String};
 vm.runInNewContext(segment,ctx);ctx.showObjectContextMenu({clientX:15,clientY:15});
 assert.match(menu.innerHTML,/data-context-action="enter"/);assert.match(menu.innerHTML,/data-context-action="cancel"/);
});
