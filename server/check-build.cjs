const fs = require('node:fs')
const dir = 'dist/assets/'
const files = fs.readdirSync(dir).filter(name => name.endsWith('.js'))
const js = files.map(name => fs.readFileSync(dir + name, 'utf8')).join('\n')
if (/AIza[\w-]{35}|AQ\.[\w-]{30,}|VITE_GEMINI_API_KEY/.test(js)) {
  throw new Error('공개 파일에 키로 추정되는 값이 포함되어 배포를 막았습니다.')
}
if (!/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/.test(js)) {
  throw new Error('VITE_NANA_URL에 서버 배포 주소를 지정하세요.')
}
console.log('공개 파일 점검 통과')
