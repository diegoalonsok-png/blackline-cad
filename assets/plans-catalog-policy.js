/* Shared editorial policy for Blackline Plans and the ArqAssist palette. */
(function(root){
 'use strict';
 const traceBase='/assets/plans-vectorized/v1/';
 // Reversible quality hold. Keep originals for redrawing; see plans/quality-review-20261210.json.
 const held=new Set(["bath-layout-01","bath-layout-02","bath-layout-03","bath-layout-04","bath-layout-05","bath-layout-06","bath-layout-07","bath-layout-08","bath-layout-09","bath-layout-10","bath-08a","bath-08b","bath-08c","bedroom-layout-13","bedroom-layout-14","trace-20261210-12","commons-6476549","commons-6476555","commons-6476556","commons-6476557","plan-001","plan-024","plan-053","plan-060","det-pilotes-cabezal-esquema","det-union-viga-columna-acero","trace-20261211-06","trace-20261211-08","trace-20261211-09","trace-20261210-01","trace-20261210-02","trace-20261210-03","trace-20261210-04","trace-20261210-05","trace-20261210-06","trace-20261210-07","trace-20261210-08","trace-20261210-09","trace-20261210-10","trace-20261210-11"]);
 const isHeld=id=>held.has(id);
 const tracedCadPlan=x=>{
  if(!x||typeof x.id!=='string'||!/^trace-\d{8}-\d{2}$/.test(x.id)||!['house','apartment','bedroom'].includes(x.cat)||x.kind!=='cad')return false;
  const prefix=traceBase+x.id+'.';
  return typeof x.preview==='string'&&x.preview.startsWith(prefix)&&/^[a-z0-9]+$/i.test(x.preview.slice(prefix.length))&&x.files?.DXF===prefix+'dxf';
 };
 const visibleTraces=rows=>Array.isArray(rows)?rows.filter(row=>tracedCadPlan(row)&&!isHeld(row.id)):[];
 root.BlacklinePlansCatalog=Object.freeze({traceBase,isHeld,tracedCadPlan,visibleTraces});
})(globalThis);
