import React, { useState, useRef, useEffect } from 'react'
import { sendMessageToNana, isGeminiConfigured } from '../services/gemini'
import { nanaStyles as s } from './NanaScreen.styles'
import KananaViewer, { KananaViewerHandle } from './KananaViewer'
import micButtonIcon from '../components/buttons/mic_Button.svg'

interface NanaMessage {
  id: string
  type: 'greeting' | 'nana' | 'user' | 'error'
  text: string
  routine?: string[]
  highlight?: string
}

export default function NanaScreen() {
  //나나페이지 대화 내역
  const [messages, setMessages] = useState<NanaMessage[]>([])
  const [input, setInput] = useState('')
  const [AIIsTyping, setAIIsTyping] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const kananaRef = useRef<KananaViewerHandle>(null)
  const configured = isGeminiConfigured()

  // 메인 화면에 표시할 마지막 나나(또는 그리팅) 메시지
  const latestDisplay = [...messages]
    .reverse()
    .find((m) => m.type === 'nana' || m.type === 'greeting')

  useEffect(() => {
    if (isDetailOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages, AIIsTyping, isDetailOpen])

  const sendMessage = async () => {
    const text = input.trim()
    if (!text || AIIsTyping) return

    const userMsg: NanaMessage = {
      id: `u-${Date.now()}`,
      type: 'user',
      text,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setAIIsTyping(true)

    if (!configured) {
      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            type: 'error',
            text:
              'Gemini API 키가 설정되어 있지 않아요.\n.env 파일에 VITE_GEMINI_API_KEY를 추가하고 개발서버를 재시작해주세요.',
          },
        ])
        setAIIsTyping(false)
      }, 400)
      return
    }

    try {
      const reply = await sendMessageToNana(text)
      setMessages((prev) => [
        ...prev,
        {
          id: `n-${Date.now()}`,
          type: 'nana',
          text: reply,
        },
      ])
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err)
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          type: 'error',
          text: `메시지 전송 중 오류가 발생했어요: ${errMsg}`,
        },
      ])
    } finally {
      setAIIsTyping(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  // 채팅 기록(자세히 보기 패널)에서 메시지 한 건 렌더
  const renderHistoryItem = (msg: NanaMessage) => {
    if (msg.type === 'greeting') {
      return (
        <div key={msg.id} style={s.greetingWrap}>
          <div style={s.greetingBubble}>
            <span style={s.greetingText}>{msg.text}</span>
            <div style={s.greetingTail} />
          </div>
        </div>
      )
    }
    if (msg.type === 'nana') {
      return (
        <div key={msg.id} style={s.nanaWrap}>
          <div style={s.nanaRow}>
            <div style={s.nanaTag}>나나</div>
          </div>
          <div style={s.nanaBubble}>
            <div style={s.nanaText}>
              {msg.text}
              {msg.highlight && (
                <>
                  {' '}
                  <span style={s.highlight}>{msg.highlight}</span>
                </>
              )}
            </div>
            {msg.routine && (
              <ol style={s.routineList}>
                {msg.routine.map((item, idx) => (
                  <li key={idx} style={s.routineItem}>
                    {idx + 1}. {item}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )
    }
    if (msg.type === 'error') {
      return (
        <div key={msg.id} style={s.errorWrap}>
          <div style={s.errorBubble}>{msg.text}</div>
        </div>
      )
    }
    return (
      <div key={msg.id} style={s.userWrap}>
        <div style={s.userBubble}>{msg.text}</div>
      </div>
    )
  }

  return (
    <div style={s.container}>
      {/* 상단 헤더 아이콘 */}
      <div style={s.topBar}>
        <div style={{ flex: 1 }} />
        <button style={s.topIcon} aria-label="작성">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5b6b8a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
        <button style={s.topIcon} aria-label="알림">
          <div style={{ position: 'relative' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5b6b8a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            <div style={s.notiDot} />
          </div>
        </button>
        <button style={s.topIcon} aria-label="메뉴">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5b6b8a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      </div>

      <div style={s.characterArea}>
        <KananaViewer ref={kananaRef} />
      </div>

      {/* 메인: 가장 마지막 나나 메시지만 표시 */}
      <div style={s.mainBubbleArea}>
        {latestDisplay?.type === 'greeting' && (
          <div style={s.greetingWrap}>
            <div style={s.greetingBubble}>
              <span style={s.greetingText}>{latestDisplay.text}</span>
              <div style={s.greetingTail} />
            </div>
          </div>
        )}
        {latestDisplay?.type === 'nana' && (
          <div style={s.nanaWrap}>
            <div style={s.nanaRow}>
              <div style={s.nanaTag}>나나</div>
              <button
                style={s.detailBtn}
                onClick={() => setIsDetailOpen(true)}
              >
                자세히 보기 <span style={{ fontSize: 12 }}>›</span>
              </button>
            </div>
            <div style={s.nanaBubble}>
              <div style={s.nanaText}>
                {latestDisplay.text}
                {latestDisplay.highlight && (
                  <>
                    {' '}
                    <span style={s.highlight}>{latestDisplay.highlight}</span>
                  </>
                )}
              </div>
              {latestDisplay.routine && (
                <ol style={s.routineList}>
                  {latestDisplay.routine.map((item, idx) => (
                    <li key={idx} style={s.routineItem}>
                      {idx + 1}. {item}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
        {AIIsTyping && (
          <div style={s.nanaWrap}>
            <div style={s.nanaRow}>
              <div style={s.nanaTag}>나나</div>
            </div>
            <div style={s.nanaBubble}>
              <div style={s.thinkingBubble}>
                <div style={s.dot} />
                <div style={{ ...s.dot, animationDelay: '0.15s' }} />
                <div style={{ ...s.dot, animationDelay: '0.3s' }} />
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={s.navGradient} />

      <div style={s.inputBar}>
        <div style={s.inputWrap}>
          <input
            style={s.input}
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              kananaRef.current?.notifyTyping()
            }}
            onKeyDown={handleKeyDown}
            placeholder={configured ? '' : 'API 키를 설정해주세요'}
            disabled={AIIsTyping}
          />
          {configured && !input && (
            <span style={s.fakePlaceholder} aria-hidden>
              <span style={{ color: '#E01992' }}>@나나</span>
              <span style={{ color: '#A7A9B5' }}>에게 이야기해보세요</span>
            </span>
          )}
          <button
            style={{ ...s.micBtn, opacity: AIIsTyping ? 0.5 : 1 }}
            onClick={sendMessage}
            disabled={AIIsTyping}
            aria-label="전송"
          >
            <img src={micButtonIcon} alt="전송" width={32} height={32} />
          </button>
        </div>
      </div>

      {/* 자세히 보기 슬라이드 패널 (오른쪽에서 등장) */}
      <div
        style={{
          ...s.detailPanel,
          transform: isDetailOpen ? 'translateX(0)' : 'translateX(100%)',
        }}
      >
        <div style={s.detailHeader}>
          <button
            style={s.detailBackBtn}
            onClick={() => setIsDetailOpen(false)}
            aria-label="뒤로"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2d3a55" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span style={s.detailTitle}>대화 기록</span>
        </div>

        <div ref={listRef} style={s.messageList}>
          {messages.map(renderHistoryItem)}
          {AIIsTyping && (
            <div style={s.nanaWrap}>
              <div style={s.nanaRow}>
                <div style={s.nanaTag}>나나</div>
              </div>
              <div style={s.nanaBubble}>
                <div style={s.thinkingBubble}>
                  <div style={s.dot} />
                  <div style={{ ...s.dot, animationDelay: '0.15s' }} />
                  <div style={{ ...s.dot, animationDelay: '0.3s' }} />
                </div>
              </div>
            </div>
          )}
        </div>

        <div style={s.inputBar}>
          <div style={s.inputWrap}>
            <input
              style={s.input}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                kananaRef.current?.notifyTyping()
              }}
              onKeyDown={handleKeyDown}
              placeholder={configured ? '' : 'API 키를 설정해주세요'}
              disabled={AIIsTyping}
            />
            {configured && !input && (
              <span style={s.fakePlaceholder} aria-hidden>
                <span style={{ color: '#E01992' }}>@나나</span>
                <span style={{ color: '#A7A9B5' }}>에게 이야기해보세요</span>
              </span>
            )}
            <button
              style={{ ...s.micBtn, opacity: AIIsTyping ? 0.5 : 1 }}
              onClick={sendMessage}
              disabled={AIIsTyping}
              aria-label="전송"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5b8def" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes nanaDot {
          0%, 80%, 100% { opacity: 0.3; transform: translateY(0); }
          40% { opacity: 1; transform: translateY(-3px); }
        }
      `}</style>
    </div>
  )
}
