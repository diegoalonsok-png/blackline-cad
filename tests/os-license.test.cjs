'use strict';
/* Blackline OS Pro: compra única, licencia firmada por el Worker y verificada por el sistema (Rust). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'billing/worker.js'),'utf8'),T=Math.floor(Date.now()/1000);
let n=0;const worker=async()=>(await import(path.join(root,'billing/worker.js')+'?os='+(++n))).default; // memoria nueva en cada prueba
function setup(){
 const db=new DatabaseSync(':memory:');const st=(q,a=[])=>({bind:(...b)=>st(q,b),first:async()=>db.prepare(q).get(...a)??null,all:async()=>({results:db.prepare(q).all(...a)}),run:async()=>({meta:{changes:Number(db.prepare(q).run(...a).changes)}})});
 db.exec(fs.readFileSync(path.join(root,'billing/schema.sql'),'utf8'));
 return {db,env:{DB:{prepare:q=>st(q)},SESSION_SECRET:'s',STRIPE_SECRET_KEY:'x',STRIPE_WEBHOOK_SECRET:'wh',OS_PRO_CENTS:'1999',APP_ORIGIN:'https://a',API_ORIGIN:'https://b',MAIL_FROM:'m',RESEND_API_KEY:'r'}};
}
const ID='cs_live_abcdefghijkl',paid=(o={})=>({id:ID,object:'checkout.session',mode:'payment',status:'complete',payment_status:'paid',metadata:{product:'blackline-os',lang:'es'},customer_details:{email:'Ana@X.com'},...o});
const net=(session,status=200,mails=[])=>{global.fetch=async(u,o)=>{if(String(u).includes('resend')){mails.push(JSON.parse(o.body));return new Response('{}')}return new Response(JSON.stringify(session),{status})};return mails};
const get=(W,x,q)=>W.fetch(new Request('https://b/api/os-license?session='+q,{headers:{origin:'https://a'}}),x.env);
const pubKey=raw=>crypto.createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),Buffer.from(raw,'base64url')]),format:'der',type:'spki'});
async function check(W,x,license){const [v,b,s]=license.split('.'),k=(await(await W.fetch(new Request('https://b/api/os-key'),x.env)).json()).publicKey;assert.equal(v,'BLOS1');assert.ok(crypto.verify(null,Buffer.from(v+'.'+b),pubKey(k),Buffer.from(s,'base64url')));return JSON.parse(Buffer.from(b,'base64url'))}
test('el botón abre un pago único, sin cuenta, con vuelta a la licencia',async()=>{
 const W=await worker(),x=setup();let b='';global.fetch=async(u,o)=>{b=decodeURIComponent(String(o.body));return new Response('{"url":"https://checkout.stripe.com/x"}')};
 const f=o=>W.fetch(new Request('https://b/api/os-checkout',{method:'POST',headers:{origin:o,'content-type':'application/json'},body:'{"lang":"en"}'}),x.env);
 const r=await f('https://a');assert.equal(r.status,200);assert.match((await r.json()).url,/stripe/);
 assert.match(b,/mode=payment/);assert.match(b,/\[unit_amount\]=1999/);assert.match(b,/success_url=https:\/\/a\/os\/licencia\/\?session=\{CHECKOUT_SESSION_ID\}&lang=en/);assert.doesNotMatch(b,/subscription/);
 assert.equal((await f('https://evil.com')).status,403);x.env.OS_PRO_CENTS='';assert.equal((await f('https://a')).status,404);
});
test('pagado: licencia válida, sin vencimiento, y un solo correo',async()=>{
 const W=await worker(),x=setup(),mails=net(paid());const a=await(await get(W,x,ID)).json(),b=await(await get(W,x,ID)).json();
 assert.deepEqual(await check(W,x,a.license),{plan:'pro',email:'ana@x.com',exp:4102444800});assert.equal(a.license,b.license);assert.equal(mails.length,1);assert.equal(Buffer.from(mails[0].attachments[0].content,'base64').toString(),a.license);
});
test('sin pago confirmado no hay licencia',async()=>{
 const W=await worker(),x=setup();for(const [o,st,want] of [[paid({payment_status:'unpaid'}),200,202],[paid({metadata:{}}),200,404],[paid({mode:'subscription'}),200,404],[paid({payment_intent:{latest_charge:{refunded:true}}}),200,410],[{},404,404],[{},403,502]]){net(o,st);const r=await get(W,x,ID);assert.equal(r.status,want);assert.equal((await r.json()).license,undefined)}
 assert.equal((await get(W,x,'cs_live_x/../../customers')).status,400);
});
test('el aviso firmado de Stripe entrega la licencia aunque la persona cierre la página',async()=>{
 const W=await worker(),x=setup(),mails=net({},403);
 const send=(id,type,object)=>{const b=JSON.stringify({id,type,data:{object}});return W.fetch(new Request('https://b/api/stripe-webhook',{method:'POST',body:b,headers:{'stripe-signature':`t=${T},v1=`+crypto.createHmac('sha256','wh').update(T+'.'+b).digest('hex')}}),x.env)};
 assert.equal((await send('e0','checkout.session.completed',paid({payment_status:'unpaid'}))).status,200);assert.equal(mails.length,0);
 assert.equal((await send('e1','checkout.session.completed',paid())).status,200);assert.equal(mails.length,1);
 const j=await(await get(W,x,ID)).json();assert.equal((await check(W,x,j.license)).email,'ana@x.com');
 assert.equal(x.db.prepare('SELECT COUNT(*) n FROM subscriptions').get().n,0,'no toca las suscripciones del CAD');
});
test('el sistema acepta el mismo formato que firma el Worker',async()=>{
 const fn=src.slice(src.indexOf('const OS_FOREVER'),src.indexOf('let osKeyCache'))+src.slice(src.indexOf('async function osLicense'),src.indexOf('let osOrdersReady'))+src.match(/const b64url=.*/)[0];
 const make=new Function('enc',fn+';return osLicense')(new TextEncoder()),pk=Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),Buffer.alloc(32,7)]).toString('base64'); // clave de prueba, pública a propósito
 const t=await make(pk,'a@b.c');if(process.env.VECTOR)console.log(t);assert.ok(fs.readFileSync(path.join(root,'os/blos/src/license.rs'),'utf8').includes(t),'actualizar el ejemplo de license.rs');
});
test('no hay claves privadas en el repositorio y el sistema lleva la clave pública',()=>{assert.doesNotMatch(src,/MC4CAQAwBQYDK2Vw/);assert.match(fs.readFileSync(path.join(root,'os/blos/src/license.rs'),'utf8'),/BLOS_LICENSE_KEY/)});
/* Suite: el plan anual del CAD incluye la licencia. */
const session=(x,id)=>{const p=id+'.'+(T+3600);return 'cad2d_session='+encodeURIComponent(p+'.'+crypto.createHmac('sha256',x.env.SESSION_SECRET).update(p).digest('base64url'))};
function member(x,sub='sub_1'){x.db.prepare("INSERT INTO users(id,email,created_at,trial_ends_at,stripe_customer_id) VALUES('u1','ana@x.com',?,?,'cus_1')").run(T,T);if(sub)x.db.prepare("INSERT INTO subscriptions(id,user_id,plan,status,current_period_end,updated_at) VALUES(?,'u1','pro','active',?,?)").run(sub,T+9e6,T)}
const suite=(W,x,cookie)=>W.fetch(new Request('https://b/api/suite-license',{headers:{origin:'https://a',...(cookie?{cookie}:{})}}),x.env);
const sub=(interval,status='active')=>({id:'sub_1',status,customer:'cus_1',current_period_end:T+9e6,items:{data:[{price:{id:'p',recurring:{interval}}}]}});
test('suite: sólo el plan anual ya pagado entrega la licencia',async()=>{
 const W=await worker();
 for(const [o,want] of [[sub('year'),200],[sub('month'),402],[sub('year','trialing'),202],[sub('year','canceled'),402]]){const x=setup();member(x);net(o);const r=await suite(W,x,session(x,'u1')),j=await r.json();assert.equal(r.status,want);assert.equal(!!j.license,want===200);if(j.license)assert.deepEqual(await check(W,x,j.license),{plan:'pro',email:'ana@x.com',exp:4102444800})}
 const x=setup();member(x,'');assert.equal((await suite(W,x,session(x,'u1'))).status,402);assert.equal((await suite(W,x)).status,401);
 for(const [q,ref,want] of [[1,'u1|pro-yearly',200],[0,'u1|pro-yearly',202],[1,'u1|pro',402]]){const m=setup();member(m,'mp_9');net({id:'9',external_reference:ref,summarized:{charged_quantity:q}});assert.equal((await suite(W,m,session(m,'u1'))).status,want)}
});
test('suite: al cobrarse el plan anual la licencia sale por correo una sola vez, y el mensual no la manda',async()=>{
 const W=await worker(),x=setup();member(x);let o=sub('month');const mails=[];global.fetch=async(u,q)=>{if(String(u).includes('resend')){mails.push(JSON.parse(q.body));return new Response('{}')}return new Response(JSON.stringify(o))};
 const send=id=>{const b=JSON.stringify({id,type:'customer.subscription.updated',data:{object:o}});return W.fetch(new Request('https://b/api/stripe-webhook',{method:'POST',body:b,headers:{'stripe-signature':`t=${T},v1=`+crypto.createHmac('sha256','wh').update(T+'.'+b).digest('hex')}}),x.env)};
 await send('a');assert.equal(mails.length,0);o=sub('year','trialing');await send('b');assert.equal(mails.length,0);o=sub('year');assert.equal((await send('c')).status,200);await send('d');assert.equal(mails.length,1);assert.equal(mails[0].to,'ana@x.com');
});
