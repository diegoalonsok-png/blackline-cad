'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
require('../cad-dxf-parser.js');
const source=fs.readFileSync(path.join(root,'cad-block-browser.js'),'utf8');
const q=new Function(source.slice(source.indexOf(' function referenceSheetQuery('),source.indexOf(' // Bloques DWG/DXF subidos'))+';return roomQuery')();
const folder=path.join(root,'assets/arq-room-cad/v1');
const rows=JSON.parse(fs.readFileSync(path.join(folder,'index.json'))).items.filter(x=>x.installationDetail);
test('seven distinct plumbing CAD references, visible and searchable',()=>{
 assert.equal(rows.length,7);assert.equal(new Set(rows.map(x=>x.id)).size,7);
 assert.match(source,/\['Instalaciones sanitarias','Plumbing details'\]/);
 assert.match(source,/kind==='Instalaciones sanitarias'\)return openWeb/);
 for(const term of ['Instalaciones sanitarias','Instalaciones de baños','Bathroom plumbing','Baño desagüe 3'])assert.equal(q(term)?.installationDetails,true);
 assert.equal(q('Baño desagüe 3').installationNumber,3);
 assert.equal(q('crear un baño de 2 x 3'),null);
 for(const row of rows){const d=CAD2DDxfParser.parse(fs.readFileSync(path.join(folder,row.id+'.dxf'),'utf8'));assert.equal(d.unitCode,6);assert.deepEqual(d.warnings,[]);assert.equal(d.entities.length,row.entities);assert.ok(d.entities.some(x=>x.type==='polyline'&&x.layer.startsWith('IS-')));assert.ok(row.scaleEstimated);assert.match(row.preview,/<polyline/);}
 const first=CAD2DDxfParser.parse(fs.readFileSync(path.join(folder,'bath-install-01.dxf'),'utf8'));
 assert.ok(first.entities.some(x=>x.layer==='IS-AGUA-CALIENTE'&&x.color==='#ff0000'));
 assert.ok(first.entities.some(x=>x.layer==='IS-AGUA-FRIA'&&x.color==='#0000ff'));
 const last=CAD2DDxfParser.parse(fs.readFileSync(path.join(folder,'bath-install-07.dxf'),'utf8'));
 assert.ok(last.entities.some(x=>x.layer==='IS-DESAGUE-PISO'&&x.color==='#ff0000'));
 assert.ok(last.entities.some(x=>x.layer==='IS-BOMBEO-AZUL'&&x.color==='#0000ff'));
});
