'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','cad-quickbar.js'),'utf8');
const a=src.indexOf('const voiceLessons='),b=src.indexOf('let guideDialog=',a);
const {voiceLessons,localGuideVoice}=new Function(src.slice(a,b)+';return {voiceLessons,localGuideVoice}')();
test('27 bilingual command guides contain nonempty distinct descriptions',()=>{
 assert.equal(Object.keys(voiceLessons).length,27);
 for(const command of ['LINE','PLINE','WALL','OFFSET','TRIM','HATCH','DIM','TEXT','BLOCKS','EXTRUDE','SUBTRACT','ARQASSIST','SELECT','RECTANG','CIRCLE','MOVE','COPY','ROTATE','MIRROR','SCALE','ERASE','FILLET','UNDO','REDO','ZOOMEXTENTS','AUDIT','SIMPLE']){
  const lesson=voiceLessons[command];assert.equal(lesson.length,2);assert.ok(lesson.every(x=>typeof x==='string'&&x.length>30));assert.notEqual(lesson[0],lesson[1]);
 }
});
test('voice choice requires local service and matches language, preferring region',()=>{
 const cloud={localService:false,lang:'es-AR'},es={localService:true,lang:'es-ES'},ar={localService:true,lang:'es-AR'},en={localService:true,lang:'en-US'};
 assert.equal(localGuideVoice([cloud,es,ar,en],'es-AR'),ar);
 assert.equal(localGuideVoice([cloud,es,en],'es-AR'),es);
 assert.equal(localGuideVoice([cloud,en],'es-AR'),null);
 assert.equal(localGuideVoice([],'en-US'),null);
});
test('speech is opt-in and stopped when the guide closes',()=>{
 assert.match(src,/get\('play'\)\.addEventListener\('click'/);
 assert.match(src,/dlg\.addEventListener\('close',\(\)=>\{stop\(\)/);
 assert.match(src,/window\.speechSynthesis\?\.cancel\(\)/);
 assert.ok(src.indexOf("['voiceGuide','Voice Guide")<src.indexOf("['arqassist','ARQASSIST"));
});
