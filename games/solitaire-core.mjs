/* Solitario Klondike: reglas, deshacer, ayuda y remate. Carta = palo * 13 + valor (0 as … 12 rey); palos 0 ♠, 1 ♥, 2 ♣, 3 ♦. */
export const suit=c=>c/13|0,rank=c=>c%13,red=c=>suit(c)%2===1;
export class Game{
 constructor(o={}){this.three=!!o.three;if(o.state){Object.assign(this,structuredClone(o.state));this.past=[];return}const d=Array.from({length:52},(_,i)=>i),r=o.rand||Math.random;for(let i=51;i>0;i--){const j=r()*(i+1)|0;[d[i],d[j]]=[d[j],d[i]]}this.t=Array.from({length:7},(_,i)=>({down:d.splice(0,i),up:d.splice(0,1)}));this.stock=d;this.waste=[];this.f=[[],[],[],[]];this.n=0;this.turns=0;this.past=[]}
 save(){return structuredClone({three:this.three,t:this.t,stock:this.stock,waste:this.waste,f:this.f,n:this.n,turns:this.turns})}
 mark(){this.past.push(this.save());if(this.past.length>400)this.past.shift()}
 undo(){const s=this.past.pop();if(!s)return false;const n=this.n;Object.assign(this,s);this.n=n+1;return true}
 deal(){if(!this.stock.length&&!this.waste.length)return false;this.mark();if(this.stock.length)for(let i=0;i<(this.three?3:1)&&this.stock.length;i++)this.waste.push(this.stock.pop());else{this.stock=this.waste.reverse();this.waste=[];this.turns++}this.n++;return true}
 /** Dónde está una carta: {from:'w'|'f'|'t', i, k}. Sólo las que se pueden mover. */
 find(c){if(this.waste.at(-1)===c)return {from:'w'};for(let i=0;i<4;i++)if(this.f[i].at(-1)===c)return {from:'f',i};for(let i=0;i<7;i++){const k=this.t[i].up.indexOf(c);if(k>=0)return {from:'t',i,k}}return null}
 fits(c,to,n=1){if(to[0]==='f')return n===1&&suit(c)===to[1]&&this.f[to[1]].length===rank(c);const p=this.t[to[1]].up.at(-1);if(p===undefined)return !this.t[to[1]].down.length&&rank(c)===12;return red(p)!==red(c)&&rank(p)===rank(c)+1}
 /** Mueve la carta (y las que tenga encima) a ['t', columna] o ['f', palo]. */
 move(c,to){const s=this.find(c);if(!s)return false;const n=s.from==='t'?this.t[s.i].up.length-s.k:1;if(s.from===to[0]&&s.i===to[1]||!this.fits(c,to,n))return false;this.mark();const L=s.from==='w'?[this.waste.pop()]:s.from==='f'?[this.f[s.i].pop()]:this.t[s.i].up.splice(s.k);if(s.from==='t'&&!this.t[s.i].up.length&&this.t[s.i].down.length)this.t[s.i].up.push(this.t[s.i].down.pop());if(to[0]==='f')this.f[to[1]].push(...L);else this.t[to[1]].up.push(...L);this.n++;return true}
 /** El mejor destino para una carta tocada: primero su pila, después la columna que más ayude. */
 best(c){const s=this.find(c);if(!s)return null;const n=s.from==='t'?this.t[s.i].up.length-s.k:1;if(s.from!=='f'&&this.fits(c,['f',suit(c)],n))return ['f',suit(c)];const L=[];for(let i=0;i<7;i++)if(!(s.from==='t'&&s.i===i)&&this.fits(c,['t',i],n))L.push(i);if(s.from==='t'&&s.k===0&&!this.t[s.i].down.length&&L.every(i=>!this.t[i].up.length))return null;return L.length?['t',L.sort((a,b)=>this.t[b].up.length-this.t[a].up.length)[0]]:null}
 /** Una ayuda que sirva: descubrir, subir, bajar del mazo; si no hay nada, dar vuelta cartas. */
 hint(){const L=[];for(let i=0;i<7;i++){const u=this.t[i].up;if(!u.length)continue;const c=u.at(-1);if(this.fits(c,['f',suit(c)]))L.push([rank(c)<2||u.length===1&&this.t[i].down.length?9:5,c,['f',suit(c)]]);const h=u[0],b=(()=>{for(let j=0;j<7;j++)if(j!==i&&this.fits(h,['t',j],u.length))return ['t',j]})();if(b&&(this.t[i].down.length||rank(h)!==12))L.push([this.t[i].down.length?8+this.t[i].down.length/10:3,h,b])}const w=this.waste.at(-1);if(w!==undefined){const b=this.best(w);if(b)L.push([b[0]==='f'?6:4,w,b])}L.sort((a,b)=>b[0]-a[0]);if(L.length)return {card:L[0][1],to:L[0][2]};return this.stock.length||this.waste.length>1?{deal:true}:null}
 won(){return this.f.every(p=>p.length===13)}
 /** Todo a la vista: el resto se puede resolver solo. */
 open(){return !this.won()&&this.t.every(c=>!c.down.length)&&!this.stock.length&&this.waste.length<2}
 finish(){for(const c of [...this.waste.slice(-1),...this.t.flatMap(c=>c.up.slice(-1))])if(this.fits(c,['f',suit(c)]))return [c,['f',suit(c)]];return null}
}
/** Juega sola, para saber si un reparto tiene salida conocida: no la promete, la encuentra. */
export function solves(o,tries=1){for(let k=0;k<tries;k++){const g=new Game({state:o.save()});let idle=0;for(let i=0;i<600&&idle<60;i++){if(g.won()||g.open())return true;const h=g.hint();if(!h)break;if(h.deal){g.deal();idle++}else{if(!g.move(h.card,h.to))break;idle=0}g.past.length=0}if(g.won()||g.open())return true}return false}
