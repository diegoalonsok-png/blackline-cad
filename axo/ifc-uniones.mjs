/* Blackline · uniones de muros para el IFC (2 ene 2027). Un programa BIM que recibe muros unidos los limpia en la esquina y en la T, y al mover uno, el otro lo sigue.
   La misma función está copiada en cad3d-lab.js (cad3dWallJoins): tests/ifc-uniones.test.mjs comprueba que den lo mismo. */
export function uniones(W){
 /* Uniones de muros para el IFC (2 ene 2027): cada punta que toca otro muro es una unión, en su punta (ATSTART/ATEND) o a lo largo (ATPATH, la T).
    W: [{a:[x,y],b:[x,y],t,k}] con eje de a a b, espesor t y nivel k. Devuelve [i,j,tipo de i,tipo de j] con i el muro que llega. */
 const J=[],H=Math.hypot,tol=.06;
 const frame=w=>{const dx=w.b[0]-w.a[0],dy=w.b[1]-w.a[1],L=H(dx,dy);return {L,ux:dx/(L||1),uy:dy/(L||1)}};
 const F=W.map(frame);
 /* ¿La punta p del muro A cae sobre el muro B? Da dónde de B, o nada. */
 const onto=(p,A,B,f)=>{const qx=p[0]-B.a[0],qy=p[1]-B.a[1],u=qx*f.ux+qy*f.uy,v=Math.abs(-qx*f.uy+qy*f.ux),r=Math.max(A.t,B.t)/2+tol;if(v>B.t/2+tol||u<-r||u>f.L+r)return null;return u<=r?'ATSTART':u>=f.L-r?'ATEND':'ATPATH'};
 for(let i=0;i<W.length;i++)for(let j=i+1;j<W.length;j++){const A=W[i],B=W[j],fa=F[i],fb=F[j];if(A.k!==B.k||!(fa.L>1e-6)||!(fb.L>1e-6))continue;
  const par=Math.abs(fa.ux*fb.uy-fa.uy*fb.ux)<.05;
  const ends=(X,Y,fy)=>{let best=null;for(const [p,n] of [[X.a,'ATSTART'],[X.b,'ATEND']]){const w=onto(p,X,Y,fy);if(w&&(!par||w!=='ATPATH')){const d=Math.min(H(p[0]-Y.a[0],p[1]-Y.a[1]),H(p[0]-Y.b[0],p[1]-Y.b[1]));if(!best||d<best.d)best={me:n,it:w,d}}}return best};
  const ea=ends(A,B,fb),eb=ends(B,A,fa);if(!ea&&!eb)continue;
  /* Paralelos sólo se unen punta con punta, uno a continuación del otro y en la misma línea. */
  if(par){if(!ea||!eb)continue;const off=Math.abs(-(B.a[0]-A.a[0])*fa.uy+(B.a[1]-A.a[1])*fa.ux);if(off>tol)continue}
  if(ea&&eb&&ea.it!=='ATPATH'&&eb.it!=='ATPATH')J.push([i,j,ea.me,eb.me]);else if(ea&&(!eb||ea.it!=='ATPATH'||eb.it==='ATPATH'))J.push([i,j,ea.me,ea.it]);else J.push([j,i,eb.me,eb.it])}
 return J;
}
