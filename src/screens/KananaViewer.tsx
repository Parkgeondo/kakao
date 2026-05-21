import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useEffect,
  Suspense,
} from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'

// ── Public API ────────────────────────────────────────────────────────────────

export interface KananaViewerHandle {
  notifyTyping: () => void
}

// ── Model: loads GLB, handles animation state machine + UV blink ──────────────

type AnimState = 'idle' | 'to_listen' | 'listen' | 'to_idle'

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

    if (groupRef.current) {
      groupRef.current.position.x = -center.x
      groupRef.current.position.z = -center.z
    }

    const perspCam = camera as THREE.PerspectiveCamera
    const maxDim = Math.max(size.x, size.y, size.z)
    const fitDist = maxDim / (2 * Math.tan((perspCam.fov * Math.PI) / 360))
    const dist = fitDist * 1.8
    camera.position.set(dist * 0, size.y * 0.9, dist)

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

  // ── Animation state machine: Idle ↔ Idle-to-listen → listen ─────────────
  useEffect(() => {
    const idleAction    = actions['Idle']
    const toListenAction = actions['Idle to listen']
    const listenAction  = actions['listen']

    if (!idleAction) {
      console.warn('[Anim] Idle clip not found. Available:', Object.keys(actions))
      return
    }

    // Re-declare as non-nullable so TypeScript can track through closures
    const idle    = idleAction     as THREE.AnimationAction
    const toListen = toListenAction as THREE.AnimationAction | null
    const listen   = listenAction  as THREE.AnimationAction | null

    let state: AnimState = 'idle'
    let timer: ReturnType<typeof setTimeout> | null = null
    const currentRef = { value: null as THREE.AnimationAction | null }

    const IDLE_RETURN_MS = 2000
    const FADE = 0.15

    function activate(action: THREE.AnimationAction, loop: boolean, fadeDuration: number) {
      action.reset()
      action.enabled = true
      action.setEffectiveTimeScale(1)
      action.setEffectiveWeight(1)
      if (loop) {
        action.setLoop(THREE.LoopRepeat, Infinity)
        action.clampWhenFinished = false
      } else {
        action.setLoop(THREE.LoopOnce, 1)
        action.clampWhenFinished = true
      }
      action.play()
      if (currentRef.value && currentRef.value !== action) {
        currentRef.value.crossFadeTo(action, fadeDuration, false)
      }
      currentRef.value = action
    }

    function returnToIdle() {
      timer = null
      if (state === 'idle') return
      state = 'to_idle'
      activate(idle, true, 0.6)
      setTimeout(() => { if (state === 'to_idle') state = 'idle' }, 600)
    }

    function notifyTyping() {
      if (timer) clearTimeout(timer)
      timer = setTimeout(returnToIdle, IDLE_RETURN_MS)
      if ((state === 'idle' || state === 'to_idle') && toListen) {
        activate(toListen, false, FADE)
        state = 'to_listen'
      }
    }

    // Start idle
    activate(idle, true, 0)
    state = 'idle'

    // 'Idle to listen' finishes → play 'listen' on loop
    const onFinished = (e: THREE.Event) => {
      const ev = e as unknown as { action: THREE.AnimationAction }
      if (ev.action === toListen && state === 'to_listen' && listen) {
        activate(listen, true, FADE)
        state = 'listen'
      }
    }
    mixer.addEventListener('finished', onFinished as any)
    animNotifyRef.current = notifyTyping

    return () => {
      mixer.removeEventListener('finished', onFinished as any)
      if (timer) clearTimeout(timer)
      animNotifyRef.current = null
    }
  }, [actions, mixer, animNotifyRef])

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
