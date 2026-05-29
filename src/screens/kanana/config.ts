import * as THREE from 'three'

// ── Public API ────────────────────────────────────────────────────────────────

export interface KananaViewerHandle {
  /** 입력창 포커스 동안 카메라를 캐릭터 쪽으로 줌인(true) / 해제 시 원위치(false) */
  setFocusZoom: (active: boolean) => void
  /** Gemini 응답 로딩 중(true) thinking 애니메이션 재생 / 종료 시(false) 복귀 */
  setThinking: (active: boolean) => void
  /** 나나 답변 텍스트 순환 중(true) / 종료(false) */
  setTalking: (active: boolean) => void
  /** 인트로 "to schedule" 애니메이션 재생 */
  playToSchedule: () => void
}

// ── Shared types ──────────────────────────────────────────────────────────────

export type Mode = 'idle' | 'walking' | 'listen' | 'thinking' | 'toSchedule'

/** KananaModel ↔ FloorTexture 가 공유하는 상태 */
export type SharedState = {
  charPos: THREE.Vector2
  maxDim: number
  ready: boolean
}

// ── URLs ──────────────────────────────────────────────────────────────────────

export const KANANA_MODEL_URL = `${import.meta.env.BASE_URL}kanana_character.glb`
export const FLOOR_TEXTURE_URL = new URL('../../texture/texture.png', import.meta.url).href
export const HEAD_BUBBLE_URL = new URL('../../components/backgroundImage/bubble.png', import.meta.url).href
export const HEAD_BUBBLE_S_URL = new URL('../../components/backgroundImage/bubble_S.png', import.meta.url).href

// ── 캐릭터 보행 ───────────────────────────────────────────────────────────────
// 모델 크기(maxDim) 대비 비율. 캐릭터가 화면 밖으로 나가면 RADIUS를 줄이세요.

export const WALK_RADIUS_FACTOR = 0.9   // 원점에서 최대로 멀어지는 거리
export const WALK_SPEED_FACTOR  = 0.3   // 초당 이동 거리
export const TURN_SPEED         = 3     // 방향 전환 속도 (클수록 빠르게 회전)
export const IDLE_MIN_MS        = 3600  // 도착 후 가만히 있는 최소 시간
export const IDLE_MAX_MS        = 10800 // 도착 후 가만히 있는 최대 시간
export const IDLE_RETURN_MS     = 2000  // 포커스 유지 중 listen 지속 keepalive (ms)
export const BLUR_RETURN_MS     = 500   // 입력창 blur 후 listen → idle 복귀 (ms)
export const FADE               = 0.15  // 애니메이션 크로스페이드 시간
export const THINKING_FADE      = 0.3   // thinking 전환 크로스페이드 (클수록 느리게)
// 캐릭터가 뒷걸음질(문워크) 치면 아래를 Math.PI 로 바꾸세요.
export const FACING_OFFSET      = 0

// ── 카메라 ────────────────────────────────────────────────────────────────────

// 카메라가 캐릭터를 따라가는 느림 정도 (0~1). 클수록 더 천천히/느슨하게 따라감.
export const CAMERA_FOLLOW_DAMPING = 0.5
// 입력창 포커스 시 카메라가 캐릭터로 줌인하는 거리 배수 (1=그대로, 작을수록 가까이)
export const CAMERA_FOCUS_ZOOM     = 0.6
// 줌인/줌아웃 애니메이션 감쇠 (0~1). 작을수록 빠르게 도달.
export const CAMERA_ZOOM_DAMPING   = 0.02

// ── 포커스 시 머리/몸 회전 ──────────────────────────────────────────────────
// 머리 본 이름 (이 모델은 DEF-spine 이 목 본)
export const HEAD_BONE_NAME = 'DEF-spine'
// 몸이 카메라 정면으로 "정렬됨" 임계값 (rad, 약 1.7도)
export const BODY_ALIGN_EPS = 0.03
// 포커스 시 머리를 위로 살짝 들기 (X축 회전, 약 20도)
// 방향이 반대(아래로 숙임)면 부호만 뒤집으면 됨
export const HEAD_TILT_X = -Math.PI / 15
// 머리 X 틸트 보간 속도 (클수록 빠르게)
export const HEAD_TILT_SPEED = 4

// ── 머리 위 말풍선 ────────────────────────────────────────────────────────────

// 머리 끝에서 떨어진 높이 (maxDim 대비)
export const HEAD_BUBBLE_HEIGHT = 0.18

// ── 바닥 텍스처 ───────────────
// 텍스처 이미지를 월드에 고정해서 깔고, 캐릭터 주변 원형 영역만 부드럽게 노출한다.

export const FLOOR_SIZE_FACTOR   = 12    // 바닥 평면 크기 (maxDim 대비)
export const FLOOR_TILE          = 6     // 텍스처 반복(타일) 횟수
export const FLOOR_REVEAL_RADIUS = 0.8   // 캐릭터 주변 또렷하게 보이는 반경 (maxDim 대비)
export const FLOOR_FADE_WIDTH    = 0.7   // 가장자리 페이드아웃 구간 너비 (maxDim 대비)
export const FLOOR_Y             = -0.02 // 바닥 높이 (그림자 평면 살짝 아래)
export const FLOOR_BRIGHTNESS    = 200.2 // 밝기 배수 (클수록 밝게)
export const FLOOR_TINT          = '#00a2ff'
export const FLOOR_TINT_AMOUNT   = 1     // 색조를 섞는 정도 (0=원본, 1=완전히 파랑)
export const FLOOR_OPACITY       = 0.1   // 바닥 전체 불투명도
