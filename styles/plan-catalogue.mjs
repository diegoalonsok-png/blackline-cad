/* One set of 2D drawing styles for Styles and Mind. Keep the default style
   first in STYLES. Numbered samples follow GALLERY in both applications. */
/** hand: todo a mano alzada. pen: línea a regla con muros y sombras rayados. letters: rótulo de arquitecto dibujado a trazos. */
/** Paletas. paper: hoja; ink: línea; wall, floor, item, green: rellenos; hatch: trama del muro; tile: dibujo del piso. */
const base=[
 {id:'amber',en:'Amber',es:'Amarillo',paper:'#cdcfda',grid:'#bfc2d0',ink:'#17181c',wall:'#f6b443',hatch:'#fbd48c',floor:'#eef0f7',tile:'#d3d7e6',item:'#fbfcff',green:'#f6b443',shade:'#5b6080',cover:'top'},
 {id:'old-blue',en:'Old blue',es:'Azul viejo',paper:'#e6e6e1',grid:'#dcdcd6',ink:'#232f7f',wall:'#232f7f',hatch:'',floor:'#d9dbe4',tile:'#a9afd0',item:'#efefea',green:'#c9cde2',shade:'#232f7f',cover:'top'},
 {id:'old-rose',en:'Old rose',es:'Rosa viejo',paper:'#ecd3b6',grid:'',ink:'#1d1414',wall:'#ee9f95',hatch:'',floor:'#f3e7e5',tile:'#e2cfcc',item:'#f7bcb3',green:'#cf7f77',shade:'#6d3b35',cover:'corner'},
 {id:'burgundy',en:'Burgundy',es:'Rojo borravino',paper:'#efe7df',grid:'',ink:'#3a0c18',wall:'#7a1c33',hatch:'',floor:'#f8f1ea',tile:'#e4d2cb',item:'#ecd3cf',green:'#b56a76',shade:'#5a2a30',cover:'corner'},
 {id:'blueprint',en:'Blueprint',es:'Copia azul',paper:'#1f4488',grid:'#2b5299',ink:'#f2f6ff',wall:'#f2f6ff',hatch:'',floor:'#234b94',tile:'#3a63ad',item:'#2a549f',green:'#3a63ad',shade:'#0f2a5c',cover:'top'},
 {id:'graphite',en:'Graphite',es:'Grafito',paper:'#ffffff',grid:'',ink:'#15171a',wall:'#3c4046',hatch:'',floor:'#f1f2f3',tile:'#dadde0',item:'#ffffff',green:'#d5d9dc',shade:'#7d838a',cover:'line'},
 {id:'rooms',en:'Colour by room',es:'Color por ambiente',paper:'#ffffff',grid:'',ink:'#24272b',wall:'#2e3237',hatch:'',floor:'#f3f1ec',tile:'',item:'#ffffff',green:'#cfe0c3',shade:'#8a8f96',cover:'line',tint:{bath:'#cfe6f2',bed:'#f6e3c5',living:'#fbeeb8',dining:'#f9dcc4',kitchen:'#f7cfc4',study:'#ddd3ee',stairs:'#e3e3e0',garage:'#d5d8db',other:'#eeeae2'}},
 {id:'black-white',en:'Black and white',es:'Blanco y negro',paper:'#ffffff',grid:'',ink:'#000000',wall:'#000000',hatch:'',floor:'#ffffff',tile:'',item:'#ffffff',green:'#ffffff',shade:'#000000',cover:'line',flat:1},
 {id:'technical',en:'Technical hatch',es:'Rayado técnico',paper:'#ffffff',grid:'',ink:'#111111',wall:'#ffffff',hatch:'#111111',thin:1,floor:'#ffffff',tile:'',item:'#ffffff',green:'#ffffff',shade:'#000000',cover:'line',flat:1},
 {id:'cream-hatch',en:'Cream paper, pure hatch',es:'Papel crema, rayado puro',paper:'#eeece5',grid:'',ink:'#1b1b1a',wall:'#eeece5',hatch:'#1b1b1a',thin:1,wide:1,floor:'#eeece5',tile:'',item:'#eeece5',green:'#eeece5',shade:'#1b1b1a',cover:'line',flat:1,fine:1},
 {id:'navy-gold',en:'Navy and gold',es:'Azul marino y oro',paper:'#16233f',grid:'',ink:'#f3ead2',wall:'#d9a441',hatch:'',floor:'#1e2f55',tile:'#2b4070',item:'#26396a',green:'#3b5a5a',shade:'#070c18',cover:'corner'},
 {id:'terracotta',en:'Terracotta',es:'Terracota',paper:'#f4e4d6',grid:'',ink:'#3b1a10',wall:'#b5532f',hatch:'',floor:'#fbf3ec',tile:'#ecd5c5',item:'#f3d2bf',green:'#a9b48a',shade:'#6b3a28',cover:'corner',plank:1},
 {id:'sage',en:'Sage green',es:'Verde salvia',paper:'#dde5da',grid:'#d2dccf',ink:'#22301f',wall:'#4f6b52',hatch:'',floor:'#f4f7f2',tile:'#d3ddcf',item:'#fdfefc',green:'#a8c09a',shade:'#40543d',cover:'top'},
 {id:'nordic-teal',en:'Nordic Teal',es:'Nórdico turquesa',paper:'#e2e6e7',grid:'',ink:'#303638',wall:'#747b7d',hatch:'',floor:'#f5f4ef',tile:'',item:'#dfd2bb',green:'#8da49a',shade:'#89979a',cover:'line',accent:'#b86848',accentInk:'#303638',nordic:true},
 {id:'teal',en:'Teal',es:'Verde petróleo',paper:'#d8e8e8',grid:'',ink:'#0c3a3d',wall:'#0f6b6b',hatch:'',floor:'#f1f8f7',tile:'#c4dcda',item:'#ffffff',green:'#8fc0a9',shade:'#1f4f52',cover:'corner'},
 {id:'old-paper',en:'Old paper',es:'Papel antiguo',paper:'#e8dabb',grid:'',ink:'#4a3421',wall:'#5b4028',hatch:'#8a6a47',floor:'#f1e7cf',tile:'#d8c7a2',item:'#f6eedb',green:'#b9b383',shade:'#6b5234',cover:'top'},
 {id:'kraft',en:'Kraft, white walls',es:'Kraft, muros blancos',paper:'#c8a77b',grid:'',ink:'#2a1c10',wall:'#fffaf0',hatch:'',floor:'#d6b98f',tile:'#bf9d70',item:'#efdcbf',green:'#a5a062',shade:'#5a4021',cover:'corner',plank:1},
 {id:'concrete',en:'Concrete',es:'Hormigón',paper:'#d7d9da',grid:'',ink:'#25282b',wall:'#8b9094',hatch:'#6a7075',floor:'#eceded',tile:'#d0d3d5',item:'#fafafa',green:'#b9c1b4',shade:'#565b60',cover:'line'},
 {id:'plum',en:'Plum',es:'Ciruela',paper:'#e9e2ee',grid:'',ink:'#2c1a38',wall:'#5b3a6e',hatch:'',floor:'#f9f6fb',tile:'#dccfe5',item:'#efe4f5',green:'#b7c4a6',shade:'#4b365a',cover:'top'},
 {id:'night',en:'Night',es:'Noche',paper:'#15171b',grid:'#1c1f24',ink:'#e8e6df',wall:'#e8e6df',hatch:'',floor:'#22262c',tile:'#2f343c',item:'#2c3138',green:'#38503f',shade:'#000000',cover:'top'},
 {id:'indigo-ink',en:'Indigo ink',es:'Tinta índigo',paper:'#ffffff',grid:'',ink:'#5257a0',wall:'#4d5398',hatch:'',floor:'#fdfdff',tile:'#dfe2f6',item:'#f7f8fd',green:'#dde2fb',shade:'#8d90a8',cover:'line',ground:'grass',mark:'#bfc6ee',accent:'#fff1e6',accentInk:'#ea7a2f',on:{people:1,garden:1}},
 {id:'blue-peach',en:'Blue line, peach and sky',es:'Línea azul, durazno y celeste',paper:'#ffffff',grid:'',ink:'#3a5fae',wall:'#86a9d4',hatch:'#3a5fae',floor:'#fce5d9',tile:'#f7d5c3',item:'#ffffff',green:'#eef4fb',shade:'#86a9d4',cover:'line',ground:'specks',mark:'#ffc69d',accent:'#ffc69d',accentInk:'#3a5fae',wet:'#b1d0f1',tint:{bath:'wet',kitchen:'wet'},on:{people:1,garden:1,swatches:1}},
 {id:'jade',en:'Jade garden',es:'Jardín jade',paper:'#86ada7',grid:'',ink:'#10201d',wall:'#5f9688',hatch:'',floor:'#c6dbd3',tile:'#b3ccc2',item:'#ffffff',green:'#b7c7c1',shade:'#1f3f3a',cover:'corner',ground:'curves',mark:'#c9deda',accent:'#f4b868',accentInk:'#7a4a12',on:{people:1,garden:1,legend:1}},
 {id:'maquette',en:'Model with long shadow',es:'Maqueta con sombra',paper:'#eff0f0',grid:'',ink:'#1b1c1e',wall:'#0c0c0d',hatch:'',floor:'#d9dadb',tile:'',item:'#fafafa',green:'#e6e7e7',shade:'#15161a',cover:'corner',ground:'curves',mark:'#c6c8ca',long:1,on:{garden:1,axes:1}},
 {id:'fair-face',en:'Fair-faced concrete',es:'Hormigón visto',paper:'#dcdcda',grid:'',ink:'#1a1a1a',wall:'#111111',hatch:'',floor:'#c9c9c7',tile:'',item:'#ecebe9',green:'#d2d2cf',shade:'#141414',cover:'top',ground:'specks',mark:'#b9b9b6',long:1,accent:'#f2c354',accentInk:'#5a3f08',on:{people:1,garden:1,axes:1,legend:1}},
 {id:'topographic',en:'Topographic',es:'Topografía',paper:'#f3f3f3',grid:'',ink:'#141414',wall:'#050505',hatch:'',floor:'#c4c5c6',tile:'',item:'#ececec',green:'#dfe0df',shade:'#0c0d10',cover:'line',ground:'contours',mark:'#c3c4c6',long:1,on:{axes:1,legend:1}},
 {id:'intense-sun',en:'Intense sun',es:'Sol intenso',paper:'#b9bec3',grid:'',ink:'#24292e',wall:'#444b53',hatch:'',floor:'#777e85',tile:'',item:'#aeb4ba',green:'#657864',shade:'#20272e',cover:'line'},
 {id:'warm-light',en:'Warm light',es:'Luz cálida',paper:'#d3d1cd',grid:'',ink:'#2a2826',wall:'#1c1b1a',hatch:'',floor:'#efede9',tile:'',item:'#ffffff',green:'#dcd9d2',shade:'#4a453e',cover:'top',long:1,glow:'#ffe1a3',on:{}},
 {id:'negative',en:'Negative, white on black',es:'Negativo, blanco sobre negro',paper:'#121212',grid:'',ink:'#f4f4f2',wall:'#ffffff',hatch:'',floor:'#121212',tile:'',item:'#121212',green:'#1d1d1d',shade:'#000000',cover:'line',flat:1,letters:1},
 {id:'white-pencil',en:'White pencil on black',es:'Lápiz blanco sobre negro',paper:'#1a1b1d',grid:'',ink:'#eceae3',wall:'#f3f1ea',hatch:'',floor:'#1a1b1d',tile:'',item:'#1a1b1d',green:'#1a1b1d',shade:'#6d6f74',cover:'line',hand:1,letters:1,ground:'grain',mark:'#26282b'},
 {id:'pencil',en:'Pencil on sketch paper',es:'Lápiz sobre papel de croquis',paper:'#f4ecd8',grid:'',ink:'#3b3a3c',wall:'#47464a',hatch:'',floor:'#f4ecd8',tile:'',item:'#f4ecd8',green:'#f4ecd8',shade:'#8f8b86',cover:'line',hand:1,letters:1,ground:'grain',mark:'#e3d8bf',on:{garden:1}},
 {id:'ink-hatching',en:'Pen and ink, hatched',es:'Tinta a pluma con rayado',paper:'#f6efda',grid:'',ink:'#1d1b19',wall:'#1d1b19',hatch:'',floor:'#f6efda',tile:'',item:'#f6efda',green:'#f6efda',shade:'#4c4741',cover:'line',pen:1,letters:1,on:{garden:1}},
 /* Croquis y viromes (1 ene 2027). over: las líneas se pasan en las esquinas y apoyan con un punto. va: ángulo del rayado de sombra. cross: sombra cruzada. fill: todo el piso rayado, con los muebles en blanco. wash: aguada con manchas. */
 {id:'pen-sketch',en:'Pen sketch, crossed corners',es:'Croquis a pluma, líneas pasadas',paper:'#fbfbf9',grid:'',ink:'#1a1a1c',wall:'#1a1a1c',hatch:'',floor:'#fbfbf9',tile:'',item:'#fbfbf9',green:'#fbfbf9',shade:'#1a1a1c',cover:'line',pen:1,over:1,va:-8,letters:1,on:{garden:1}},
 {id:'blue-biro',en:'Blue ballpoint sketch',es:'Birome azul, croquis de obra',paper:'#e9e5dc',grid:'',ink:'#27408f',wall:'#27408f',hatch:'',floor:'#e9e5dc',tile:'',item:'#efece4',green:'#e9e5dc',shade:'#3a54a6',cover:'line',hand:1,va:80,letters:1,ground:'grain',mark:'#ddd8cc',on:{garden:1}},
 {id:'blue-engraving',en:'Blue engraving on cream',es:'Grabado azul sobre crema',paper:'#f6ecd6',grid:'',ink:'#1c2c66',wall:'#1c2c66',hatch:'',floor:'#f6ecd6',tile:'#c6c9d2',plank:1,item:'#faf3e2',green:'#f6ecd6',shade:'#2a3c80',cover:'line',pen:1,cross:1,va:90,letters:1,on:{garden:1}},
 {id:'full-hatch',en:'Ink, hatched all over',es:'Tinta, todo rayado',paper:'#ffffff',grid:'',ink:'#111112',wall:'#111112',hatch:'',floor:'#ffffff',tile:'',item:'#ffffff',green:'#ffffff',shade:'#111112',cover:'line',pen:1,fill:1,cross:1,va:-62,letters:1,on:{garden:1}},
 {id:'grey-section',en:'White cut, flat grey shade',es:'Corte blanco, sombra gris plena',paper:'#ffffff',grid:'',ink:'#17181a',wall:'#ffffff',hatch:'',floor:'#a9aaac',tile:'',item:'#d3d4d5',green:'#ffffff',shade:'#6f7174',cover:'line',hand:1,plain:1,letters:1,on:{garden:1}},
 {id:'ink-wash',en:'Ink and watercolour wash',es:'Tinta y aguada',paper:'#fbf8f1',grid:'',ink:'#2a211c',wall:'#8a6f5b',hatch:'',floor:'#f1e4cf',tile:'',item:'#fbf6ea',green:'#a9b583',shade:'#5b5a6c',cover:'line',hand:1,plain:1,wash:['#c99a63','#a58a6b','#b88368','#9a9382'],letters:1,ground:'grain',mark:'#efe8d9',on:{garden:1},tint:{bath:'#cfdadd',other:'#f1e4cf'},wet:'#cfdadd'}];
const featured=['pencil','blue-sketch','ink-hatching','wash','etching','maquette'];
export const pageSize=6;
function catalogue(styles) {
  const copy=(id,values)=>({...styles.find(s=>s.id===id),...values});
  const looks=[...styles,
    copy('pencil',{id:'blue-sketch',es:'Croquis en tinta azul',en:'Blue ink sketch',paper:'#fcf2db',ink:'#103b73',wall:'#143873',floor:'#fcf4e0',item:'#fff8e8',green:'#d8dfd6',shade:'#41659b',mark:'#deceb1'}),
    copy('rooms',{id:'wash',es:'Acuarela y tinta',en:'Watercolour and ink',paper:'#fffbf0',ink:'#493c33',wall:'#756257',floor:'#eadfca',item:'#fff6de',green:'#abb794',shade:'#6c8294',hand:1,letters:1,
      tint:{bath:'#b6d8da',bed:'#efc598',living:'#e5cba9',dining:'#f3dfa7',kitchen:'#dcae93',study:'#c2cabe',stairs:'#dbcdbb',garage:'#b6c3ca',other:'#dfdcc0'}}),
    copy('ink-hatching',{id:'etching',es:'Grabado en blanco y negro',en:'Black ink engraving',paper:'#ffffff',ink:'#101010',wall:'#111111',floor:'#ffffff',item:'#ffffff',green:'#e3e3e3',shade:'#353535',tile:'#bdbdbd',letters:0})
  ];
  return looks;
}
export function ordered(styles) {
  const order=id=>{const i=featured.indexOf(id);return i<0?featured.length:i};
  return [...styles].sort((a,b)=>order(a.id)-order(b.id));
}

export const STYLES=catalogue(base);
export const GALLERY=ordered(STYLES);

const channels=['wall','paper','ink','floor','item','green','accent','wet','grid','hatch','tile','shade','mark'];
// Only colour overrides can travel with a preset. No SVG, CSS or arbitrary style properties.
export function paletteChanges(id,values){
  const preset=STYLES.find(s=>s.id===id);
  if(!preset||values?.id!==id)return;
  const updates={};
  for(const k of channels){
    const c=values[k];
    if(c!==preset[k]&&typeof c==='string'&&(/^#[a-f0-9]{6}$/i.test(c)||(!c&&['hatch','grid','tile'].includes(k))))updates[k]=c;
  }
  if(Object.keys(updates).length)return {id,...updates};
}
export function resolveStyle(id,custom){
  const found=STYLES.find(s=>s.id===id);
  const changes=paletteChanges(id,custom);
  return changes?{...found,...changes}:found;
}
