/**
 * ChatScreen — ChatRoomList 에서 방 선택 시 들어오는 채팅 화면
 *
 * 디자인: NanaScreen 의 "자세히 보기" 슬라이드 패널과 동일한 카카오톡 스타일.
 *  - 흰 배경
 *  - 헤더: 좌 뒤로가기 / 중앙 room 이름 / 우 메뉴
 *  - 봇 메시지: 분홍 원형 아바타 + 이름 + plain 텍스트 (말풍선 없음)
 *  - 유저 메시지: 라이트 라벤더 둥근 말풍선
 *  - 메시지마다 타임스탬프
 *  - 하단 InputBar (NanaScreen 과 공용)
 *
 * 주: Gemini API 는 연결하지 않음. 유저 입력만 messages 에 추가.
 */
import React, { useState, useRef, useEffect } from 'react'
import { ChatRoom, Message } from '../types'
import { nanaStyles as s } from './NanaScreen.styles'
import InputBar from '../components/InputBar'
import micButtonIcon from '../components/buttons/mic_Button.svg'
import menuIcon from '../components/icons/header/menu.svg'

// ── Mock 초기 대화 ────────────────────────────────────────────────────────────

const MOCK_MESSAGES: Message[] = [
  {
    id: '1',
    senderId: 'other',
    senderName: '',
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
    senderName: '',
    text: '좋아요. 오늘 Three.js 관련 데모 발표도 있을 예정이에요.',
    timestamp: '오후 2:12',
    isMine: false,
  },
  {
    id: '4',
    senderId: 'me',
    senderName: '나',
    text: '맞아요! React Three Fiber 로 캐릭터 이동 구현했는데 한번 봐주세요 😄',
    timestamp: '오후 2:13',
    isMine: true,
  },
  {
    id: '5',
    senderId: 'other',
    senderName: '',
    text: '오오 기대돼요! 모바일에서도 잘 되나요?',
    timestamp: '오후 2:14',
    isMine: false,
  },
]

// ── 현재 시각 → "오전/오후 H:MM" ──────────────────────────────────────────────

function nowTimestamp(): string {
  const d = new Date()
  const h24 = d.getHours()
  const m = d.getMinutes().toString().padStart(2, '0')
  const isPM = h24 >= 12
  const h12 = ((h24 + 11) % 12) + 1
  return `${isPM ? '오후' : '오전'} ${h12}:${m}`
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  room: ChatRoom
  onBack: () => void
}

// ── 컴포넌트 ──────────────────────────────────────────────────────────────────

export default function ChatScreen({ room, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>(MOCK_MESSAGES)
  const [input, setInput] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  // 메시지 변경 시 맨 아래로 스크롤
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages])

  const sendMessage = () => {
    const text = input.trim()
    if (!text) return
    const msg: Message = {
      id: `u-${Date.now()}`,
      senderId: 'me',
      senderName: '나',
      text,
      timestamp: nowTimestamp(),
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
      {/* ── 헤더: 뒤로가기 / 중앙 room.name / 우 메뉴 ─────────── */}
      <div style={s.historyHeader}>
        <button style={s.historyHeaderBtn} onClick={onBack} aria-label="뒤로">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#2d3a55"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <span style={s.historyHeaderTitle}>{room.name}</span>
        <button style={s.historyHeaderBtn} aria-label="메뉴">
          <img src={menuIcon} alt="" width={24} height={24} />
        </button>
      </div>

      {/* ── 메시지 목록 ─────────────────────────────── */}
      <div ref={listRef} style={s.historyList}>
        {messages.map((msg) =>
          msg.isMine ? (
            <div key={msg.id} style={s.historyUserWrap}>
              <div style={s.historyUserBubble}>{msg.text}</div>
              <span style={s.historyTimestamp}>{msg.timestamp}</span>
            </div>
          ) : (
            <div key={msg.id} style={s.historyNanaWrap}>
              <div style={s.historyNanaHeader}>
                <div style={s.historyNanaAvatar} aria-hidden />
                <span style={s.historyNanaName}>{room.name}</span>
              </div>
              <div style={s.historyNanaText}>{msg.text}</div>
              <span style={s.historyTimestamp}>{msg.timestamp}</span>
            </div>
          )
        )}
      </div>

      {/* ── 하단 InputBar (NanaScreen 공용) ──────────── */}
      <InputBar
        value={input}
        onChange={setInput}
        onFocus={() => {}}
        onBlur={() => {}}
        onKeyDown={handleKeyDown}
        onSend={sendMessage}
        configured={true}
        disabled={false}
        icon={<img src={micButtonIcon} alt="전송" width={32} height={32} />}
      />
    </div>
  )
}
