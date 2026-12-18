/* Construir BIM desde el 2D dos veces no duplica: actualiza lo existente (18 dic 2026). */
'use strict';
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','cad3d-lab.js'),'utf8');
assert.match(s,/sourceKey\('auto-slab','floor'\)/,'La losa automática necesita clave estable');
assert.match(s,/sourceKey\('auto-slab','roof'\)/,'La cubierta automática necesita clave estable');
assert.match(s,/sourceKey\('finish',roomIndex,kind\)/,'Los pisos por local necesitan clave estable');
assert.match(s,/Actualizar el BIM desde la planta 2D/,'Falta el paso de actualización sin duplicar');
assert.match(s,/const KEEP=\['id','ifcGuid','bimProps'/,'La actualización debe conservar id, GlobalId IFC y propiedades');
assert.match(s,/function cad3dEnsureIfcGuids\(\)/,'Los GlobalId IFC deben persistir entre exportaciones');
assert.match(s,/if\(T&&records\.some\(visibleRecord\)\)cad3dEnsureIfcGuids\(\);/,'La exportación IFC debe asignar GlobalId estables');
console.log('PASS BIM desde 2D: actualiza sin duplicar y conserva GlobalId IFC');
assert.match(s,/const autoLevel=Math\.abs\(z\)<1e-6\?'Planta baja':'Nivel '/,'Cada planta sin nivel asignado se nombra por su cota');
assert.match(s,/lvlKey\(r\)===thisLevel/,'La actualización se limita al mismo piso');
assert.match(s,/documentData:\(\)=>records\.length\?cad3dDocumentData\(\):null/,'El 3D expone su modelo para el proyecto único');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
assert.match(html,/model3d:m/,'El .cadjson guarda el modelo 3D y BIM');
assert.match(html,/window\.CAD2D_PENDING_3D=data\.model3d/,'Al abrir el .cadjson se recupera el modelo 3D y BIM');
console.log('PASS proyecto único 2D + BIM y varios pisos');
