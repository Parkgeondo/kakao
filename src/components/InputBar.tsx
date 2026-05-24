/**
 * InputBar — 채팅 입력 바
 *
 * 접힘(COLLAPSED_H=56px) / 펼침(EXPANDED_H=96px) 두 가지 높이를 framer-motion으로 전환.
 * 펼쳐졌을 때: 입력창이 위쪽, 미디어(+)·전송 버튼이 아래쪽에 배치됨.
 * 전송 버튼은 onMouseDown preventDefault로 input focus를 빼앗지 않도록 처리.
 */
import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { nanaStyles as s } from '../screens/NanaScreen.styles'
import plusIcon from './buttons/plus.svg'

interface InputBarProps {
  /** 입력값 */
  value: string
  /** 입력값 변경 */
  onChange: (value: string) => void
  /** 입력창 focus */
  onFocus: () => void
  /** 입력창 blur */
  onBlur: () => void
  /** 키 입력 (Enter 전송 등) */
  onKeyDown: (e: React.KeyboardEvent) => void
  /** 전송 버튼 클릭 */
  onSend: () => void
  /** Gemini API 키 설정 여부 */
  configured: boolean
  /** 응답 로딩 중 여부 (입력/전송 비활성화) */
  disabled: boolean
  /** 전송 버튼 안에 들어갈 아이콘 */
  icon: React.ReactNode
}

// 접힘 / 펼침 높이
const COLLAPSED_H = 56
const EXPANDED_H = 96
// 펼침/접힘 전환 트랜지션
const EXPAND_TRANSITION = { type: 'spring', stiffness: 320, damping: 30 } as const

// 박스(입력 컨테이너)
const box: React.CSSProperties = {
  position: 'relative',
  width: '100%',
  backgroundColor: '#ffffff',
  border: '1px solid #A2C1DD',
  boxShadow: '0 2px 6px rgba(91, 141, 239, 0.10)',
  boxSizing: 'border-box',
  overflow: 'hidden',
}

// 실제 입력 요소 (박스 안에 절대배치)
const inputEl: React.CSSProperties = {
  position: 'absolute',
  left: 18,
  top: 0,
  height: COLLAPSED_H,
  border: 'none',
  outline: 'none',
  background: 'transparent',
  color: '#2d3a55',
  fontSize: 14,
  fontFamily: 'inherit',
  padding: 0,
}

// 빈 입력일 때 보이는 가짜 placeholder
const placeholder: React.CSSProperties = {
  position: 'absolute',
  left: 18,
  top: 0,
  height: COLLAPSED_H,
  display: 'flex',
  alignItems: 'center',
  fontSize: 14,
  pointerEvents: 'none',
  userSelect: 'none',
}

// 버튼 공통
const btnBase: React.CSSProperties = {
  position: 'absolute',
  width: 32,
  height: 32,
  borderRadius: 20,
  border: 'none',
  background: 'transparent',
  padding: 0,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  WebkitTapHighlightColor: 'transparent',
}
const sendBtn: React.CSSProperties = { ...btnBase, right: 12 }
const mediaBtn: React.CSSProperties = { ...btnBase, left: 12 }

/** 채팅 입력 바 — 메인 화면과 상세 패널에서 공용으로 사용
 *  접힘: 한 줄(입력 + 전송 버튼) / 펼침(focus): 입력 위 · 버튼 아래 */
export default function InputBar({
  value,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  onSend,
  configured,
  disabled,
  icon,
}: InputBarProps) {
  const [focused, setFocused] = useState(false)

  const handleFocus = () => {
    setFocused(true)
    onFocus()
  }
  const handleBlur = () => {
    setFocused(false)
    onBlur()
  }

  return (
    <div style={s.inputBar}>
      <motion.div
        style={box}
        initial={false}
        animate={{
          height: focused ? EXPANDED_H : COLLAPSED_H,
          borderRadius: focused ? 24 : 28,
        }}
        transition={EXPAND_TRANSITION}
      >
        {/* 입력 텍스트 — 펼치면 우측 여백을 넓혀 한 줄 전체 사용 */}
        <motion.input
          style={inputEl}
          value={value}
          initial={false}
          animate={{ right: focused ? 16 : 54 }}
          transition={EXPAND_TRANSITION}
          onChange={(e) => onChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={onKeyDown}
          disabled={disabled}
        />
        {configured && !value && (
          <span style={placeholder} aria-hidden>
            <span style={{ color: '#E01992' }}>@나나</span>
            <span style={{ color: '#A7A9B5' }}>에게 이야기해보세요</span>
          </span>
        )}

        {/* 미디어(+) 버튼 — 펼쳤을 때만 표시 */}
        <motion.button
          type="button"
          style={{ ...mediaBtn, pointerEvents: focused ? 'auto' : 'none' }}
          disabled={disabled}
          aria-label="미디어"
          initial={false}
          animate={{
            opacity: focused ? (disabled ? 0.5 : 1) : 0,
            scale: focused ? 1 : 0.6,
            top: focused ? EXPANDED_H - 44 : COLLAPSED_H - 44,
          }}
          transition={EXPAND_TRANSITION}
        >
          <img src={plusIcon} alt="" width={32} height={32} />
        </motion.button>

        {/* 전송 버튼 — 접힘: 세로 중앙 / 펼침: 우측 하단 */}
        <motion.button
          type="button"
          style={sendBtn}
          onClick={onSend}
          onMouseDown={e => e.preventDefault()}
          disabled={disabled}
          aria-label="전송"
          initial={false}
          animate={{
            opacity: disabled ? 0.5 : 1,
            top: focused ? EXPANDED_H - 44 : (COLLAPSED_H - 32) / 2,
          }}
          transition={EXPAND_TRANSITION}
        >
          {icon}
        </motion.button>
      </motion.div>
    </div>
  )
}
