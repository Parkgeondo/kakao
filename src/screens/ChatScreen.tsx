import React, { useState, useRef, useEffect } from 'react'
import { ChatRoom, Message } from '../types'

const MOCK_MESSAGES: Message[] = [
  {
    id: '1',
    senderId: 'other',
    senderName: '알파팀',
    text: '안녕하세요! 오늘 회의 준비됐나요?',
    timestamp: '오후 2:10',
    isMine: false,
  },
  {
    id: '2',
    senderId: 'me',
    senderName: '나',
    text: '네, 준비 완료입니다!',
    timestamp: '오후 2:11',
    isMine: true,
  },
  {
    id: '3',
    senderId: 'other',
    senderName: '알파팀',
    text: '좋아요. 오늘 Three.js 관련 데모 발표도 있을 예정이에요.',
    timestamp: '오후 2:12',
    isMine: false,
  },
  {
    id: '4',
    senderId: 'me',
    senderName: '나',
    text: '맞아요! React Three Fiber로 캐릭터 이동 구현했는데 한번 봐주세요 😄',
    timestamp: '오후 2:13',
    isMine: true,
  },
  {
    id: '5',
    senderId: 'other',
    senderName: '알파팀',
    text: '오오 기대돼요! 모바일에서도 잘 되나요?',
    timestamp: '오후 2:14',
    isMine: false,
  },
  {
    id: '6',
    senderId: 'me',
    senderName: '나',
    text: '네! 터치 컨트롤로 방향키 버튼 만들었어요. 팔로우 카메라도 붙였어요.',
    timestamp: '오후 2:15',
    isMine: true,
  },
  {
    id: '7',
    senderId: 'other',
    senderName: '알파팀',
    text: '오늘 스프린트 회의는 3시에 시작해요!',
    timestamp: '오후 3:42',
    isMine: false,
  },
]

interface Props {
  room: ChatRoom
  onBack: () => void
}

export default function ChatScreen({ room, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>(MOCK_MESSAGES)
  const [input, setInput] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const scrollToBottom = () => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }

  const sendMessage = () => {
    const text = input.trim()
    if (!text) return
    const msg: Message = {
      id: Date.now().toString(),
      senderId: 'me',
      senderName: '나',
      text,
      timestamp: new Date().toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      isMine: true,
    }
    setMessages((prev) => [...prev, msg])
    setInput('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div style={s.container}>
      <div style={s.header}>
        <button style={s.backBtn} onClick={onBack}>
          ←
        </button>
        <div style={s.headerCenter}>
          <span style={s.headerName}>{room.name}</span>
          {room.online && <span style={s.onlineLabel}>온라인</span>}
        </div>
        <button style={s.moreBtn}>⋯</button>
      </div>

      <div ref={listRef} style={s.messageList}>
        {messages.map((msg, idx) => {
          const prevMsg = messages[idx - 1]
          const showDate =
            idx === 0 ||
            (prevMsg && prevMsg.timestamp !== msg.timestamp)

          return (
            <div key={msg.id}>
              {idx === 0 && (
                <div style={s.dateLabel}>오늘</div>
              )}
              <MessageBubble message={msg} />
            </div>
          )
        })}
      </div>

      <div style={s.inputBar}>
        <button style={s.attachBtn}>＋</button>
        <input
          ref={inputRef}
          style={s.input}
          placeholder="메시지 입력..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          style={{
            ...s.sendBtn,
            backgroundColor: input.trim() ? '#6366f1' : '#1e1e38',
          }}
          onClick={sendMessage}
        >
          ↑
        </button>
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: Message }) {
  const { isMine, text, timestamp } = message
  return (
    <div
      style={{
        ...s.bubbleRow,
        justifyContent: isMine ? 'flex-end' : 'flex-start',
      }}
    >
      <div
        style={{
          ...s.bubble,
          backgroundColor: isMine ? '#4f46e5' : '#1e1e38',
          borderBottomRightRadius: isMine ? 4 : 18,
          borderBottomLeftRadius: isMine ? 18 : 4,
        }}
      >
        <span style={s.bubbleText}>{text}</span>
        <span style={s.bubbleTime}>{timestamp}</span>
      </div>
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: '#0f0f1a',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 8px 12px 4px',
    backgroundColor: '#12122a',
    borderBottom: '1px solid #1e1e3f',
    gap: 4,
    flexShrink: 0,
  },
  backBtn: {
    background: 'none',
    border: 'none',
    color: '#818cf8',
    fontSize: 22,
    cursor: 'pointer',
    padding: '4px 12px',
    fontFamily: 'inherit',
    WebkitTapHighlightColor: 'transparent',
  },
  headerCenter: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  headerName: {
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: 700,
    letterSpacing: -0.3,
  },
  onlineLabel: {
    color: '#22c55e',
    fontSize: 11,
    fontWeight: 500,
  },
  moreBtn: {
    background: 'none',
    border: 'none',
    color: '#64748b',
    fontSize: 22,
    cursor: 'pointer',
    padding: '4px 12px',
    WebkitTapHighlightColor: 'transparent',
  },
  messageList: {
    flex: 1,
    overflowY: 'auto',
    padding: '12px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  dateLabel: {
    textAlign: 'center',
    color: '#475569',
    fontSize: 12,
    padding: '8px 0 12px',
  },
  bubbleRow: {
    display: 'flex',
    marginBottom: 4,
  },
  bubble: {
    maxWidth: '75%',
    padding: '10px 14px',
    borderRadius: 18,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  bubbleText: {
    color: '#e2e8f0',
    fontSize: 15,
    lineHeight: 1.4,
    wordBreak: 'break-word',
  },
  bubbleTime: {
    color: 'rgba(226,232,240,0.45)',
    fontSize: 10,
    alignSelf: 'flex-end',
  },
  inputBar: {
    display: 'flex',
    alignItems: 'center',
    padding: '10px 12px',
    paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
    backgroundColor: '#12122a',
    borderTop: '1px solid #1e1e3f',
    gap: 8,
    flexShrink: 0,
  },
  attachBtn: {
    background: 'none',
    border: 'none',
    color: '#64748b',
    fontSize: 22,
    cursor: 'pointer',
    padding: 4,
    WebkitTapHighlightColor: 'transparent',
  },
  input: {
    flex: 1,
    backgroundColor: '#1e1e38',
    border: 'none',
    borderRadius: 22,
    padding: '10px 16px',
    color: '#e2e8f0',
    fontSize: 15,
    outline: 'none',
    fontFamily: 'inherit',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    border: 'none',
    color: '#fff',
    fontSize: 18,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    transition: 'background-color 0.2s',
    WebkitTapHighlightColor: 'transparent',
  },
}
