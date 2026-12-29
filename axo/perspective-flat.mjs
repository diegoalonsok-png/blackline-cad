/* Central perspective for the CPU sheet viewport, not a synthetic image warp. */
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
export function centralFrame({box,target,az,el,distance=0}){
 const c=target||box.min.map((x,i)=>(x+box.max[i])/2),a=az*Math.PI/180,e=el*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e),right=[ca,sa,0],up=[-sa*se,ca*se,ce],forward=[sa*ce,-ca*ce,se];
 let radius=0;for(const x of [box.min[0],box.max[0]])for(const y of [box.min[1],box.max[1]])for(const z of [box.min[2],box.max[2]])radius=Math.max(radius,Math.hypot(x-c[0],y-c[1],z-c[2]));
 const d=Math.max(Number.isFinite(distance)?distance:0,2.1*radius+1),camera=c.map((v,i)=>v+forward[i]*d),project=p=>{const q=p.map((v,i)=>v-c[i]),w=d-dot(q,forward),k=d/w;return [dot(q,right)*k,dot(q,up)*k,1/w]};
 const ray=(x,y)=>{const p=c.map((v,i)=>v+right[i]*x+up[i]*y-camera[i]),n=Math.hypot(...p);return {o:camera.slice(),d:p.map(v=>v/n)}};
 return {camera,project,ray,distance:d}
}
