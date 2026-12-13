'use strict'

// iOS 使用单句听写。离开页面时不重启麦克风，恢复原有输入。
function bindVoice(form,Recognition,keyboardHint,device=globalThis.navigator||{}){
 const ios=/iPhone|iPad|iPod/.test(device.userAgent)||(/Macintosh/.test(device.userAgent)&&device.maxTouchPoints>1)
 const openSafari=ios&&device.standalone
 const retryHint=openSafari?'请用 Safari 打开网址再试':'请先停止录屏或通话后重试'
 const field=form.querySelector('#line')
 const button=form.querySelector('#speak')
 const status=form.querySelector('#speechStatus')
 const submit=form.querySelector('[type=submit]')
 const fallback=message=>{
  status.textContent=message+'。'+(ios?'也可点输入框，再点键盘上的麦克风听写。':keyboardHint)
  if(!ios)field.focus({preventScroll:true})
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
  button.querySelector('span').textContent='正在结束…'
  status.textContent='正在转换文字…'
  clearTimeout(session.timer)
  session.timer=setTimeout(()=>{
   if(active!==session)return
   finish(session,true,'没听清，请再试一次')
   try{session.rec.abort()}catch{}
  },4000)
  try{session.rec.stop()}catch{
   finish(session,true,'识别已结束，未收到文字')
   try{session.rec.abort()}catch{}
  }
 }
 button.onclick=()=>{
  if(active){stop();return}
  if(!Recognition){fallback(ios?'网页语音不可用，请用 Safari 打开并检查 Siri 设置':'当前浏览器不支持网页语音输入');return}
  let rec
  try{rec=new Recognition()}catch{fallback('语音服务不可用');return}
  const session={rec,original:field.value,start:field.selectionStart,end:field.selectionEnd,text:''}
  active=session
  field.readOnly=true
  submit.disabled=true
  button.setAttribute('aria-pressed','true')
  button.querySelector('span').textContent='结束语音输入'
  status.textContent='正在开启麦克风，请按浏览器提示允许使用。'
  rec.lang='zh-CN'
  rec.continuous=!ios
  rec.interimResults=true
  rec.onstart=()=>{
   if(active!==session||button.disabled)return
   session.started=true
   status.textContent=ios?'正在听…请说一笔消费，停顿后可能自动结束。':'正在听…说完请点「结束语音输入」。'
  }
  rec.onresult=e=>{
   if(active!==session)return
   const results=Array.from(e.results)
   session.text=results.map(item=>item[0].transcript).join('').trim()
   field.value=session.original.slice(0,session.start)+session.text+session.original.slice(session.end)
  }
  rec.onend=()=>finish(session,true,session.started?'没有听到声音，请再试一次':'语音服务未启动，'+retryHint)
  rec.onnomatch=()=>{if(active===session)stop()}
  rec.onerror=e=>{
   if(active!==session)return
   const code=e.error||'unknown'
   const messages={
    'not-allowed':'请允许网页使用麦克风和语音识别',
    'service-not-allowed':ios?'语音服务不可用，请检查 Siri 和听写设置':'浏览器未允许语音识别',
    'audio-capture':'麦克风无法录音，'+retryHint,
    'no-speech':'没有听到声音，请再试一次',
    network:'语音服务连接失败，请检查网络',
    'language-not-supported':'浏览器不支持普通话识别',
    aborted:button.disabled?'已停止听写，未收到文字':'浏览器取消了识别，'+retryHint
   }
   let reason=messages[code]||'语音识别失败'
   if(ios&&code==='aborted'&&!button.disabled){
    if(/not available|unavailable|siri|dictation/i.test(e.message||''))reason='语音服务不可用，请检查 Siri 和听写设置'
    else if(/no speech/i.test(e.message||''))reason=messages['no-speech']
   }
   finish(session,code==='no-speech'||code==='aborted'||button.disabled,reason+'（'+code+'）')
  }
  session.timer=setTimeout(stop,30000)
  try{rec.start()}catch(error){finish(session,false,'无法启动语音输入（'+(error.name||'unknown')+'）')}
 }
 field.addEventListener('input',()=>{if(!active)status.textContent=''})
 return cancel
}
if(typeof module!=='undefined')module.exports={bindVoice}
