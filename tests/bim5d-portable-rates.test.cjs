'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim-5d.js');
const row={level:'PB',class:'Wall',material:'Brick',basis:'gross-layer-volume',unit:'m3',part:'layer',quantity:2.5,unmeasured:0};
test('portable rates restore zeros and independent currency amounts',()=>{
 const a=B.rateBook(),b=B.rateBook(),k=B.key(row);a.forCurrency('ARS')[k]='20000';a.forCurrency('USD')[k]='40';a.forCurrency('EUR')[k]='0';a.forCurrency('BRL')[k]='';
 assert.equal(B.importRates(JSON.parse(JSON.stringify(B.exportRates(a))),b),3);
 assert.equal(B.estimate([row],b.forCurrency('ARS')).subtotal,50000);
 assert.equal(B.estimate([row],b.forCurrency('USD')).subtotal,100);
 assert.equal(B.estimate([row],b.forCurrency('EUR')).lines[0].subtotal,0);
 assert.equal(B.estimate([row],b.forCurrency('BRL')).lines[0].subtotal,null);
});
test('malformed files reject atomically without changing existing rates',()=>{
 const a=B.rateBook(),k=B.key(row);a.forCurrency('ARS')[k]=10;
 for(const invalid of [{USD:{[k]:-1}},{USD:{bad:1}},{XXX:{[k]:1}},{USD:{[k]:'12'}}]){
 assert.throws(()=>B.importRates({schema:'blackline-bim5d-rates-v1',rates:{ARS:{[k]:20},...invalid}},a));
 assert.equal(a.forCurrency('ARS')[k],10);
 }
});
