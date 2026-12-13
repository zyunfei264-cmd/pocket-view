'use strict'
const categories=['餐饮','购物','交通','居家','娱乐','健康','学习','其他']
const rules=[
/餐|饭|吃|麦当劳|肯德基|咖啡|奶茶|烧烤|火锅|水果|面包|外卖|美团|饿了么|茶饮|星巴克|小吃|饮料|拉面|早餐|菜|瑞幸|汉堡|午膳|食堂|零食|喜茶|鸡蛋|蛋糕|披萨|牛奶|饮品|沙县|蜜雪|面馆|超市买菜/,
/购物|买|淘宝|拼多多|衣|鞋|京东|优衣库|超市|便利店|天猫|盒马|山姆|包包|日用品|商场|美妆/,
/交通|地铁|公交|火车|高铁|机票|打车|滴滴|骑行|单车|加油|停车|出租车|出行|车费|动车|车票|高速费|充电桩/,
/居家|房租|水费|电费|水电|燃气|物业|家具|话费|网费|宽带|家政|洗衣/,
/娱乐|电影|游戏|乐园|会员|演唱会|健身|KTV|旅游|旅行|酒店|门票|网吧|运动|唱歌/i,
/药|医院|看病|就医|挂号|诊所|医疗|体检|健康/,
/学习|书|课程|教育|学费|培训|文具/]
function classify(text){
 for(const i of [2,3,5,6,4,0,1])if(rules[i].test(text))return i
 return 7
}
const pad=n=>String(n).padStart(2,'0')
const day=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
function shift(date,n=0,m=0){let [y,mo,d]=date.split('-').map(Number);return day(new Date(y,mo-1+m,d+n))}
function cents(v){
 if(!/^\d{1,8}(\.\d{1,2})?$/.test(String(v)))return 0
 return Math.round(Number(v)*100)
}
function spokenAmount(text){
 const digits='零一二三四五六七八九'
 const digit=c=>digits.indexOf(c.replace('两','二').replace('〇','零'))
 function integer(s){
  if(!/[十百千万]/.test(s))return [...s].map(digit).join('')
  let value=0,group=0,num=0
  for(const c of s){
   if(c==='万'){value=(group+num)*10000;group=0;num=0;continue}
   const unit={千:1000,百:100,十:10}[c]
   if(unit){group+=(num||1)*unit;num=0}
   else num=digit(c)
  }
  return String(value+group+num)
 }
 // 只转换金额位置的中文数字，保留「买两杯咖啡」中的数量。
 return text.replace(/([零〇一二两三四五六七八九十百千万]+)(?:点([零〇一二三四五六七八九]+))?(?=\s*(?:元|块|圆|[。!！,，]?$))/g,
  (_,whole,fraction)=>integer(whole)+(fraction?'.'+integer(fraction):''))
  .replace(/(\d+)\s*(?:元|块|圆)\s*(半|[零一二两三四五六七八九\d]{1,2})(?:([毛角])(?:([零一二两三四五六七八九\d])分?)?|(分))?(?=\s*(?:钱|[。!！,，]?$))/g,
   (_,whole,fraction,jiao,fen,onlyFen)=>{
    let decimals=fraction==='半'?'5':fraction+(fen||'')
    if(onlyFen)decimals=decimals.padStart(2,'0')
    return whole+'.'+decimals.replace(/[零一二两三四五六七八九]/g,digit)+'元'
   })
  .replace(/(元|块|圆)钱/g,'$1')
}
function parseLine(raw,now=new Date()){
 const text=spokenAmount(raw.normalize('NFKC').trim().replace(/[,，](?=\d{3}(?:\D|$))/g,''))
 if(/退款|收款成功|已收入|转入|到账|退款成功|收入/.test(text))throw Error('目前只记录支出，请核对这笔款项')
 const today=day(now),dateMatch=text.match(/(?:(\d{4})[年/-])?(\d{1,2})[月/-](\d{1,2})[日号]?|今天|昨天|前天|昨日|今日/)
 let date=today
 if(dateMatch){
  let [word,y,m,d]=dateMatch
  date=m?[y||today.slice(0,4),pad(m),pad(d)].join('-'):shift(today,word==='前天'?-2:word.includes('昨')?-1:0)
  if(shift(date)!==date||date>today||date<'1900-01-01')throw Error('请填写有效的消费日期，不能晚于今天')
 }
 const timeMatch=text.match(/(?:[01]?\d|2[0-3]):[0-5]\d(?::\d\d)?/)
 const time=timeMatch?timeMatch[0].split(':').slice(0,2).map(pad).join(':'):now.toTimeString().slice(0,5)
 let body=text.replace(dateMatch?.[0]||'','').replace(timeMatch?.[0]||'','').trim()
 const amounts=Array.from(body.matchAll(/(?:[¥￥]|人民币|消费了?|支付了?|花了?|扣款|实付|付款|支出|金额|付了?)?[\s:]*\d+(?:\.\d+)?\s*(?:元|块钱?|圆)?/g))
 const marked=amounts.filter(a=>/[¥￥元块圆支花付费扣额]/.test(a[0]))
 const chosen=marked.length===1?marked[0]:amounts.length===1?amounts[0]:null
 if(!chosen)throw Error(amounts.length?'一次请只输入一笔消费和一个金额':'请加上金额，例如“午饭花了25元”')
 const value=cents(chosen[0].match(/\d+(?:\.\d+)?/)[0])
 if(!value)throw Error('请输入大于零的金额，最多两位小数')
 const name=body.replace(chosen[0],' ').replace(/微信支付|支付宝|微信|付款成功|支付成功|消费了?|支出|支付了?|花费了?|花了|实付|付款|商户名称|交易商户|收款方|金额|共计|人民币|扣款|成功/g,' ').replace(/^[在到向给\s:，,。-]+|[\s:，,。-]+$/g,'').replace(/\s+/g,' ').slice(0,40)
 const cat=classify(name)
 return {value,date,time,name:name||categories[cat],cat}
}
function example(today){
 const rows=[]
 function add(name,amount,ago,time){
  rows.push({id:'demo'+rows.length,name,value:cents(amount),cat:classify(name),date:shift(today,-ago),time})
 }
 add('瑞幸咖啡',16.5,0,'13:20')
 add('午餐 · 麦当劳',32,0,'12:15')
 add('地铁出行',4,0,'08:42')
 add('全家便利店',18.8,0,'08:05')
 add('盒马鲜生',126.8,1,'19:22')
 add('滴滴出行',28.5,1,'18:08')
 add('星巴克',36,1,'15:26')
 const list=[['晚餐 · 海底捞',268],['电影票',89.9],['电费',175],['京东购物',269],['美团外卖',46.8],['高铁票',146.5],['周末聚餐',328],['优衣库',299],['山姆超市',216.8],['午饭',38],['健身房',199],['书店',66],['停车费',20],['物业费',285],['便利店',35.6],['药店',39],['喜茶',19.9],['火锅',188]]
 for(let i=2;i<370;i++){
  const [name,v]=list[(i-2)%list.length]
  add(name,v,i,'18:30')
  add(i%2?'早餐':'午餐',i%2?12:36.5,i,i%2?'08:10':'12:25')
 }
 return {rows,budgets:{},limit:500000}
}
function total(rows){return rows.reduce((s,r)=>s+r.value,0)}
function dayBudget(monthRows,cap,date){
 const spent=total(monthRows.filter(r=>r.date===date))
 if(!cap)return {spent,available:null}
 const [y,m,d]=date.split('-').map(Number)
 const days=new Date(y,m,0).getDate()-d+1
 const before=total(monthRows.filter(r=>r.date<date))
 // 先按日初剩余预算分配额度，当天每笔消费全额扣减。
 const allowance=Math.floor((cap-before)/days)
 return {spent,available:Math.max(0,allowance-spent)}
}
function parts(rows){return categories.map((name,cat)=>({cat,name,value:total(rows.filter(r=>r.cat===cat))})).filter(x=>x.value).sort((a,b)=>b.value-a.value)}
if(typeof module!=='undefined')module.exports={parseLine,cents,day,shift,example,total,parts,classify,dayBudget}

// 按相同记录的出现次数去重，保留同一时刻的多笔相同消费。
function importRows(text,existing,cats=categories,toCents=cents){
 const lines=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
 if(lines.shift()!=='日期,时间,商家或用途,分类,支出金额（元）')throw Error('请选择随手账导出的 CSV')
 const key=r=>JSON.stringify([r.date,r.time,r.name,r.cat,r.value])
 const counts=new Map(),rows=[]
 for(const r of existing)counts.set(key(r),(counts.get(key(r))||0)+1)
 for(const line of lines){
  const fields=Array.from(line.matchAll(/"((?:[^"]|"")*)"(?=,|$)/g))
  if(fields.length!==5||fields.map(m=>m[0]).join(',')!==line)throw Error('CSV 格式错误')
  const [date,time,name,cat,value]=fields.map(m=>m[1].replaceAll('""','"'))
  const r={date,time,name:name.replace(/^'(?=\s*[=+@-])/,'') ,cat:cats.indexOf(cat),value:toCents(value)}
  const k=key(r)
  if(counts.get(k))counts.set(k,counts.get(k)-1)
  else rows.push({...r,id:crypto.randomUUID()})
 }
 return rows
}
if(typeof module!=='undefined')module.exports.importRows=importRows
