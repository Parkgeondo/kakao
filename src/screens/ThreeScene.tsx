import React, { useRef, useCallback } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// ─── Types ────────────────────────────────────────────────────────────────────

interface MoveDir {
  x: number
  z: number
}

// ─── 3D Components ────────────────────────────────────────────────────────────

const OBSTACLES = [
  { pos: [4, 0.5, -6] as [number, number, number], color: '#a855f7', scale: 1 },
  { pos: [-5, 0.5, -9] as [number, number, number], color: '#ec4899', scale: 1.2 },
  { pos: [8, 0.5, 4] as [number, number, number], color: '#22d3ee', scale: 0.8 },
  { pos: [-7, 0.5, 6] as [number, number, number], color: '#f59e0b', scale: 1 },
  { pos: [2, 0.5, 8] as [number, number, number], color: '#10b981', scale: 1.4 },
  { pos: [-3, 0.5, -3] as [number, number, number], color: '#f97316', scale: 0.9 },
]

function Ground() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#0d0d22" roughness={0.9} />
      </mesh>
      <gridHelper args={[60, 60, '#2d2d5e', '#1a1a3a']} position={[0, 0, 0]} />
    </>
  )
}

function SceneObjects() {
  const refs = useRef<(THREE.Mesh | null)[]>([])

  useFrame((_, delta) => {
    refs.current.forEach((mesh, i) => {
      if (mesh) mesh.rotation.y += delta * (0.3 + i * 0.1)
    })
  })

  return (
    <>
      {OBSTACLES.map(({ pos, color, scale }, i) => (
        <mesh
          key={i}
          ref={(el) => { refs.current[i] = el }}
          position={pos}
          scale={scale}
          castShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color={color}
            roughness={0.3}
            metalness={0.3}
            emissive={color}
            emissiveIntensity={0.15}
          />
        </mesh>
      ))}
    </>
  )
}

function Character({ moveDirRef }: { moveDirRef: React.MutableRefObject<MoveDir> }) {
  const groupRef = useRef<THREE.Group>(null)
  const posRef = useRef(new THREE.Vector3(0, 0, 0))

  useFrame((state, delta) => {
    if (!groupRef.current) return

    const { x, z } = moveDirRef.current
    const speed = 5

    posRef.current.x += x * speed * delta
    posRef.current.z += z * speed * delta
    posRef.current.x = Math.max(-28, Math.min(28, posRef.current.x))
    posRef.current.z = Math.max(-28, Math.min(28, posRef.current.z))

    groupRef.current.position.copy(posRef.current)

    if (x !== 0 || z !== 0) {
      const targetAngle = Math.atan2(x, z)
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetAngle,
        0.18
      )
    }

    // Follow camera
    const camX = THREE.MathUtils.lerp(state.camera.position.x, posRef.current.x, 0.07)
    const camZ = THREE.MathUtils.lerp(state.camera.position.z, posRef.current.z + 11, 0.07)
    const camY = THREE.MathUtils.lerp(state.camera.position.y, 8, 0.07)
    state.camera.position.set(camX, camY, camZ)
    state.camera.lookAt(posRef.current.x, 1, posRef.current.z)
  })

  return (
    <group ref={groupRef}>
      {/* Body */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <capsuleGeometry args={[0.32, 0.85, 4, 8]} />
        <meshStandardMaterial color="#6366f1" roughness={0.3} metalness={0.15} emissive="#6366f1" emissiveIntensity={0.1} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.75, 0]} castShadow>
        <sphereGeometry args={[0.32, 16, 16]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.5} />
      </mesh>
      {/* Eyes */}
      <mesh position={[0.11, 1.82, 0.29]}>
        <sphereGeometry args={[0.055, 8, 8]} />
        <meshStandardMaterial color="#0f0f1a" />
      </mesh>
      <mesh position={[-0.11, 1.82, 0.29]}>
        <sphereGeometry args={[0.055, 8, 8]} />
        <meshStandardMaterial color="#0f0f1a" />
      </mesh>
      {/* Shadow blob */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.4, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} />
      </mesh>
    </group>
  )
}

// ─── Control Pad ──────────────────────────────────────────────────────────────

interface PadBtnProps {
  label: string
  onDown: () => void
  onUp: () => void
  style?: React.CSSProperties
}

function PadBtn({ label, onDown, onUp, style }: PadBtnProps) {
  return (
    <div
      style={{ ...s.padBtn, ...style }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onDown() }}
      onPointerUp={onUp}
      onPointerLeave={onUp}
    >
      {label}
    </div>
  )
}

interface ControlPadProps {
  moveDirRef: React.MutableRefObject<MoveDir>
}

function ControlPad({ moveDirRef }: ControlPadProps) {
  const set = useCallback(
    (dx: number, dz: number) => {
      moveDirRef.current = { x: dx, z: dz }
    },
    [moveDirRef]
  )

  return (
    <div style={s.padWrapper}>
      <div style={s.padGrid}>
        <div />
        <PadBtn label="▲" onDown={() => set(0, -1)} onUp={() => set(0, 0)} />
        <div />
        <PadBtn label="◀" onDown={() => set(-1, 0)} onUp={() => set(0, 0)} />
        <div style={s.padCenter} />
        <PadBtn label="▶" onDown={() => set(1, 0)} onUp={() => set(0, 0)} />
        <div />
        <PadBtn label="▼" onDown={() => set(0, 1)} onUp={() => set(0, 0)} />
        <div />
      </div>
    </div>
  )
}

// ─── Scene Wrapper ────────────────────────────────────────────────────────────

export default function ThreeScene() {
  const moveDirRef = useRef<MoveDir>({ x: 0, z: 0 })

  return (
    <div style={s.root}>
      <div style={s.label}>3D 월드</div>

      <Canvas
        shadows
        style={{ flex: 1 }}
        camera={{ position: [0, 8, 11], fov: 55 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#0a0a18']} />
        <fog attach="fog" args={['#0a0a18', 20, 60]} />

        <ambientLight intensity={0.4} />
        <directionalLight
          position={[8, 12, 8]}
          intensity={1.2}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <pointLight position={[0, 3, 0]} color="#6366f1" intensity={0.6} distance={10} />

        <Ground />
        <SceneObjects />
        <Character moveDirRef={moveDirRef} />
      </Canvas>

      <ControlPad moveDirRef={moveDirRef} />
    </div>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s: Record<string, React.CSSProperties> = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: '#0a0a18',
    position: 'relative',
    userSelect: 'none',
  },
  label: {
    position: 'absolute',
    top: 14,
    left: 0,
    right: 0,
    textAlign: 'center',
    color: 'rgba(226,232,240,0.6)',
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: 1,
    zIndex: 10,
    pointerEvents: 'none',
  },
  padWrapper: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    zIndex: 20,
  },
  padGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 52px)',
    gridTemplateRows: 'repeat(3, 52px)',
    gap: 4,
  },
  padBtn: {
    width: 52,
    height: 52,
    backgroundColor: 'rgba(99,102,241,0.25)',
    border: '1.5px solid rgba(99,102,241,0.5)',
    borderRadius: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#a5b4fc',
    fontSize: 18,
    cursor: 'pointer',
    backdropFilter: 'blur(4px)',
    WebkitBackdropFilter: 'blur(4px)',
    WebkitTapHighlightColor: 'transparent',
    touchAction: 'none',
  },
  padCenter: {
    width: 52,
    height: 52,
    backgroundColor: 'rgba(99,102,241,0.08)',
    border: '1.5px solid rgba(99,102,241,0.2)',
    borderRadius: 12,
  },
}
