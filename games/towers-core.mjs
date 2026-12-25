/* Torres: piezas de arquitectura que caen en un pozo. Aquí, sólo las reglas; el dibujo está aparte. */
/** Cada pieza: celdas [x, y, z] y de qué está hecha. */
export const PIECES=[
 {id:'column',en:'Column',es:'Columna',cells:[[0,0,0],[0,1,0]]},
 {id:'beam',en:'Beam',es:'Viga',cells:[[0,0,0],[1,0,0],[2,0,0]]},
 {id:'wall',en:'Corner wall',es:'Muro en esquina',cells:[[0,0,0],[1,0,0],[2,0,0],[2,0,1]]},
 {id:'stair',en:'Stair',es:'Escalera',cells:[[0,0,0],[1,0,0],[1,1,0],[2,1,0]]},
 {id:'slab',en:'Slab',es:'Losa',cells:[[0,0,0],[1,0,0],[0,0,1],[1,0,1]]},
 {id:'arch',en:'Arch',es:'Arco',cells:[[0,0,0],[0,1,0],[1,1,0],[2,1,0],[2,0,0]]},
 {id:'tower',en:'Corner tower',es:'Torre en esquina',cells:[[0,0,0],[1,0,0],[0,0,1],[0,1,0]]},
 {id:'house',en:'House',es:'Casa',cells:[[0,0,0],[1,0,0],[2,0,0],[1,1,0]]}];
export const LEVEL=[['Small plot','Terreno chico',4,4,12],['City plot','Terreno de ciudad',5,5,14],['Large plot','Terreno grande',6,6,14]];
const turn=(c,a)=>c.map(([x,y,z])=>a==='x'?[x,-z,y]:a==='y'?[z,y,-x]:[-y,x,z]);
/** Gira y vuelve a apoyar la pieza en el mismo rincón, para que quede donde estaba. */
const seat=c=>{const m=[0,1,2].map(i=>Math.min(...c.map(p=>p[i])));return c.map(p=>p.map((v,i)=>v-m[i]))};
const mid=c=>[0,1,2].map(i=>(Math.min(...c.map(p=>p[i]))+Math.max(...c.map(p=>p[i])))/2);
export class Tower{constructor(w=5,d=5,h=14,rand=Math.random){Object.assign(this,{w,d,h,rand});this.g=Array.from({length:h},()=>new Array(w*d).fill(null));this.score=0;this.floors=0;this.pieces=0;this.over=false;this.bag=[];this.next=this.draw();this.spawn()}
 draw(){if(!this.bag.length){this.bag=PIECES.map((_,i)=>i);for(let i=this.bag.length-1;i>0;i--){const j=this.rand()*(i+1)|0;[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]]}}return this.bag.pop()}
 free(c,[x,y,z]){return c.every(([a,b,e])=>{const X=a+x,Y=b+y,Z=e+z;return X>=0&&Z>=0&&X<this.w&&Z<this.d&&Y>=0&&(Y>=this.h||this.g[Y][Z*this.w+X]===null)})}
 spawn(){const k=this.next;this.next=this.draw();this.kind=k;this.c=seat(PIECES[k].cells);for(let i=this.rand()*4|0;i--;)this.c=seat(turn(this.c,'y'));const m=mid(this.c);this.at=[Math.round((this.w-1)/2-m[0]),this.h-Math.max(...this.c.map(p=>p[1]))-1,Math.round((this.d-1)/2-m[2])];this.pieces++;if(!this.free(this.c,this.at))this.over=true}
 get level(){return Math.min(12,1+Math.floor(this.floors/4))}get pace(){return Math.max(230,1500*.82**(this.level-1))}
 cells(at=this.at){return this.c.map(p=>p.map((v,i)=>v+at[i]))}
 move(x,z){if(this.over)return false;const a=[this.at[0]+x,this.at[1],this.at[2]+z];if(!this.free(this.c,a))return false;this.at=a;return true}
 rotate(a,back){if(this.over)return false;let c=this.c;for(let i=back?3:1;i--;)c=turn(c,a);c=seat(c);const m=mid(this.c),n=mid(c),b=this.at.map((v,i)=>v+(i===1?0:Math.round(m[i]-n[i]+1e-6)));
  // Si choca, se corre un lugar para el lado que haga falta antes de darse por vencida.
  for(const [x,y,z] of [[0,0,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0],[1,0,1],[-1,0,-1],[1,0,-1],[-1,0,1],[2,0,0],[-2,0,0],[0,0,2],[0,0,-2],[0,1,0]]){const p=[b[0]+x,b[1]+y,b[2]+z];if(this.free(c,p)){this.c=c;this.at=p;return true}}return false}
 land(){let a=this.at;while(this.free(this.c,[a[0],a[1]-1,a[2]]))a=[a[0],a[1]-1,a[2]];return a}
 /** Un paso de caída. Devuelve null si bajó, o los pisos terminados si se apoyó. */
 fall(soft){if(this.over)return [];const a=[this.at[0],this.at[1]-1,this.at[2]];if(this.free(this.c,a)){this.at=a;if(soft)this.score++;return null}return this.fix()}
 drop(){const a=this.land();this.score+=2*(this.at[1]-a[1]);this.at=a;return this.fix()}
 fix(){for(const [x,y,z] of this.cells())if(y<this.h)this.g[y][z*this.w+x]=this.kind;else this.over=true;const full=[];this.g.forEach((r,y)=>{if(r.every(v=>v!==null))full.push(y)});for(const y of full.slice().reverse()){this.g.splice(y,1);this.g.push(new Array(this.w*this.d).fill(null))}const n=full.length;this.score+=[0,100,300,600,1000,1500][n]*this.level+this.c.length;this.floors+=n;if(!this.over)this.spawn();return full}}
