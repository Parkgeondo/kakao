/**
 * KananaViewer — 3D 캐릭터 뷰어
 *
 * KananaScene : R3F Canvas 안에 들어가는 씬 구성 (조명·바닥·캐릭터·카메라 컨트롤)
 * KananaViewer: forwardRef 컴포넌트. NanaScreen에서 ref로 캐릭터 상태를 제어함
 *
 * 외부에서 ref.current 를 통해 사용할 수 있는 메서드 (KananaViewerHandle):
 *   notifyTyping()        — 입력 중 신호 전달
 *   notifyBlur()          — 입력창 blur 신호
 *   setFocusZoom(bool)    — 입력 포커스 시 카메라 줌인/줌아웃
 *   setThinking(bool)     — Gemini 응답 대기 중 thinking 애니메이션 토글
 *   setTalking(bool)      — 나나 답변 텍스트 순환 중 표정 토글
 */
import React, { forwardRef, useImperativeHandle, useRef, useState, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { KananaModel } from './kanana/KananaModel'
import { FloorTexture } from './kanana/FloorTexture'
import {
  type KananaViewerHandle,
  type SharedState,
  KANANA_MODEL_URL,
  FLOOR_TEXTURE_URL,
} from './kanana/config'

// ── KananaScene ───────────────────────────────────────────────────────────────
// Canvas 내부 씬: 조명 · 그림자 바닥 · 캐릭터 · 바닥 텍스처 · OrbitControls

function KananaScene({
  animNotifyRef,
  animBlurRef,
  focusActiveRef,
  thinkingActiveRef,
  thinkingActive,
  talkingActiveRef,
  talkingActive,
  toScheduleNotifyRef,
}: {
  animNotifyRef:        React.MutableRefObject<(() => void) | null>
  animBlurRef:          React.MutableRefObject<(() => void) | null>
  focusActiveRef:       React.MutableRefObject<boolean>
  thinkingActiveRef:    React.MutableRefObject<boolean>
  thinkingActive:       boolean
  talkingActiveRef:     React.MutableRefObject<boolean>
  talkingActive:        boolean
  toScheduleNotifyRef:  React.MutableRefObject<(() => void) | null>
}) {
  const controlsRef = useRef<any>(null)
  // KananaModel ↔ FloorTexture 간 캐릭터 위치·크기 공유용 ref
  const sharedRef   = useRef<SharedState>({
    charPos: new THREE.Vector2(0, 0),
    maxDim: 1,
    ready: false,
  })

  return (
    <>
      <color attach="background" args={[0xe8f1f9]} />

      {/* 반구 + 방향 조명 */}
      <hemisphereLight args={[0xffffff, 0xb0c4de, 20.4]} />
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

      {/* 그림자만 받는 원형 바닥 (렌더링은 안 됨) */}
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
          talkingActiveRef={talkingActiveRef}
          talkingActive={talkingActive}
          toScheduleNotifyRef={toScheduleNotifyRef}
        />
        {/* 캐릭터 주변 원형 노출 바닥 텍스처 */}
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

// ── KananaViewer (exported) ───────────────────────────────────────────────────
// forwardRef로 NanaScreen에 ref를 노출하고, 내부 상태를 ref·state 이중으로 관리.
// ref: 매 프레임 비동기 접근 / state: React 렌더링 트리거 필요 시 사용

const KananaViewer = forwardRef<KananaViewerHandle>((_, ref) => {
  // 애니메이션 콜백 ref (KananaModel이 마운트 후 할당)
  const animNotifyRef        = useRef<(() => void) | null>(null)
  const animBlurRef          = useRef<(() => void) | null>(null)
  const toScheduleNotifyRef  = useRef<(() => void) | null>(null)
  // 상태 ref (useFrame에서 즉시 읽기용) + state (React 렌더 트리거용)
  const focusActiveRef    = useRef(false)
  const thinkingActiveRef = useRef(false)
  const talkingActiveRef  = useRef(false)
  const [thinkingActive, setThinkingActive] = useState(false)
  const [talkingActive,  setTalkingActive]  = useState(false)

  // NanaScreen에서 ref.current.xxx() 로 호출할 수 있는 공개 API
  useImperativeHandle(ref, () => ({
    notifyTyping: () => animNotifyRef.current?.(),
    notifyBlur:   () => animBlurRef.current?.(),
    setFocusZoom: (active: boolean) => {
      focusActiveRef.current = active
    },
    setThinking: (active: boolean) => {
      thinkingActiveRef.current = active
      setThinkingActive(active)
    },
    setTalking: (active: boolean) => {
      talkingActiveRef.current = active
      setTalkingActive(active)
    },
    playToSchedule: () => toScheduleNotifyRef.current?.(),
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
          gl.toneMapping         = THREE.NeutralToneMapping
          gl.toneMappingExposure = 0.2
          gl.outputColorSpace    = THREE.SRGBColorSpace
        }}
        style={{ width: '100%', height: '100%' }}
      >
        <KananaScene
          animNotifyRef={animNotifyRef}
          animBlurRef={animBlurRef}
          focusActiveRef={focusActiveRef}
          thinkingActiveRef={thinkingActiveRef}
          thinkingActive={thinkingActive}
          talkingActiveRef={talkingActiveRef}
          talkingActive={talkingActive}
          toScheduleNotifyRef={toScheduleNotifyRef}
        />
      </Canvas>
    </div>
  )
})

KananaViewer.displayName = 'KananaViewer'

export default KananaViewer
export type { KananaViewerHandle }

// 모듈 로드 시점에 모델 + 바닥 텍스처를 미리 fetch (첫 렌더 지연 방지)
useGLTF.preload(KANANA_MODEL_URL)
useTexture.preload(FLOOR_TEXTURE_URL)
