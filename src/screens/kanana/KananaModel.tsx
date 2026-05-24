import React, { useRef, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { characterHeadBubble, dotAnimation } from '../../animations/variants'
import { useThree, useFrame } from '@react-three/fiber'
import { useGLTF, useAnimations, Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  type Mode,
  type SharedState,
  KANANA_MODEL_URL,
  HEAD_BUBBLE_URL,
  WALK_RADIUS_FACTOR,
  WALK_SPEED_FACTOR,
  TURN_SPEED,
  IDLE_MIN_MS,
  IDLE_MAX_MS,
  IDLE_RETURN_MS,
  BLUR_RETURN_MS,
  FADE,
  THINKING_FADE,
  FACING_OFFSET,
  CAMERA_FOLLOW_DAMPING,
  CAMERA_FOCUS_ZOOM,
  CAMERA_ZOOM_DAMPING,
  HEAD_BUBBLE_HEIGHT,
} from './config'

// ── 최단 경로 각도 보간 ───────────────────────────────────────────────────────

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * t
}

// ── KananaModel ───────────────────────────────────────────────────────────────

const DOT_STYLE: React.CSSProperties = {
  width: 10,
  height: 10,
  backgroundColor: '#94A7B7',
  borderRadius: '50%',
}

export function KananaModel({
  controlsRef,
  animNotifyRef,
  animBlurRef,
  sharedRef,
  focusActiveRef,
  thinkingActiveRef,
  thinkingActive,
  talkingActiveRef,
  talkingActive,
  toScheduleNotifyRef,
}: {
  controlsRef: React.MutableRefObject<any>
  animNotifyRef: React.MutableRefObject<(() => void) | null>
  animBlurRef: React.MutableRefObject<(() => void) | null>
  sharedRef: React.MutableRefObject<SharedState>
  focusActiveRef: React.MutableRefObject<boolean>
  thinkingActiveRef: React.MutableRefObject<boolean>
  thinkingActive: boolean
  talkingActiveRef: React.MutableRefObject<boolean>
  talkingActive: boolean
  toScheduleNotifyRef: React.MutableRefObject<(() => void) | null>
}) {
  const groupRef = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(KANANA_MODEL_URL)
  const { actions, mixer } = useAnimations(animations, groupRef)
  const { camera } = useThree()

  const texturesRef   = useRef<THREE.Texture[]>([])
  const baseOffset    = useRef({ x: 0, z: 0 })
  const walkRadius    = useRef(0.5)
  const walkSpeed     = useRef(0.5)
  const camFollow     = useRef(new THREE.Vector2(0, 0))
  const zoomState     = useRef({ t: 0, savedDist: 0, captured: false })
  const prevThinking  = useRef(false)
  const headAnchorRef = useRef<THREE.Group>(null)
  const headTopY      = useRef(1)

  const animRef = useRef<{
    idle:       THREE.AnimationAction | null
    walk:       THREE.AnimationAction | null
    toListen:   THREE.AnimationAction | null
    listen:     THREE.AnimationAction | null
    thinking:   THREE.AnimationAction | null
    toSchedule: THREE.AnimationAction | null
    current:    THREE.AnimationAction | null
  }>({ idle: null, walk: null, toListen: null, listen: null, thinking: null, toSchedule: null, current: null })

  const behavior = useRef<{
    mode:         Mode
    pos:          THREE.Vector2
    target:       THREE.Vector2
    facing:       number
    nextActionAt: number
  }>({
    mode: 'idle',
    pos: new THREE.Vector2(0, 0),
    target: new THREE.Vector2(0, 0),
    facing: 0,
    nextActionAt: 0,
  })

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
      if (cur) cur.crossFadeTo(to, fade, false)
      animRef.current.current = to
    },
    []
  )

  // ── 카메라 자동 피팅 + 그림자 + 눈깜빡임 UV ─────────────────────────────────
  useEffect(() => {
    if (!scene) return

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
      }
    })

    const box    = new THREE.Box3().setFromObject(scene)
    const size   = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())

    baseOffset.current = { x: -center.x, z: -center.z }
    if (groupRef.current) {
      groupRef.current.position.x = baseOffset.current.x
      groupRef.current.position.z = baseOffset.current.z
    }

    const perspCam = camera as THREE.PerspectiveCamera
    const maxDim   = Math.max(size.x, size.y, size.z)
    const fitDist  = maxDim / (2 * Math.tan((perspCam.fov * Math.PI) / 360))
    const dist     = fitDist * 2.8
    camera.position.set(0, size.y * 1.9, dist)

    walkRadius.current = maxDim * WALK_RADIUS_FACTOR
    walkSpeed.current  = maxDim * WALK_SPEED_FACTOR
    camFollow.current.set(0, 0)

    sharedRef.current.maxDim = maxDim
    sharedRef.current.ready  = true

    headTopY.current = box.max.y + maxDim * HEAD_BUBBLE_HEIGHT

    if (controlsRef.current) {
      controlsRef.current.target.set(0, size.y * 0.5, 0)
      controlsRef.current.update()
    }

    // 표정 아틀라스: wrapS/wrapT 세팅 후 ref에 저장 (애니메이션은 별도 effect)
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
    texturesRef.current = textures
  }, [scene, camera, controlsRef, sharedRef])

  // ── 표정 텍스처 애니메이션 (thinking / talking / idle) ───────────────────────
  useEffect(() => {
    const textures = texturesRef.current
    if (textures.length === 0) return

    const imgH = () => (textures[0].image as HTMLImageElement | null)?.height ?? 512
    const setOffsetY = (y: number) => textures.forEach((t) => { t.offset.y = y })

    if (thinkingActive) {
      // thinking: Y=512 고정
      setOffsetY(512 / imgH())
      return () => setOffsetY(0)
    }

    if (talkingActive) {
      // talking: Y=768 ↔ 0 토글 반복 (350ms 간격)
      let on = true
      setOffsetY(768 / imgH())
      const id = setInterval(() => {
        on = !on
        setOffsetY(on ? 768 / imgH() : 0)
      }, 150)
      return () => { clearInterval(id); setOffsetY(0) }
    }

    // idle: 4초마다 100ms 깜빡임 (Y=256)
    const id = setInterval(() => {
      setOffsetY(256 / imgH())
      setTimeout(() => setOffsetY(0), 100)
    }, 4000)
    return () => clearInterval(id)
  }, [thinkingActive, talkingActive, scene])

  // ── 애니메이션 셋업: idle / walk / listen 상태 머신 ──────────────────────────
  useEffect(() => {
    const idle       = actions['Idle']           ?? null
    const walk       = actions['walking']        ?? null
    const toListen   = actions['Idle to listen'] ?? null
    const listen     = actions['listen']         ?? null
    const thinking   = actions['thinking']       ?? null
    const toSchedule = actions['to schedule']    ?? null

    animRef.current = { idle, walk, toListen, listen, thinking, toSchedule, current: null }

    if (!idle) console.warn('[Anim] Idle clip not found. Available:', Object.keys(actions))
    if (!walk) console.warn('[Anim] walking clip not found. Available:', Object.keys(actions))

    crossfade(idle, true, 0)
    behavior.current.mode = 'idle'
    behavior.current.nextActionAt = performance.now() + 1500

    // to schedule 애니메이션 재생: 1회 재생 후 idle 복귀
    function playToSchedule() {
      if (!toSchedule) return
      behavior.current.mode = 'toSchedule'
      behavior.current.facing = 0
      crossfade(toSchedule, false, 0.3)
    }

    // to schedule 끝나면 idle 복귀
    const onFinished = (e: THREE.Event) => {
      const ev = e as unknown as { action: THREE.AnimationAction }
      if (ev.action === animRef.current.toSchedule) {
        behavior.current.mode = 'idle'
        behavior.current.nextActionAt = performance.now() + 1500
        crossfade(animRef.current.idle, true, 0.4)
      }
    }
    mixer.addEventListener('finished', onFinished as any)

    function notifyTyping() {
      // listen 애니메이션 없이 idle 유지
    }

    function notifyBlur() {
      // no-op
    }

    animNotifyRef.current       = notifyTyping
    animBlurRef.current         = notifyBlur
    toScheduleNotifyRef.current = playToSchedule

    return () => {
      mixer.removeEventListener('finished', onFinished as any)
      animNotifyRef.current       = null
      animBlurRef.current         = null
      toScheduleNotifyRef.current = null
    }
  }, [actions, mixer, animNotifyRef, animBlurRef, toScheduleNotifyRef, thinkingActiveRef, crossfade])

  // ── 매 프레임: 랜덤 배회 + 카메라 추적 ──────────────────────────────────────
  useFrame((_, rawDelta) => {
    const g = groupRef.current
    if (!g) return
    const b     = behavior.current
    const delta = Math.min(rawDelta, 0.05) // 탭 비활성화 후 큰 점프 방지
    const now   = performance.now()

    // 0) thinking 모드 진입/이탈 감지
    if (thinkingActiveRef.current !== prevThinking.current) {
      prevThinking.current = thinkingActiveRef.current
      if (thinkingActiveRef.current) {
        if (animRef.current.thinking) {
          b.mode = 'thinking'
          crossfade(animRef.current.thinking, true, THINKING_FADE)
        }
      } else {
        b.mode = 'idle'
        b.nextActionAt = now + 800
        crossfade(animRef.current.idle, true, 0.4)
      }
    }

    // 1) 방향(facing) 갱신
    let desiredFacing = b.facing
    if (b.mode === 'walking') {
      const dx = b.target.x - b.pos.x
      const dz = b.target.y - b.pos.y
      if (dx !== 0 || dz !== 0) {
        desiredFacing = Math.atan2(dx, dz) + FACING_OFFSET
      }
    } else if (b.mode === 'thinking' || b.mode === 'toSchedule' || focusActiveRef.current) {
      desiredFacing = 0
    }
    b.facing   = lerpAngle(b.facing, desiredFacing, Math.min(1, TURN_SPEED * delta))
    g.rotation.y = b.facing

    // 2) 모드별 이동 로직
    if (b.mode === 'idle') {
      // 포커스 중엔 걷기 시작 안 함
      if (!focusActiveRef.current && animRef.current.walk && now >= b.nextActionAt) {
        const angle  = Math.random() * Math.PI * 2
        const radius = walkRadius.current * (0.35 + Math.random() * 0.65)
        b.target.set(Math.cos(angle) * radius, Math.sin(angle) * radius)
        b.mode = 'walking'
        crossfade(animRef.current.walk, true, 0.25)
      }
    } else if (b.mode === 'walking') {
      if (focusActiveRef.current) {
        // 포커스 시작 → 걷기 즉시 중단, idle 복귀
        b.mode = 'idle'
        b.nextActionAt = now + 800
        crossfade(animRef.current.idle, true, 0.3)
      } else {
        const dx   = b.target.x - b.pos.x
        const dz   = b.target.y - b.pos.y
        const dist = Math.hypot(dx, dz)
        if (dist < 0.015) {
          b.mode = 'idle'
          b.nextActionAt = now + IDLE_MIN_MS + Math.random() * (IDLE_MAX_MS - IDLE_MIN_MS)
          crossfade(animRef.current.idle, true, 0.3)
        } else {
          const step = Math.min(walkSpeed.current * delta, dist)
          b.pos.x += (dx / dist) * step
          b.pos.y += (dz / dist) * step
        }
      }
    }
    // thinking 은 이동 없음

    // 3) 위치 적용
    g.position.x = baseOffset.current.x + b.pos.x
    g.position.z = baseOffset.current.z + b.pos.y
    sharedRef.current.charPos.set(g.position.x, g.position.z)

    // 머리 위 말풍선 앵커를 캐릭터 머리 위치로 이동
    const anchor = headAnchorRef.current
    if (anchor) {
      anchor.position.set(g.position.x, headTopY.current, g.position.z)
    }

    // 4) 카메라가 캐릭터를 천천히 따라감 (X/Z 만, Y 고정)
    const ctrl = controlsRef.current
    if (ctrl) {
      const cf = camFollow.current
      const t  = 1 - Math.pow(CAMERA_FOLLOW_DAMPING, delta)
      const nx = THREE.MathUtils.lerp(cf.x, b.pos.x, t)
      const nz = THREE.MathUtils.lerp(cf.y, b.pos.y, t)
      const dx = nx - cf.x
      const dz = nz - cf.y
      cf.set(nx, nz)
      camera.position.x += dx
      camera.position.z += dz
      ctrl.target.x += dx
      ctrl.target.z += dz

      // 5) 입력창 포커스 시 줌인, 해제 시 복귀
      const zs       = zoomState.current
      const focusing = focusActiveRef.current
      if (focusing && !zs.captured) {
        zs.savedDist = camera.position.distanceTo(ctrl.target)
        zs.captured  = true
      }
      if (!focusing) zs.captured = false
      zs.t = THREE.MathUtils.lerp(
        zs.t,
        focusing ? 1 : 0,
        1 - Math.pow(CAMERA_ZOOM_DAMPING, delta)
      )
      if ((focusing || zs.t > 0.001) && zs.savedDist > 0) {
        const offset = camera.position.clone().sub(ctrl.target)
        const len    = offset.length()
        if (len > 1e-4) {
          const wantLen = zs.savedDist * (1 - zs.t * (1 - CAMERA_FOCUS_ZOOM))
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

      {/* 캐릭터 머리 위 말풍선 — thinking 상태일 때만 표시, 머리를 따라다님 */}
      <group ref={headAnchorRef}>
        <Html
          style={{ pointerEvents: 'none', transform: 'translate(-50%, 0%)' }}
          zIndexRange={[20, 0]}
        >
          <motion.div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 366 / 3,
              height: 274 / 3,
            }}
            variants={characterHeadBubble}
            initial="initial"
            animate={thinkingActive ? 'animate' : 'initial'}
          >
            <img
              src={HEAD_BUBBLE_URL}
              alt=""
              draggable={false}
              style={{
                position: 'absolute',
                display: 'block',
                height: '100%',
                width: 'auto',
                pointerEvents: 'none',
              }}
            />
            <div style={{ display: 'flex', zIndex: 1, gap: 8 }}>
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  custom={i}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  variants={dotAnimation}
                  style={DOT_STYLE}
                />
              ))}
            </div>
          </motion.div>
        </Html>
      </group>
    </>
  )
}
