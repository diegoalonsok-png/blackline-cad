/* Same source geometry used by the ordinary AXO DXF raise path. CAD's
 * 2D annotations stay in source coordinates; this is a separate computed
 * takeoff on the initial raised model, not a substitute for source BIM
 * heights or changes to the model after handoff. */
import {planOf,layersOf,piecesOf} from './plan.mjs?v=16';
import {revised} from './revision.mjs';
import {labelsFromPlan} from './room-use.mjs';
import {workspaceDetailImport} from './workspace-detail-source.mjs';
import {build} from './model.mjs';
import {readHouse,roomQuantityRows} from './ficha.mjs?v=7';
export function raisedHouseQuantities(parsed){
 const p=planOf(workspaceDetailImport(parsed).model),L=layersOf(p);
 if(!L.named&&L.names.length>1)return null; // AXO requires actual wall layer decision here.
 const R=revised(p);if(!R.walls.length)return null;
 const spec={type:'blank',planRaised:true,extra:piecesOf(R,2.7,{roof:true}),roomLabels:labelsFromPlan(p),...(R.levels?{levels:R.levels.map(v=>({n:v.name,z:v.z}))}:{})};
 const model=build(spec),D=readHouse(model,spec);if(!D?.rooms)return null;
 return {rooms:roomQuantityRows(D),levels:D.levels.length,covered:D.covered,useful:D.useful,volume:D.volume,height:D.height,roomCount:D.rooms}
}
