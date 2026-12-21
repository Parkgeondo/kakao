const ts = require('typescript')
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const source = fs.readFileSync('src/services/gemini.ts','utf8')
  .replace('import.meta.env.VITE_NANA_URL',JSON.stringify('https://script.google.com/macros/s/mock/exec'))
const ctx = vm.createContext({exports:{}, AbortController, clearTimeout, setTimeout})
vm.runInContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,ctx)
const {sendMessageToNana:send,resetNanaChat:reset} = ctx.exports
async function run() {
  let request, result = {text:'안녕하세요'}
  ctx.fetch = async (url,options) => {
    request = JSON.parse(options.body)
    assert.equal(options.credentials,'omit')
    assert.equal(options.method,'POST')
    assert.equal(url,'https://script.google.com/macros/s/mock/exec')
    return {ok:true,json:async()=>result}
  }
  for(let i=0;i<6;i++) assert.equal(await send(String(i)), result.text)
  assert.deepEqual(request.messages,['2',result.text,'3',result.text,'4',result.text,'5'])
  reset()
  for(const error of ['config','empty','service','busy','daily']) {
    result={error}
    await assert.rejects(send('테스트'),/서버|답변|요청|한도/)
    assert.equal(request.messages.length,1)
  }
  await assert.rejects(send('나'.repeat(1001)),/1,000/)
  ctx.fetch = async()=>{throw new Error('private')}
  await assert.rejects(send('테스트'),/서버/)
  ctx.setTimeout=cb=>cb()
  await assert.rejects(send('테스트'),/늦어지고/)
  console.log('대화 문맥, 초기화, 오류 안내, 입력 제한, 통신 장애와 시간 초과 통과')
}
run().catch(err=>{ console.error(err); process.exitCode=1 })
