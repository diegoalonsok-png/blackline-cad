'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const site = require('../architecture/site-intelligence.js');
const points = [{x:0,y:0},{x:10,y:0},{x:10,y:8},{x:0,y:8}];
const entity = pts => ({type:'polyline',closed:true,pts});
for (const [name, p] of [
 ['null coordinate',{x:null,y:0}],
 ['string coordinate',{x:'0',y:0}],
 ['boolean coordinate',{x:false,y:0}],
 ['nonfinite elevation',{x:0,y:0,z:NaN}],
 ['nonfinite bulge',{x:0,y:0,bulge:NaN}]
]) test('CAD parcel rejects '+name,()=>assert.throws(()=>site.parcelFromCad(entity([p,...points.slice(1)]),1000),/Coordenadas CAD inválidas/));
test('CAD parcel preserves valid metre coordinates',()=>assert.equal(site.parcelFromCad(entity(points),1000).area,80));
test('CAD parcel preserves millimetre coordinates and zero elevation/bulge',()=>assert.equal(site.parcelFromCad(entity(points.map(p=>({x:p.x*1000,y:p.y*1000,z:0,bulge:0}))),1).area,80));
