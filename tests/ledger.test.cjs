const {test}=require('node:test')
const assert=require('node:assert/strict')
const {parseLine,cents,shift,example,total,parts,dayBudget}=require('../ledger.js')
const parse=s=>parseLine(s,new Date(2026,0,1,14,32))
test('跨年日期及交通分类',()=>assert.deepEqual(parse('昨天打车花了26.50元'),{value:2650,name:'打车',cat:2,time:'14:32',date:'2025-12-31'}))
test('餐饮识别',()=>assert.equal(parse('午饭花了25元').cat,0))
test('复制支付文字',()=>assert.equal(parse('微信支付 商户名称：美团外卖 金额：￥32.00').name,'美团外卖'))
test('避免重复金额与非法日期',()=>{for(const s of ['午饭25元晚饭32元','午饭','早餐0元','退款30元','2月30日打车25元','咖啡9.888元'])assert.throws(()=>parse(s))})
test('闰年',()=>assert.equal(shift('2024-03-01',-1),'2024-02-29'))
test('金额精度',()=>assert.equal(cents('0.10')+cents('0.20'),30))
test('听写中文金额与角分',()=>{
 for(const [line,value] of [['午饭花了二十五元。',2500],['昨天打车二十六块五',2650],['咖啡十八块五毛六分',1856],['早餐十元五分',1005],['买两杯咖啡花了三十块钱',3000],['买菜35块8',3580],['奶茶十二点五元',1250]]){
  assert.equal(parse(line).value,value,line)
 }
 assert.equal(parse('买两杯咖啡花了三十块钱').name,'买两杯咖啡')
 assert.throws(()=>parse('早餐十块，午饭二十五元'))
})
test('分类合计等于总支出',()=>{const {rows}=example('2026-12-13');assert.equal(total(parts(rows)),total(rows))})
test('今日额度按日初余额均分，新增支出全额扣除，忽略以后日期',()=>{
 const date='2026-12-13',rows=[{date:'2026-12-12',value:254630},{date,value:7130},{date:'2026-12-14',value:3600}]
 assert.deepEqual(dayBudget(rows,500000,date),{spent:7130,available:5784})
 assert.equal(dayBudget([...rows,{date,value:2650}],500000,date).available,3134)
})
test('未设预算与额度用尽分别显示',()=>{
 const date='2026-12-01',rows=[{date,value:2000}]
 assert.equal(dayBudget(rows,0,date).available,null)
 assert.equal(dayBudget(rows,31000,date).available,0)
})
test('闰年二月倒数第二日和月末按实际天数分配到分',()=>{
 assert.equal(dayBudget([],10001,'2024-02-28').available,5000)
 assert.equal(dayBudget([],10001,'2024-02-29').available,10001)
})
