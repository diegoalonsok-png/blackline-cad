'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const lab=fs.readFileSync('cad3d-lab.js','utf8'),html=fs.readFileSync('index.html','utf8');
test('sections sent to 2D carry a stable key and replace themselves instead of duplicating',()=>{
 assert.match(lab,/function cad3dSectionKey\(s\)\{return String\(s\.axis\)\+':'\+\(Number\(s\.offset\)\|\|0\)\.toFixed\(3\)/);
 assert.match(lab,/bridge\.addSection\(\{[^}]*section:meta\}\)/);
 assert.match(html,/const previous=meta\?state\.entities\.filter\(e=>e\.section3d\?\.key===meta\.key\):\[\]/);
 assert.match(html,/if\(previous\.length\)\{const gone=new Set/);
 assert.match(html,/if\(p\.toLayout&&bb&&!previous\.length\)cadSectionToLayout/,'no second sheet when updating');
});
test('updated section follows the title if the user moved it in 2D',()=>{
 assert.match(html,/ox\+=t\.p\.x-\(o\.x\+t\.section3d\.anchor\[0\]\*k\)/);
 assert.match(html,/title\.section3d\.anchor=\[minH,minV-\.9\]/);
});
test('regenerating a stored section restores the interactive cut afterwards',()=>{
 const f=lab.slice(lab.indexOf('function cad3dSectionTo2D(opts)'),lab.indexOf('function cad3dSectionTo2DNow'));
 assert.match(f,/finally\{cad3dSection\.axis=saved\.axis;cad3dSection\.offset=saved\.offset;cad3dSection\.reverse=saved\.reverse;\}/);
});
test('refresh is reachable from 3D, 2D command line and panel; live mode is opt-in',()=>{
 assert.match(lab,/\['actualizarcortes','updatesections','refreshsections','cortesvivos'\]\.includes\(command\)/);
 assert.match(html,/for\(const k of\['ACTUALIZARCORTES','UPDATESECTIONS','REFRESHSECTIONS'\]\)X\.commands\[k\]/);
 assert.match(lab,/data-section-refresh/);assert.match(lab,/data-section-live/);
 assert.match(lab,/cad3dSectionsAuto=localStorage\.getItem\('blackline-cad3d-live-sections-v1'\)==='on'/);
 assert.match(lab,/try\{cad3dSectionsModelChanged\(\);\}catch\(_e\)\{\}/);
 assert.doesNotThrow(()=>new Function(lab));
});
test('opening schedule from 3D is live: replaced in place in one undo step',()=>{
 const tab=fs.readFileSync('cad-tablas.js','utf8');
 assert.match(tab,/const KEY='openings3d',prev=S\(\)\.entities\.filter\(e=>e\.schedule3d\?\.key===KEY\)/);
 assert.match(tab,/function commit\(list,label,replaceIds\)\{\n if\(!list\.length\)return \[\];\n const st=S\(\);CORE\.saveHistory\(\);/);
 assert.match(tab,/if\(replaceIds&&replaceIds\.size\)st\.entities=st\.entities\.filter/);
 assert.match(lab,/var sOk=sched&&cad3dScheduleTo2D\(\{quiet:true\}\)/);
 assert.match(html,/hasLiveSchedule:\(\)=>!!window\.CAD2D_TABLES\?\.hasLiveSchedule\?\.\(\)/);
 assert.doesNotThrow(()=>new Function(tab));
});
