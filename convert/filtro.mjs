/* Blackline · qué no entra en la galería de bloques (1 ene 2027): desnudos, sexo y juguetes sexuales.
   La imagen se revisa en el equipo de la persona, con una red abierta; no se manda a ningún lado. */
const plano=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const NO=/\b(?:desnud\w*|nudes?|nudity|naked|porn\w*|xxx|nsfw|sex|sexo|sexual(?:es)?|sexy|eroti\w*|dildos?|consolador(?:es)?|vibrador(?:es)?|vibrators?|sex ?toys?|juguetes? (?:sexual(?:es)?|erotic\w*)|butt ?plugs?|plug anal|anal|penes?|penis(?:es)?|vaginas?|vulvas?|genital(?:es)?|genitals?|tetas|boobs|hentai|fetich\w*|fetish\w*|bdsm|munecas? inflables?|orgasm\w*|masturba\w*)\b/;
/** ¿El nombre o el pedido habla de algo sexual? */
export const textoProhibido=s=>NO.test(plano(s));
/** Con las notas de la red, de 0 a 1. */
export const imagenProhibida=n=>(n.Porn||0)+(n.Hentai||0)>.5||(n.Sexy||0)>.6||(n.Porn||0)+(n.Hentai||0)+(n.Sexy||0)>.7;
/** {ok} o {ok:false,motivo:'sexual'|'sin-revisar'}. canvas: la foto. Si no se puede revisar, no entra. */
export async function revisar(canvas,nombre=''){if(textoProhibido(nombre))return {ok:false,motivo:'sexual'};try{const {mirar}=await import('/assets/filtro/contenido-1.mjs'),n=await mirar(canvas);return imagenProhibida(n)?{ok:false,motivo:'sexual',notas:n}:{ok:true,notas:n}}catch(e){console.warn('FILTRO',e);return {ok:false,motivo:'sin-revisar'}}}
