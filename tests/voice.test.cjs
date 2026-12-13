const {test}=require('node:test')
const assert=require('node:assert/strict')
const {bindVoice}=require('../voice.js')
function setup(unsupported=false,device={},startError){
 let rec
 class FakeSpeech{
  constructor(){rec=this}
  start(){if(startError){this.onerror(startError);this.onend()}else this.onstart()}
  stop(){this.onend()}
  result(transcript,isFinal=true){this.onresult({results:[{0:{transcript},isFinal}]})}
  abort(){this.aborted=true;this.onerror({error:'aborted'})}
 }
 const field=Object.assign(new EventTarget(),{value:'昨天',selectionStart:2,selectionEnd:2,maxLength:220,focus(){}})
 const label={},status={},submit={}
 const button={querySelector:()=>label,setAttribute(name,value){this[name]=value}}
 const elements={'#speak':button,'#line':field,'#speechStatus':status,'[type=submit]':submit}
 let changes=0
 field.addEventListener('input',()=>changes++)
 const cancel=bindVoice({querySelector:q=>elements[q]},unsupported?undefined:FakeSpeech,'系统听写',device)
 button.onclick()
 return {field,button,label,rec,status,submit,cancel,changes:()=>changes}
}
const iphone={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)'}
test('iPhone 立即取消时给出原因和听写入口，不丢草稿',()=>{
 const s=setup(false,iphone,{error:'aborted'})
 assert.equal(s.rec.continuous,false)
 assert.match(s.status.textContent,/aborted.*键盘/)
 assert.equal(s.label.textContent,'语音输入')
 assert.equal(s.field.value,'昨天')
 assert.equal(s.changes(),0)
 assert.equal(s.field.readOnly,false)
 assert.equal(s.submit.disabled,false)
})
test('iPhone 在主屏幕或系统服务不可用时给出对应建议',()=>{
 assert.match(setup(false,{...iphone,standalone:true},{error:'aborted'}).status.textContent,/Safari/)
 assert.match(setup(false,iphone,{error:'aborted',message:'Speech recognition service is not available'}).status.textContent,/Siri/)
 assert.match(setup(false,iphone,{error:'other-error'}).status.textContent,/other-error/)
})
test('iPhone 单句听写仍能手动结束，浏览器取消后保留文字',()=>{
 const s=setup(false,iphone)
 assert.equal(s.label.textContent,'结束语音输入')
 s.rec.result('晚饭30元',false)
 s.rec.stop=()=>s.rec.onerror({error:'aborted'})
 s.button.onclick()
 s.rec.onend()
 assert.equal(s.field.value,'昨天晚饭30元')
 assert.equal(s.changes(),1)
 assert.equal(s.label.textContent,'语音输入')
})
test('普通话听写保留原内容，临时结果不写入草稿',()=>{
 const s=setup()
 assert.equal(s.rec.lang,'zh-CN')
 assert.equal(s.submit.disabled,true)
 s.rec.result('打车',false)
 assert.equal(s.field.value,'昨天打车')
 assert.equal(s.changes(),0)
 s.rec.result('打车二十五元')
 s.rec.onend()
 assert.equal(s.changes(),1)
 assert.equal(s.field.value,'昨天打车二十五元')
 assert.equal(s.submit.disabled,false)
})
test('点语音输入立即开始，停顿后继续听，手动结束时只写入一次',()=>{
 const s=setup()
 assert.equal(s.rec.continuous,true)
 assert.equal(s.label.textContent,'结束语音输入')
 assert.equal(s.button['aria-pressed'],'true')
 assert.match(s.status.textContent,/正在听/)
 s.rec.result('午饭')
 assert.equal(s.changes(),0)
 assert.equal(s.label.textContent,'结束语音输入')
 s.rec.onresult({results:['午饭','25元'].map(transcript=>({0:{transcript},isFinal:true}))})
 assert.equal(s.field.value,'昨天午饭25元')
 s.button.onclick()
 assert.equal(s.field.value,'昨天午饭25元')
 assert.equal(s.changes(),1)
 assert.equal(s.button['aria-pressed'],'false')
 assert.equal(s.label.textContent,'语音输入')
 assert.equal(s.submit.disabled,false)
})
test('结束语音输入时保留已经识别的文字',()=>{
 const s=setup()
 s.rec.result('午饭25',false)
 s.button.onclick()
 assert.equal(s.field.value,'昨天午饭25')
 assert.equal(s.field.readOnly,false)
})
test('结束后等待最终文字，重复点击不会再启动识别',()=>{
 const s=setup()
 let stops=0
 s.rec.stop=()=>stops++
 s.rec.result('午饭',false)
 s.button.onclick()
 s.button.onclick()
 assert.equal(stops,1)
 s.rec.result('午饭25元')
 s.rec.onend()
 assert.equal(s.changes(),1)
 assert.equal(s.field.value,'昨天午饭25元')
 assert.equal(s.button.disabled,false)
 assert.equal(s.label.textContent,'语音输入')
})
test('离开时取消并忽略延迟回调',()=>{
 const s=setup()
 s.rec.result('午饭',false)
 s.cancel()
 s.rec.result('午饭25')
 assert.ok(s.rec.aborted)
 assert.equal(s.field.value,'昨天')
 assert.equal(s.changes(),0)
})
test('不支持或权限、网络异常时保留手动输入',()=>{
 assert.match(setup(true).status.textContent,/系统听写/)
 for(const error of ['not-allowed','network','audio-capture','no-speech']){
  const s=setup()
  s.rec.onerror({error});s.rec.onend()
  assert.equal(s.field.value,'昨天')
  assert.equal(s.field.readOnly,false)
  assert.equal(s.submit.disabled,false)
  assert.equal(s.label.textContent,'语音输入')
  assert.equal(s.button['aria-pressed'],'false')
  assert.match(s.status.textContent,/系统听写/)
 }
})
