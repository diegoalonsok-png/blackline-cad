'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const start=html.indexOf('function cadPdfWinAnsiCode('),end=html.indexOf('function cadPrintPreflight(',start);
assert.ok(start>=0&&end>start);
const H=new Function(html.slice(start,end)+';return {cadPdfWinAnsiCode,cadPdfEscapeText,cadPdfTextLines,cadPdfHatchPath}')();
test('PDF preserves WinAnsi Spanish and typographic punctuation and escapes PDF strings',()=>{
 assert.equal(H.cadPdfWinAnsiCode('€'),128);assert.equal(H.cadPdfWinAnsiCode('—'),151);assert.equal(H.cadPdfWinAnsiCode('Ω'),null);
 assert.equal(H.cadPdfEscapeText('á (x)'),'\\341 \\(x\\)');assert.equal(H.cadPdfEscapeText('Ω😀'),'??');
 assert.match(html,/textos contienen caracteres no admitidos/);
});
test('multiline PDF text has separate baselines at the text rotation',()=>{
 const f=n=>Number(n.toFixed(4)),a=H.cadPdfTextLines('A\r\nB',10,20,3,0,f,1),b=H.cadPdfTextLines('A\nB',10,20,3,Math.PI/2,f,1);
 assert.equal(a.length,2);assert.match(a[1],/10 23\.6 Tm/);assert.match(b[1],/6\.4 20 Tm/);
});
test('PDF hatch paths include interior loops and use even-odd clipping and fill',()=>{
 const e={pts:[{x:0,y:0},{x:4,y:0},{x:0,y:4}],holes:[[{x:1,y:1},{x:2,y:1},{x:1,y:2}]]};
 const p=H.cadPdfHatchPath(e,p=>p.x+' '+p.y+' m',p=>p.x+' '+p.y+' l');
 assert.equal(p.split(' h').length,3);assert.ok(html.includes("poly+' W* n'"));assert.ok(html.includes("poly+' f*'"));
});
