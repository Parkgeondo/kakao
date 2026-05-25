/**
 * NanaScreen — 메인 화면
 * 3D 캐릭터(KananaViewer) + 나나 말풍선 + 입력창 + 대화 기록 패널로 구성됨
 */
import React, { useState, useRef, useEffect, useMemo } from 'react'
import { sendMessageToNana, isGeminiConfigured } from '../services/gemini'
import { nanaStyles as s } from './NanaScreen.styles'
import KananaViewer, { KananaViewerHandle } from './KananaViewer'
import { AnimatePresence, motion } from 'framer-motion'
import InputBar from '../components/InputBar'
import micButtonIcon from '../components/buttons/mic_Button.svg'
import toChatLogIcon from '../components/buttons/toChatLog.svg'
import drawingIcon from '../components/icons/header/drawing.svg'
import alarmIcon from '../components/icons/header/alarm.svg'
import menuIcon from '../components/icons/header/menu.svg'
import { kananaDialogAnimation } from '../animations/variants'

// ── 문장 순환 하이라이트 컴포넌트 ──────────────────────────────────────────────
// 텍스트를 문장 단위로 쪼개고, 문장 길이에 비례한 시간 동안 순서대로 하이라이트함

function AnimatedNanaText({ text, onDone }: { text: string; onDone?: () => void }) {
  const sentences = useMemo(() => {
    // 마침표·물음표·느낌표·쉼표 뒤 공백 기준으로 분리, 빈 항목 제거
    return text.split(/(?<=[.!?。？！,，])\s+/).map(s => s.trim()).filter(Boolean)
  }, [text])

  const [activeIdx, setActiveIdx] = useState(0)

  // onDone 을 ref 에 보관 — 부모 리렌더로 prop 이 바뀌어도 하이라이트 타이머가 리셋되지 않도록
  const onDoneRef = useRef(onDone)
  useEffect(() => { onDoneRef.current = onDone })

  useEffect(() => {
    setActiveIdx(0)
  }, [sentences])

  useEffect(() => {
    // 문장이 1개이거나 이미 마지막이면 즉시 done
    if (sentences.length <= 1 || activeIdx >= sentences.length - 1) {
      onDoneRef.current?.()
      return
    }
    // 문장 길이에 비례한 표시 시간 (최소 600ms, 글자당 ~155ms)
    const ms = Math.max(600, sentences[activeIdx].length * 155)
    const t = setTimeout(() => setActiveIdx(i => i + 1), ms)
    return () => clearTimeout(t)
  }, [activeIdx, sentences])

  if (sentences.length <= 1) return <>{text}</>

  return (
    <>
      {sentences.map((sentence, i) => (
        <span
          key={i}
          style={{
            color: i <= activeIdx ? '#1a2332' : '#b8cad8',
            fontWeight: i <= activeIdx ? 600 : 400,
            transition: 'color 0.35s ease',
          }}
        >
          {sentence}{i < sentences.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  )
}

// ── 타입 ──────────────────────────────────────────────────────────────────────

interface NanaMessage {
  id: string
  type: 'greeting' | 'nana' | 'user' | 'error'
  text: string
  routine?: string[]   // 루틴 항목 리스트 (선택)
}

export default function NanaScreen() {
  // ── 상태 ────────────────────────────────────────────────────────────────────
  const [showIntroBubble, setShowIntroBubble] = useState(true)  // 인트로 말풍선 표시 여부
  const [messages, setMessages] = useState<NanaMessage[]>([])   // 대화 내역
  const [input, setInput] = useState('')                         // 입력창 텍스트
  const [AIIsTyping, setAIIsTyping] = useState(false)            // Gemini 응답 대기 중
  const [isDetailOpen, setIsDetailOpen] = useState(false)        // 대화 기록 패널 열림 여부
  const [isInputFocused, setIsInputFocused] = useState(false)    // 입력창 포커스(카메라 줌인) 여부
  const [showDialog, setShowDialog] = useState(false)            // 나나 대화창 표시 여부
  const listRef = useRef<HTMLDivElement>(null)                    // 메시지 목록 스크롤용
  const kananaRef = useRef<KananaViewerHandle>(null)             // 3D 캐릭터 제어 핸들
  const configured = isGeminiConfigured()                        // API 키 설정 여부

  // 나나 말하기 on/off — 캐릭터 표정·카메라 줌 토글. 켜질 때 대화창을 연다.
  // 대화창은 텍스트 애니메이션이 끝나도 닫히지 않고, 입력창 blur 시에만 닫힌다.
  const applyTalking = (active: boolean) => {
    if (active) setShowDialog(true)
    kananaRef.current?.setTalking(active)
  }

  // 입력창 포커스: 카메라 줌인 + 이벤트 말풍선 숨김
  const handleInputFocus = () => {
    setIsInputFocused(true)
    kananaRef.current?.setFocusZoom(true)
  }

  // 줌인 해제 — 카메라 줌아웃 + 대화창 닫기 + 표정 토글 정지.
  // 입력창 blur 또는 캐릭터 영역 클릭 시 호출.
  const exitZoom = () => {
    setIsInputFocused(false)
    setShowDialog(false)
    kananaRef.current?.setFocusZoom(false)
    kananaRef.current?.setTalking(false)
  }

  // Gemini 응답 로딩 중에는 thinking 애니메이션 재생
  useEffect(() => {
    kananaRef.current?.setThinking(AIIsTyping)
  }, [AIIsTyping])

  // 메인 화면에 표시할 마지막 나나(또는 그리팅) 메시지
  const latestDisplay = [...messages]
    .reverse()
    .find((m) => m.type === 'nana' || m.type === 'greeting')

  useEffect(() => {
    if (isDetailOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages, AIIsTyping, isDetailOpen])

  // ── 느낌표 이벤트 말풍선 클릭 ─────────────────────────────────────────────────
  // 클릭 시: 말풍선 숨김 → 스케줄 애니메이션 재생 → scheduling 구간(~1.2초 후)에
  // 맞춰 나나 메시지 표시. 얼굴 표정 토글은 KananaModel 의 scheduling 구간이 처리함.
  const handleIntroBubbleClick = () => {
    setShowIntroBubble(false)
    kananaRef.current?.playToSchedule()
    setTimeout(() => {
      applyTalking(true)
      setMessages([{
        id: `n-${Date.now()}`,
        type: 'nana',
        text: '오늘은 15시 잠실점에서 친구들과 약속이 있습니다. 선크림을 꼭 챙겨가세요!',
      }])
    }, 1200)
  }

  // ── 메시지 전송 ──────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    const text = input.trim()
    if (!text || AIIsTyping) return

    // 유저 메시지 즉시 추가
    const userMsg: NanaMessage = {
      id: `u-${Date.now()}`,
      type: 'user',
      text,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setAIIsTyping(true)

    // API 키 미설정 시 에러 안내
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
      applyTalking(true)  // 텍스트 순환 시작 → 표정 토글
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
            <div style={s.nanaTag} />
          </div>
          <div style={s.nanaBubble}>
            <div style={s.nanaText}>
              <AnimatedNanaText text={msg.text} />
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
          <img src={drawingIcon} alt="" width={30} height={30} />
        </button>
        <button style={s.topIcon} aria-label="알림">
          <img src={alarmIcon} alt="" width={30} height={30} />
        </button>
        <button style={s.topIcon} aria-label="메뉴">
          <img src={menuIcon} alt="" width={30} height={30} />
        </button>
      </div>

      <div style={s.characterArea}>
        <KananaViewer
          ref={kananaRef}
          showIntroBubble={showIntroBubble && !isInputFocused}
          onIntroBubbleClick={handleIntroBubbleClick}
          showDialog={showDialog}
        />
      </div>

      {/* 메인: 나나 대화창 */}
      <div
        style={s.mainBubbleArea}
        onClick={(e) => { if (e.target === e.currentTarget) exitZoom() }}
      >
        <AnimatePresence>
          {showDialog && latestDisplay?.type === 'greeting' && (
            <motion.div
              key={latestDisplay.id}
              style={{ ...s.greetingWrap, transformOrigin: 'left bottom' }}
              variants={kananaDialogAnimation}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div style={s.greetingBubble}>
                <span style={s.greetingText}>{latestDisplay.text}</span>
                <div style={s.greetingTail} />
              </div>
            </motion.div>
          )}
          {showDialog && latestDisplay?.type === 'nana' && (
            <motion.div
              key={latestDisplay.id}
              style={{ ...s.nanaWrap, transformOrigin: 'center bottom' }}
              variants={kananaDialogAnimation}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <div style={s.nanaRow}>
                <button
                  onClick={() => setIsDetailOpen(true)}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                  aria-label="전체 메세지 보기"
                >
                  <img src={toChatLogIcon} alt="" />
                </button>
              </div>
              <div style={s.nanaBubble}>
                <div style={s.nanaTag}>
                  <p style={s.nanaTagText}>나나</p>
                </div>
                <div style={s.nanaText}>
                  <AnimatedNanaText
                    text={latestDisplay.text}
                    onDone={() => applyTalking(false)}
                  />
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div style={s.navGradient} />

      <InputBar
        value={input}
        onChange={setInput}
        onFocus={handleInputFocus}
        onBlur={exitZoom}
        onKeyDown={handleKeyDown}
        onSend={sendMessage}
        configured={configured}
        disabled={AIIsTyping}
        icon={<img src={micButtonIcon} alt="전송" width={32} height={32} />}
      />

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
                <div style={s.nanaTag} />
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

        <InputBar
          value={input}
          onChange={setInput}
          onFocus={handleInputFocus}
          onBlur={exitZoom}
          onKeyDown={handleKeyDown}
          onSend={sendMessage}
          configured={configured}
          disabled={AIIsTyping}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5b8def" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          }
        />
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
