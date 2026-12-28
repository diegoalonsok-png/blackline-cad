// Match the physical paper of the source. Add ISO margins, a title block
// and a strip for new details, never change the print scale of the views.
const F=v=>+v.toFixed(3);
export function stylesLayout(doc,state,K,t){
 const {W,H}=doc,choices=[];
 for(const n of ['A4','A3','A2','A1','A0']){
  const f=K.find('iso',n);if(!f)continue;
  for(const [w,h] of [[f.w,f.h],[f.h,f.w]])if(w>=W+38&&h>=H+92&&w>=340)choices.push({name:n,w,h})
 }
 const {name,w,h}=choices.sort((a,b)=>a.w*a.h-b.w*b.h||(a.w-W)-(b.w-W))[0]||
  {name:'CUSTOM',w:Math.max(W+38,340),h:H+94};
 if(Math.max(w,h)>6000)throw Error('Sheet exceeds AXO paper limits');
 Object.assign(state,{family:'iso',name,size:[w,h],portrait:h>w,title:'corner',fields:{title:doc.title||t('Architectural sheet','Lámina de arquitectura'),author:doc.studio,number:'01'}});
 const initial={k:doc.views.find(v=>v.styles.scale)?.styles.scale||50,vp:{},copies:[]};
 for(const {id,styles:a} of doc.views)initial.vp[id]={x:24+a.x,y:14+a.y,k:a.k,frame:a.border,name:a.caption};
 if(doc.session)Object.assign(state,structuredClone(doc.session.state));
 return doc.session?.ports||initial;
}
export function stylesLabels(doc,esc){
 return (doc?.labels||[]).map(l=>'<text data-styles-label="true" x="'+F(24+l.x)+'" y="'+F(14+l.y)+'" font-size="'+l.size+'" fill="'+l.color+'" font-weight="'+(l.bold?700:400)+'">'+esc(l.text)+'</text>').join('')
}
export function stylesEntry(v,id){
 const a=v.styles;
 return {v,id,s:{w:a.w*a.k/1000,h:a.h*a.k/1000,m:{x0:0,y0:0}},n:v.n};
}
export function stylesArt(q,caption,escape){
 const {v,w,h,x,y}=q,a=v.styles;
 const size=F(Math.min(a.size||3.5,h*.25)),bg=F(Math.min(w-2,Math.max(4,caption.length*size*.64+3))),fit=caption.length*size*.62>w-5;
 q.foot=[x,y,0,1];
 return '<image data-styles-view="'+v.id+'" href="'+a.url+'" x="'+F(x)+'" y="'+F(y)+'" width="'+F(w)+'" height="'+F(h)+'" preserveAspectRatio="xMidYMid meet"/>'+
 (caption?'\u0001<g transform="translate('+F(x+1.5)+' '+F(y+1.2)+')"><rect width="'+bg+'" height="'+F(size+2)+'" fill="#fff" fill-opacity=".89"/><text data-viewport-caption="true" fill="#25272b" x="1" y="'+F(size+.4)+'" font-size="'+size+'" font-weight="650"'+(fit?' textLength="'+F(Math.max(1,w-5))+'" lengthAdjust="spacingAndGlyphs"':'')+'>'+escape(caption)+'</text></g>':'');
}
// A new detail shows the centre of the current crop enlarged twice. It
// remains editable through AXO's normal scale, crop, pan and move gestures.
export function detailBox(q,current,place){
 const w=F(Math.min(96,current.w)),h=F(Math.min(60,current.h)),k=Math.max(1,q.k/2),r=q.k/k;
 const [px,py]=q.pad,cx=(current.x-q.x+current.w/2-px)*r+px,cy=(current.y-q.y+current.h/2-py)*r+py;
 const crop={x:F(cx-w/2),y:F(cy-h/2),w,h};
 return {k,crop,x:F(place.x-crop.x),y:F(place.y-crop.y)}
}
