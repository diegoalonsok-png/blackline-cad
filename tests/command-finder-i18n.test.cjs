const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('command finder shortcut uses the existing field, respects text editing and modal dialogs',()=>{
 const src=read('cad-comandos-plus.js');
 const start=src.indexOf('function cadCommandFinderShortcut('),end=src.indexOf("document.addEventListener('keydown',cadCommandFinderShortcut)",start);
 assert.ok(start>=0&&end>start);
 let focused=0,selected=0,blocked=0,modal=false;
 const input={disabled:false,getClientRects:()=>[{}],focus:()=>focused++,select:()=>selected++};
 const document={activeElement:{closest:()=>null},querySelector:()=>modal?{}:null};
 const top={...input,getClientRects:()=>[]};
 const shortcut=vm.runInNewContext(src.slice(start,end)+'\ncadCommandFinderShortcut;',{document,$:id=>id==='command'?input:id==='cadCommandSearch'?top:null,getComputedStyle:()=>({visibility:'visible'})});
 const event=(props={})=>({key:'k',ctrlKey:true,preventDefault:()=>blocked++,...props});
 shortcut(event());shortcut(event({ctrlKey:false,metaKey:true}));
 assert.equal(focused,2);assert.equal(selected,2);assert.equal(blocked,2);
 document.activeElement={closest:()=>({})};shortcut(event());
 document.activeElement={closest:()=>null};modal=true;shortcut(event());modal=false;
 shortcut(event({shiftKey:true}));shortcut(event({repeat:true}));shortcut(event({defaultPrevented:true}));
 input.disabled=true;shortcut(event());assert.equal(focused,2);assert.equal(blocked,2);
});
test('exact workflow labels translate in English, Spanish and Brazilian Portuguese',()=>{
 const window={},document={readyState:'loading',addEventListener(){}};
 const scope=vm.createContext({window,document});
 for(const p of ['assets/cad-ui-glossary.js','assets/cad-ui-pt.js','assets/cad-ui-language.js'])vm.runInContext(read(p),scope);
 const t=window.BlacklineUILanguage.translate;
 for(const [es,en,pt] of [['Aislar','Isolate','Isolar'],['Restaurar','Restore','Restaurar'],['Muros paramétricos','Parametric walls','Paredes paramétricas'],['Buscar comandos','Search commands','Buscar comandos'],['Editar estilos de impresión por color','Edit color-dependent plot styles','Editar estilos de impressão por cor'],['Auditoría de precisión del modelo sin modificarlo','Read-only model precision audit','Auditoria de precisão do modelo sem alterações']]){
  assert.equal(t(es,'en'),en);assert.equal(t(en,'es'),es);assert.equal(t(en,'pt'),pt);
 }
});
