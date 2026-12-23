// Entorno de un terreno: convierte los datos abiertos de OpenStreetMap en una lista corta de edificios, calles y verde.
const n=(v,d)=>{const x=parseFloat(String(v??'').replace(',','.'));return Number.isFinite(x)?x:d};
const WIDTH={motorway:14,trunk:12,primary:11,secondary:9.5,tertiary:8,unclassified:6.5,residential:6.5,living_street:5.5,service:4,pedestrian:5,track:3,footway:1.8,path:1.4,cycleway:2,steps:1.8,motorway_link:7,trunk_link:7,primary_link:6.5,secondary_link:6,tertiary_link:6};
export const RADII=[100,200,400];
export function height(t){// metros sobre el suelo y si es un dato medido o una estimación por pisos
 const h=n(String(t.height||t['building:height']||'').replace(/\s*m$/,''),0);if(h>1&&h<900)return[+h.toFixed(1),1];
 const l=n(t['building:levels'],0);if(l>=1&&l<250)return[+(l*3+n(t['roof:levels'],0)*2+.6).toFixed(1),1];
 return[/^(?:garage|garages|shed|hut|carport|roof|kiosk|cabin)$/.test(t.building)?2.8:/^(?:house|detached|bungalow|terrace|semidetached_house)$/.test(t.building)?5.5:/^(?:church|cathedral|industrial|warehouse|hangar)$/.test(t.building)?9:6.5,0];
}
export function area(t){
 if(t.natural==='water'||t.waterway==='riverbank'||t.landuse==='reservoir'||t.leisure==='swimming_pool')return'water';
 if(/^(?:park|garden|golf_course|nature_reserve|playground|pitch)$/.test(t.leisure||'')||/^(?:grass|meadow|recreation_ground|village_green|cemetery|orchard|vineyard)$/.test(t.landuse||'')||/^(?:grassland|scrub|heath)$/.test(t.natural||''))return'green';
 if(t.natural==='wood'||t.landuse==='forest')return'wood';if(t.landuse==='farmland')return'field';if(t.amenity==='parking')return'paved';if(t.natural==='sand'||t.natural==='beach')return'sand';return'';
}
export const query=(lat,lon,r)=>{const a=`(around:${Math.round(r*1.45)},${lat},${lon})`;return`[out:json][timeout:22];(way[building]${a};relation[building]${a};way[highway][highway!~"^(proposed|construction|corridor)$"][area!=yes]${a};way[natural~"^(water|wood|grassland|scrub|heath|sand|beach)$"]${a};way[landuse~"^(grass|meadow|forest|farmland|recreation_ground|village_green|cemetery|orchard|vineyard|reservoir)$"]${a};way[leisure~"^(park|garden|golf_course|playground|pitch|swimming_pool)$"]${a};way[amenity=parking]${a};way[waterway~"^(river|stream|canal)$"]${a};node[natural=tree]${a};);out geom 6000;`};
const ring=g=>(g||[]).filter(Boolean).map(p=>[+p.lon.toFixed(6),+p.lat.toFixed(6)]);
export function compact(j){
 const out={buildings:[],roads:[],areas:[],trees:[],streams:[]};
 for(const e of j?.elements||[]){const t=e.tags||{};
  if(e.type==='node'){if(out.trees.length<1200)out.trees.push([+e.lon.toFixed(6),+e.lat.toFixed(6)]);continue}
  if(t.building&&t.building!=='no'){const [h,k]=height(t),base=Math.max(0,Math.min(h-1,n(t.min_height,0)));
   for(const g of e.type==='relation'?(e.members||[]).filter(m=>m.role!=='inner'&&m.geometry).map(m=>m.geometry):[e.geometry]){const p=ring(g);if(p.length>3&&String(p[0])===String(p[p.length-1])&&out.buildings.length<2500)out.buildings.push({h,k,...(base?{b:base}:{}),p:p.slice(0,-1)})}
   continue}
  const p=ring(e.geometry);if(p.length<2)continue;
  if(t.highway){const lanes=n(t.lanes,0),w=n(t.width,0);out.roads.push({c:t.highway,w:+(w>1&&w<60?w:Math.max(WIDTH[t.highway]||4,lanes>2?lanes*3.1:0)).toFixed(1),...(t.name?{n:String(t.name).slice(0,80)}:{}),p});continue}
  if(t.waterway&&t.waterway!=='riverbank'){out.streams.push({w:t.waterway==='river'?14:t.waterway==='canal'?8:2.5,p});continue}
  const c=area(t);if(c&&p.length>3&&String(p[0])===String(p[p.length-1]))out.areas.push({c,p});
 }
 return out;
}
