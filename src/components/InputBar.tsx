import React from 'react'
import { motion } from 'framer-motion'
import { nanaStyles as s } from '../screens/NanaScreen.styles'
import { spring } from '../animations/variants'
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

/** 채팅 입력 바 — 메인 화면과 상세 패널에서 공용으로 사용 */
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
  return (
    <div style={s.inputBar}>
      <div style={s.inputWrap}>
        <motion.input
          style={s.input}
          value={value}
          variants={spring}
          initial="initial"
          animate="initial"
          whileFocus="animate"
          onChange={(e) => onChange(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          placeholder={configured ? '' : 'API 키를 설정해주세요'}
          disabled={disabled}
        />
        {configured && !value && (
          <span style={s.fakePlaceholder} aria-hidden>
            <span style={{ color: '#E01992' }}>@나나</span>
            <span style={{ color: '#A7A9B5' }}>에게 이야기해보세요</span>
          </span>
        )}
        <div style={s.btnWrap}>
          <button
            style={{ ...s.micBtn, opacity: disabled ? 0.5 : 1 }}
            disabled={disabled}
            aria-label="미디어"
          >
            <img src={plusIcon} alt="미디어" />
          </button>
          <button
            style={{ ...s.micBtn, opacity: disabled ? 0.5 : 1 }}
            onClick={onSend}
            disabled={disabled}
            aria-label="전송"
          >
            {icon}
          </button>
        </div>
      </div>
    </div>
  )
}
