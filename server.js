'use strict'
const http=require('node:http')
const fs=require('node:fs')
const crypto=require('node:crypto')
const derive=require('node:util').promisify(crypto.scrypt)
const {Pool}=require('pg')
if(!process.env.POSTGRES_PASSWORD) process.loadEnvFile(require('node:os').homedir()+'/.pocket-view/db.env')
const pool=new Pool({host:'127.0.0.1',database:'pocketview',user:'pocketview',password:process.env.POSTGRES_PASSWORD,connectionTimeoutMillis:4000})
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const random=()=>crypto.randomBytes(32).toString('hex')
const assets=['index.html','phone.html','app.js','ledger.js','icons.js','sync.js','style.css','layout.css','logo.svg','lake.svg']
const amount=n=>Number.isInteger(n)&&n>0&&n<1e10
function valid(b){
 if(!b||!Array.isArray(b.rows)||!b.budgets||b.budgets.constructor!==Object||
    !(b.limit===0||amount(b.limit))||b.rows.length>50000)return false
 const ids=new Set()
 return Object.entries(b.budgets).every(([k,v])=>/^\d{4}-(0[1-9]|1[012])$/.test(k)&&amount(v))&&
 b.rows.every(r=>r&&typeof r.id==='string'&&/^[\w-]{1,80}$/.test(r.id)&&!ids.has(r.id)&&ids.add(r.id)&&
 typeof r.name==='string'&&r.name.trim()&&r.name.length<=40&&amount(r.value)&&
 Number.isInteger(r.cat)&&r.cat>=0&&r.cat<8&&typeof r.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)&&
 typeof r.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&r.date>='1900-01-01'&&
 Number.isFinite(Date.parse(r.date))&&new Date(r.date).toISOString().startsWith(r.date))
}
let attempts=0
setInterval(()=>attempts=0,60000).unref()
async function handle(req,res){
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'")
 const host=req.headers.host
 if(!['localhost','127.0.0.1'].includes(host?.split(':')[0])||
 (req.headers.origin&&req.headers.origin!=='http://'+host))return send(403,{})
 const path=req.url.split('?')[0].slice(1)||'index.html'
 if(assets.includes(path)){
  const mime={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}
  res.setHeader('Content-Type',mime[path.split('.').pop()]+'; charset=utf-8')
  return res.end(fs.readFileSync(__dirname+'/'+path,'utf8').replace('<html lang="zh-CN">','<html lang="zh-CN" data-server>'))
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(404,{})
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;if(raw.length>8000000)return send(413,{error:'账本过大'})}
 let data
 try{data=JSON.parse(raw)}catch{return send(400,{})}
 if(!data||typeof data!=='object')return send(400,{})
 const token=hash(req.headers.cookie?.match(/(?:^|; *)pv=([a-f0-9]{64})/)?.[1]||'')
 const cookie=(s,ttl)=>res.setHeader('Set-Cookie','pv='+s+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+ttl)
 if(path==='api/logout'){
  await pool.query('DELETE FROM pv_sessions WHERE token=$1',[token])
  cookie('',0);return send(200,{})
 }
 if(['api/register','api/login'].includes(path)){
  if(++attempts>30)return send(429,{error:'请稍后再试'})
  const {name,password}=data
  if(typeof name!=='string'||!/^[-\w\u4e00-\u9fff]{2,32}$/.test(name)||typeof password!=='string'||password.length<10||password.length>128)
   return send(400,{error:'用户名用 2–32 位中文、字母、数字、下划线或短横线，密码用 10–128 位'})
  const user=(await pool.query('SELECT salt,digest FROM pv_books WHERE name=$1',[name])).rows[0]
  const salt=user?.salt||random(),digest=await derive(password,salt,64)
  if(path==='api/register'){
   const result=await pool.query('INSERT INTO pv_books(name,salt,digest) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[name,salt,digest])
   if(!result.rowCount)return send(409,{error:'用户名已存在'})
  }else if(!user||!crypto.timingSafeEqual(digest,user.digest))return send(401,{error:'用户名或密码错误'})
  const secret=random()
  await pool.query('DELETE FROM pv_sessions WHERE expires<=now() OR token=$1',[token])
  await pool.query("INSERT INTO pv_sessions VALUES($1,$2,now()+interval '7 days')",[hash(secret),name])
  cookie(secret,604800);return send(200,{})
 }
 const session=(await pool.query('SELECT name FROM pv_sessions WHERE token=$1 AND expires>now()',[token])).rows[0]
 if(!session)return send(401,{error:'请重新登录'})
 const {name}=session
 if(path==='api/read'){
  const row=(await pool.query('SELECT name,version,book FROM pv_books WHERE name=$1',[name])).rows[0]
  return send(200,row)
 }
 if(path==='api/save'){
  if(data.name!==name||!Number.isInteger(data.version)||!valid(data.book))return send(400,{error:'账号或账本格式有误，请刷新核对'})
  const result=await pool.query('UPDATE pv_books SET book=$1,version=version+1 WHERE name=$2 AND version=$3 RETURNING version',[data.book,name,data.version])
  return result.rowCount?send(200,result.rows[0]):send(409,{error:'其他设备已更新，未保存。请关闭弹窗并刷新后重试'})
 }
 send(404,{})
}
async function start(port=3210){
 await pool.query(`CREATE TABLE IF NOT EXISTS pv_books(
 name text PRIMARY KEY,salt text NOT NULL,digest bytea NOT NULL,version integer NOT NULL DEFAULT 0,
 book jsonb NOT NULL DEFAULT '{"rows":[],"budgets":{},"limit":0}');
 CREATE TABLE IF NOT EXISTS pv_sessions(token text PRIMARY KEY,name text REFERENCES pv_books ON DELETE CASCADE,expires timestamptz NOT NULL)`)
 const server=http.createServer((req,res)=>handle(req,res).catch(()=>{res.writeHead(500);res.end('{}')}))
 return server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port))
}
if(require.main===module)start().catch(e=>{console.error('数据库连接失败',e.code);process.exitCode=1})
module.exports={start,pool}
