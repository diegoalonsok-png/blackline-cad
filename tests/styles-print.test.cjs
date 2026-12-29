'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('Styles print copy namespaces SVG resource IDs without modifying source fills and hrefs',async()=>{
 const {printSVG,stylesPrintMarkup}=await import('../styles/print-sheet.mjs');
 const s='<svg><defs><linearGradient id="shade"><stop stop-color="#f6b443"/></linearGradient><linearGradient id="derived" href="#shade"/><mask id="floor"><rect fill="#ffffff"/></mask><clipPath id="clip"><rect width="10"/></clipPath></defs><g clip-path="url(#clip)" mask="url(#floor)"><polygon fill="url(#shade)" points="0,0 2,0 2,2"/><path fill="url(\'#derived\')" stroke="#17181c"/><use xlink:href="#clip"/></g></svg>';
 const p=printSVG(s),prefix='styles-print-';
 assert.equal(p.split(prefix).join(''),s);
 assert.match(p,/id="styles-print-shade"/);assert.match(p,/fill="url\(#styles-print-shade\)"/);assert.match(p,/href="#styles-print-shade"/);assert.match(p,/mask="url\(#styles-print-floor\)"/);assert.match(p,/xlink:href="#styles-print-clip"/);assert.match(p,/url\('#styles-print-derived'\)/);
 const m=stylesPrintMarkup({svg:s,W:594,H:420});assert.ok(m.startsWith(p));assert.match(m,/@page\{size:594mm 420mm;margin:0\}/);assert.match(m,/print-color-adjust:exact/);assert.throws(()=>stylesPrintMarkup({svg:s,W:0,H:420}));
});
