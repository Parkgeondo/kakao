import React, { useRef, useEffect, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { characterHeadBubble, dotAnimation, exclamationMarkAnimation } from '../../animations/variants'
import { useThree, useFrame } from '@react-three/fiber'
import { useGLTF, useAnimations, Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  type Mode,
  type SharedState,
  KANANA_MODEL_URL,
  HEAD_BUBBLE_URL,
  HEAD_BUBBLE_S_URL,
  WALK_RADIUS_FACTOR,
  WALK_SPEED_FACTOR,
  TURN_SPEED,
  IDLE_MIN_MS,
  IDLE_MAX_MS,
  THINKING_FADE,
  FACING_OFFSET,
  CAMERA_FOLLOW_DAMPING,
  CAMERA_FOCUS_ZOOM,
  CAMERA_ZOOM_DAMPING,
  HEAD_BONE_NAME,
  BODY_ALIGN_EPS,
  HEAD_TILT_X,
  HEAD_TILT_SPEED,
} from './config'
import exclamationMarkUrl from '../../components/graphic/exclamationMark.svg'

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
  sharedRef,
  focusActiveRef,
  thinkingActiveRef,
  thinkingActive,
  talkingActive,
  toScheduleNotifyRef,
  showIntroBubble,
  onIntroBubbleClick,
  showDialog,
}: {
  controlsRef: React.MutableRefObject<any>
  sharedRef: React.MutableRefObject<SharedState>
  focusActiveRef: React.MutableRefObject<boolean>
  thinkingActiveRef: React.MutableRefObject<boolean>
  thinkingActive: boolean
  talkingActive: boolean
  toScheduleNotifyRef: React.MutableRefObject<(() => void) | null>
  showIntroBubble: boolean
  onIntroBubbleClick: () => void
  showDialog: boolean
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
  const prevFocus     = useRef(false)
  const headAnchorRef = useRef<THREE.Group>(null)
  // 얼굴 중심을 머리 본의 로컬 좌표로 보관해 고개 회전과 이동을 함께 추적한다.
  const faceRef = useRef<{ bone: THREE.Bone; center: THREE.Vector3; radius: number } | null>(null)
  const bubbleReady = useRef(false)
  const bubbleTarget = React.useMemo(() => new THREE.Vector3(), [])
  const bubblePoint = React.useMemo(() => new THREE.Vector3(), [])
  const bubblePosition = useCallback((object: THREE.Object3D, cam: THREE.Camera,
    size: { width: number; height: number }): [number, number] => {
    const p = bubblePoint.setFromMatrixPosition(object.matrixWorld).project(cam)
    const x = (1 + p.x) * size.width / 2
    const y = (1 - p.y) * size.height / 2 - 8
    const edge = Math.min(64, size.width / 2)
    return [THREE.MathUtils.clamp(x, edge, size.width - edge), Math.max(126, y)]
  }, [bubblePoint])
  // 머리 본(DEF-spine) — focus 시 X축으로 약간 들어올리기 위해 직접 조작
  const headBoneRef   = useRef<THREE.Object3D | null>(null)
  const headLocalX    = useRef(0)
  // 본의 bind pose(원본) 회전값 — 매 프레임 = 으로 세팅할 때 베이스로 사용 (누적 방지)
  const headBaseRotX  = useRef(0)
  const animRef = useRef<{
    idle:       THREE.AnimationAction | null
    walk:       THREE.AnimationAction | null
    toListen:   THREE.AnimationAction | null
    listen:     THREE.AnimationAction | null
    thinking:   THREE.AnimationAction | null
    toSchedule:  THREE.AnimationAction | null
    scheduling:  THREE.AnimationAction | null
    schedToIdle: THREE.AnimationAction | null
    hi:         THREE.AnimationAction | null
    touch:      THREE.AnimationAction | null
    current:     THREE.AnimationAction | null
  }>({ idle: null, walk: null, toListen: null, listen: null, thinking: null, toSchedule: null, scheduling: null, schedToIdle: null, hi: null, touch: null, current: null })
  // one-shot 애니메이션 추적 ('hi' 첫 인사, 'touch' 클릭 반응) — 끝나면 idle 로 복귀
  const oneShotRef = useRef<'hi' | 'touch' | null>(null)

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

    // 머리 본(DEF-spine) 캐시 — focus 시 X축 틸트의 베이스로 사용
    // bind pose 회전값(X/Y/Z)을 캡처해 두고, 매 프레임 baseX + headLocalX 로 세팅
    // → 애니메이션에 X 트랙이 없어도 누적 안 됨
    const headBone = scene.getObjectByName(HEAD_BONE_NAME) ?? null
    headBoneRef.current = headBone
    if (headBone) {
      headBaseRotX.current = headBone.rotation.x
      console.log(
        `[KananaModel] ${HEAD_BONE_NAME} bind pose rotation:`,
        `x=${headBone.rotation.x.toFixed(4)} (${(headBone.rotation.x * 180 / Math.PI).toFixed(2)}°)`,
        `y=${headBone.rotation.y.toFixed(4)} (${(headBone.rotation.y * 180 / Math.PI).toFixed(2)}°)`,
        `z=${headBone.rotation.z.toFixed(4)} (${(headBone.rotation.z * 180 / Math.PI).toFixed(2)}°)`
      )
    } else {
      console.warn('[KananaModel] head bone not found:', HEAD_BONE_NAME)
    }

    // 센터링 바운딩박스 — 펜·노트(손 소품)는 비대칭이라 제외, 캐릭터 본체만 사용
    // (소품 포함 시 노트가 더 커서 중심이 +X 로 쏠리고 캐릭터가 왼쪽으로 치우침)
    const box = new THREE.Box3()
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      let isProp = false
      let o: THREE.Object3D | null = obj
      while (o) {
        if (o.name === 'note' || o.name === 'pen') { isProp = true; break }
        o = o.parent
      }
      if (!isProp) box.expandByObject(obj)
    })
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

    // GLTFLoader가 DEF-spine.003의 점을 제거한다. 포커스용 척추와 구분한다.
    bubbleReady.current = false
    faceRef.current = null
    scene.traverse(obj => {
      if (!(obj instanceof THREE.SkinnedMesh) || !obj.name.startsWith('얼굴')) return
      const index = obj.skeleton.bones.findIndex(b => b.name.replace('.', '') === 'DEF-spine003')
      if (index < 0) return
      obj.geometry.computeBoundingBox()
      const bounds = obj.geometry.boundingBox!
      const toBone = obj.skeleton.boneInverses[index].clone().multiply(obj.bindMatrix)
      // 표정용 얇은 덮개도 얼굴 이름을 공유하므로 큰 머리 메시를 기준으로 삼는다.
      const radius = bounds.getSize(new THREE.Vector3()).y * 0.55 * toBone.getMaxScaleOnAxis()
      if (faceRef.current && faceRef.current.radius >= radius) return
      faceRef.current = {
        bone: obj.skeleton.bones[index],
        center: bounds.getCenter(new THREE.Vector3()).applyMatrix4(toBone),
        radius,
      }
    })

    if (controlsRef.current) {
      controlsRef.current.target.set(0, size.y * 0.5, 0)
      controlsRef.current.update()
    }

    // 표정 아틀라스: '나나표정' 머티리얼의 텍스처만 애니메이션 대상으로 한다.
    // 이 텍스처는 몸통('나나머터리얼')·신발 등과 이미지를 공유하므로, 복제해서
    // 얼굴 표정 머티리얼에만 독립 offset 을 부여한다 (몸·펜·노트는 영향 없음).
    const exprMats = new Set<THREE.MeshStandardMaterial>()
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (m && m.name === '나나표정') {
            exprMats.add(m as THREE.MeshStandardMaterial)
          }
        }
      }
    })
    const textures: THREE.Texture[] = []
    exprMats.forEach((m) => {
      if (!m.map) return
      let tex = m.map
      // 최초 1회만 복제 (리마운트 시 중복 복제 방지)
      if (!tex.userData.isExprClone) {
        tex = m.map.clone()
        tex.userData.isExprClone = true
        tex.wrapS = THREE.RepeatWrapping
        tex.wrapT = THREE.RepeatWrapping
        tex.needsUpdate = true
        m.map = tex
      }
      textures.push(tex)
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
      // talking: Y=768 ↔ 0 토글 반복 (150ms 간격)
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
    const idle        = actions['Idle']               ?? null
    const walk        = actions['walking']            ?? null
    const toListen    = actions['Idle to listen']     ?? null
    const listen      = actions['listen']             ?? null
    const thinking    = actions['thinking']           ?? null
    const toSchedule  = actions['to schedule']        ?? null
    const scheduling  = actions['scheduling']         ?? null
    const schedToIdle = actions['scheduling to idle'] ?? null
    // 새 one-shot 클립: 정확한 이름 우선, 없으면 토큰 단위 일치
    // 토큰 매칭은 "Armature|hi", "hi.001", "Hi_anim" 같은 변형을 잡되,
    // "thinking" 같은 단순 부분문자열 일치는 피한다 (이전 버그: 'hi' 가 t-hi-nking 매칭)
    const allKeys = Object.keys(actions)
    const findClip = (keyword: string): THREE.AnimationAction | null => {
      const kw = keyword.toLowerCase()
      const exact = allKeys.find((k) => k.toLowerCase() === kw)
      if (exact) return actions[exact] ?? null
      const tokenMatch = allKeys.find((k) => {
        const tokens = k.toLowerCase().split(/[|._\-\s]+/)
        return tokens.includes(kw)
      })
      return tokenMatch ? actions[tokenMatch] ?? null : null
    }
    const hi    = findClip('hi')
    const touch = findClip('touch')

    animRef.current = {
      idle, walk, toListen, listen, thinking,
      toSchedule, scheduling, schedToIdle,
      hi, touch, current: null,
    }

    // 항상 사용 가능한 클립 목록 출력 — 이름이 다르면 여기서 확인
    console.log('[Anim] Available clips:', Object.keys(actions))
    if (!idle) console.warn('[Anim] Idle clip not found.')
    if (!walk) console.warn('[Anim] walking clip not found.')
    if (!hi)    console.warn('[Anim] hi clip not found — 첫 인사 비활성')
    if (!touch) console.warn('[Anim] touch clip not found — 클릭 반응 비활성')

    // 첫 진입: hi 가 있으면 인사 애니메이션 1회 후 idle 복귀, 없으면 그냥 idle
    if (hi) {
      oneShotRef.current = 'hi'
      crossfade(hi, false, 0)
    } else {
      crossfade(idle, true, 0)
    }
    behavior.current.mode = 'idle'
    behavior.current.nextActionAt = performance.now() + 1500

    // 스케줄 시퀀스: to schedule → scheduling(무한 반복) → scheduling to idle → idle
    // scheduling 은 talkingActive 가 false 가 될 때까지(나나 대사 동안) 계속 반복.

    function playToSchedule() {
      const first = toSchedule ?? scheduling ?? schedToIdle
      if (!first) return
      behavior.current.mode = 'toSchedule'
      // facing 은 스냅하지 않음 — useFrame 이 desiredFacing=0 으로 부드럽게 회전
      crossfade(first, first === scheduling, 0.3)
    }

    // to schedule 가 끝나면 scheduling 을 무한 반복.
    // scheduling 종료는 talkingActive=false useEffect 가 schedToIdle 로 전환한다.
    // hi / touch 같은 one-shot 도 finished 시 idle 로 복귀.
    const onFinished = (e: THREE.Event) => {
      const ev = e as unknown as { action: THREE.AnimationAction }
      const r  = animRef.current

      // one-shot (hi / touch) 종료 → idle 복귀
      if (oneShotRef.current === 'hi' && ev.action === r.hi) {
        oneShotRef.current = null
        crossfade(r.idle, true, 0.3)
        return
      }
      if (oneShotRef.current === 'touch' && ev.action === r.touch) {
        oneShotRef.current = null
        crossfade(r.idle, true, 0.25)
        return
      }

      if (behavior.current.mode !== 'toSchedule') return

      if (ev.action === r.toSchedule) {
        if (r.scheduling)       crossfade(r.scheduling, true, 0.3)
        else if (r.schedToIdle) crossfade(r.schedToIdle, false, 0.3)
      } else if (ev.action === r.schedToIdle) {
        behavior.current.mode = 'idle'
        behavior.current.nextActionAt = performance.now() + 1500
        crossfade(r.idle, true, 0.4)
      }
      // scheduling 은 무한 반복이라 'finished' 이벤트가 발생하지 않음
    }
    mixer.addEventListener('finished', onFinished as any)

    toScheduleNotifyRef.current = playToSchedule

    return () => {
      mixer.removeEventListener('finished', onFinished as any)
      toScheduleNotifyRef.current = null
    }
  }, [actions, mixer, toScheduleNotifyRef, crossfade])

  // ── 대화창이 닫히면(showDialog=false) scheduling 반복 → scheduling to idle ──
  // 텍스트 애니메이션이 끝나도 대화창이 열려 있는 한 scheduling 은 계속 반복된다.
  useEffect(() => {
    if (showDialog) return
    const b = behavior.current
    const r = animRef.current
    if (b.mode === 'toSchedule' && r.current === r.scheduling && r.schedToIdle) {
      crossfade(r.schedToIdle, false, 0.3)
    }
  }, [showDialog, crossfade])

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

    // 0.5) 포커스 진입/이탈 감지
    //   진입: walk 즉시 재생 → 몸이 카메라(facing=0) 방향으로 회전
    //   이탈: idle 복귀
    //   스케줄링 중(mode='toSchedule')에는 애니메이션·모드를 건드리지 않음 →
    //   스케줄 시퀀스가 자연스럽게 끝나게 두고, 카메라 줌만 focusActiveRef 로 동작
    if (focusActiveRef.current !== prevFocus.current) {
      prevFocus.current = focusActiveRef.current
      // one-shot (hi/touch) 진행 중에는 애니메이션 건드리지 않음 — 카메라 줌만 동작
      if (b.mode !== 'toSchedule' && !oneShotRef.current) {
        if (focusActiveRef.current) {
          b.mode = 'idle'
          if (animRef.current.walk) crossfade(animRef.current.walk, true, 0.25)
        } else {
          if (animRef.current.idle) crossfade(animRef.current.idle, true, 0.3)
        }
      }
    }

    // 0.6) 포커스 중 몸이 카메라 정면 정렬 완료 → walk → idle 전환
    //      스케줄링 중에는 current 가 walk 가 아니라 자동으로 건너뜀
    if (
      focusActiveRef.current &&
      b.mode !== 'toSchedule' &&
      animRef.current.current === animRef.current.walk &&
      Math.abs(b.facing) < BODY_ALIGN_EPS
    ) {
      if (animRef.current.idle) crossfade(animRef.current.idle, true, 0.3)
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

    // 1.5) 머리 X축 틸트 — focus 중에는 HEAD_TILT_X 만큼 들고, 평소엔 0으로 복귀
    //      단, scheduling(mode='toSchedule') 중에는 틸트 안 함 (애니메이션 보존)
    //      baseRotX(bind pose) + headLocalX 로 세팅 → 누적 없이 원본 자세 유지
    {
      const shouldTilt = focusActiveRef.current && b.mode !== 'toSchedule'
      const headTargetX = shouldTilt ? HEAD_TILT_X : 0
      headLocalX.current = headLocalX.current + (headTargetX - headLocalX.current) * Math.min(1, HEAD_TILT_SPEED * delta)
      const hb = headBoneRef.current
      if (hb) hb.rotation.x = headBaseRotX.current + headLocalX.current
    }

    // 2) 모드별 이동 로직
    if (b.mode === 'idle') {
      // 포커스 중·one-shot(hi/touch) 진행 중에는 새 walk 시작 안 함
      if (!focusActiveRef.current && !oneShotRef.current && animRef.current.walk && now >= b.nextActionAt) {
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

      // 5) 입력창 포커스 또는 대화창이 열려 있는 동안(showDialog) → 카메라 줌인
      const zs       = zoomState.current
      const focusing = focusActiveRef.current || showDialog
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

    // 얼굴 중심은 회전을 따라가고 높이만 화면 위쪽으로 띄워 꼬리가 얼굴을 가리지 않게 한다.
    const anchor = headAnchorRef.current
    if (anchor) {
      const face = faceRef.current
      if (face) {
        face.bone.updateWorldMatrix(true, false)
        const world = face.bone.matrixWorld
        bubbleTarget.copy(face.center).applyMatrix4(world)
        bubblePoint.set(0, 1, 0).applyQuaternion(camera.quaternion)
        bubbleTarget.addScaledVector(bubblePoint, face.radius * world.getMaxScaleOnAxis())
      } else {
        bubbleTarget.set(g.position.x, sharedRef.current.maxDim, g.position.z)
      }
      // 프레임률에 관계없이 약 0.1초간 부드럽게 추적한다. 첫 화면과 탭 복귀 시엔 즉시 정렬한다.
      if (!bubbleReady.current || rawDelta > 0.25) {
        anchor.position.copy(bubbleTarget)
        bubbleReady.current = true
      } else {
        const lag = Math.exp(-rawDelta / 0.105)
        const size = sharedRef.current.maxDim
        // 빠르게 고개를 들어도 꼬리가 머리에 닿지 않도록 아래쪽 지연 폭을 줄인다.
        anchor.position.sub(bubbleTarget).multiplyScalar(lag).clampLength(0, size * 0.085)
        anchor.position.y = Math.max(anchor.position.y, -size * 0.028)
        anchor.position.add(bubbleTarget)
      }
      anchor.updateMatrixWorld()
    }
  })

  return (
    <>
      <primitive
        ref={groupRef}
        object={scene}
        onClick={(e: any) => {
          console.log('[click] character mesh clicked', { hasTouch: !!animRef.current.touch, oneShot: oneShotRef.current })
          e.stopPropagation?.()
          const r = animRef.current
          if (!r.touch) return
          // 이미 hi 가 재생 중이면 무시 (인사 끝나면 idle 로 자연 복귀)
          if (oneShotRef.current === 'hi') return
          // 보행 중이었으면 즉시 멈춤 — 위치 이동 중단 + 잠시 idle 유지
          behavior.current.mode = 'idle'
          behavior.current.nextActionAt = performance.now() + 1500
          oneShotRef.current = 'touch'
          crossfade(r.touch, false, 0.15)
        }}
      />

      {/* 캐릭터 머리 위 말풍선 — thinking 상태일 때만 표시, 머리를 따라다님 */}
      <group ref={headAnchorRef}>
        <Html
          calculatePosition={bubblePosition}
          style={{ pointerEvents: 'none', transform: 'translate(-50%, -100%)' }}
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

        {/* 느낌표 이벤트 말풍선 — 머리 위를 따라다님. 클릭 시 스케줄 시퀀스 시작 */}
        <Html
          calculatePosition={bubblePosition}
          style={{ transform: 'translate(-50%, -90%)', cursor: 'pointer', pointerEvents: showIntroBubble ? 'auto' : 'none' }}
          zIndexRange={[30, 0]}
        >
          <motion.button
            type="button"
            aria-label="나나의 일정 안내 보기"
            disabled={!showIntroBubble || thinkingActive}
            onClick={onIntroBubbleClick}
            variants={exclamationMarkAnimation}
            initial="initial"
            animate={showIntroBubble ? 'initial' : 'exit'}
            exit="exit"
            style={{
              position: 'relative', width: 288 / 3, height: 274 / 3,
              display: 'block', border: 0, padding: 0, background: 'transparent',
              cursor: 'inherit', visibility: thinkingActive ? 'hidden' : 'visible',
            }}
          >
            <img
              src={HEAD_BUBBLE_S_URL}
              alt=""
              draggable={false}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            />
            <motion.img
              src={exclamationMarkUrl}
              alt=""
              variants={exclamationMarkAnimation}
              initial="initial"
              animate="animate"
              exit="exit"
              draggable={false}
              style={{ position: 'absolute', top: '14%', left: 'calc(50% - 8px)' }}
            />
          </motion.button>
        </Html>
      </group>
    </>
  )
}
