const {test}=require('node:test')
const assert=require('node:assert/strict')
const {bindVoice}=require('../voice.js')
function setup(unsupported=false){
 let rec
 class FakeSpeech{
  constructor(){rec=this}
  start(){this.onstart()}
  stop(){this.onend()}
  result(transcript,isFinal=true){this.onresult({results:[{0:{transcript},isFinal}]})}
  abort(){this.aborted=true;this.onerror({error:'aborted'})}
 }
 const field=Object.assign(new EventTarget(),{value:'昨天',selectionStart:2,selectionEnd:2,maxLength:220,focus(){}})
 const label={},status={},submit={}
 const button={querySelector:()=>label,setAttribute(){}}
 const elements={'#speak':button,'#line':field,'#speechStatus':status,'[type=submit]':submit}
 let changes=0
 field.addEventListener('input',()=>changes++)
 const cancel=bindVoice({querySelector:q=>elements[q]},unsupported?undefined:FakeSpeech,'系统听写')
 button.onclick()
 return {field,button,rec,status,submit,cancel,changes:()=>changes}
}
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
test('点结束说话可以使用已经识别的文字',()=>{
 const s=setup()
 s.rec.result('午饭25',false)
 s.button.onclick()
 assert.equal(s.field.value,'昨天午饭25')
 assert.equal(s.field.readOnly,false)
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
  assert.match(s.status.textContent,/系统听写/)
 }
})
