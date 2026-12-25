/* Salas de ajedrez en línea. Guarda la partida (posición y jugadas) y nada de la persona: ni nombre, ni correo, ni dirección.
   Los dos navegadores se hablan directo cuando pueden; esta función sólo guarda cada jugada y sirve de respaldo. */
import {Board,square,uci} from "../../games/chess-rules.mjs";
const H={"Content-Type":"application/json","Cache-Control":"no-store","X-Robots-Tag":"noindex"},out=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:H}),LIVE=7*864e5,ROOMS=3000;
const word=n=>{const A="abcdefghjkmnpqrstuvwxyz23456789",b=crypto.getRandomValues(new Uint8Array(n));return [...b].map(x=>A[x%A.length]).join("")};
const show=r=>({id:r.id,fen:r.fen,moves:r.moves?r.moves.split(" "):[],end:r.ended||"",draw:r.draw||"",ready:!!(r.w&&r.b),again:r.again||"",at:r.at,now:Date.now()});
const side=(r,k)=>k&&k===r.w?"w":k&&k===r.b?"b":"";
export async function onRequestGet({request,env}){const u=new URL(request.url),id=u.searchParams.get("id")||"";if(!/^[a-z0-9]{6}$/.test(id))return out({error:"id"},400);try{const r=await env.CROQUIS_QUOTA.prepare("SELECT * FROM game_rooms WHERE id=?").bind(id).first();if(!r)return out({error:"gone"},404);const s=side(r,request.headers.get("X-Key"));return out({...show(r),...(s?{side:s,peer:s==="w"?r.rtc_b:r.rtc_w}:{})})}catch{return out({error:"unavailable"},503)}}
export async function onRequestPost({request,env}){const from=request.headers.get("Origin");if(from&&new URL(from).host!==new URL(request.url).host)return out({error:"origin"},403);const T=await request.text();if(T.length>12000)return out({error:"size"},413);let b;try{b=JSON.parse(T)}catch{return out({error:"json"},400)}const db=env.CROQUIS_QUOTA,now=Date.now();
 try{if(b.do==="open"||b.do==="seek"){
   // Buscar rival: se toma la sala pública más vieja que siga esperando, con su dueño presente en los últimos 25 segundos.
   if(b.do==="seek")for(let i=0;i<3;i++){const r=await db.prepare("SELECT id,w FROM game_rooms WHERE open=1 AND seen>? ORDER BY at LIMIT 1").bind(now-25000).first();if(!r)break;const k=word(24),f=r.w?"b":"w",x=await db.prepare(`UPDATE game_rooms SET ${f}=?,open=0,at=?,seen=? WHERE id=? AND open=1`).bind(k,now,now,r.id).run();if(x.meta.changes)return out({id:r.id,key:k,side:f,ready:true})}
   const n=await db.prepare("SELECT COUNT(*) n FROM game_rooms").first();if(n.n>=ROOMS){await db.prepare("DELETE FROM game_rooms WHERE at<?").bind(now-LIVE/7).run();if(n.n>=ROOMS*1.2)return out({error:"full"},429)}else if(Math.random()<.05)await db.prepare("DELETE FROM game_rooms WHERE at<?").bind(now-LIVE).run();
   const id=word(6),k=word(24),f=b.side==="w"||b.side==="b"?b.side:Math.random()<.5?"w":"b";await db.prepare(`INSERT INTO game_rooms (id,${f},fen,moves,open,at,seen) VALUES (?,?,?,'',?,?,?)`).bind(id,k,new Board().fen(),b.do==="seek"?1:0,now,now).run();return out({id,key:k,side:f})}
  if(!/^[a-z0-9]{6}$/.test(b.id||""))return out({error:"id"},400);const r=await db.prepare("SELECT * FROM game_rooms WHERE id=?").bind(b.id).first();if(!r)return out({error:"gone"},404);
  if(b.do==="join"){if(r.w&&r.b)return out({error:"taken"},409);const k=word(24),f=r.w?"b":"w",x=await db.prepare(`UPDATE game_rooms SET ${f}=?,open=0,at=?,seen=? WHERE id=? AND ${f} IS NULL`).bind(k,now,now,r.id).run();return x.meta.changes?out({id:r.id,key:k,side:f,ready:true}):out({error:"taken"},409)}
  const s=side(r,b.key);if(!s)return out({error:"key"},403);
  if(b.do==="here"){await db.prepare("UPDATE game_rooms SET seen=? WHERE id=? AND open=1").bind(now,r.id).run();return out(show(r))}
  if(b.do==="leave"){if(r.w&&r.b)return out({error:"playing"},409);await db.prepare("DELETE FROM game_rooms WHERE id=?").bind(r.id).run();return out({ok:true})}
  if(b.do==="rtc"){const v=String(b.data||"");if(v.length>9000)return out({error:"size"},413);await db.prepare(`UPDATE game_rooms SET rtc_${s}=? WHERE id=?`).bind(v,r.id).run();return out({ok:true})}
  if(b.do==="again"){if(!r.ended)return out({error:"playing"},409);if(r.again&&r.again!==s){await db.prepare("UPDATE game_rooms SET w=?,b=?,fen=?,moves='',ended='',draw='',again='',rtc_w='',rtc_b='',at=? WHERE id=? AND again=?").bind(r.b,r.w,new Board().fen(),now,r.id,r.again).run();return out({ok:true,fresh:true})}await db.prepare("UPDATE game_rooms SET again=? WHERE id=?").bind(s,r.id).run();return out({ok:true})}
  if(r.ended)return out({...show(r),error:"ended"},409);if(!r.w||!r.b)return out({error:"waiting"},409);
  const close=async e=>{await db.prepare("UPDATE game_rooms SET ended=?,at=? WHERE id=? AND ended=''").bind(e,now,r.id).run();return out({ok:true,end:e})};
  if(b.do==="resign")return close((s==="w"?"b":"w")+":resign");
  if(b.do==="draw"){if(r.draw&&r.draw!==s&&!b.no)return close("d:agreed");await db.prepare("UPDATE game_rooms SET draw=? WHERE id=?").bind(b.no?"":s,r.id).run();return out({ok:true})}
  // Rival ausente: con más de cinco minutos sin jugar, se puede dar por terminada.
  const B=new Board(r.fen);if(b.do==="claim"){if((B.t>0?"w":"b")===s||now-r.at<3e5)return out({error:"soon"},409);return close(s+":left")}
  // Posición repetida: la ven los dos navegadores; acá se comprueba con las jugadas guardadas.
  if(b.do==="same"){const G=new Board();for(const m of r.moves?r.moves.split(" "):[]){const L=G.gen().find(x=>uci(x)===m);if(!L||!G.play(L))return out({error:"moves"},409)}const e=G.end();return e&&!e.win?close("d:"+e.why):out({error:"no"},409)}
  if(b.do==="move"){if((B.t>0?"w":"b")!==s)return out({...show(r),error:"turn"},409);const m=String(b.move||"");if(!/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(m)||b.n!==(r.moves?r.moves.split(" ").length:0))return out({...show(r),error:"move"},409);const x=B.find(square(m.slice(0,2)),square(m.slice(2,4)),m[4]?"..nbrq".indexOf(m[4]):0);if(!x)return out({...show(r),error:"move"},409);B.play(x);const e=B.end(),end=e?(e.win>0?"w":e.win<0?"b":"d")+":"+e.why:"",z=await db.prepare("UPDATE game_rooms SET fen=?,moves=?,ended=?,draw='',at=? WHERE id=? AND fen=?").bind(B.fen(),(r.moves?r.moves+" ":"")+m,end,now,r.id,r.fen).run();return z.meta.changes?out({ok:true,end}):out({error:"turn"},409)}
  return out({error:"do"},400)}catch{return out({error:"unavailable"},503)}}
