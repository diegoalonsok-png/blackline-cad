/* UI of native project type definitions, intentionally separate from instance
 * fields. Type-wide action text identifies the number of affected instances. */
import {PIECES} from './pieces.mjs';
import {familyFields,familyChange} from './familias.mjs';
import {createFamilyType,assignFamilyType,renameFamilyType,editFamilyType,compatibleTypes,typeKeys,typeMembers,supportsType} from './family-types.mjs';
export function familyTypePanel({A,ids,el,field,btn,head,apply}){
 const {t}=A,E=A.spec.extra||[],items=ids.map(i=>E[i-1]),e=items[0];
 if(!e||!supportsType(e.o)||items.some(q=>q?.o!==e.o))return [];
 const T=compatibleTypes(A.spec,e),allSame=items.every(q=>q.typeId===e.typeId),current=allSame&&T.find(q=>q.id===e.typeId),single=ids.length===1;
 const nodes=[head('Project types','Tipos del proyecto'),el('p',{className:'fact',text:t('A type shares its native dimensions and family variant. Instance position, orientation, level and material stay independent.','Un tipo comparte medidas y variante de familia nativa. Posición, orientación, nivel y material de cada instancia son independientes.')})];
 const choose=el('select',{'aria-label':t('Assigned type','Tipo asignado'),on:{change:v=>{if(v.target.value!=='__mixed')apply(assignFamilyType(A.spec,ids,v.target.value||null))}}},...(allSame?[]:[el('option',{value:'__mixed',selected:true,text:t('Mixed types','Tipos mixtos')})]),el('option',{value:'',selected:allSame&&!current,text:t('Independent instance','Instancia independiente')}),...T.map(q=>el('option',{value:q.id,selected:current?.id===q.id,text:q.name})));
 nodes.push(el('label',{className:'pick'},el('span',{text:t('Assigned type','Tipo asignado')}),choose));
 if(!single)return nodes;
 const n=el('input',{type:'text',maxLength:60,value:current?.name||'',placeholder:t('e.g. Window W01','Ej. Ventana V01'),'aria-label':t('Type name','Nombre del tipo')});
 nodes.push(el('label',{className:'pick'},el('span',{text:t('Type name','Nombre del tipo')}),n));
 if(!current){nodes.push(btn('Create type and link','Crear tipo y vincular',()=>apply(createFamilyType(A.spec,ids[0],n.value)),{className:'wide'}));return nodes}
 const count=typeMembers(A.spec,current.id).length,update=p=>apply(editFamilyType(A.spec,current.id,p));
 const duplicate=()=>{let name=n.value.trim();if(!name||name.toLowerCase()===current.name.toLowerCase()){const base=current.name.slice(0,46)+t(' copy',' copia');name=base;let i=2;while(T.some(q=>q.name.toLowerCase()===name.toLowerCase()))name=base+' '+i++}apply(createFamilyType(A.spec,ids[0],name))};
 nodes.push(el('div',{className:'grid2'},btn('Rename type','Renombrar tipo',()=>apply(renameFamilyType(A.spec,current.id,n.value))),btn('Duplicate for this instance','Duplicar para esta',duplicate)),btn('Unlink this instance','Desvincular esta instancia',()=>apply(assignFamilyType(A.spec,ids,null)),{className:'wide'}));
 nodes.push(el('p',{className:'fact',text:t('Editing the type below updates ','Editar el tipo de abajo actualiza ')+count+t(count===1?' linked instance.':' linked instances.',count===1?' instancia vinculada.':' instancias vinculadas.')}));
 const detail=el('details',{open:true},el('summary',{text:t('Edit type definition','Editar definición del tipo')}));
 const F=familyFields(e);
 for(const f of F.filter(q=>q.key!=='type'))detail.append(field({...f,en:f.en+' (type)',es:f.es+' (tipo)'},f.value,v=>{const p=familyChange(e,f.key,v)?.p;if(p){const delta={st:p.st};if(p.frame!==undefined)delta.frame=p.frame;update(delta)}}));
 for(const q of PIECES[e.o].params.filter(q=>typeKeys(e.o).includes(q.key)&&!(q.key==='frame'&&!F.some(f=>f.key==='pat'))))detail.append(field({...q,en:q.en+' (type)',es:q.es+' (tipo)',plain:true},e.p[q.key]??q.def,v=>update({[q.key]:v})));
 nodes.push(detail,el('p',{className:'fact',text:t('Unlink an instance to change its type dimensions locally or switch to another native family.','Desvinculá una instancia para modificar localmente sus medidas de tipo o cambiar a otra familia nativa.')}));
 return nodes;
}
