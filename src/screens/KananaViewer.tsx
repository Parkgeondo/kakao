import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useEffect,
  useCallback,
  useState,
  Suspense,
} from 'react'
import { motion } from 'framer-motion'
import { characterHeadBubble, dotAnition } from '../animations/variants'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import {
  OrbitControls,
  useGLTF,
  useAnimations,
  useTexture,
  Html,
} from '@react-three/drei'
import * as THREE from 'three'

// ── Public API ────────────────────────────────────────────────────────────────

export interface KananaViewerHandle {
  notifyTyping: () => void
  /** 입력창 blur 시 호출 — BLUR_RETURN_MS 후 listen → idle 로 복귀 */
  notifyBlur: () => void
  /** 입력창 포커스 동안 카메라를 캐릭터 쪽으로 줌인(true) / 해제 시 원위치(false) */
  setFocusZoom: (active: boolean) => void
  /** Gemini 응답 로딩 중(true) thinking 애니메이션 재생 / 종료 시(false) 복귀 */
  setThinking: (active: boolean) => void
}

const KANANA_MODEL_URL = `${import.meta.env.BASE_URL}kanana_character.glb`

// ── Tunables ──────────────────────────────────────────────────────────────────
// 모델 크기(maxDim) 대비 비율. 캐릭터가 화면 밖으로 나가면 RADIUS를 줄이세요.
const WALK_RADIUS_FACTOR = 0.9   // 원점에서 최대로 멀어지는 거리
const WALK_SPEED_FACTOR = 0.3     // 초당 이동 거리
const TURN_SPEED = 3           // 방향 전환 속도 (클수록 빠르게 회전)
const IDLE_MIN_MS = 3600          // 도착 후 가만히 있는 최소 시간
const IDLE_MAX_MS = 10800          // 도착 후 가만히 있는 최대 시간
const IDLE_RETURN_MS = 2000       // 포커스 유지 중 listen 을 지속시키는 keepalive 시간
const BLUR_RETURN_MS = 500       // 입력창 blur 후 listen → idle 로 돌아가기까지 (ms)
const FADE = 0.15                 // 애니메이션 크로스페이드 시간
const THINKING_FADE = 0.3         // thinking 으로 전환하는 크로스페이드 시간 (클수록 느리게)
// 캐릭터가 뒷걸음질(문워크) 치면 아래를 Math.PI 로 바꾸세요.
const FACING_OFFSET = 0
// 카메라가 캐릭터를 따라가는 느림 정도 (0~1). 클수록 더 천천히/느슨하게 따라감.
const CAMERA_FOLLOW_DAMPING = 0.5
// 입력창 포커스 시 카메라가 캐릭터로 줌인하는 거리 배수 (1=그대로, 작을수록 가까이)
const CAMERA_FOCUS_ZOOM = 0.6
// 줌인/줌아웃 애니메이션 감쇠 (0~1). 작을수록 빠르게 도달.
const CAMERA_ZOOM_DAMPING = 0.02
// 머리 위 HTML 말풍선이 머리 끝에서 떨어진 높이 (maxDim 대비)
const HEAD_BUBBLE_HEIGHT = 0.18

// ── Floor texture (방식 B: 바닥에 고정, 캐릭터 주변만 부드럽게 노출) ─────────────
// 텍스처 이미지(src/texture/texture.png)를 월드에 고정해서 깔고,
// 캐릭터 주변 원형 영역만 보이게, 가장자리는 smoothstep 으로 페이드아웃한다.
const FLOOR_TEXTURE_URL = new URL('../texture/texture.png', import.meta.url).href
const HEAD_BUBBLE_URL = new URL(
  '../components/backgroundImage/bubble.png',
  import.meta.url,
).href

const HEAD_BUBBLE_LABEL_STYLE: React.CSSProperties = {
  display: 'flex',
  zIndex: 1,
  gap: 8,
}
const FLOOR_SIZE_FACTOR = 12       // 바닥 평면 크기 (maxDim 대비)
const FLOOR_TILE = 6              // 텍스처 반복(타일) 횟수
const FLOOR_REVEAL_RADIUS = 0.8   // 캐릭터 주변 또렷하게 보이는 반경 (maxDim 대비)
const FLOOR_FADE_WIDTH = 0.7      // 가장자리 페이드아웃 구간 너비 (maxDim 대비)
const FLOOR_Y = -0.02             // 바닥 높이 (그림자 평면 살짝 아래)
// 텍스처 룩 보정 (톤매핑은 건드리지 않고 셰이더 단계에서만 보정)
const FLOOR_BRIGHTNESS = 200.2      // 밝기 배수 (클수록 밝게)
const FLOOR_TINT = '#00a2ff'      // 입힐 파란 색조
const FLOOR_TINT_AMOUNT = 1    // 색조를 섞는 정도 (0=원본, 1=완전히 파랑)
const FLOOR_OPACITY = 0.1        // 바닥 전체 불투명도 (0=완전 투명, 1=불투명)

// 최단 경로로 각도를 보간
function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * t
}

// ── Model: loads GLB, random wandering + listen state machine + UV blink ──────

type Mode = 'idle' | 'walking' | 'listen' | 'thinking'

// KananaModel ↔ FloorTexture 가 공유하는 상태
type SharedState = {
  charPos: THREE.Vector2  // 캐릭터의 월드 XZ 위치
  maxDim: number          // 모델 최대 치수
  ready: boolean          // maxDim 계산 완료 여부
}

function KananaModel({
  controlsRef,
  animNotifyRef,
  animBlurRef,
  sharedRef,
  focusActiveRef,
  thinkingActiveRef,
  thinkingActive,
}: {
  controlsRef: React.MutableRefObject<any>
  animNotifyRef: React.MutableRefObject<(() => void) | null>
  animBlurRef: React.MutableRefObject<(() => void) | null>
  sharedRef: React.MutableRefObject<SharedState>
  focusActiveRef: React.MutableRefObject<boolean>
  thinkingActiveRef: React.MutableRefObject<boolean>
  thinkingActive: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(KANANA_MODEL_URL)
  const { actions, mixer } = useAnimations(animations, groupRef)
  const { camera } = useThree()

  // 모델 중심을 원점에 맞추기 위한 기준 오프셋
  const baseOffset = useRef({ x: 0, z: 0 })
  // maxDim 기반으로 계산되는 보행 파라미터
  const walkRadius = useRef(0.5)
  const walkSpeed = useRef(0.5)
  // 카메라가 부드럽게 쫓아가는 현재 추적 지점 (캐릭터의 XZ)
  const camFollow = useRef(new THREE.Vector2(0, 0))
  // 포커스 줌 상태: t(0=평소,1=줌인), savedDist(줌 시작 시점 카메라 거리)
  const zoomState = useRef({ t: 0, savedDist: 0, captured: false })
  // thinking 모드 진입/이탈 감지를 위한 직전 값
  const prevThinkingRef = useRef(false)
  // 머리 위 말풍선 앵커 그룹 / DOM / 머리 높이
  const headAnchorRef = useRef<THREE.Group>(null)
  const headTopY = useRef(1)

  // 현재 재생 중인 애니메이션 액션들
  const animRef = useRef<{
    idle: THREE.AnimationAction | null
    walk: THREE.AnimationAction | null
    toListen: THREE.AnimationAction | null
    listen: THREE.AnimationAction | null
    thinking: THREE.AnimationAction | null
    current: THREE.AnimationAction | null
  }>({
    idle: null,
    walk: null,
    toListen: null,
    listen: null,
    thinking: null,
    current: null,
  })

  // 보행/행동 상태
  const behavior = useRef<{
    mode: Mode
    pos: THREE.Vector2      // 원점 기준 현재 평면 위치
    target: THREE.Vector2   // 걸어갈 목표 위치
    facing: number          // 현재 y축 회전값
    nextActionAt: number    // 다음 행동을 시작할 시각
  }>({
    mode: 'idle',
    pos: new THREE.Vector2(0, 0),
    target: new THREE.Vector2(0, 0),
    facing: 0,
    nextActionAt: 0,
  })

  // 애니메이션 크로스페이드 헬퍼
  const crossfade = useCallback(
    (to: THREE.AnimationAction | null, loop: boolean, fade: number) => {
      if (!to) return
      const cur = animRef.current.current
      if (cur === to) return
      to.reset()
      to.enabled = true
      to.setEffectiveTimeScale(1)
      to.setEffectiveWeight(1)
      to.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
      to.clampWhenFinished = !loop
      to.play()
      if (cur && cur !== to) cur.crossFadeTo(to, fade, false)
      animRef.current.current = to
    },
    []
  )

  // ── Camera auto-fit + shadow + face UV blink ──────────────────────────────
  useEffect(() => {
    if (!scene) return

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
      }
    })

    const box = new THREE.Box3().setFromObject(scene)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())

    baseOffset.current = { x: -center.x, z: -center.z }
    if (groupRef.current) {
      groupRef.current.position.x = baseOffset.current.x
      groupRef.current.position.z = baseOffset.current.z
    }

    const perspCam = camera as THREE.PerspectiveCamera
    const maxDim = Math.max(size.x, size.y, size.z)
    const fitDist = maxDim / (2 * Math.tan((perspCam.fov * Math.PI) / 360))
    const dist = fitDist * 2.8
    camera.position.set(dist * 0, size.y * 1.9, dist)

    // 보행 파라미터를 모델 크기에 맞춰 설정
    walkRadius.current = maxDim * WALK_RADIUS_FACTOR
    walkSpeed.current = maxDim * WALK_SPEED_FACTOR
    camFollow.current.set(0, 0)

    // 바닥 텍스처 컴포넌트가 크기/반경을 맞출 수 있도록 공유
    sharedRef.current.maxDim = maxDim
    sharedRef.current.ready = true

    // 머리 위 말풍선 앵커 높이 = 머리 끝 + 약간 위
    headTopY.current = box.max.y + maxDim * HEAD_BUBBLE_HEIGHT

    if (controlsRef.current) {
      controlsRef.current.target.set(0, size.y * 0.5, 0)
      controlsRef.current.update()
    }

    // Face expression atlas: shift UV-Y every 4 s, restore after 100 ms
    const textures: THREE.Texture[] = []
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (m.map && !textures.includes(m.map)) {
            m.map.wrapS = THREE.RepeatWrapping
            m.map.wrapT = THREE.RepeatWrapping
            textures.push(m.map)
          }
        }
      }
    })

    if (textures.length === 0) return
    const setOffsetY = (y: number) => textures.forEach((t) => { t.offset.y = y })
    const id = setInterval(() => {
      const imgH = (textures[0].image as HTMLImageElement | null)?.height ?? 256
      setOffsetY(256 / imgH)
      setTimeout(() => setOffsetY(0), 100)
    }, 4000)
    return () => clearInterval(id)
  }, [scene, camera, controlsRef, sharedRef])

  // ── Animation setup: idle / walking / listen state machine ────────────────
  useEffect(() => {
    const idle = actions['Idle'] ?? null
    const walk = actions['walking'] ?? null
    const toListen = actions['Idle to listen'] ?? null
    const listen = actions['listen'] ?? null
    const thinking = actions['thinking'] ?? null

    animRef.current.idle = idle
    animRef.current.walk = walk
    animRef.current.toListen = toListen
    animRef.current.listen = listen
    animRef.current.thinking = thinking
    animRef.current.current = null

    if (!idle) {
      console.warn('[Anim] Idle clip not found. Available:', Object.keys(actions))
    }
    if (!walk) {
      console.warn('[Anim] walking clip not found. Available:', Object.keys(actions))
    }

    // idle 부터 시작
    crossfade(idle, true, 0)
    behavior.current.mode = 'idle'
    behavior.current.nextActionAt = performance.now() + 1500

    let returnTimer: ReturnType<typeof setTimeout> | null = null

    function returnToIdle() {
      returnTimer = null
      const b = behavior.current
      if (b.mode !== 'listen') return
      b.mode = 'idle'
      b.nextActionAt = performance.now() + 800
      crossfade(idle, true, 0.4)
    }

    function notifyTyping() {
      // thinking(응답 로딩) 중에는 listen 으로 전환하지 않음
      if (thinkingActiveRef.current) return
      if (returnTimer) clearTimeout(returnTimer)
      returnTimer = setTimeout(returnToIdle, IDLE_RETURN_MS)
      const b = behavior.current
      if (b.mode !== 'listen') {
        // 걷던 중이면 그 자리에 멈추고 listen 으로 전환
        b.mode = 'listen'
        if (toListen) {
          crossfade(toListen, false, FADE)
        } else {
          crossfade(listen, true, FADE)
        }
      }
    }

    // 입력창 blur 시 BLUR_RETURN_MS 후 listen → idle 로 복귀
    function notifyBlur() {
      if (returnTimer) clearTimeout(returnTimer)
      returnTimer = setTimeout(returnToIdle, BLUR_RETURN_MS)
    }

    // 'Idle to listen' 이 끝나면 'listen' 루프 재생
    const onFinished = (e: THREE.Event) => {
      const ev = e as unknown as { action: THREE.AnimationAction }
      if (
        ev.action === toListen &&
        behavior.current.mode === 'listen' &&
        listen
      ) {
        crossfade(listen, true, FADE)
      }
    }
    mixer.addEventListener('finished', onFinished as any)
    animNotifyRef.current = notifyTyping
    animBlurRef.current = notifyBlur

    return () => {
      mixer.removeEventListener('finished', onFinished as any)
      if (returnTimer) clearTimeout(returnTimer)
      animNotifyRef.current = null
      animBlurRef.current = null
    }
  }, [actions, mixer, animNotifyRef, animBlurRef, crossfade])

  // ── Per-frame: random wandering + camera follow ───────────────────────────
  useFrame((_, rawDelta) => {
    const g = groupRef.current
    if (!g) return
    const b = behavior.current
    const delta = Math.min(rawDelta, 0.05) // 탭 비활성화 후 큰 점프 방지
    const now = performance.now()

    // 0) thinking(Gemini 응답 로딩) 모드 진입/이탈 감지
    if (thinkingActiveRef.current !== prevThinkingRef.current) {
      prevThinkingRef.current = thinkingActiveRef.current
      if (thinkingActiveRef.current) {
        // 로딩 시작 → thinking 재생 (클립이 있을 때만)
        if (animRef.current.thinking) {
          b.mode = 'thinking'
          crossfade(animRef.current.thinking, true, THINKING_FADE)
        }
      } else if (focusActiveRef.current && animRef.current.listen) {
        // 로딩 종료 + 입력창 포커스 중 → listen 으로
        b.mode = 'listen'
        crossfade(animRef.current.listen, true, FADE)
      } else {
        // 로딩 종료 → idle 로
        b.mode = 'idle'
        b.nextActionAt = now + 800
        crossfade(animRef.current.idle, true, 0.4)
      }
    }

    // 1) 방향(facing) 갱신
    //  - walking: 이동 방향을 바라봄
    //  - listen : 카메라(사용자)를 바라봄
    //  - idle   : 진행하던 방향 그대로 유지 (회전 없음)
    let desiredFacing = b.facing
    if (b.mode === 'walking') {
      const dx = b.target.x - b.pos.x
      const dz = b.target.y - b.pos.y
      if (dx !== 0 || dz !== 0) {
        desiredFacing = Math.atan2(dx, dz) + FACING_OFFSET
      }
    } else if (b.mode === 'listen' || b.mode === 'thinking') {
      desiredFacing = 0
    }
    b.facing = lerpAngle(b.facing, desiredFacing, Math.min(1, TURN_SPEED * delta))
    g.rotation.y = b.facing

    // 2) 모드별 이동 로직
    if (b.mode === 'idle') {
      // 일정 시간이 지나면 랜덤한 목표 지점으로 출발
      if (animRef.current.walk && now >= b.nextActionAt) {
        const angle = Math.random() * Math.PI * 2
        const radius = walkRadius.current * (0.35 + Math.random() * 0.65)
        b.target.set(Math.cos(angle) * radius, Math.sin(angle) * radius)
        b.mode = 'walking'
        crossfade(animRef.current.walk, true, 0.25)
      }
    } else if (b.mode === 'walking') {
      const dx = b.target.x - b.pos.x
      const dz = b.target.y - b.pos.y
      const dist = Math.hypot(dx, dz)
      if (dist < 0.015) {
        // 도착 → idle 로 전환, 다음 출발 시각 예약
        b.mode = 'idle'
        b.nextActionAt =
          now + IDLE_MIN_MS + Math.random() * (IDLE_MAX_MS - IDLE_MIN_MS)
        crossfade(animRef.current.idle, true, 0.3)
      } else {
        const step = Math.min(walkSpeed.current * delta, dist)
        b.pos.x += (dx / dist) * step
        b.pos.y += (dz / dist) * step
      }
    }
    // listen 모드는 이동 없음 (애니메이션은 state machine 이 처리)

    // 3) 위치 적용 (기준 오프셋 + 보행 오프셋)
    g.position.x = baseOffset.current.x + b.pos.x
    g.position.z = baseOffset.current.z + b.pos.y

    // 바닥 텍스처의 노출 창이 따라올 수 있도록 캐릭터 월드 위치를 공유
    sharedRef.current.charPos.set(g.position.x, g.position.z)

    // 머리 위 말풍선 앵커를 캐릭터 머리 위치로 이동 + 로딩 중에만 표시
    const anchor = headAnchorRef.current
    if (anchor) {
      anchor.position.set(g.position.x, headTopY.current, g.position.z)
    }
    // 4) 카메라가 캐릭터를 천천히 따라감 (X/Z 만, Y 는 고정)
    //    추적 지점을 캐릭터 위치로 보간하고, 그 이동량만큼
    //    카메라와 OrbitControls 타깃을 함께 옮긴다 → 사용자의 회전(orbit) 유지
    const ctrl = controlsRef.current
    if (ctrl) {
      const cf = camFollow.current
      const t = 1 - Math.pow(CAMERA_FOLLOW_DAMPING, delta)
      const nx = THREE.MathUtils.lerp(cf.x, b.pos.x, t)
      const nz = THREE.MathUtils.lerp(cf.y, b.pos.y, t)
      const dx = nx - cf.x
      const dz = nz - cf.y
      cf.set(nx, nz)
      camera.position.x += dx
      camera.position.z += dz
      ctrl.target.x += dx
      ctrl.target.z += dz

      // 5) 입력창 포커스 시 카메라를 캐릭터 쪽으로 줌인, 해제 시 원래 거리로 복귀
      const zs = zoomState.current
      const focusing = focusActiveRef.current
      if (focusing && !zs.captured) {
        // 줌인 시작 시점의 카메라-타깃 거리를 기억해 둔다
        zs.savedDist = camera.position.distanceTo(ctrl.target)
        zs.captured = true
      }
      if (!focusing) zs.captured = false
      zs.t = THREE.MathUtils.lerp(
        zs.t,
        focusing ? 1 : 0,
        1 - Math.pow(CAMERA_ZOOM_DAMPING, delta)
      )
      if ((focusing || zs.t > 0.001) && zs.savedDist > 0) {
        const offset = camera.position.clone().sub(ctrl.target)
        const len = offset.length()
        if (len > 1e-4) {
          const wantLen =
            zs.savedDist * (1 - zs.t * (1 - CAMERA_FOCUS_ZOOM))
          offset.multiplyScalar(wantLen / len)
          camera.position.copy(ctrl.target).add(offset)
        }
      }

      ctrl.update()
    }
  })

  return (
    <>
      <primitive ref={groupRef} object={scene} />
      {/* 캐릭터 머리 위 HTML 말풍선 (응답 로딩 중에만 표시, 머리를 따라다님) */}
      <group ref={headAnchorRef}>
        <Html
          style={{ pointerEvents: 'none', transform: 'translate(-50%, 20%)' }}
          zIndexRange={[20, 0]}
        >
        {/* {thinkingActive && ( */}
          <motion.div
            style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 366/3, height: 274/3 }}
            variants={characterHeadBubble}
            initial="initial"
            animate={thinkingActive ? 'animate' : 'initial'}
          >
            <img
              src={HEAD_BUBBLE_URL}
              alt=""
              draggable={false}
              style={{
                display: 'block',
                width: 'auto',
                overflow: 'hidden',
                pointerEvents: 'none',
                position: 'absolute',
                height: '100%',
              }}
            />
              <div style={HEAD_BUBBLE_LABEL_STYLE}>
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    custom={i}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    variants={dotAnition}
                    style={{
                      width: 10,
                      height: 10,
                      backgroundColor: '#30414C',
                      borderRadius: '50%',
                    }}
                  />
                ))}
              </div>
          </motion.div>
          {/* )} */}
        </Html>
      </group>
    </>
  )
}

// ── Floor: 월드 고정 텍스처 + 캐릭터를 따라가는 부드러운 노출 창 ────────────────

function FloorTexture({
  sharedRef,
}: {
  sharedRef: React.MutableRefObject<SharedState>
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const texture = useTexture(FLOOR_TEXTURE_URL)

  // 셰이더에 주입할 uniform (캐릭터 위치 + 노출 반경)
  const uniforms = useRef({
    uCharPos: { value: new THREE.Vector2(0, 0) },
    uInner: { value: 1 },
    uOuter: { value: 2 },
    uBrightness: { value: FLOOR_BRIGHTNESS },
    uTint: { value: new THREE.Color(FLOOR_TINT).convertSRGBToLinear() },
    uTintAmount: { value: FLOOR_TINT_AMOUNT },
    uOpacity: { value: FLOOR_OPACITY },
  })

  // 텍스처 반복(타일)/색공간 설정
  useEffect(() => {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(FLOOR_TILE, FLOOR_TILE)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    texture.needsUpdate = true
  }, [texture])

  // MeshBasicMaterial 셰이더에 거리 기반 알파(부드러운 페이드아웃)를 주입
  const handleBeforeCompile = useCallback((shader: any) => {
    shader.uniforms.uCharPos = uniforms.current.uCharPos
    shader.uniforms.uInner = uniforms.current.uInner
    shader.uniforms.uOuter = uniforms.current.uOuter
    shader.uniforms.uBrightness = uniforms.current.uBrightness
    shader.uniforms.uTint = uniforms.current.uTint
    shader.uniforms.uTintAmount = uniforms.current.uTintAmount
    shader.uniforms.uOpacity = uniforms.current.uOpacity

    // 정점: 바닥의 월드 좌표를 프래그먼트로 전달
    shader.vertexShader =
      'varying vec3 vFloorWorld;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vFloorWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      )

    // 프래그먼트: 캐릭터와의 거리로 알파를 부드럽게 깎아냄
    shader.fragmentShader =
      'uniform vec2 uCharPos;\nuniform float uInner;\nuniform float uOuter;\n' +
      'uniform float uBrightness;\nuniform vec3 uTint;\nuniform float uTintAmount;\n' +
      'uniform float uOpacity;\n' +
      'varying vec3 vFloorWorld;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        [
          '#include <map_fragment>',
          '// 밝기 보정 + 파란 색조 입히기',
          'diffuseColor.rgb *= uBrightness;',
          'diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uTintAmount);',
          '// 캐릭터 주변만 부드럽게 노출',
          'float floorDist = distance(vFloorWorld.xz, uCharPos);',
          'float floorAlpha = 1.0 - smoothstep(uInner, uOuter, floorDist);',
          'diffuseColor.a *= floorAlpha * uOpacity;',
        ].join('\n')
      )
  }, [])

  // 매 프레임: 캐릭터 위치 추적 + 모델 크기에 맞춰 평면 크기/반경 갱신
  useFrame(() => {
    const s = sharedRef.current
    uniforms.current.uCharPos.value.copy(s.charPos)
    if (s.ready && meshRef.current) {
      const size = s.maxDim * FLOOR_SIZE_FACTOR
      meshRef.current.scale.set(size, size, 1)
      uniforms.current.uInner.value = s.maxDim * FLOOR_REVEAL_RADIUS
      uniforms.current.uOuter.value =
        s.maxDim * (FLOOR_REVEAL_RADIUS + FLOOR_FADE_WIDTH)
    }
  })

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        onBeforeCompile={handleBeforeCompile}
      />
    </mesh>
  )
}

// ── Scene: lights + shadow ground + model + orbit controls ────────────────────

function KananaScene({
  animNotifyRef,
  animBlurRef,
  focusActiveRef,
  thinkingActiveRef,
  thinkingActive,
}: {
  animNotifyRef: React.MutableRefObject<(() => void) | null>
  animBlurRef: React.MutableRefObject<(() => void) | null>
  focusActiveRef: React.MutableRefObject<boolean>
  thinkingActiveRef: React.MutableRefObject<boolean>
  thinkingActive: boolean
}) {
  const controlsRef = useRef<any>(null)
  const sharedRef = useRef<SharedState>({
    charPos: new THREE.Vector2(0, 0),
    maxDim: 1,
    ready: false,
  })

  return (
    <>
      <color attach="background" args={[0xe8f1f9]} />

      {/* Ambient fill: sky white / ground steel-blue */}
      <hemisphereLight args={[0xffffff, 0xb0c4de, 20.4]} />

      {/* Key light with soft PCF shadow */}
      <directionalLight
        position={[4, 8, 3]}
        intensity={34.2}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0001}
      />

      {/* Ground that only renders the shadow tint */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[8, 64]} />
        <shadowMaterial color={0x0059ff} opacity={0.1} transparent />
      </mesh>

      <Suspense fallback={null}>
        <KananaModel
          controlsRef={controlsRef}
          animNotifyRef={animNotifyRef}
          animBlurRef={animBlurRef}
          sharedRef={sharedRef}
          focusActiveRef={focusActiveRef}
          thinkingActiveRef={thinkingActiveRef}
          thinkingActive={thinkingActive}
        />
        <FloorTexture sharedRef={sharedRef} />
      </Suspense>

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        target={[0, 1, 0]}
      />
    </>
  )
}

// ── Exported component ───────────────────────────────────────

const KananaViewer = forwardRef<KananaViewerHandle>(
  (_, ref) => {
    const animNotifyRef = useRef<(() => void) | null>(null)
    const animBlurRef = useRef<(() => void) | null>(null)
    const focusActiveRef = useRef(false)
    const thinkingActiveRef = useRef(false)
    const [thinkingActive, setThinkingActive] = useState(false)

    useImperativeHandle(ref, () => ({
      notifyTyping: () => animNotifyRef.current?.(),
      notifyBlur: () => animBlurRef.current?.(),
      setFocusZoom: (active: boolean) => {
        focusActiveRef.current = active
      },
      setThinking: (active: boolean) => {
        thinkingActiveRef.current = active
        setThinkingActive(active)
      },
    }))

    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {/* ── 임시 디버그 버튼 ── */}
        <button
          onClick={() => {
            const next = !thinkingActive
            thinkingActiveRef.current = next
            setThinkingActive(next)
          }}
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            zIndex: 999,
            padding: '4px 10px',
            fontSize: 12,
            background: thinkingActive ? '#7ab8d4' : '#0F1417',
            color: '#fff',
            border: 'none',
            borderRadius: 6,
            cursor: 'pointer',
            opacity: 0.8,
          }}
        >
          {thinkingActive ? '🔵 thinking ON' : '⚫ thinking OFF'}
        </button>

        <Canvas
          shadows={{ type: THREE.PCFSoftShadowMap }}
          camera={{ fov: 40, near: 0.1, far: 100, position: [3, 2.2, 4] }}
          gl={{ antialias: true }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.NeutralToneMapping
            gl.toneMappingExposure = 0.2
            gl.outputColorSpace = THREE.SRGBColorSpace
          }}
          style={{ width: '100%', height: '100%' }}
        >
          <KananaScene
            animNotifyRef={animNotifyRef}
            animBlurRef={animBlurRef}
            focusActiveRef={focusActiveRef}
            thinkingActiveRef={thinkingActiveRef}
            thinkingActive={thinkingActive}
          />
        </Canvas>
      </div>
    )
  }
)

KananaViewer.displayName = 'KananaViewer'

export default KananaViewer

// Warm-up: begin fetching the model + floor texture as soon as this module loads
useGLTF.preload(KANANA_MODEL_URL)
useTexture.preload(FLOOR_TEXTURE_URL)
