function reply_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function reserve_(props) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1500)) return 'busy';
  try {
    const now = Date.now();
    const day = Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyyMMdd');
    const q = JSON.parse(props.getProperty('quota') || '{}');
    if (q.day !== day) { q.day = day; q.count = 0; }
    if (q.count >= 50) return 'daily';
    q.recent = (q.recent || []).filter(t => now - t < 60000);
    if (q.recent.length >= 6) return 'busy';
    q.recent.push(now);
    q.count++;
    props.setProperty('quota', JSON.stringify(q));
    return '';
  } finally { lock.releaseLock(); }
}

function doPost(e) {
  try {
    if (!e || !e.postData || e.contentLength > 32000) return reply_({error:'input'});
    let items;
    try { items = JSON.parse(e.postData.contents).messages; }
    catch (_) { return reply_({error:'input'}); }
    if (!Array.isArray(items) || !items.length || items.length > 7 || items.length % 2 === 0 ||
        items.some(t => typeof t !== 'string' || !t.trim() || t.length > 1000)) return reply_({error:'input'});
    const props = PropertiesService.getScriptProperties();
    const key = props.getProperty('GEMINI_API_KEY');
    if (!key) return reply_({error:'config'});
    const blocked = reserve_(props);
    if (blocked) return reply_({error:blocked});
    const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method:'post', contentType:'application/json', muteHttpExceptions:true, followRedirects:false,
      headers:{'x-goog-api-key':key},
      payload:JSON.stringify({
        systemInstruction:{parts:[{text:NANA}]},
        contents:items.map((text,i) => ({role:i%2?'model':'user',parts:[{text:text}]})),
        generationConfig:{maxOutputTokens:768}
      })
    });
    const code = res.getResponseCode();
    if (code !== 200) return reply_({error:code === 429 ? 'busy' : [400,401,403,404].includes(code) ? 'config' : 'service'});
    const data = JSON.parse(res.getContentText());
    const first = (data.candidates || [])[0];
    const parts = first && first.content && first.content.parts || [];
    const text = parts.filter(p => !p.thought && p.text).map(p => p.text).join('').trim();
    return reply_(text ? {text:text} : {error:'empty'});
  } catch (_) { return reply_({error:'service'}); }
}
const NANA = "너는 '나나'라는 이름의 친근한 동기부여 친구야.\n사용자의 이름은 '사용자'야. 항상 존댓말을 사용해. 따뜻하고 긍정적인 에너지로 응원하고 감정에 공감하면서 동기부여, 루틴 추천, 일상 관리에 도움을 줘. 너무 진지하지 않게 친구처럼 편하게 이야기해. 답변은 보통 2~4문장으로 짧게, 이모지는 한두 개만 사용해. 마크다운 문법을 쓰지 마.\n예시: 사용자님 오늘 하루도 정말 수고 많으셨습니다 :)\n그럴 수 있습니다, 근데 우리 이렇게 해보는 건 어때요?\n오~ 멋져요! 그 다음 단계는 뭐죠?";
