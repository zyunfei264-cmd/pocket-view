const {test}=require('node:test')
const assert=require('node:assert/strict')
const {importRows}=require('../ledger')
const csv='日期,时间,商家或用途,分类,支出金额（元）\r\n"2026-01-01","12:00","午饭,""A""","餐饮","12.50"'
test('CSV 保留引号、相同消费和重复导入幂等性',()=>{
 const twice=csv+'\n'+csv.split('\n')[1]
 const rows=importRows(twice,[])
 assert.equal(rows.length,2)
 assert.equal(rows[0].name,'午饭,"A"')
 assert.equal(importRows(twice,rows).length,0)
 assert.equal(importRows(twice,rows.slice(1)).length,1)
})
test('数据库隔离、两端同步、过期写入和注销',{skip:!process.env.TEST_DB},async t=>{
 const {start,pool}=require('../server')
 const server=await start(0)
 if(!server.listening)await require('node:events').once(server,'listening')
 const name=crypto.randomUUID().slice(0,24),password=crypto.randomUUID()
 t.after(async()=>{
  server.close()
  await pool.query('DELETE FROM pv_books WHERE name IN ($1,$2)',[name,name+'b'])
  await pool.end()
 })
 function client(){
  let cookie=''
  return async(route,data={},status=200)=>{
   const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+route,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)})
   assert.equal(res.status,status)
   cookie=res.headers.get('set-cookie')?.split(';')[0]??cookie
   return res.json()
  }
 }
 const a=client(),b=client(),other=client()
 await a('read',{},401)
 await a('register',{name,password})
 await b('login',{name,password:password+'x'},401)
 await b('login',{name,password})
 await other('register',{name:name+'b',password})
 const data=await a('read')
 data.book.rows=importRows(csv,[])
 data.book.budgets['2026-01']=250000
 await a('save',data)
 await b('save',data,409)
 assert.deepEqual((await b('read')).book,data.book)
 await other('save',data,400)
 assert.equal((await other('read')).book.rows.length,0)
 await a('logout')
 await a('read',{},401)
})
