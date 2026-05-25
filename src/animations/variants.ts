import type { Variants, Transition } from 'framer-motion'

/** 짧고 가벼운 ease (퇴장/페이드 등) */
export const easeQuick: Transition = {
  duration: 0.2,
}

/** 말풍선 로딩 점 — y -4↔-14 바운스 반복, custom 인덱스(0|1|2)로 차등 딜레이 */
const DOT_BOUNCE_DURATION = 1.45
const DOT_STAGGER_DELAY = 0.12

export const dotAnimation: Variants = {
  initial: { y: 1 },
  animate: (i: number) => ({
    y: [-4, -14, -14, -4, -4],
    transition: {
      duration: DOT_BOUNCE_DURATION,
      repeat: Infinity,
      ease: 'easeOut',
      delay: i * DOT_STAGGER_DELAY,
    },
  }),
  exit: { y: 1, transition: { duration: 0.12 } },
}

/** KananaViewer 캐릭터 머리 위 말풍선 (thinking 시 표시) */
export const characterHeadBubble: Variants = {
  initial: {  opacity: 1, scaleX: 0, scaleY: 0 },
  animate: {  opacity: 1, scaleX: [0, 1.2, 0.8 ,1], scaleY: [0, 0.8, 1.2 ,1], transition: easeQuick },
  exit: {  opacity: 1, scaleX: 0, scaleY: 0, transition: easeQuick },
}

/** 느낌표 이벤트 말풍선 — 통통 튀며 squash & stretch 반복 */
const EXCLAMATION_DURATION = 0.6

export const exclamationMarkAnimation: Variants = {
  initial: { y: 0, scaleX: 0.8, scaleY: 0.8 },
  animate: {
    y: [2, 2, -4, -4, 2],
    scaleX: [0.9, 0.8, 0.7, 0.8, 0.9],
    scaleY: [0.7, 0.8, 0.9, 0.8, 0.7],
    transition: { duration: EXCLAMATION_DURATION, repeat: Infinity, ease: 'easeOut' },
  },
  exit: { y: 0, scaleX: 0, scaleY: 0, transition: easeQuick },
}


/** 나나 대화창 — 아래에서 팝업처럼 등장/퇴장 (기본값, 자유롭게 수정) */
export const kananaDialogAnimation: Variants = {
  initial: { opacity: 0, scale: 0.85, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit: { opacity: 0, scale: 0.85, y: 8, transition: easeQuick },
}
