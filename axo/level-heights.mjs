/* Heights are floor-to-floor, measured from the previous existing datum.
 * No new levels, and no changes to planar coordinates, are inferred here. */
const round=v=>+v.toFixed(4);
export function floorHeightRows(levels){
 if(!Array.isArray(levels))return [];
 return levels.map((level,i)=>({i,n:level.n,z:level.z,previous:i?levels[i-1].n:null,height:i?round(level.z-levels[i-1].z):null}));
}
export function elevationFromHeight(levels,index,height){
 if(!Array.isArray(levels)||!Number.isInteger(index)||index<=0||index>=levels.length||!Number.isFinite(height)||height<=0||!Number.isFinite(levels[index-1].z))return null;
 return round(levels[index-1].z+height);
}
