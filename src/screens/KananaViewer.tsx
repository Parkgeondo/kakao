import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useEffect,
  useCallback,
  Suspense,
} from 'react'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { OrbitControls, useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'

// ── Public API ────────────────────────────────────────────────────────────────

export interface KananaViewerHandle {
  notifyTyping: () => void
}

// ── Tunables ──────────────────────────────────────────────────────────────────
// 모델 크기(maxDim) 대비 비율. 캐릭터가 화면 밖으로 나가면 RADIUS를 줄이세요.
const WALK_RADIUS_FACTOR = 0.9   // 원점에서 최대로 멀어지는 거리
const WALK_SPEED_FACTOR = 0.3     // 초당 이동 거리
const TURN_SPEED = 7              // 방향 전환 속도 (클수록 빠르게 회전)
const IDLE_MIN_MS = 3600          // 도착 후 가만히 있는 최소 시간
const IDLE_MAX_MS = 10800          // 도착 후 가만히 있는 최대 시간
const IDLE_RETURN_MS = 2000       // 타이핑이 멈춘 뒤 idle 로 돌아가기까지
const FADE = 0.15                 // 애니메이션 크로스페이드 시간
// 캐릭터가 뒷걸음질(문워크) 치면 아래를 Math.PI 로 바꾸세요.
const FACING_OFFSET = 0
// 카메라가 캐릭터를 따라가는 느림 정도 (0~1). 클수록 더 천천히/느슨하게 따라감.
const CAMERA_FOLLOW_DAMPING = 0.5

// 최단 경로로 각도를 보간
function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * t
}

// ── Model: loads GLB, random wandering + listen state machine + UV blink ──────

type Mode = 'idle' | 'walking' | 'listen'

function KananaModel({
  controlsRef,
  animNotifyRef,
}: {
  controlsRef: React.MutableRefObject<any>
  animNotifyRef: React.MutableRefObject<(() => void) | null>
}) {
  const groupRef = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF('/kanana_character.glb')
  const { actions, mixer } = useAnimations(animations, groupRef)
  const { camera } = useThree()

  // 모델 중심을 원점에 맞추기 위한 기준 오프셋
  const baseOffset = useRef({ x: 0, z: 0 })
  // maxDim 기반으로 계산되는 보행 파라미터
  const walkRadius = useRef(0.5)
  const walkSpeed = useRef(0.5)
  // 카메라가 부드럽게 쫓아가는 현재 추적 지점 (캐릭터의 XZ)
  const camFollow = useRef(new THREE.Vector2(0, 0))

  // 현재 재생 중인 애니메이션 액션들
  const animRef = useRef<{
    idle: THREE.AnimationAction | null
    walk: THREE.AnimationAction | null
    toListen: THREE.AnimationAction | null
    listen: THREE.AnimationAction | null
    current: THREE.AnimationAction | null
  }>({ idle: null, walk: null, toListen: null, listen: null, current: null })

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
  }, [scene, camera, controlsRef])

  // ── Animation setup: idle / walking / listen state machine ────────────────
  useEffect(() => {
    const idle = actions['Idle'] ?? null
    const walk = actions['walking'] ?? null
    const toListen = actions['Idle to listen'] ?? null
    const listen = actions['listen'] ?? null

    animRef.current.idle = idle
    animRef.current.walk = walk
    animRef.current.toListen = toListen
    animRef.current.listen = listen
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

    return () => {
      mixer.removeEventListener('finished', onFinished as any)
      if (returnTimer) clearTimeout(returnTimer)
      animNotifyRef.current = null
    }
  }, [actions, mixer, animNotifyRef, crossfade])

  // ── Per-frame: random wandering + camera follow ───────────────────────────
  useFrame((_, rawDelta) => {
    const g = groupRef.current
    if (!g) return
    const b = behavior.current
    const delta = Math.min(rawDelta, 0.05) // 탭 비활성화 후 큰 점프 방지
    const now = performance.now()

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
    } else if (b.mode === 'listen') {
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
      ctrl.update()
    }
  })

  return <primitive ref={groupRef} object={scene} />
}

// ── Scene: lights + shadow ground + model + orbit controls ────────────────────

function KananaScene({
  animNotifyRef,
}: {
  animNotifyRef: React.MutableRefObject<(() => void) | null>
}) {
  const controlsRef = useRef<any>(null)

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
        <KananaModel controlsRef={controlsRef} animNotifyRef={animNotifyRef} />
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

// ── Exported component ────────────────────────────────────────────────────────

const KananaViewer = forwardRef<KananaViewerHandle>(
  (_, ref) => {
    const animNotifyRef = useRef<(() => void) | null>(null)

    useImperativeHandle(ref, () => ({
      notifyTyping: () => animNotifyRef.current?.(),
    }))

    return (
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
        <KananaScene animNotifyRef={animNotifyRef} />
      </Canvas>
    )
  }
)

KananaViewer.displayName = 'KananaViewer'

export default KananaViewer

// Warm-up: begin fetching the model as soon as this module is imported
useGLTF.preload('/kanana_character.glb')
