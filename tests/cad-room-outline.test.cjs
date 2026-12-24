const test=require('node:test'),assert=require('node:assert/strict'),{outline}=require('../cad-room-outline.js');
/* un local dibujado con sus muros; la mancha se calcula como en houseAnalysis: 1 cm por celda y muros de una celda */
function room(poly,door=true){const cell=.01,segs=poly.map((a,i)=>[...a,...poly[(i+1)%poly.length]]),X=poly.map(p=>p[0]),Y=poly.map(p=>p[1]),m=.3,x0=Math.min(...X)-m,y0=Math.min(...Y)-m;
 const inside=(x,y)=>{let c=false;for(const [a,b,u,v] of segs)if(b>y!==v>y&&x<(u-a)*(y-b)/(v-b)+a)c=!c;return c},near=(x,y)=>segs.some(([a,b,u,v])=>{const l=Math.hypot(u-a,v-b),t=Math.max(0,Math.min(1,((x-a)*(u-a)+(y-b)*(v-b))/l/l));return Math.hypot(x-a-t*(u-a),y-b-t*(v-b))<cell*.6});
 const at=(x,y)=>{const i=Math.floor((x-x0)/cell),j=Math.floor((y-y0)/cell),px=x0+(i+.5)*cell,py=y0+(j+.5)*cell;return near(px,py)?-1:inside(px,py)?1:-2};
 let b={x0:1e9,y0:1e9,x1:-1e9,y1:-1e9};for(let i=0;i<1200;i++)for(let j=0;j<1200;j++){const x=x0+(i+.5)*cell,y=y0+(j+.5)*cell;if(at(x,y)===1)b={x0:Math.min(b.x0,x-cell/2),y0:Math.min(b.y0,y-cell/2),x1:Math.max(b.x1,x+cell/2),y1:Math.max(b.y1,y+cell/2)}}
 const r={label:1,box:b,openings:door?['P1']:[]};return {rooms:[r],byLabel:{1:r},at,cell,segs}}
const has=(pts,q)=>pts.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<.002);
for(const [name,poly,p] of [['rectangle',[[0.123,0.456],[4.323,0.456],[4.323,3.656],[0.123,3.656]],[1,1]],['L shape',[[0,0],[5,0],[5,2],[2,2],[2,4],[0,4]],[1,1]],['slanted wall',[[0,0],[5,0],[4,3],[0,3]],[1,1]]])
 test('the outline of a room lands on the wall faces: '+name,()=>{const o=outline(room(poly),...p);assert.ok(o.doors);assert.equal(o.pts.length,poly.length,JSON.stringify(o.pts));for(const q of poly)assert.ok(has(o.pts,q),q+' '+JSON.stringify(o.pts))});
test('outside every room there is no outline',()=>assert.equal(outline(room([[0,0],[3,0],[3,3],[0,3]]),9,9),null));
