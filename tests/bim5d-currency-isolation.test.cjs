'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim-5d.js');
const row={level:'PB',class:'Wall',material:'Brick',basis:'gross-layer-volume',unit:'m3',part:'layer',quantity:2.5,unmeasured:0};
test('switching estimate currency never relabels another currency unit rate',()=>{
 const book=B.rateBook(),k=B.key(row);book.forCurrency('ARS')[k]='20000';
 assert.equal(B.estimate([row],book.forCurrency('ARS')).subtotal,50000);
 const usd=B.estimate([row],book.forCurrency('USD'));assert.equal(usd.lines[0].subtotal,null);assert.equal(usd.lines[0].status,'unpriced');
 book.forCurrency('USD')[k]='40';assert.equal(B.estimate([row],book.forCurrency('USD')).subtotal,100);
 assert.equal(B.estimate([row],book.forCurrency('ARS')).subtotal,50000);
});
test('separate estimate sessions and explicit zero remain independent',()=>{
 const a=B.rateBook(),b=B.rateBook(),k=B.key(row);a.forCurrency('EUR')[k]='0';
 assert.equal(B.estimate([row],a.forCurrency('EUR')).lines[0].subtotal,0);
 assert.equal(B.estimate([row],b.forCurrency('EUR')).lines[0].subtotal,null);
});
