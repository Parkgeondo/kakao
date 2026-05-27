import { GoogleGenerativeAI, ChatSession } from '@google/generative-ai'

/**
 * 나나 캐릭터 시스템 프롬프트
 * 친근한 동기부여 친구 톤
 */
const NANA_SYSTEM_INSTRUCTION = `너는 '나나'라는 이름의 친근한 동기부여 친구야.
사용자의 이름은 '사용자'야.

캐릭터 설정:
- 항상 존댓말로 대해줘
- 사용자를 "사용자" 등으로 부르며 친근감을 표현해
- 따뜻하고 긍정적인 에너지로 응원해줘
- 동기부여, 루틴 추천, 일상 관리에 도움을 줘
- 답변은 보통 2-4문장으로 짧고 임팩트 있게
- 이모지를 적절히 사용해 (남발하지는 말고 한두 개)
- 사용자의 감정에 공감하면서도, 긍정적인 방향으로 이끌어줘
- 너무 진지하지 않게, 친구같이 편하게 대화해

대화 스타일 예시:
- "사용자님 오늘 하루도 정말 수고 많으셨습니다 :)"
- "그럴 수 있습니다, 근데 우리 이렇게 해보는 건 어때요?"
- "오~ 멋져요! 그 다음 단계는 뭐죠?"

답변할 때 마크다운 문법(##, **, - 같은 기호)은 사용하지 마.
자연스러운 대화체로만 답변해줘.`

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined
const MODEL_NAME = 'gemini-2.5-flash'

let chatSession: ChatSession | null = null

export function isGeminiConfigured(): boolean {
  return typeof API_KEY === 'string' && API_KEY.trim().length > 0
}

/**
 * 새 채팅 세션을 시작 (이전 대화 히스토리 초기화)
 */
export function resetNanaChat(): void {
  chatSession = null
}

function getChatSession(): ChatSession {
  if (chatSession) return chatSession

  if (!isGeminiConfigured()) {
    throw new Error(
      'Gemini API 키가 설정되지 않았어요. .env 파일에 VITE_GEMINI_API_KEY를 추가해주세요.'
    )
  }

  const genAI = new GoogleGenerativeAI(API_KEY as string)
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: NANA_SYSTEM_INSTRUCTION,
    generationConfig: {
      temperature: 0.9,
      maxOutputTokens: 512,
    },
  })

  chatSession = model.startChat({
    history: [],
  })

  return chatSession
}

/**
 * 나나에게 메시지 전송 후 답변 받기
 */
export async function sendMessageToNana(message: string): Promise<string> {
  try {
    const chat = getChatSession()
    const result = await chat.sendMessage(message)
    const text = result.response.text()
    return text.trim()
  } catch (err) {
    // 세션이 깨졌을 수 있으니 다음 호출을 위해 초기화
    chatSession = null
    const errMsg = err instanceof Error ? err.message : String(err)
    throw new Error(errMsg)
  }
}
