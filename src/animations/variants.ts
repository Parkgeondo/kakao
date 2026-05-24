import type { Variants, Transition } from 'framer-motion'

/** 채팅창 입력창 애니메이션 */
export const spring: Variants = {
  initial: { opacity: 1, height: 56 },
  animate: { opacity: 1, height: 96 },
  exit: { opacity: 1, height: 56 },
}
/** 부드러운 spring (메시지 등장 등 일반 용도) */
export const springSoft: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 22,
  mass: 0.9,
}

/** 말풍선 로딩 점 — y 1↔10 반복, custom 인덱스(0|1|2)로 차등 딜레이 */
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

/** 짧고 가벼운 ease (퇴장/페이드 등) */
export const easeQuick: Transition = {
  duration: 0.4,
}

/** KananaViewer 캐릭터 머리 위 말풍선 (thinking 시 표시) */
export const characterHeadBubble: Variants = {
  initial: {  opacity: 1, scaleX: 0, scaleY: 0 },
  animate: {  opacity: 1, scaleX: [0, 1.2, 0.8 ,1], scaleY: [0, 0.8, 1.2 ,1], transition: easeQuick },
  exit: {  opacity: 1, scaleX: 0, scaleY: 0, transition: easeQuick },
}

/** 메시지 버블 등장/퇴장 */
export const messageVariants: Variants = {
  initial: { opacity: 0, y: 12, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1, transition: springSoft },
  exit: { opacity: 0, scale: 0.92, transition: easeQuick },
}

/** 루틴 리스트 컨테이너 - 자식 stagger */
export const routineContainer: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.18,
    },
  },
}

/** 루틴 리스트 개별 항목 */
export const routineItem: Variants = {
  initial: { opacity: 0, x: -8 },
  animate: { opacity: 1, x: 0, transition: easeQuick },
}
