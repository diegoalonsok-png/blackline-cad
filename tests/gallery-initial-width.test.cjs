'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','blackline-modern.js'),'utf8');
const start=s.indexOf('function initialGalleryWidth('),end=s.indexOf('\ntry{if(workspace){const width=initialGalleryWidth',start);assert.ok(start>=0&&end>start);const width=new Function(s.slice(start,end)+';return initialGalleryWidth')();
test('fresh desktop gallery uses the existing 396px design default',()=>{assert.equal(width(1440,null),396);assert.equal(width(1024,null),280);});
test('manual gallery widths remain untouched',()=>{for(const v of ['160','280','396','440'])assert.equal(width(1440,v),null);assert.equal(width(1440,'invalid'),396);});
