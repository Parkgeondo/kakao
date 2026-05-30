/**
 * ChatDetailPanel — 채팅 내역 슬라이드 패널 (공용)
 *
 * 화면 전체를 덮으며 오른쪽에서 슬라이드인 (z-index 100 → BottomNav 위)
 * NanaScreen, ChatRoomListScreen 등에서 공용으로 사용
 *
 * 상태(messages, input 등)는 호출자가 그대로 들고, props 로 주입함.
 *  - onSend 가 있으면 하단 InputBar 표시 (NanaScreen: Gemini 연결, ChatRoomList: 로컬 mock)
 *  - onSend 가 없으면 InputBar 숨김 (read-only)
 */
import React, { useEffect, useRef } from 'react'
import { nanaStyles as s } from '../screens/NanaScreen.styles'
import InputBar from './InputBar'
import micButtonIcon from './buttons/mic_Button.svg'
import menuIcon from './icons/header/menu.svg'

// ── 메시지 타입 ──────────────────────────────────────────────────────────────

export interface PanelMessage {
  id: string
  type: 'bot' | 'user' | 'error'
  text: string
  routine?: string[]
  createdAt?: number
}

// ── Props ─────────────────────────────────────────────────────────────────────

export interface ChatDetailPanelProps {
  isOpen: boolean
  title: string                           // 헤더 타이틀 + 봇 이름으로도 사용
  messages: PanelMessage[]
  onClose: () => void
  thinking?: boolean                       // 봇 응답 대기 중 (thinking dots 표시)
  botAvatar?: string                       // 봇 메시지 옆 아바타 이미지 (없으면 분홍 원)
  // 입력 관련 — onSend 가 있을 때만 InputBar 노출
  inputValue?: string
  onInputChange?: (v: string) => void
  onSend?: () => void
  onInputFocus?: () => void
  onInputBlur?: () => void
  inputConfigured?: boolean
  inputDisabled?: boolean
}

// ── 타임스탬프 포맷 ──────────────────────────────────────────────────────────

function formatTimestamp(ts?: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  const h24 = d.getHours()
  const m = d.getMinutes().toString().padStart(2, '0')
  const isPM = h24 >= 12
  const h12 = ((h24 + 11) % 12) + 1
  return `${isPM ? '오후' : '오전'} ${h12}:${m}`
}

// ── 컴포넌트 ──────────────────────────────────────────────────────────────────

export default function ChatDetailPanel({
  isOpen,
  title,
  messages,
  onClose,
  thinking,
  botAvatar,
  inputValue = '',
  onInputChange,
  onSend,
  onInputFocus,
  onInputBlur,
  inputConfigured = true,
  inputDisabled = false,
}: ChatDetailPanelProps) {
  const renderAvatar = () =>
    botAvatar ? (
      <img src={botAvatar} alt="" style={s.historyNanaAvatar} aria-hidden />
    ) : (
      <div style={s.historyNanaAvatar} aria-hidden />
    )
  const listRef = useRef<HTMLDivElement>(null)

  // 열림/메시지 변경 시 맨 아래로 스크롤
  useEffect(() => {
    if (isOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages, isOpen, thinking])

  const hasInput = !!onSend

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && onSend) {
      e.preventDefault()
      onSend()
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: '50%',
        transform: 'translateX(-50%)',
        width: '100%',
        maxWidth: 430,
        zIndex: 100,
        pointerEvents: isOpen ? 'auto' : 'none',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
          boxShadow: '-8px 0 24px rgba(91, 141, 239, 0.12)',
        }}
      >
        {/* 헤더 */}
        <div style={s.historyHeader}>
          <button style={s.historyHeaderBtn} onClick={onClose} aria-label="뒤로">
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
          <span style={s.historyHeaderTitle}>{title}</span>
          <button style={s.historyHeaderBtn} aria-label="메뉴">
            <img src={menuIcon} alt="" width={24} height={24} />
          </button>
        </div>

        {/* 메시지 목록 */}
        <div ref={listRef} style={s.historyList}>
          {messages.map((msg) => {
            if (msg.type === 'error') {
              return (
                <div key={msg.id} style={s.errorWrap}>
                  <div style={s.errorBubble}>{msg.text}</div>
                </div>
              )
            }
            if (msg.type === 'user') {
              return (
                <div key={msg.id} style={s.historyUserWrap}>
                  <div style={s.historyUserBubble}>{msg.text}</div>
                  {msg.createdAt && (
                    <span style={s.historyTimestamp}>
                      {formatTimestamp(msg.createdAt)}
                    </span>
                  )}
                </div>
              )
            }
            // bot
            return (
              <div key={msg.id} style={s.historyNanaWrap}>
                <div style={s.historyNanaHeader}>
                  {renderAvatar()}
                  <span style={s.historyNanaName}>{title}</span>
                </div>
                <div style={s.historyNanaText}>{msg.text}</div>
                {msg.routine && msg.routine.length > 0 && (
                  <div style={s.historyActionList}>
                    {msg.routine.map((item, i) => (
                      <button key={i} type="button" style={s.historyActionBtn}>
                        {item}
                      </button>
                    ))}
                  </div>
                )}
                {msg.createdAt && (
                  <span style={s.historyTimestamp}>
                    {formatTimestamp(msg.createdAt)}
                  </span>
                )}
              </div>
            )
          })}
          {thinking && (
            <div style={s.historyNanaWrap}>
              <div style={s.historyNanaHeader}>
                {renderAvatar()}
                <span style={s.historyNanaName}>{title}</span>
              </div>
              <div style={s.historyThinking}>
                <div style={s.dot} />
                <div style={{ ...s.dot, animationDelay: '0.15s' }} />
                <div style={{ ...s.dot, animationDelay: '0.3s' }} />
              </div>
            </div>
          )}
        </div>

        {/* InputBar (onSend 가 있을 때만) */}
        {hasInput && (
          <InputBar
            value={inputValue}
            onChange={onInputChange ?? (() => {})}
            onFocus={onInputFocus ?? (() => {})}
            onBlur={onInputBlur ?? (() => {})}
            onKeyDown={handleKeyDown}
            onSend={onSend ?? (() => {})}
            configured={inputConfigured}
            disabled={inputDisabled}
            icon={<img src={micButtonIcon} alt="전송" width={32} height={32} />}
          />
        )}

        {/* dot keyframe */}
        <style>{`
          @keyframes nanaDot {
            0%, 80%, 100% { opacity: 0.3; transform: translateY(0); }
            40% { opacity: 1; transform: translateY(-3px); }
          }
        `}</style>
      </div>
    </div>
  )
}
