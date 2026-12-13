'use strict'
const online=document.documentElement.hasAttribute('data-server')
let account,version,saving=false,reading=false
async function api(route,body={}){
 const res=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)})
 const data=await res.json()
 if(!res.ok)throw Object.assign(Error(data.error||'服务器暂时不可用'),{status:res.status})
 return data
}
function login(register=false){
 document.querySelector('header').hidden=true
 main.innerHTML=`<form id="auth" style="max-width:360px;margin:10vh auto;background:white;padding:28px;border-radius:20px">
 <h1>随手账</h1><p>${register?'创建独立账本':'登录你的个人账本'}</p>
 <label>用户名<input name="user" autocomplete="username" required minlength="2" maxlength="32"></label>
 <label>密码<input name="password" type="password" required minlength="10" maxlength="128" placeholder="至少 10 位" autocomplete="${register?'new':'current'}-password"></label>
 <div class="error" role="alert"></div><button class="primary">${register?'注册并进入':'登录'}</button>
 ${btn('toggle',register?'已有账号，去登录':'注册新账号','link')}</form>`
 $('[data-do="toggle"]').onclick=()=>login(!register)
 $('#auth').onsubmit=async e=>{
  e.preventDefault()
  const f=e.currentTarget
  f.querySelector('.primary').disabled=true
  try{
   await api(register?'register':'login',{name:f.elements.user.value.trim(),password:f.elements.password.value})
   location.reload()
  }catch(err){f.querySelector('.error').textContent=err.status?err.message:'连接失败，请稍后再试';f.querySelector('.primary').disabled=false}
 }
}
async function refresh(){
 if(reading||saving||modal.open||document.hidden&&account)return
 reading=true
 const before=version
 try{
  const result=await api('read')
  if(account&&account!==result.name)return location.reload()
  if(saving||modal.open||before!==version||version===result.version)return
  if(account&&document.activeElement.matches('input,textarea,select'))return
  account=result.name;version=result.version;db=result.book;demo=false
  document.querySelector('header').hidden=false
  render()
 }catch(err){
  if(err.status===401){if(account)location.reload();else login()}
  else toast('同步失败，请检查服务器连接并刷新')
 }finally{reading=false}
}
async function boot(){
 document.querySelector('header').hidden=true
 await refresh()
 if(account)setInterval(refresh,5000)
}
async function saveRemote(next){
 if(saving)return false
 saving=true
 try{
  const result=await api('save',{name:account,version,book:next})
  db=next;version=result.version;return true
 }catch(err){
  const msg=err.status?err.message:'保存结果未知，请刷新核对'
  if(modal.open){
   const error=modal.querySelector('.error')||modal.appendChild(document.createElement('p'))
   error.className='error';error.textContent=msg
  }else toast(msg)
  return false
 }finally{saving=false}
}
function accountMenu(){
 openBox('我的账本',`<p>当前账号 · ${esc(account)}</p><label>导入旧版随手账 CSV<input type="file" accept=".csv" id="csv"></label>
 <small>按原网页所选时段导入支出，预算需另设。请勿选择示例账单。</small><div class="error"></div>${btn('logout','退出登录','choice')}`)
 $('[data-do="logout"]').onclick=async()=>{
  try{await api('logout');location.reload()}catch{$('.error').textContent='退出失败，请重试'}
 }
 $('#csv').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
   const rows=importRows(await file.text(),db.rows,categories,cents)
   if(!rows.length)throw Error('没有新增账单')
   confirmAction('导入 '+rows.length+' 笔支出？','新增金额 '+yuan(total(rows))+'，保留原有记录。','确认导入',async()=>{
    if(await persist({...db,rows:[...rows,...db.rows]})){modal.close();render();toast('已导入')}
   },accountMenu)
  }catch(err){if(modal.open&&$('#csv'))$('.error').textContent=err.message}
 }
}
