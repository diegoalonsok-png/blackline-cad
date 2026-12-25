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

/* ---- mosaicos vectoriales (esquema OpenMapTiles, zoom 14) ---- */
export function readTile(buf,want){// lector mínimo del formato vectorial: capas pedidas, con sus propiedades y geometría
 const d=new Uint8Array(buf),dv=new DataView(d.buffer,d.byteOffset,d.byteLength),td=new TextDecoder(),out={};
 const reader=(a,b)=>{let p=a;const v=()=>{let r=0,m=1,x;do{x=d[p++];r+=(x&127)*m;m*=128}while(x>127&&p<b);return r};return{get end(){return p>=b},v,tag(){const t=v();return[t>>>3,t&7]},span(){const n=v(),q=p;p+=n;return[q,Math.min(b,p)]},skip(w){if(w===0)v();else if(w===1)p+=8;else if(w===2)p+=v();else if(w===5)p+=4;else throw Error("tile")},at:()=>p,move:n=>{p+=n}}};
 const value=(a,b)=>{const r=reader(a,b);while(!r.end){const[f,w]=r.tag();if(f===1){const[x,y]=r.span();return td.decode(d.subarray(x,y))}if(f===2)return dv.getFloat32(r.at(),true);if(f===3)return dv.getFloat64(r.at(),true);if(f===4||f===5)return r.v();if(f===6){const n=r.v();return n%2?-(n+1)/2:n/2}if(f===7)return!!r.v();r.skip(w)}return null};
 const root=reader(0,d.length);
 while(!root.end){const[f,w]=root.tag();if(f!==3||w!==2){root.skip(w);continue}
  const[a,b]=root.span(),r=reader(a,b);let name="",ext=4096;const feats=[],keys=[],vals=[];
  while(!r.end){const[g,u]=r.tag();if(g===1){const[x,y]=r.span();name=td.decode(d.subarray(x,y));if(want&&!want.includes(name))break}else if(g===2)feats.push(r.span());else if(g===3){const[x,y]=r.span();keys.push(td.decode(d.subarray(x,y)))}else if(g===4)vals.push(r.span());else if(g===5)ext=r.v();else r.skip(u)}
  if(want&&!want.includes(name))continue;const seen=new Map(),val=i=>{if(!seen.has(i))seen.set(i,value(...vals[i]));return seen.get(i)};
  out[name]=feats.map(([x,y])=>{const q=reader(x,y),props={},paths=[];let type=0;while(!q.end){const[g,u]=q.tag();if(g===2){const[m,n]=q.span(),t=reader(m,n);while(!t.end){const k=t.v(),v=t.v();if(vals[v])props[keys[k]]=val(v)}}else if(g===3)type=q.v();else if(g===4){const[m,n]=q.span(),t=reader(m,n);let X=0,Y=0,cur=null;const z=()=>{const k=t.v();return k%2?-(k+1)/2:k/2};while(!t.end){const c=t.v(),op=c&7;let k=c>>>3;if(op===7){cur?.push(cur[0]);continue}while(k-->0){X+=z();Y+=z();if(op===1)paths.push(cur=[]);cur?.push([X/ext,Y/ext])}}}else q.skip(u)}return{type,props,paths}});
 }
 return out;
}
const Z=14,N=2**Z,tileOf=(lat,lon)=>{const s=Math.sin(lat*Math.PI/180);return[(lon+180)/360*N,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*N]},llOf=(x,y)=>[+(x/N*360-180).toFixed(6),+(Math.atan(Math.sinh(Math.PI*(1-2*y/N)))*180/Math.PI).toFixed(6)];
export function tilesFor(lat,lon,r){const k=r*1.45,a=k/110574,b=k/(111320*Math.cos(lat*Math.PI/180)),[x0,y0]=tileOf(lat+a,lon-b),[x1,y1]=tileOf(lat-a,lon+b),l=[];for(let x=Math.floor(x0);x<=Math.floor(x1);x++)for(let y=Math.floor(y0);y<=Math.floor(y1);y++)l.push([x,y]);return{z:Z,list:l,box:[x0,y0,x1,y1]}}
const KIND={minor:"residential",busway:"service",track:"track",service:"service",path:"path"};
export function fromTiles(tiles,box){// tiles: [[x,y,buffer]]
 const o={buildings:[],roads:[],areas:[],trees:[],streams:[]},names=[];
 for(const[tx,ty,buf]of tiles){const L=readTile(buf,["building","transportation","transportation_name","landcover","landuse","park","water","waterway"]),near=p=>p.some(q=>{const x=tx+q[0],y=ty+q[1];return x>=box[0]&&x<=box[2]&&y>=box[1]&&y<=box[3]}),geo=p=>p.map(q=>llOf(tx+q[0],ty+q[1])),touch=p=>{let a=9,b=9,c=-9,d=-9;for(const q of p){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])}return tx+a<=box[2]&&tx+c>=box[0]&&ty+b<=box[3]&&ty+d>=box[1]},area=p=>{let s=0;for(let i=1;i<p.length;i++)s+=p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1];return s};
  for(const f of L.building||[]){const h=f.props.render_height??5,b=f.props.render_min_height||0;if(f.props.hide_3d)continue;for(const p of f.paths)if(p.length>3&&area(p)>0&&near(p)&&o.buildings.length<3000){const g=geo(p);if(String(g[0])===String(g[g.length-1]))g.pop();if(g.length>2)o.buildings.push({h:h<=5?6.5:+h.toFixed(1),k:h<=5?0:1,...(b>1?{b}:{}),p:g})}}
  for(const f of L.transportation||[]){let c=f.props.class;if(/rail|transit|ferry|aerial|pier|construction|raceway/.test(c)||f.props.brunnel==="tunnel")continue;c=c==="path"?(/footway|steps|cycleway|pedestrian/.test(f.props.subclass||"")?f.props.subclass:"path"):KIND[c]||c;for(const p of f.paths)if(p.length>1&&near(p)&&f.type===2)o.roads.push({c,w:WIDTH[c]||6,p:geo(p)})}
  for(const f of L.transportation_name||[])if(f.props.name)for(const p of f.paths)if(p.length>1&&near(p))names.push({n:String(f.props.name).slice(0,80),p:geo(p)});
  const zone=(l,pick)=>{for(const f of L[l]||[]){const c=pick(f.props);if(c&&f.type===3)for(const p of f.paths)if(p.length>3&&area(p)>0&&touch(p))o.areas.push({c,p:geo(p)})}};
  zone("landcover",p=>({grass:"green",wood:"wood",farmland:"field",sand:"sand",wetland:"green"})[p.class]);zone("landuse",p=>({cemetery:"green",pitch:"green",playground:"green",parking:"paved"})[p.class]);zone("park",()=>"green");zone("water",()=>"water");
  for(const f of L.waterway||[])if(f.props.brunnel!=="tunnel")for(const p of f.paths)if(near(p))o.streams.push({w:f.props.class==="river"?14:f.props.class==="canal"?8:2.5,p:geo(p)});
 }
 // El nombre viene en su propia capa: se dibuja como trazo sin ancho.
 o.roads.push(...names.map(q=>({c:"name",w:7,...q})));return o;
}
