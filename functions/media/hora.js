// Zona horaria de quien pregunta, según Cloudflare. La usa Blackline OS para poner el reloj en hora la primera vez. No se guarda nada.
export const onRequestGet = ({ request }) => new Response(JSON.stringify({ zona: request.cf?.timezone || '' }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
