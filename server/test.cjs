const vm = require('node:vm')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const store = {}
let time = 1000000, calls = 0, status = 200
const context = vm.createContext({
  ContentService: {MimeType:{},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  PropertiesService: {getScriptProperties:()=>({getProperty:k=>store[k],setProperty:(k,v)=>store[k]=v})},
  LockService: {getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
  Utilities:{formatDate:()=>String(Math.floor(time/86400000))},
  Date:class extends Date{static now(){return time}},
  UrlFetchApp:{fetch:(url,opts)=>{
    calls++
    assert.equal(opts.headers['x-goog-api-key'],'mock')
    assert.equal(JSON.parse(opts.payload).contents[0].role,'user')
    return {getResponseCode:()=>status,getContentText:()=>JSON.stringify({candidates:[{content:{parts:[{text:'테스트 성공'}]}}]})}
  }}
})
vm.runInContext(fs.readFileSync('server/Code.gs','utf8'), context)
const post=(messages=['안녕'])=>context.doPost({postData:{contents:JSON.stringify({messages})}})
assert.equal(post().error,'config')
store.GEMINI_API_KEY='mock'
for(const bad of [[],['a','b'],[{}],['x'.repeat(1001)]]) assert.equal(post(bad).error,'input')
assert.equal(calls,0)
for(let i=0;i<6;i++) assert.equal(post().text,'테스트 성공')
assert.equal(post().error,'busy')
for(let i=6;i<50;i++){time+=61000;assert.equal(post().text,'테스트 성공')}
assert.equal(post().error,'daily')
assert.equal(calls,50)
time+=86400000
status=403
assert.equal(post().error,'config')
status=429
assert.equal(post().error,'busy')
console.log('입력 검증, 인증, 응답, 분당 및 일일 한도, 자정 초기화, 오류 처리 통과')
