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
    opacity: [0.3, 1, 1, 0.3, 0.3],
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
    y: [-1, -1, -7, -7, -1],
    scaleX: [0.9, 0.8, 0.7, 0.8, 0.9],
    scaleY: [0.7, 0.8, 0.9, 0.8, 0.7],
    transition: { duration: EXCLAMATION_DURATION, repeat: Infinity, ease: 'easeOut' },
  },
  exit: { y: 0, scaleX: 0, scaleY: 0, transition: easeQuick },
}

/** 카나나 대화창*/
export const kananaDialogAnimation: Variants = {
  initial: { scaleX: 0.9, scaleY: 0.9, opacity: 0 },
  animate: { scaleX: [0.9, 1.1, 0.9 ,1], scaleY: [1.1, 0.9, 1.1 ,1], opacity: 1, transition: easeQuick },
  exit: { scaleX: 0.9, scaleY: 0.9, opacity: 0, transition: easeQuick },
}
