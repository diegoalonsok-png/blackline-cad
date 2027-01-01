/* Reglas de la cocina sobre las piezas ya leídas de una planta. Sólo tocan lecturas dudosas (sure:false).
   1. Una «cama» con una pileta adentro es una isla.
   2. Un «lavarropas» en línea con la heladera, sin otro anafe cerca, es la mesada con anafe. */
export function kitchenRules(T){if(!Array.isArray(T))return T;const inside=(b,t)=>Math.abs(t.x-b.x)<b.w/2+.05&&Math.abs(t.y-b.y)<b.d/2+.05,far=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),maybe=t=>t.sure===false;
 return T.map(t=>{if(maybe(t)&&t.k==='bed'&&T.some(q=>q!==t&&q.k==='kitchen'&&q.sub==='sink'&&inside(t,q)))return {...t,k:'island',fam:undefined,rule:'isla'};
  if(maybe(t)&&t.k==='washer'&&!T.some(q=>(q.k==='hob'||q.k==='oven'||q.sub==='hob')&&far(q,t)<5)&&T.some(q=>q.k==='fridge'&&far(q,t)<2.4&&(Math.abs(q.x-t.x)<.3||Math.abs(q.y-t.y)<.3)))return {...t,k:'kitchen',sub:'hob',fam:undefined,rule:'cocina'};return t})}
