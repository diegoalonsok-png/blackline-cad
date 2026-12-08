#!/usr/bin/env node
/* Genera la tabla alfabética de manual-comandos.html desde assets/cad-command-reference.js.
 * Uso: node scripts/build-command-reference.cjs  (idempotente; reemplaza lo que está entre los marcadores). */
'use strict';
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),file=path.join(root,'manual-comandos.html');
const {commands,shortcuts}=require(path.join(root,'assets/cad-command-reference.js'));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const letter=c=>c.normalize('NFD').replace(/[̀-ͯ]/g,'')[0].toUpperCase();
const letters=[...new Set(commands.map(c=>letter(c.cmd)))];
const keys=k=>k?k.split(' / ').map(x=>`<kbd>${esc(x)}</kbd>`).join(' '):'';
let rows='',last='';
for(const c of commands){
 const L=letter(c.cmd);
 if(L!==last){rows+=`<tr class="az-head" id="letra-${L}"><th colspan="5">${L}</th></tr>\n`;last=L}
 rows+=`<tr data-cat="${esc(c.cat)}"><td class="c"><code>${esc(c.cmd)}</code></td><td>${esc(c.es)}</td><td>${esc(c.en)}</td><td>${keys(c.key)}</td><td>${esc(c.desc)} <span class="cat">${esc(c.cat)}</span></td></tr>\n`;
}
const cats=[...new Set(commands.map(c=>c.cat))].sort((a,b)=>a.localeCompare(b,'es'));
const block=`<!--CMD-REF:START (generado por scripts/build-command-reference.cjs; no editar a mano)-->
<section aria-labelledby="ref-titulo" class="ref">
<h2 id="ref-titulo">Todos los comandos de la A a la Z</h2>
<p>${commands.length} órdenes del editor 2D, de arquitectura y BIM. Escribí el comando o cualquiera de sus abreviaturas en la línea de comandos y presioná Enter. Los nombres en inglés funcionan siempre; las abreviaturas cortas dependen del perfil <strong>Alias ES / EN</strong> elegido en la barra superior.</p>
<nav id="az" aria-label="Ir a la letra">${letters.map(l=>`<a href="#letra-${l}">${l}</a>`).join('')}</nav>
<div class="cats" id="refcats" role="group" aria-label="Filtrar por categoría"><button type="button" data-cat="" class="active">Todas</button>${cats.map(c=>`<button type="button" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
<div class="table-wrap"><table id="reftable"><thead><tr><th scope="col">Comando</th><th scope="col">En castellano y abreviaturas</th><th scope="col">Abreviaturas en inglés</th><th scope="col">Atajo de teclado</th><th scope="col">Qué hace</th></tr></thead>
<tbody>
${rows}</tbody></table></div>
<h2 id="atajos">Atajos de teclado</h2>
<div class="table-wrap"><table class="keys"><thead><tr><th scope="col">Tecla</th><th scope="col">Acción</th></tr></thead><tbody>
${shortcuts.map(([k,a])=>`<tr><td>${keys(k)}</td><td>${esc(a)}</td></tr>`).join('\n')}
</tbody></table></div>
</section>
<!--CMD-REF:END-->`;
let html=fs.readFileSync(file,'utf8');
const re=/<!--CMD-REF:START[\s\S]*?<!--CMD-REF:END-->/;
if(re.test(html))html=html.replace(re,block);
else{
 const anchor='<main>';
 if(!html.includes(anchor))throw Error('No se encontró <main>');
 html=html.replace(anchor,anchor+block);
}
fs.writeFileSync(file,html);
console.log('manual-comandos.html: '+commands.length+' comandos, '+shortcuts.length+' atajos');

// Rebuild the English reference from the same inventory; changed descriptions are flagged for translation review.
const enFile=path.join(root,'cad-command-reference.html');
const {render}=require('./build-command-reference-en.cjs');
fs.writeFileSync(enFile,render(fs.readFileSync(enFile,'utf8'),commands,shortcuts,require(path.join(root,'assets/cad-command-reference-en.json'))));
