/* Interfaces intercambiables (menú "Interfaz", 18 dic 2026).
 * La interfaz por defecto no se toca: toda regla de cad-skins.css exige .app[data-bl-skin],
 * que solo pone el menú. El candado de una sola paleta a la derecha sigue intacto. */
'use strict';
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
const css=fs.readFileSync(path.join(root,'cad-skins.css'),'utf8');
const js=fs.readFileSync(path.join(root,'cad-skins.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.match(html,/<link rel="stylesheet" href="cad-skins\.css\?v=[^"]+">/,'index.html no carga cad-skins.css');
assert.match(html,/<script src="cad-skins\.js\?v=[^"]+"><\/script>/,'index.html no carga cad-skins.js');
const body=css.replace(/\/\*[\s\S]*?\*\//g,'');
const rules=body.split('}').map(s=>s.trim()).filter(Boolean).map(s=>s.split('{')[0].trim()).filter(s=>s&&!s.startsWith('@'));
assert.ok(rules.length>50,'cad-skins.css sin reglas');
const split=sel=>{const out=[];let d=0,cur='';for(const ch of sel){if(ch==='(')d++;if(ch===')')d--;if(ch===','&&d===0){out.push(cur);cur='';}else cur+=ch;}out.push(cur);return out};
for(const sel of rules)for(const part of split(sel))
 assert.match(part,/\.app\[data-bl-skin="(pro|minimal|neon|pop|capsulas|axon|blueprint|drafting|concrete|bauhaus|terminal|contrast)"\]:not\(\.bl-light\)/,'Regla sin alcance de interfaz (afectaría la interfaz por defecto): '+part.slice(0,120));
assert.match(js,/\['','Classic','Clásica'/,'La interfaz Clásica debe seguir siendo la primera y la de por defecto');
assert.match(js,/delete app\.dataset\.blSkin/,'Elegir Clásica debe quitar el atributo de interfaz');
assert.doesNotMatch(css+js,/autocad|autodesk/i,'Sin marcas de terceros');
assert.doesNotMatch(css,/position\s*:\s*(fixed|absolute)/,'Las interfaces no mueven paletas de lugar');
console.log('PASS interfaces intercambiables: la Clásica queda por defecto y sin cambios');
