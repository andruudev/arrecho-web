import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {mkdirSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {requirements,hydrateItems,calculate,nextStatuses} from './domain.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const catalog=JSON.parse(readFileSync(resolve(root,'server/catalog.json'),'utf8'));
const password=process.env.ADMIN_PASSWORD;
if(!password || password.length<12) throw Error('Configura ADMIN_PASSWORD (mínimo 12 caracteres) en .env.local. Ejecuta npm run setup.');
const dbPath=resolve(process.env.DATABASE_PATH || resolve(root,'.data/arrecho.sqlite'));
mkdirSync(dirname(dbPath),{recursive:true,mode:0o700});
const db=new DatabaseSync(dbPath);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS inventory(sku TEXT PRIMARY KEY,name TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>=0));
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, idempotency TEXT UNIQUE NOT NULL, created TEXT NOT NULL, status TEXT NOT NULL, paid INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER NOT NULL);`);
for(const tote of catalog.totes)for(const variant of catalog.variants)db.prepare('INSERT OR IGNORE INTO inventory VALUES(?,?,0)').run(`${tote.id}:${variant}`,`${tote.name} · ${variant}`);
for(const p of [...catalog.pines,...catalog.extras])db.prepare('INSERT OR IGNORE INTO inventory VALUES(?,?,0)').run(p.id,p.name);
db.prepare('DELETE FROM sessions').run();
const salt=randomBytes(16);const hash=scryptSync(password,salt,64);
const attempts=new Map();
const cookieName='arrecho_session';
function authenticated(req){const token=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);return token&&db.prepare('SELECT token FROM sessions WHERE token=? AND expires>?').get(token,Date.now());}
function json(res,status,data,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(data));}
function fail(message,status=400){throw Object.assign(Error(message),{status});}
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>100000)fail('Solicitud demasiado grande.',413);}try{return JSON.parse(data);}catch{fail('JSON inválido.');}}
function limited(req,key,max,ms){const id=key+req.socket.remoteAddress;const now=Date.now();for(const [k,v]of attempts)if(v.until<now)attempts.delete(k);const previous=attempts.get(id);const value=previous&&previous.until>now?previous:{count:0,until:now+ms};value.count++;attempts.set(id,value);if(value.count>max)fail('Demasiados intentos. Intenta más tarde.',429);}
const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
function orderRecord(row){return {id:row.id,created:row.created,status:row.status,paid:Boolean(row.paid),...JSON.parse(row.data)};}
function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
function messageFor(order){const t=order.totals;const money=n=>new Intl.NumberFormat('es-EC',{style:'currency',currency:'USD'}).format(n);return [`¡Hola, Arrecho! Pedido ${order.id}`,`Cliente: ${order.customer.name}`,`Entrega: ${order.delivery==='home'?'Domicilio':catalog.config.stand}`,...(order.delivery==='home'?[`Teléfono: ${order.customer.phone}`,`Dirección: ${order.customer.address}`,`Referencia: ${order.customer.reference}`]:[]),'',...order.items.map(i=>`${i.quantity} × ${i.name}${i.variant?' ('+i.variant+')':''}${i.pins?.length?' | Pines: '+i.pins.map(p=>`${p.quantity} ${p.name} [${p.position}]`).join(', '):''} — ${money(i.price*i.quantity)}`),`Subtotal: ${money(t.subtotal)}`,`Combo: -${money(t.discount)}`,`Envío: ${money(t.shipping)}`,`TOTAL: ${money(t.total)}`,'Pedido pendiente de confirmación. El equipo coordina disponibilidad, pago y entrega.'].join('\n');}
const server=http.createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;const method=req.method;
 if(!['GET','HEAD'].includes(method)){
   const origin=req.headers.origin;
   const allowed=new Set(process.env.PUBLIC_ORIGIN?[process.env.PUBLIC_ORIGIN]:[`http://${req.headers.host}`,`https://${req.headers.host}`]);
   if(!origin||!allowed.has(origin))fail('Origen no permitido.',403);
   if(!req.headers['content-type']?.startsWith('application/json'))fail('Se requiere JSON.',415);
 }
 if(path==='/api/stock'&&method==='GET')return json(res,200,{inventory:db.prepare('SELECT sku,quantity FROM inventory ORDER BY sku').all()});
 if(path==='/api/session'&&method==='GET')return json(res,200,{authenticated:Boolean(authenticated(req))});
 if(path==='/api/login'&&method==='POST'){
   limited(req,'login',8,15*60*1000);const data=await body(req);const candidate=clean(data.password,512);
   if(!timingSafeEqual(scryptSync(candidate,salt,64),hash))fail('Contraseña incorrecta.',401);
   db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());
   const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?)').run(token,Date.now()+8*60*60*1000);
   return json(res,200,{ok:true},{'Set-Cookie':`${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=28800${process.env.NODE_ENV==='production'?'; Secure':''}`});
 }
 if(path==='/api/logout'&&method==='POST'){
   const token=(req.headers.cookie||'').match(/(?:^|;\s*)arrecho_session=([^;]+)/)?.[1];if(token)db.prepare('DELETE FROM sessions WHERE token=?').run(token);
   return json(res,200,{ok:true},{'Set-Cookie':`${cookieName}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0`});
 }
 if(path==='/api/orders'&&method==='POST'){
   limited(req,'orders',30,60*60*1000);const raw=await body(req);
   if(typeof raw.idempotency!=='string'||! /^[\w-]{16,80}$/.test(raw.idempotency))fail('Identificador de pedido inválido.');
   const result=transaction(()=>{
    const existing=db.prepare('SELECT * FROM orders WHERE idempotency=?').get(raw.idempotency);if(existing){if(existing.status==='cancelado')fail('Este pedido fue cancelado. Vuelve a prepararlo para crear uno nuevo.',409);return orderRecord(existing);}
    if(!['stand','home'].includes(raw.delivery))fail('Entrega inválida.');
    const c=raw.customer||{};const customer={name:clean(c.name,100),phone:clean(c.phone,30),address:clean(c.address,300),reference:clean(c.reference,300)};
    if(!customer.name)fail('Escribe tu nombre.');if(raw.delivery==='home'&&(!/^[+\d\s()-]{7,20}$/.test(customer.phone)||!customer.address||!customer.reference))fail('Completa los datos de entrega.');
    if(raw.delivery==='stand'){customer.phone='';customer.address='';customer.reference='';}
    let items;try{items=hydrateItems(raw.items,catalog);}catch(e){fail(e.message);}const need=requirements(items);
    for(const [sku,n]of Object.entries(need)){const stock=db.prepare('SELECT * FROM inventory WHERE sku=?').get(sku);if(!stock||stock.quantity<n)fail(`No hay suficiente stock de ${stock?.name||sku}. Ajusta tu bolsa o consulta por WhatsApp.`,409);}
    for(const [sku,n]of Object.entries(need))db.prepare('UPDATE inventory SET quantity=quantity-? WHERE sku=?').run(n,sku);
    const order={id:'ARR-'+randomBytes(6).toString('hex').toUpperCase(),created:new Date().toISOString(),status:'nuevo',paid:false,customer,items,delivery:raw.delivery,totals:calculate(items,raw.delivery,catalog.config)};
    db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)').run(order.id,raw.idempotency,order.created,order.status,0,JSON.stringify({customer,items,delivery:order.delivery,totals:order.totals}));return order;
   });
   // Only the creator with this unguessable idempotency token receives their summary.
   return json(res,200,{id:result.id,message:messageFor(result),totals:result.totals});
 }
 if(path.startsWith('/api/admin/')){
   if(!authenticated(req))fail('Inicia sesión para continuar.',401);
   if(path==='/api/admin/data'&&method==='GET')return json(res,200,{orders:db.prepare('SELECT * FROM orders ORDER BY created DESC LIMIT 500').all().map(orderRecord),inventory:db.prepare('SELECT * FROM inventory ORDER BY name').all()});
   if(path==='/api/admin/stock'&&method==='PATCH'){
     const raw=await body(req);if(!Number.isInteger(raw.quantity)||raw.quantity<0||raw.quantity>100000)fail('Stock inválido.');
     if(!Number.isInteger(raw.expected)||raw.expected<0)fail('Versión de stock inválida.');const update=db.prepare('UPDATE inventory SET quantity=? WHERE sku=? AND quantity=?').run(raw.quantity,String(raw.sku),raw.expected);if(!update.changes)fail('El inventario cambió desde tu última consulta. Actualiza el panel antes de guardar.',409);return json(res,200,{ok:true});
   }
   if(path==='/api/admin/order'&&method==='PATCH'){
    const raw=await body(req);transaction(()=>{const row=db.prepare('SELECT * FROM orders WHERE id=?').get(raw.id);if(!row)fail('Pedido no encontrado.',404);
     if(raw.status!==undefined&&raw.status!==row.status){if(!nextStatuses[row.status]?.includes(raw.status))fail('Cambio de estado no permitido.',409);
      if(raw.status==='cancelado'){for(const [sku,n]of Object.entries(requirements(JSON.parse(row.data).items)))db.prepare('UPDATE inventory SET quantity=quantity+? WHERE sku=?').run(n,sku);}
      db.prepare('UPDATE orders SET status=? WHERE id=?').run(raw.status,row.id);
     }
     if(raw.paid!==undefined){if(typeof raw.paid!=='boolean')fail('Pago inválido.');db.prepare('UPDATE orders SET paid=? WHERE id=?').run(Number(raw.paid),row.id);}
    });return json(res,200,{ok:true});
   }
 }
 fail('Ruta no encontrada.',404);
 }catch(e){if(!e.status)console.error('Error interno en API:',e.message);if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'No se pudo procesar la solicitud. Intenta nuevamente.'});}});
server.listen(Number(process.env.API_PORT||4322),process.env.API_HOST||'127.0.0.1',()=>console.log('API Arrecho lista en puerto '+server.address().port));
