import {Board,think,square} from './chess-rules.mjs?v=1';
onmessage=({data:d})=>{const b=new Board();for(const m of d.moves){const x=b.find(square(m.slice(0,2)),square(m.slice(2,4)),m[4]?'..nbrq'.indexOf(m[4]):0);b.play(x)}const r=think(b,d);postMessage({id:d.id,move:r?.move||0,score:r?.score||0,depth:r?.depth||0})};
