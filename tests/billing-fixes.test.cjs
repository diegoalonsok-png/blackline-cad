// Cobro: avisos de Stripe desordenados o fallidos, cancelación de Mercado Pago y regreso del pago.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),crypto=require('crypto'),vm=require('vm');
const {DatabaseSync}=require('node:sqlite');
const root=path.join(__dirname,'..'),T=Math.floor(Date.now()/1000);
const worker=async()=>(await import(path.join(root,'billing/worker.js'))).default;
function setup(){
 const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync(path.join(root,'billing/schema.sql'),'utf8'));
 const x={db,fail:null};
 const st=(q,a=[])=>({bind:(...b)=>st(q,b),first:async()=>db.prepare(q).get(...a)??null,all:async()=>({results:db.prepare(q).all(...a)}),run:async()=>{if(x.fail&&q.includes(x.fail))throw Error('D1 caída');return {meta:{changes:Number(db.prepare(q).run(...a).changes)}}}});
 x.env={DB:{prepare:q=>st(q)},SESSION_SECRET:'s',STRIPE_SECRET_KEY:'x',STRIPE_WEBHOOK_SECRET:'wh',PRICE_PRO_MONTHLY:'p1',PRICE_STUDIO_MONTHLY:'p2',APP_ORIGIN:'https://a',API_ORIGIN:'https://b',MP_ACCESS_TOKEN:'t',MP_PRICE_PRO_MONTHLY:'10'};
 db.prepare('INSERT INTO users VALUES(?,?,?,?,NULL)').run('u','u@x.com',T-9e6,T-100);return x;
}
const cookie=()=>{const p='u.'+(T+9999);return 'cad2d_session='+p+'.'+crypto.createHmac('sha256','s').update(p).digest('base64url')};
const sub=(o={})=>({id:'sub1',customer:'cus',status:'active',metadata:{user_id:'u'},items:{data:[{price:{id:'p1'},current_period_end:T+2e6}]},...o});
const ses={customer:'cus',client_reference_id:'u',subscription:'sub1'};
const send=(W,x,id,type,object)=>{const b=JSON.stringify({id,type,data:{object}});return W.fetch(new Request('https://b/api/stripe-webhook',{method:'POST',body:b,headers:{'stripe-signature':`t=${T},v1=`+crypto.createHmac('sha256','wh').update(T+'.'+b).digest('hex')}}),x.env).then(r=>r.status)};
const plan=async(W,x)=>(await(await W.fetch(new Request('https://b/api/status',{headers:{cookie:cookie()}}),x.env)).json()).plan;
const real=o=>{global.fetch=async()=>o?new Response(JSON.stringify(o)):new Response('{}',{status:403})};
test('el plan se activa en cualquier orden, con o sin lectura en Stripe',async()=>{
 const W=await worker();
 for(const api of [sub(),null])for(const rev of [false,true]){
  const x=setup();real(api);const E=[['e1','checkout.session.completed',ses],['e2','customer.subscription.created',sub()]];if(rev)E.reverse();
  for(const e of E)await send(W,x,...e);assert.strictEqual(await plan(W,x),'pro','api='+!!api+' rev='+rev);
 }
});
test('checkout.session.completed solo alcanza para activar',async()=>{const W=await worker(),x=setup();real(sub({items:{data:[{price:{id:'p2'},current_period_end:T+2e6}]}}));assert.strictEqual(await send(W,x,'e','checkout.session.completed',ses),200);assert.strictEqual(await plan(W,x),'studio')});
test('un aviso viejo no pisa el estado real',async()=>{const W=await worker(),x=setup();real(sub());await send(W,x,'a','customer.subscription.updated',sub());await send(W,x,'b','customer.subscription.created',sub({status:'incomplete'}));assert.strictEqual(await plan(W,x),'pro')});
test('baja: vuelve a gratis',async()=>{const W=await worker(),x=setup();real(sub());await send(W,x,'a','customer.subscription.updated',sub());await send(W,x,'b','customer.subscription.deleted',sub({status:'canceled'}));assert.strictEqual(await plan(W,x),'free')});
test('si falla la base, el reintento se procesa; y el repetido no rompe',async()=>{const W=await worker(),x=setup();real(sub());x.fail='INSERT INTO subscriptions';assert.strictEqual(await send(W,x,'a','customer.subscription.created',sub()),500);x.fail=null;assert.strictEqual(await send(W,x,'a','customer.subscription.created',sub()),200);assert.strictEqual(await plan(W,x),'pro');assert.strictEqual(await send(W,x,'a','customer.subscription.created',sub()),200)});
test('suscripción de otro producto: se ignora',async()=>{const W=await worker(),x=setup();const o=sub({customer:'otro',metadata:{}});real(o);assert.strictEqual(await send(W,x,'a','customer.subscription.created',o),200);assert.strictEqual(await plan(W,x),'free')});
test('cancelar en Mercado Pago no se traba con una vieja y avisa si la vigente falla',async()=>{
 const W=await worker();
 for(const broken of [false,true]){
  const x=setup(),ins=x.db.prepare('INSERT INTO subscriptions VALUES(?,?,?,?,?,?)');ins.run('mp_viejo','u','pro','active',T-5,T);ins.run('mp_vivo','u','pro','active',T+2e6,T);
  const st={viejo:'cancelled',vivo:'authorized'};
  global.fetch=async(u,o={})=>{const id=u.split('/').pop();if(o.method==='PUT'){if(st[id]==='cancelled'||broken)return new Response('{"message":"no"}',{status:400});st[id]='cancelled'}return new Response(JSON.stringify({id,external_reference:'u|pro',status:st[id]}))};
  const go=()=>W.fetch(new Request('https://b/api/mp-cancel',{method:'POST',headers:{origin:'https://a',cookie:cookie()},body:'{}'}),x.env).then(r=>r.status);
  assert.strictEqual(await go(),broken?502:200);if(!broken){assert.strictEqual(st.vivo,'cancelled');assert.strictEqual(await go(),200,'cancelar dos veces');assert.strictEqual(await plan(W,x),'pro','lo pagado se respeta')}
 }
});
const post=(W,x,p,b={})=>W.fetch(new Request('https://b'+p,{method:'POST',headers:{origin:'https://a',cookie:cookie(),'content-type':'application/json'},body:JSON.stringify(b)}),x.env);
test('no deja contratar dos veces, por ninguno de los dos medios',async()=>{const W=await worker(),x=setup();x.db.prepare('INSERT INTO subscriptions VALUES(?,?,?,?,?,?)').run('sub_1','u','pro','active',T+2e6,T);
 for(const p of ['/api/checkout','/api/mp-checkout'])assert.strictEqual((await post(W,x,p,{plan:'pro'})).status,409,p);
 const j=await(await W.fetch(new Request('https://b/api/status',{headers:{cookie:cookie()}}),x.env)).json();assert.strictEqual(j.billing,'stripe');assert.strictEqual(j.studentDiscount,0)});
test('Mercado Pago recibe el correo que indica el comprador',async()=>{const W=await worker(),x=setup();const got=[];
 global.fetch=async(u,o)=>{const b=JSON.parse(o.body);got.push(b.payer_email);return new Response(JSON.stringify({id:'p',...b,init_point:'https://mp/x'}))};
 await post(W,x,'/api/mp-checkout',{plan:'pro'});await post(W,x,'/api/mp-checkout',{plan:'pro',payerEmail:' Otro@MP.com '});assert.deepStrictEqual(got,['u@x.com','otro@mp.com']);
 assert.strictEqual((await post(W,x,'/api/mp-checkout',{plan:'pro',payerEmail:'mal'})).status,400)});
test('si el cliente guardado de Stripe ya no existe, la compra sigue',async()=>{const W=await worker(),x=setup();x.db.exec("UPDATE users SET stripe_customer_id='viejo'");
 global.fetch=async(u,o)=>String(o.body).includes('customer=viejo')?new Response('{"error":{"message":"No such customer"}}',{status:400}):new Response('{"url":"https://checkout.stripe.com/x"}');
 const r=await post(W,x,'/api/checkout',{plan:'pro'});assert.strictEqual(r.status,200);assert.match((await r.json()).url,/stripe/)});
test('si el correo de acceso no sale, se avisa',async()=>{const W=await worker(),x=setup();for(const ok of [true,false]){global.fetch=async()=>new Response('{}',{status:ok?200:500});assert.strictEqual((await post(W,x,'/auth/request',{email:'n@x.com'})).status,ok?200:502)}});
test('se puede comprar también desde www, y no desde otros sitios',async()=>{const W=await worker(),x=setup();let b='';global.fetch=async(u,o)=>{b=String(o.body);return new Response('{"url":"https://checkout.stripe.com/x"}')};
 const f=o=>W.fetch(new Request('https://b/api/checkout',{method:'POST',headers:{origin:o,cookie:cookie(),'content-type':'application/json'},body:'{"plan":"pro"}'}),x.env);
 const r=await f('https://www.a');assert.strictEqual(r.status,200);assert.strictEqual(r.headers.get('access-control-allow-origin'),'https://www.a');assert.match(b,/success_url=https%3A%2F%2Fwww\.a/);
 assert.strictEqual((await f('https://evil.com')).status,403);assert.strictEqual((await f('https://www.evil.a')).status,403)});
async function back(query,plans,last){
 const ev=[],toasts=[],ss=new Map(last?[['cad2d-last-checkout',JSON.stringify(last)]]:[]);let n=0;
 const el=()=>({style:{},setAttribute(){},append(){},remove(){},classList:{add(){}}});
 const ctx={URLSearchParams,URL,Date,JSON,console,location:{search:query,pathname:'/',hash:'',href:'https://a/'},history:{replaceState(){}},
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},sessionStorage:{getItem:k=>ss.get(k)??null,setItem:(k,v)=>ss.set(k,v),removeItem:k=>ss.delete(k)},
  document:{readyState:'complete',documentElement:{lang:'es'},head:el(),body:el(),createElement:el,getElementById:()=>null,querySelector:()=>null,addEventListener(){}},
  fetch:async()=>({ok:true,json:async()=>({plan:plans[Math.min(n++,plans.length-1)],email:'a@b.c'})}),setTimeout:f=>setImmediate(f),setInterval(){}};
 ctx.window=ctx;ctx.globalThis=ctx;ctx.addEventListener=()=>{};ctx.CAD2D_AUTH_CONFIG={statusUrl:'https://api/api/status',loginUrl:'https://api/l',checkoutUrl:'https://api/c',enforce:true};
 ctx.cad2dTrack=(k,v)=>ev.push([k,v]);ctx.CAD2D_CORE={toast:t=>toasts.push(t)};
 vm.runInNewContext(fs.readFileSync(path.join(root,'cad-plan.js'),'utf8'),ctx);
 for(let i=0;i<200;i++)await new Promise(r=>setImmediate(r));
 return {ev:ev.filter(e=>e[0]==='purchase'),toasts};
}
test('al volver del pago solo se confirma cuando lo dice el servidor',async()=>{
 const last={plan:'pro',currency:'ARS',value:7990};
 let r=await back('?pago=ok',['free'],last);assert.strictEqual(r.ev.length,0);assert.ok(!r.toasts.some(t=>/activo\./.test(t)));assert.match(r.toasts.at(-1),/todavía no figura/);
 r=await back('?pago=ok',['trial','trial','trial','pro'],last);assert.strictEqual(r.ev.length,1);assert.strictEqual(r.ev[0][1].currency,'ARS');assert.strictEqual(r.ev[0][1].value,7990);assert.match(r.toasts.at(-1),/ya está activo/);
 r=await back('?pago=ok?preapproval_id=1',['pro'],last);assert.strictEqual(r.ev.length,1);
 r=await back('?pago=cancelado',['pro'],last);assert.strictEqual(r.ev.length,0);assert.match(r.toasts.at(-1),/cancelado/);
});
