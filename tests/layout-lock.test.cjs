/* Candado de diseño de CAD2D3D (pedido del dueño, 11 dic 2026): una sola columna de paletas, a la derecha.
 * Esta prueba falla si alguien quita o desactiva el candado. Cambiarlo solo con pedido explícito del dueño. */
'use strict';
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
const ws=fs.readFileSync(path.join(root,'workspace-upgrade.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.match(ws,/const LAYOUT_LOCK=true;/,'El candado de diseño (LAYOUT_LOCK=true) fue quitado de workspace-upgrade.js');
assert.match(ws,/if\(LAYOUT_LOCK\)\{prefs\.left=false;prefs\.right=true\}/,'applyPrefs ya no fuerza la paleta única a la derecha');
assert.match(ws,/data-palette-act="left"\],\[data-palette-act="right"\],\[data-palette-act="float"\]/,'Los botones para mover paletas volvieron a mostrarse');
assert.match(html,/<script src="workspace-upgrade\.js\?v=[^"]+"><\/script>/,'index.html ya no carga workspace-upgrade.js');
console.log('PASS candado de diseño: una sola paleta a la derecha');
