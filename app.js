'use strict'
const $=s=>document.querySelector(s)
const main=$('#main'),modal=$('#modal')
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const today=()=>day(new Date()),thisMonth=()=>today().slice(0,7)
const pages=['总览','统计','预算'],symbols=['home','stats','wallet']
const ns='suishou.v1.'
let demo=true,db,page=0,focusDay=today(),period=1,hidden=false,search='',filter=-1,draft='',timer
const key=()=>ns+(demo?'sample':'personal')
function read(){
 const raw=localStorage.getItem(key())
 db=raw?JSON.parse(raw):demo?example(today()):{rows:[],budgets:{},limit:0}
 if(!raw&&demo)localStorage.setItem(key(),JSON.stringify(db))
}
function persist(next){
 try{
  if(localStorage.getItem(key())!==null&&JSON.stringify(db)!==localStorage.getItem(key())){read();toast('另一个窗口更新了账本，请重新核对');return false}
  localStorage.setItem(key(),JSON.stringify(next))
  db=next;return true
 }catch{toast('未能保存，请检查浏览器的存储权限和剩余空间');return false}
}
function toast(msg){
 clearTimeout(timer);$('#toast').textContent=msg;$('#toast').className='show'
 timer=setTimeout(()=>$('#toast').className='',3200)
}
function money(v){return hidden?'••••':(v/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})}
const yuan=v=>'¥'+money(v),month=()=>focusDay.slice(0,7)
const getRows=prefix=>db.rows.filter(r=>r.date.startsWith(prefix)).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))
const limit=()=>db.budgets[month()]??db.limit
const btn=(doit,content,cls='',label='')=>`<button type="button" data-do="${doit}" class="${cls}" ${label?'aria-label="'+label+'"':''}>${content}</button>`
function options(selected,all=false){return (all?'<option value="-1">全部分类</option>':'')+categories.map((n,i)=>`<option value="${i}" ${i===selected?'selected':''}>${n}</option>`).join('')}
function navigate(p){
 page=p;period=1;search='';filter=-1;render();window.scrollTo(0,0)
}
function dateTitle(s,p=1){return s.slice(0,4)+'年'+(p>1?'':Number(s.slice(5,7))+'月')+(p===0?Number(s.slice(-2))+'日':'')}
function picker(){
 return `<div class="picker">${btn('prev',icon('back',17),'','上一'+['天','月','年'][period])}${btn('pick',icon('calendar',17)+dateTitle(focusDay,period))}${btn('next',icon('next',17),'','下一'+['天','月','年'][period])}</div>`
}
let cancelVoice=()=>{}
window.addEventListener('pagehide',()=>cancelVoice())
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelVoice()})
document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelVoice()})
function render(){
 cancelVoice()
 document.title='随手账 · '+pages[page]
 $('nav').innerHTML=pages.map((n,i)=>btn('page'+i,icon(symbols[i],18)+n,i===page?'active':'')).join('')
 $('#book').innerHTML=icon('book',18)+(demo?'示例账本':'我的账本')+icon('down',15)
 $('#add').innerHTML=icon('plus')+'记一笔'
 const rows=getRows(month()),spent=total(rows)
 const title=['消费总览','消费统计','月度预算'][page]
 main.innerHTML=`<div class="heading"><h1>${title}</h1>${picker()}</div>`+
 [()=>overview(rows,spent),stats,()=>budgetPage(rows,spent)][page]()+`<footer>${demo?'正在体验示例账本，试记内容与个人记录分开保存。'+btn('personal','切换到我的账本','link'):'账单仅保存在此浏览器，清理浏览器数据前请先导出。'}</footer>`
 if(page===1)showBills()
 if(page===0){
  const hint=/Windows/.test(navigator.userAgent)?'也可在输入框按 Win + H 听写。':'也可点键盘上的麦克风听写。'
  cancelVoice=bindVoice($('#quick'),window.SpeechRecognition||window.webkitSpeechRecognition,hint)
 }else cancelVoice=()=>{}
}
function overview(rows,spent){
 const current=month()===thisMonth()
 const latest=rows.slice(0,8)
 const ref=current?today():focusDay
 const daily=dayBudget(rows,limit(),ref)
 const dayLabel=current?'今日':+ref.slice(8)+'日'
 return `<div class="overview">
 <section class="hero"><div class="row">${current?'本月':+month().slice(5)+'月'}支出（元）${btn('hide',icon(hidden?'hide':'eye',19),'',hidden?'显示金额':'隐藏金额')}</div>
 <div class="amount">${money(spent)}</div>
 <div class="sub"><div>${dayLabel}支出<strong>${yuan(daily.spent)}</strong></div><div title="日初剩余月预算按剩余天数均分，再扣除当天支出">${dayLabel}可用余额<strong>${daily.available===null?'未设预算':yuan(daily.available)}</strong></div></div></section>
 ${budgetCard(spent)}
 <form id="quick" class="card quick">
 <label for="line">${icon('spark',23)}一句话记账</label>
 <input id="line" maxlength="220" autocomplete="off" placeholder="试试输入「昨天午饭花了 25 元」" value="${esc(draft)}">
 <button type="button" id="speak" aria-pressed="false" aria-describedby="speechStatus" title="使用浏览器语音识别，语音可能由浏览器在线处理">${icon('mic',18)}<span>语音输入</span></button>
 <button class="primary" type="submit">识别记账</button>
 <small role="status" id="speechStatus"></small></form>
 </div>
 <section class="card lower"><div class="between"><h2>最近账单</h2>${rows.length>latest.length?btn('allBills','查看全部'+icon('next',15),'link'):''}</div>${list(latest)}</section>`
}
function budgetCard(spent){
 const cap=limit(),over=cap&&spent>cap
 const percent=cap?Math.floor(spent/cap*100):0
 return `<section class="card budget"><div class="between"><h2>月度预算</h2>${btn('editBudget',icon('edit',16)+(cap?'调整':'设置'),'link')}</div>
 <div class="budgetBody ${over?'over':''}"><div class="ring" style="--pct:${Math.min(100,percent)}%"><div><strong>${cap?(percent>999?'999+':percent)+'%':'—'}</strong><small>${cap?'已使用':'未设置'}</small></div></div>
 <div>${cap?`<small>${over?'已超出':'剩余预算'}</small><b>${yuan(Math.abs(cap-spent))}</b><small>总预算　${yuan(cap)}</small>`:btn('editBudget','设置本月预算','soft')}</div></div></section>`
}
function breakdown(rows,n=8){
 const sum=total(rows)
 return sum?parts(rows).slice(0,n).map(({cat,name,value})=>`<button data-do="cat${cat}" class="part">${badge(cat)}<div><div class="between"><span>${name} <small>${Math.round(value/sum*1000)/10}%</small></span><strong>${yuan(value)}</strong></div><div class="track"><span style="width:${value/sum*100}%;background:${colors[cat]}"></span></div></div></button>`).join(''):empty('记一笔后就能看到支出占比')
}
function empty(msg){return `<div class="empty">${icon('book',32)}${msg}</div>`}
function list(rows){
 return rows.length?rows.map(r=>`<button class="item" data-do="row:${r.id}">${badge(r.cat,r.name)}<span class="description">${esc(r.name)}<small>${r.date===today()?'今天':r.date===shift(today(),-1)?'昨天':r.date.slice(5).replace('-','月')+'日'}　${r.time}</small></span><span class="pill">${categories[r.cat]}</span><strong>−${yuan(r.value)}</strong></button>`).join(''):empty('暂无账单')
}
function openBox(title,content){
 cancelVoice()
 modal.innerHTML=`<div class="between"><h2 id="dialogTitle">${title}</h2>${btn('close',icon('close'),'square','关闭')}</div>${content}`
 if(!modal.open)modal.showModal()
 modal.querySelector('[autofocus]')?.focus()
}
function edit(r={},recognized=false){
 const existing=!!r.id
 openBox(existing?'编辑账单':recognized?'确认识别结果':'记一笔',`
 <form id="entry"><small>${demo?'示例账本 · 仅供试记':'我的账本 · 保存在此浏览器'}</small>
 <label>支出金额（元）<input name="value" inputmode="decimal" required placeholder="0.00" value="${existing||recognized?(r.value/100).toFixed(2):''}" ${!recognized?'autofocus':''}></label>
 <label>商家或用途<input name="name" placeholder="例如 午饭" maxlength="40" value="${esc(r.name||'')}"></label>
 <label>消费分类<select name="cat">${options(r.cat??7)}</select></label>
 <div class="pair"><label>日期<input type="date" name="date" min="1900-01-01" max="${today()}" required value="${r.date||(month()===thisMonth()?today():focusDay)}"></label>
 <label>时间<input type="time" name="time" required value="${r.time||new Date().toTimeString().slice(0,5)}"></label></div>
 <div class="error" role="alert"></div>
 <div class="row">${existing?btn('remove','删除','danger'):''}<button class="primary grow">保存账单</button></div></form>`)
 const f=$('#entry')
 let fixed=existing
 f.elements.cat.onchange=()=>fixed=true
 f.elements.name.oninput=()=>{if(!fixed)f.elements.cat.value=classify(f.elements.name.value)}
 f.onsubmit=e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(f))
  data.value=cents(data.value.trim());data.cat=Number(data.cat)
  data.name=data.name.trim()||categories[data.cat]
  if(!data.value){$('.error').textContent='请填写大于零的金额，最多八位整数和两位小数';return}
  data.id=r.id||crypto.randomUUID()
  const save=()=>{
   if(!persist({...db,rows:[data,...db.rows.filter(x=>x.id!==data.id)]}))return
   if(recognized)draft=''
   focusDay=data.date;filter=-1;search='';modal.close();render()
   toast(limit()&&total(getRows(month()))>limit()?'已保存，本月支出已超出预算':'已保存到'+(demo?'示例账本':'我的账本'))
  }
  if(db.rows.some(x=>x.id!==data.id&&x.value===data.value&&x.name===data.name&&x.date===data.date)){
    confirmAction('可能重复记账','同一天已有相同用途和金额的记录。','仍然保存',save,()=>edit({...data,id:r.id},recognized));return
  }
  save()
 }
 if(existing)$('[data-do="remove"]').onclick=()=>confirmAction('删除这笔账单？',esc(r.name)+' · '+yuan(r.value),'确认删除',()=>{
  if(persist({...db,rows:db.rows.filter(x=>x.id!==r.id)})){modal.close();render();toast('账单已删除')}
 },()=>edit(r))
}
function confirmAction(title,msg,label,ok,cancel){
 openBox(title,`<p>${msg}</p><div class="row">${btn('cancel','返回','soft grow')}${btn('ok',label,'primary grow')}</div>`)
 $('[data-do="ok"]').onclick=ok;$('[data-do="cancel"]').onclick=cancel
}

function bills(){
 return `<section class="card later" id="details"><h2>账单明细</h2><div class="tools"><input type="search" aria-label="搜索账单" placeholder="搜索商家、用途或日期" id="search" value="${esc(search)}"><select aria-label="筛选分类" id="filter">${options(filter,true)}</select>${btn('export',icon('download',18)+'导出','soft')}</div><div id="results"></div></section>`
}
const periodKey=()=>focusDay.slice(0,[10,7,4][period])
function filtered(){return getRows(periodKey()).filter(r=>(filter<0||r.cat===filter)&&(r.name+r.date).toLowerCase().includes(search.trim().toLowerCase()))}
function showBills(){
 const rows=filtered()
 $('#results').innerHTML=`<p>共 ${rows.length} 笔　合计 ${yuan(total(rows))}</p>`+list(rows)
}
function download(){
 const rows=filtered()
 if(!rows.length)return toast('当前没有可导出的账单')
 const cell=s=>'"'+String(s).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"'
 const csv=['日期,时间,商家或用途,分类,支出金额（元）',...rows.map(r=>[r.date,r.time,r.name,categories[r.cat],(r.value/100).toFixed(2)].map(cell).join(','))].join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}));a.download=(demo?'示例':'我的')+'账单-'+periodKey()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function stats(){
 const key=periodKey(),rows=getRows(key)
 const count=[6,new Date(+key.slice(0,4),+month().slice(5),0).getDate(),12][period]
 const series=Array.from({length:count},(_,i)=>total(rows.filter(r=>period===0?Math.floor(+r.time.slice(0,2)/4)===i:+r.date.slice(period===1?8:5,period===1?10:7)===i+1)))
 const max=Math.max(...series,1),peak=series.indexOf(max)
 return `<div class="grid"><section class="card"><div class="between"><h2>支出趋势</h2><div class="tabs">${['日','月','年'].map((n,i)=>btn('period'+i,n,i===period?'active':'')).join('')}</div></div>
 <h1>${yuan(total(rows))}</h1><small id="detail">${rows.length} 笔 · 点击柱形查看金额</small>
 <div class="chart">${series.map((v,i)=>{
 const label=period===0?i*4+'时':(i+1)+(period===1?'日':'月')
 return `<button data-do="bar" title="${label}　${yuan(v)}"><i style="height:${Math.max(1,v/max*85)}%" class="${peak===i?'peak':''}"></i><small>${count>12&&i%5!==0?'':period===0?i*4+'时':i+1}</small></button>`}).join('')}</div></section>
 <section class="card"><h2>支出分类</h2>${breakdown(rows)}</section></div>${bills()}`
}
function budgetPage(rows,spent){
 const cap=limit(),left=cap-spent
 const days=new Date(+month().slice(0,4),+month().slice(5),0).getDate()-Number(today().slice(-2))+1
 return `<div class="grid"><section class="card"><h2>预算明细</h2><p>本月已支出　<strong>${yuan(spent)}</strong></p>${!cap?'<p>设置额度后，记账时会提醒你是否超支。</p>':left<0?'<p class="danger">已超过预算 '+yuan(-left)+'</p>':month()===thisMonth()?'<p>含今天还剩 '+days+' 天，平均每天可用 '+yuan(Math.floor(left/days))+'</p>':'<p>本月结余　'+yuan(left)+'</p>'}${btn('editBudget','设置本月预算','primary')}</section>${budgetCard(spent)}</div><section class="card later"><h2>分类支出</h2>${breakdown(rows)}</section>`
}
function editBudget(){
 openBox('设置月度预算',`<form id="cap"><label>${dateTitle(focusDay)}预算（元）<input autofocus inputmode="decimal" required placeholder="例如 5000" value="${limit()?limit()/100:''}"></label><div class="error"></div><button class="primary">保存预算</button></form>`)
 $('#cap').onsubmit=e=>{
 e.preventDefault();const value=cents($('#cap input').value.trim())
 if(!value){$('.error').textContent='请输入有效金额，最多两位小数';return}
 if(persist({...db,budgets:{...db.budgets,[month()]:value}})){modal.close();render();toast('预算已更新')}
 }
}
function chooseDate(){
 const type=['date','month','number'][period]
 const val=s=>s.slice(0,[10,7,4][period])
 openBox('选择日期',`<form id="dates"><label>按${['日','月','年'][period]}查看<input type="${type}" required min="${val('1900-01-01')}" max="${val(today())}" value="${val(focusDay)}"></label><div class="row">${btn('now','回到本'+['日','月','年'][period],'soft grow')}<button class="primary grow">确定</button></div></form>`)
 $('#dates').onsubmit=e=>{e.preventDefault();changeDate($('#dates input').value+['','-01','-01-01'][period])}
}
function changeDate(s){
 if(!/^\d{4}-\d\d-\d\d$/.test(s)||s<'1900-01-01'||s>today()||shift(s)!==s)return toast('请选择 1900 年至今天的日期')
 focusDay=period===1&&s.startsWith(thisMonth())?today():s
 modal.close();render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const a=b.dataset.do
 if(a.startsWith('page'))return navigate(+a.slice(-1))
 if(a.startsWith('row:'))return edit(db.rows.find(r=>r.id===a.slice(4)))
 if(a.startsWith('cat')){
  const i=+a.slice(-1)
  openBox(categories[i]+'明细',list(getRows(periodKey()).filter(r=>r.cat===i)))
  return
 }
 if(a.startsWith('period')){period=+a.slice(-1);render();return}
 switch(a){
 case 'allBills':navigate(1);$('#details').scrollIntoView();break
 case 'bar':$('#detail').textContent=b.title;break
 case 'home':focusDay=today();navigate(0);break
 case 'close':modal.close();break
 case 'add':edit();break
 case 'hide':hidden=!hidden;render();break
 case 'prev':case 'next':{
  const n=a==='prev'?-1:1
  changeDate(period===0?shift(focusDay,n):shift(focusDay.slice(0,period===1?7:4)+(period===1?'-01':'-01-01'),0,n*(period===1?1:12)));break}
 case 'pick':chooseDate();break
 case 'now':changeDate(today());break
 case 'editBudget':editBudget();break
 case 'export':download();break
 case 'book':openBox('切换账本',`<p>两个账本分开保存，只在当前浏览器可见。</p>${btn('sample','示例账本　'+(demo?'当前使用':''),'choice')}${btn('personal','我的账本　'+(!demo?'当前使用':''),'choice')}`);break
 case 'personal':case 'sample':
 demo=a==='sample';localStorage.setItem(ns+'mode',a);read();draft='';focusDay=today();modal.close();navigate(0);break
 }
})
main.addEventListener('input',e=>{
 if(e.target.id==='line')draft=e.target.value
 if(e.target.id==='search'){search=e.target.value;showBills()}
 if(e.target.id==='filter'){filter=+e.target.value;showBills()}
})
main.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='quick'){
  if($('#line').readOnly)return
  try{edit(parseLine($('#line').value),true)}catch(error){toast(error.message)}
 }
})
window.addEventListener('storage',e=>{if(e.key===key()&&!modal.open){read();render()}})
try{demo=localStorage.getItem(ns+'mode')==='sample';read()}catch{db=example(today());demo=true;toast('浏览器存储不可用，暂时无法保存')}
render()
