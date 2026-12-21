const endpoint = import.meta.env.VITE_NANA_URL?.trim()
let history: string[] = []

export function isGeminiConfigured(): boolean {
  return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint || '')
}

export function resetNanaChat() { history = [] }

const errors: Record<string, string> = {
  input: '메시지를 1,000자 이내로 입력해 주세요.',
  busy: '잠시 요청이 몰렸어요. 1분 뒤에 다시 시도해 주세요.',
  daily: '오늘의 대화 한도를 다 썼어요. 한국 시간 자정 이후 다시 만나요.',
  config: '나나 서버의 AI 연결 설정을 확인해 주세요.',
  empty: '답변을 만들지 못했어요. 다른 표현으로 질문해 주세요.',
  service: '나나 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
}

export async function sendMessageToNana(message: string): Promise<string> {
  if (!isGeminiConfigured()) throw new Error(errors.config)
  if (!message.trim() || message.length > 1000) throw new Error(errors.input)
  const messages = [...history, message]
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 35000)
  let result: {text?: string, error?: string}
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'},
      credentials: 'omit', referrerPolicy: 'no-referrer',
      body: JSON.stringify({messages}), signal: controller.signal,
    })
    if (!response.ok) throw new Error()
    result = await response.json()
  } catch {
    throw new Error(controller.signal.aborted ? '답변이 늦어지고 있어요. 다시 시도해 주세요.' : errors.service)
  } finally { clearTimeout(timeout) }
  if (typeof result?.text !== 'string' || !result.text.trim()) {
    throw new Error(errors[result?.error || 'service'] || errors.service)
  }
  history = [...messages, result.text.slice(0,1000)].slice(-6)
  return result.text
}
