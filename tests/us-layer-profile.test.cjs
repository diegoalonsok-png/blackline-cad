'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Q=require('../cad-capas.js');
test('US layer template exact names, widths, patterns and nonplot without overwriting existing layers',()=>{
 const existing=[{id:'0',name:'0',width:.25},{id:'custom',name:'a-wall-extr',width:.20,linetype:'DASHED'},{id:'us-a-door',name:'custom',width:.20}];
 const before=JSON.stringify(existing),out=Q.withPreset(existing),d=new Map(Q.list.map(x=>[x.name,x]));
 assert.equal(d.size,29);assert.equal(out.length,31);assert.equal(JSON.stringify(existing),before);
 assert.equal(out[1],existing[1]);assert.equal(out.filter(x=>x.name.toUpperCase()==='A-WALL-EXTR').length,1);
 assert.equal(d.get('G-ANNO-VPRT').plot,false);assert.equal(d.get('G-ANNO-VPRT').width,0);
 assert.equal(d.get('A-WALL-PATT').width,.09);assert.equal(d.get('C-PROP-LINE').linetype,'PHANTOM2');assert.equal(d.get('A-GRID').linetype,'CENTER2');assert.equal(d.get('A-WALL-HEAD').linetype,'HIDDEN2');
 assert.equal(new Set(out.map(l=>l.id)).size,out.length);assert.deepEqual(Q.conflicts(existing),['a-wall-extr']);
 assert.equal(Q.suggest('WALLS'),'');assert.equal(Q.suggest('DOORS'),'A-DOOR');
 assert.deepEqual(Q.withPreset(out),out);
});
test('DXF profile keeps geometry and imported BLOCKS, adds proper handles and only maps selected model layer',()=>{
 const p=['0','SECTION','2','HEADER','9','$HANDSEED','5','10','0','ENDSEC','0','SECTION','2','TABLES','0','TABLE','2','LTYPE','5','A','70','1','0','LTYPE','5','B','2','CONTINUOUS','0','ENDTAB','0','TABLE','2','LAYER','5','C','70','1','0','LAYER','5','D','2','C-PROP-LINE','6','CONTINUOUS','0','ENDTAB','0','ENDSEC','0','SECTION','2','BLOCKS','0','LINE','8','DOORS','10','7','20','8','0','ENDSEC','0','SECTION','2','ENTITIES','0','LINE','5','E','100','AcDbEntity','8','DOORS','420','321','370','25','100','AcDbLine','10','1','20','2','11','3','21','4','0','LINE','5','F','100','AcDbEntity','8','Custom','420','42','370','13','100','AcDbLine','10','9','20','8','11','7','21','6','0','ENDSEC','0','EOF'].join('\r\n')+'\r\n';
 const l=Q.withPreset([{id:'d',name:'DOORS'},{id:'0',name:'0'},{id:'c',name:'Custom'}]),o=Q.profileDXF(p,l,{DOORS:'A-DOOR','0':'A-GLAZ'});
 const section=(s,k)=>s.split('\r\n0\r\nSECTION\r\n2\r\n'+k+'\r\n')[1]?.split('\r\n0\r\nENDSEC')[0];
 assert.equal(section(p,'BLOCKS'),section(o.text,'BLOCKS'));assert.equal(o.byLayer,1);assert.equal(o.mapped,1);
 assert.match(o.text,/\r\n8\r\nA-DOOR\r\n6\r\nBYLAYER\r\n62\r\n256\r\n370\r\n-1\r\n100\r\nAcDbLine\r\n10\r\n1\r\n20\r\n2\r\n11\r\n3\r\n21\r\n4/);
 assert.match(o.text,/\r\n8\r\nCustom\r\n420\r\n42\r\n370\r\n13\r\n100\r\nAcDbLine\r\n10\r\n9\r\n20\r\n8\r\n11\r\n7\r\n21\r\n6/);
 assert.match(o.text,/\r\n2\r\nC-PROP-LINE\r\n6\r\nPHANTOM2/);
 assert.match(o.text,/\r\nLTYPE\r\n5\r\n11\r\n330\r\nA/);
 assert.match(o.text,/\r\n\$HANDSEED\r\n5\r\n15\r\n/);
 assert.equal(Q.profileDXF(p,l,{},false).mapped,0);assert.equal(Q.profileDXF(p,l,{},false).byLayer,0);
});
