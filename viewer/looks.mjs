/* Viewer 2D appearances adapted from the same named presets in styles/engine.mjs.
 * Only source-backed vector shapes are styled: no architectural inference or
 * new hatch paths, rooms, furniture, lighting or shadows. Keep this module
 * independent of the architectural renderer; the test verifies shared values. */
const DATA=Object.freeze([
  {
    "id": "graphite",
    "en": "Graphite",
    "es": "Grafito",
    "paper": "#ffffff",
    "ink": "#15171a",
    "wall": "#3c4046",
    "hatch": "",
    "floor": "#f1f2f3"
  },
  {
    "id": "black-white",
    "en": "Black and white",
    "es": "Blanco y negro",
    "paper": "#ffffff",
    "ink": "#000000",
    "wall": "#000000",
    "hatch": "",
    "floor": "#ffffff",
    "flat": 1
  },
  {
    "id": "technical",
    "en": "Technical hatch",
    "es": "Rayado técnico",
    "paper": "#ffffff",
    "ink": "#111111",
    "wall": "#ffffff",
    "hatch": "#111111",
    "floor": "#ffffff",
    "thin": 1,
    "flat": 1
  },
  {
    "id": "cream-hatch",
    "en": "Cream paper, pure hatch",
    "es": "Papel crema, rayado puro",
    "paper": "#eeece5",
    "ink": "#1b1b1a",
    "wall": "#eeece5",
    "hatch": "#1b1b1a",
    "floor": "#eeece5",
    "thin": 1,
    "flat": 1
  },
  {
    "id": "old-blue",
    "en": "Old blue",
    "es": "Azul viejo",
    "paper": "#e6e6e1",
    "ink": "#232f7f",
    "wall": "#232f7f",
    "hatch": "",
    "floor": "#d9dbe4"
  },
  {
    "id": "old-paper",
    "en": "Old paper",
    "es": "Papel antiguo",
    "paper": "#e8dabb",
    "ink": "#4a3421",
    "wall": "#5b4028",
    "hatch": "#8a6a47",
    "floor": "#f1e7cf"
  },
  {
    "id": "pencil",
    "en": "Pencil on sketch paper",
    "es": "Lápiz sobre papel de croquis",
    "paper": "#f4ecd8",
    "ink": "#3b3a3c",
    "wall": "#47464a",
    "hatch": "",
    "floor": "#f4ecd8"
  },
  {
    "id": "ink-hatching",
    "en": "Pen and ink, hatched",
    "es": "Tinta a pluma con rayado",
    "paper": "#f6efda",
    "ink": "#1d1b19",
    "wall": "#1d1b19",
    "hatch": "",
    "floor": "#f6efda"
  },
  {
    "id": "indigo-ink",
    "en": "Indigo ink",
    "es": "Tinta índigo",
    "paper": "#ffffff",
    "ink": "#5257a0",
    "wall": "#4d5398",
    "hatch": "",
    "floor": "#fdfdff",
    "accentInk": "#ea7a2f"
  },
  {
    "id": "blue-peach",
    "en": "Blue line, peach and sky",
    "es": "Línea azul, durazno y celeste",
    "paper": "#ffffff",
    "ink": "#3a5fae",
    "wall": "#86a9d4",
    "hatch": "#3a5fae",
    "floor": "#fce5d9",
    "accentInk": "#3a5fae"
  },
  {
    "id": "amber",
    "en": "Amber",
    "es": "Amarillo",
    "paper": "#cdcfda",
    "ink": "#17181c",
    "wall": "#f6b443",
    "hatch": "#fbd48c",
    "floor": "#eef0f7"
  },
  {
    "id": "teal",
    "en": "Teal",
    "es": "Verde petróleo",
    "paper": "#d8e8e8",
    "ink": "#0c3a3d",
    "wall": "#0f6b6b",
    "hatch": "",
    "floor": "#f1f8f7"
  },
  {
    "id": "sage",
    "en": "Sage green",
    "es": "Verde salvia",
    "paper": "#dde5da",
    "ink": "#22301f",
    "wall": "#4f6b52",
    "hatch": "",
    "floor": "#f4f7f2"
  },
  {
    "id": "terracotta",
    "en": "Terracotta",
    "es": "Terracota",
    "paper": "#f4e4d6",
    "ink": "#3b1a10",
    "wall": "#b5532f",
    "hatch": "",
    "floor": "#fbf3ec"
  },
  {
    "id": "blueprint",
    "en": "Blueprint",
    "es": "Copia azul",
    "paper": "#1f4488",
    "ink": "#f2f6ff",
    "wall": "#f2f6ff",
    "hatch": "",
    "floor": "#234b94"
  },
  {
    "id": "navy-gold",
    "en": "Navy and gold",
    "es": "Azul marino y oro",
    "paper": "#16233f",
    "ink": "#f3ead2",
    "wall": "#d9a441",
    "hatch": "",
    "floor": "#1e2f55"
  },
  {
    "id": "negative",
    "en": "Negative, white on black",
    "es": "Negativo, blanco sobre negro",
    "paper": "#121212",
    "ink": "#f4f4f2",
    "wall": "#ffffff",
    "hatch": "",
    "floor": "#121212",
    "flat": 1
  }
].map(Object.freeze));
export const LOOKS=DATA;
const RGB=v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16));
const luminance=v=>RGB(v).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
export function presentationLook(id){const s=DATA.find(q=>q.id===id);if(!s)return null;const accent=s.accentInk&&contrast(s.accentInk,s.paper)>=3?s.accentInk:s.ink;return {
 ink:s.ink,paper:s.paper,accent,hatch:s.hatch||s.wall,area:s.floor,border:s.ink,
 lineScale:s.thin?.82:1,look:s.id,
 // Print the existing explicit HATCH boundaries only. Technical/pure hatch
 // should not invent a pattern when the source parser supplies a boundary only.
 solidAlpha:s.flat?.28:.45,patternAlpha:s.flat?.07:.12
}}
