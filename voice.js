'use strict'

// 每次只听一句。录音中显示临时结果，离开页面或取消时恢复原有输入。
function bindVoice(form,Recognition,keyboardHint){
 const field=form.querySelector('#line')
 const button=form.querySelector('#speak')
 const status=form.querySelector('#speechStatus')
 const submit=form.querySelector('[type=submit]')
 const fallback=message=>{
  status.textContent=message+'。'+keyboardHint
  field.focus({preventScroll:true})
 }
 let active=null
 function finish(session,commit=false,message=''){
  if(active!==session)return
  active=null
  clearTimeout(session.timer)
  const transcript=commit?session.text.trim():''
  field.value=session.original
  field.readOnly=false
  submit.disabled=false
  button.disabled=false
  button.setAttribute('aria-pressed','false')
  button.querySelector('span').textContent='语音输入'
  if(transcript){
   const value=session.original.slice(0,session.start)+transcript+session.original.slice(session.end)
   if(value.length>field.maxLength){status.textContent='文字太长，请分成两次输入。';return}
   field.value=value
   field.dispatchEvent(new Event('input',{bubbles:true}))
   status.textContent='可以修改文字，核对后点「识别记账」。'
  }else if(message)fallback(message)
  else status.textContent=''
 }
 function cancel(){
  if(!active)return
  const previous=active
  finish(previous)
  try{previous.rec.abort()}catch{}
 }
 function stop(){
  const session=active
  if(!session||button.disabled)return
  button.disabled=true
  status.textContent='正在转换文字…'
  clearTimeout(session.timer)
  session.timer=setTimeout(()=>{
   if(active!==session)return
   finish(session,true,'没听清，请再试一次')
   try{session.rec.abort()}catch{}
  },4000)
  try{session.rec.stop()}catch{finish(session,true,'语音输入已中断')}
 }
 button.onclick=()=>{
  if(active){stop();return}
  if(!Recognition){fallback('当前浏览器不支持网页语音输入');return}
  let rec
  try{rec=new Recognition()}catch{fallback('语音服务不可用');return}
  const session={rec,original:field.value,start:field.selectionStart,end:field.selectionEnd,text:''}
  active=session
  field.readOnly=true
  submit.disabled=true
  button.setAttribute('aria-pressed','true')
  button.querySelector('span').textContent='结束说话'
  status.textContent='正在开启麦克风，请按浏览器提示允许使用。'
  rec.lang='zh-CN'
  rec.continuous=false
  rec.interimResults=true
  rec.onstart=()=>{
   if(active!==session||button.disabled)return
   status.textContent='正在听，请说一笔消费，例如“午饭花了二十五元”。'
  }
  rec.onresult=e=>{
   if(active!==session)return
   const results=Array.from(e.results)
   session.text=results.map(item=>item[0].transcript).join('').trim()
   field.value=session.original.slice(0,session.start)+session.text+session.original.slice(session.end)
   if(results.length&&results.every(item=>item.isFinal))finish(session,true,'没听清，请再试一次')
  }
  rec.onend=()=>finish(session,true,'没有听到声音，请再试一次')
  rec.onnomatch=()=>finish(session,false,'没听清，请再试一次')
  rec.onerror=e=>{
   const messages={'not-allowed':'未获得麦克风权限，请在浏览器设置中允许访问','service-not-allowed':'浏览器未允许语音识别','audio-capture':'没有可用的麦克风','no-speech':'没有听到声音，请再试一次',network:'语音服务连接失败，请检查网络','language-not-supported':'浏览器不支持普通话识别'}
   finish(session,false,messages[e.error]||'语音输入已中断')
  }
  session.timer=setTimeout(stop,30000)
  try{rec.start()}catch{finish(session,false,'无法启动语音输入')}
 }
 field.addEventListener('input',()=>{if(!active)status.textContent=''})
 return cancel
}
if(typeof module!=='undefined')module.exports={bindVoice}
