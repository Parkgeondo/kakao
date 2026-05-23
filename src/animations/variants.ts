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

/** 짧고 가벼운 ease (퇴장/페이드 등) */
export const easeQuick: Transition = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1],
}

/** KananaViewer 캐릭터 머리 위 말풍선 (thinking 시 표시) */
export const characterHeadBubble: Variants = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 56, opacity: 1, transition: easeQuick },
  exit: { height: 0, opacity: 0, transition: easeQuick },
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
