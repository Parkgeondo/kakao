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
import backButtonIcon from '../components/buttons/backButton.svg'
import toChatLogIcon from '../components/buttons/toChatLog.svg'
import drawingIcon from '../components/icons/header/drawing.svg'
import alarmIcon from '../components/icons/header/alarm.svg'
import menuIcon from '../components/icons/header/menu.svg'
import { kananaDialogAnimation } from '../animations/variants'

// ── 글자 순환 하이라이트 컴포넌트 ──────────────────────────────────────────────
// 텍스트를 글자 단위로 쪼개고, 일정 간격으로 한 글자씩 순서대로 하이라이트함

const CHAR_REVEAL_MS = 80  // 글자당 표시 간격 (작을수록 빠름)

function AnimatedNanaText({ text, onDone }: { text: string; onDone?: () => void }) {
  // 글자 단위로 분해 (서로게이트 페어·이모지 안전)
  const chars = useMemo(() => Array.from(text), [text])

  const [activeIdx, setActiveIdx] = useState(0)
  const activeRef = useRef<HTMLSpanElement>(null)

  // onDone 을 ref 에 보관 — 부모 리렌더로 prop 이 바뀌어도 타이머가 리셋되지 않도록
  const onDoneRef = useRef(onDone)
  useEffect(() => { onDoneRef.current = onDone })

  useEffect(() => {
    setActiveIdx(0)
  }, [chars])

  useEffect(() => {
    // 글자가 1개 이하이거나 마지막 글자에 도달하면 즉시 done
    if (chars.length <= 1 || activeIdx >= chars.length - 1) {
      onDoneRef.current?.()
      return
    }
    const t = setTimeout(() => setActiveIdx((i) => i + 1), CHAR_REVEAL_MS)
    return () => clearTimeout(t)
  }, [activeIdx, chars])

  // 활성 글자가 스크롤 컨테이너 밖이면 보이도록 즉시 스크롤
  // nearest overflow:auto/scroll 조상만 움직이고 페이지 스크롤은 건드리지 않음
  useEffect(() => {
    const el = activeRef.current
    if (!el) return
    let parent: HTMLElement | null = el.parentElement
    while (parent) {
      const overflowY = getComputedStyle(parent).overflowY
      if (overflowY === 'auto' || overflowY === 'scroll') break
      parent = parent.parentElement
    }
    if (!parent) return
    const elRect = el.getBoundingClientRect()
    const parentRect = parent.getBoundingClientRect()
    const margin = 8
    if (elRect.bottom > parentRect.bottom - margin) {
      parent.scrollTop += elRect.bottom - parentRect.bottom + margin
    } else if (elRect.top < parentRect.top + margin) {
      parent.scrollTop -= parentRect.top + margin - elRect.top
    }
  }, [activeIdx])

  if (chars.length === 0) return null

  return (
    <>
      {chars.map((ch, i) => (
        <span
          key={i}
          ref={i === activeIdx ? activeRef : undefined}
          style={{
            color: i <= activeIdx ? '#1a2332' : '#b8cad8',
            fontWeight: i <= activeIdx ? 600 : 400,
            transition: 'color 0.35s ease',
          }}
        >
          {ch}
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
  createdAt?: number   // 생성 시각 (epoch ms) — 대화 기록 타임스탬프용
}

// epoch ms → "오전/오후 H:MM" 포맷
function formatTimestamp(ts?: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  const h24 = d.getHours()
  const m = d.getMinutes().toString().padStart(2, '0')
  const isPM = h24 >= 12
  const h12 = ((h24 + 11) % 12) + 1
  return `${isPM ? '오후' : '오전'} ${h12}:${m}`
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
        createdAt: Date.now(),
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
      createdAt: Date.now(),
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
            createdAt: Date.now(),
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
          createdAt: Date.now(),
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
          createdAt: Date.now(),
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
  // 참고 이미지의 카카오톡 스타일 — 나나: 아바타+이름+plain 텍스트, 유저: 라이트 라벤더 말풍선
  const renderHistoryItem = (msg: NanaMessage) => {
    if (msg.type === 'nana' || msg.type === 'greeting') {
      return (
        <div key={msg.id} style={s.historyNanaWrap}>
          <div style={s.historyNanaHeader}>
            <div style={s.historyNanaAvatar} aria-hidden />
            <span style={s.historyNanaName}>나나</span>
          </div>
          <div style={s.historyNanaText}>{msg.text}</div>
          {msg.routine && msg.routine.length > 0 && (
            <div style={s.historyActionList}>
              {msg.routine.map((item, idx) => (
                <button key={idx} type="button" style={s.historyActionBtn}>
                  {item}
                </button>
              ))}
            </div>
          )}
          {msg.createdAt && (
            <span style={s.historyTimestamp}>{formatTimestamp(msg.createdAt)}</span>
          )}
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
    // user
    return (
      <div key={msg.id} style={s.historyUserWrap}>
        <div style={s.historyUserBubble}>{msg.text}</div>
        {msg.createdAt && (
          <span style={s.historyTimestamp}>{formatTimestamp(msg.createdAt)}</span>
        )}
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
        <AnimatePresence mode="popLayout">
          <motion.div style={s.nanaRow} key="nana-row" layout>
            <button
              onClick={() => setIsDetailOpen(true)}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
              aria-label="전체 메세지 보기"
            >
              <img src={toChatLogIcon} alt="" />
            </button>
          </motion.div>
          {showDialog && latestDisplay && (
            <motion.div
              layout
              key={latestDisplay.id}
              style={{
                ...(latestDisplay.type === 'greeting' ? s.greetingWrap : s.nanaWrap),
                transformOrigin: latestDisplay.type === 'greeting' ? 'left bottom' : 'center bottom',
              }}
              variants={kananaDialogAnimation}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {latestDisplay.type === 'greeting' ? (
                <div style={s.greetingBubble}>
                  <span style={s.greetingText}>{latestDisplay.text}</span>
                  <div style={s.greetingTail} />
                </div>
              ) : (
                <>
                  {/* nanaTag는 overflow 영역 바깥에 두어 잘리지 않게 함 */}
                  <div style={s.nanaBubble}>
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
                  <div style={s.nanaTag}>
                    <p style={s.nanaTagText}>나나</p>
                  </div>
                </>
              )}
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
        <div style={s.historyHeader}>
          <button
            style={s.historyHeaderBtn}
            onClick={() => setIsDetailOpen(false)}
            aria-label="뒤로"
          >
            <img src={backButtonIcon} alt="" width={12} height={22} />
          </button>
          <span style={s.historyHeaderTitle}>나나</span>
          <button style={s.historyHeaderBtn} aria-label="메뉴">
            <img src={menuIcon} alt="" width={30} height={30} />
          </button>
        </div>

        <div ref={listRef} style={s.historyList}>
          {messages.map(renderHistoryItem)}
          {AIIsTyping && (
            <div style={s.historyNanaWrap}>
              <div style={s.historyNanaHeader}>
                <div style={s.historyNanaAvatar} aria-hidden />
                <span style={s.historyNanaName}>나나</span>
              </div>
              <div style={s.historyThinking}>
                <div style={s.dot} />
                <div style={{ ...s.dot, animationDelay: '0.15s' }} />
                <div style={{ ...s.dot, animationDelay: '0.3s' }} />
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
          icon={<img src={micButtonIcon} alt="전송" width={32} height={32} />}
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
