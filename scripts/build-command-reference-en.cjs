'use strict';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function render(html,commands,shortcuts,dict){
 const keyNames={'Espacio':'Space','Supr':'Delete','Rueda del mouse':'Mouse wheel','Botón central o Espacio + arrastre':'Middle button or Space + drag','Shift + clic derecho':'Shift + right click'};
 const keys=k=>k?k.split(' / ').map(x=>'<kbd>'+esc(keyNames[x]||x)+'</kbd>').join(' '):'';
 const cat=c=>dict.categories[c]||c;
 const letters=[...new Set(commands.map(c=>c.cmd[0].toUpperCase()))];let last='',rows='';
 for(const c of commands){const l=c.cmd[0].toUpperCase();if(last!==l){rows+='<tr class="az-head" id="letra-'+l+'"><th colspan="5">'+l+'</th></tr>\n';last=l}
 const entry=dict.descriptions[c.cmd],ok=entry&&entry.source===c.desc;const description=ok?esc(entry.en):'<span lang="es">'+esc(c.desc)+'</span> <small>(English review pending)</small>';
 rows+='<tr data-cat="'+esc(cat(c.cat))+'"><td class="c"><code>'+esc(c.cmd)+'</code></td><td>'+esc(c.es)+'</td><td>'+esc(c.en)+'</td><td>'+keys(c.key)+'</td><td>'+description+' <span class="cat">'+esc(cat(c.cat))+'</span></td></tr>\n';
 }
 const categories=[...new Set(commands.map(c=>cat(c.cat)))].sort();
 const block='<!--EN-REF:START--><section aria-labelledby="ref-titulo" class="ref"><h2 id="ref-titulo">Commands A–Z</h2><p>'+commands.length+' recognized 2D, architectural and BIM commands. Descriptions follow the source inventory; short aliases depend on your language profile.</p><nav id="az" aria-label="Jump to letter">'+letters.map(l=>'<a href="#letra-'+l+'">'+l+'</a>').join('')+'</nav><div class="cats" id="refcats" role="group" aria-label="Filter by category"><button type="button" data-cat="" class="active">All</button>'+categories.map(c=>'<button type="button" data-cat="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div><div class="table-wrap"><table id="reftable"><thead><tr><th scope="col">Command</th><th scope="col">Spanish names and aliases</th><th scope="col">English aliases</th><th scope="col">Keyboard shortcut</th><th scope="col">Description</th></tr></thead><tbody>\n'+rows+'</tbody></table></div><h2 id="atajos">Keyboard shortcuts</h2><div class="table-wrap"><table class="keys"><thead><tr><th scope="col">Key</th><th scope="col">Action</th></tr></thead><tbody>'+shortcuts.map(([k,v])=>{const t=dict.shortcuts[k];return '<tr><td>'+keys(k)+'</td><td>'+(t&&t.source===v?esc(t.en):'<span lang="es">'+esc(v)+'</span> (English review pending)')+'</td></tr>'}).join('\n')+'</tbody></table></div></section><!--EN-REF:END-->';
 if(!/<!--EN-REF:START-->[\s\S]*?<!--EN-REF:END-->/.test(html))throw Error('English reference markers missing');
 return html.replace(/<!--EN-REF:START-->[\s\S]*?<!--EN-REF:END-->/,()=>block);
}
module.exports={render};
if(require.main===module){const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),file=path.join(root,'cad-command-reference.html'),{commands,shortcuts}=require(path.join(root,'assets/cad-command-reference.js')),dict=require(path.join(root,'assets/cad-command-reference-en.json'));fs.writeFileSync(file,render(fs.readFileSync(file,'utf8'),commands,shortcuts,dict));console.log('English command reference: '+commands.length+' commands');}
