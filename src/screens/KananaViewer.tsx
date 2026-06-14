/**
 * KananaViewer — 3D 캐릭터 뷰어
 *
 * KananaScene : R3F Canvas 안에 들어가는 씬 구성 (조명·바닥·캐릭터·카메라 컨트롤)
 * KananaViewer: forwardRef 컴포넌트. NanaScreen에서 ref로 캐릭터 상태를 제어함
 *
 * 외부에서 ref.current 를 통해 사용할 수 있는 메서드 (KananaViewerHandle):
 *   setFocusZoom(bool)    — 입력 포커스 시 카메라 줌인/줌아웃
 *   setThinking(bool)     — Gemini 응답 대기 중 thinking 애니메이션 토글
 *   setTalking(bool)      — 나나 답변 텍스트 순환 중 표정 토글
 *   playToSchedule()      — 인트로 "to schedule" 애니메이션 1회 재생
 */
import React, { forwardRef, useImperativeHandle, useRef, useState, Suspense } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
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
  focusActiveRef,
  thinkingActiveRef,
  thinkingActive,
  talkingActive,
  toScheduleNotifyRef,
  showIntroBubble,
  onIntroBubbleClick,
  showDialog,
}: {
  focusActiveRef:       React.MutableRefObject<boolean>
  thinkingActiveRef:    React.MutableRefObject<boolean>
  thinkingActive:       boolean
  talkingActive:        boolean
  toScheduleNotifyRef:  React.MutableRefObject<(() => void) | null>
  showIntroBubble:      boolean
  onIntroBubbleClick:   () => void
  showDialog:           boolean
}) {
  const { camera } = useThree()
  const controlsRef = useRef<any>(null)

  // OrbitControls 제거 후의 가짜 컨트롤:
  //  - target: 카메라가 바라볼 점 (KananaModel 의 setup/useFrame 에서 갱신)
  //  - update(): camera.lookAt(target) 로 카메라 시선 적용
  // 첫 렌더 시점에 동기 초기화 → KananaModel.useEffect 보다 먼저 준비됨
  if (!controlsRef.current) {
    const target = new THREE.Vector3(0, 1, 0)
    controlsRef.current = {
      target,
      update: () => camera.lookAt(target),
    }
    camera.lookAt(target)
  }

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
          sharedRef={sharedRef}
          focusActiveRef={focusActiveRef}
          thinkingActiveRef={thinkingActiveRef}
          thinkingActive={thinkingActive}
          talkingActive={talkingActive}
          toScheduleNotifyRef={toScheduleNotifyRef}
          showIntroBubble={showIntroBubble}
          onIntroBubbleClick={onIntroBubbleClick}
          showDialog={showDialog}
        />
        {/* 캐릭터 주변 원형 노출 바닥 텍스처 */}
        <FloorTexture sharedRef={sharedRef} />
      </Suspense>
      {/* OrbitControls 제거됨 — 위쪽 controlsRef 가 camera.lookAt(target) 만 흉내냄 */}
    </>
  )
}

// ── KananaViewer (exported) ───────────────────────────────────────────────────
// forwardRef로 NanaScreen에 ref를 노출하고, 내부 상태를 ref·state 이중으로 관리.
// ref: 매 프레임 비동기 접근 / state: React 렌더링 트리거 필요 시 사용

const KananaViewer = forwardRef<KananaViewerHandle, {
  showIntroBubble: boolean
  onIntroBubbleClick: () => void
  showDialog: boolean
  /** Canvas 의 raycaster 가 아무 메쉬도 못 잡았을 때 호출 (빈 캐릭터 영역 클릭) */
  onPointerMissed?: () => void
}>(({ showIntroBubble, onIntroBubbleClick, showDialog, onPointerMissed }, ref) => {
  // 애니메이션 콜백 ref (KananaModel이 마운트 후 할당)
  const toScheduleNotifyRef  = useRef<(() => void) | null>(null)
  // 상태 ref (useFrame에서 즉시 읽기용) + state (React 렌더 트리거용)
  const focusActiveRef    = useRef(false)
  const thinkingActiveRef = useRef(false)
  const [thinkingActive, setThinkingActive] = useState(false)
  const [talkingActive,  setTalkingActive]  = useState(false)

  // NanaScreen에서 ref.current.xxx() 로 호출할 수 있는 공개 API
  useImperativeHandle(ref, () => ({
    setFocusZoom: (active: boolean) => {
      focusActiveRef.current = active
    },
    setThinking: (active: boolean) => {
      thinkingActiveRef.current = active
      setThinkingActive(active)
    },
    setTalking: (active: boolean) => {
      setTalkingActive(active)
    },
    playToSchedule: () => toScheduleNotifyRef.current?.(),
  }))

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        camera={{ fov: 40, near: 0.1, far: 100, position: [3, 2.2, 4] }}
        gl={{ antialias: true }}
        onCreated={({ gl }) => {
          gl.toneMapping         = THREE.NeutralToneMapping
          gl.toneMappingExposure = 0.2
          gl.outputColorSpace    = THREE.SRGBColorSpace
        }}
        onPointerMissed={onPointerMissed}
        style={{ width: '100%', height: '100%' }}
      >
        <KananaScene
          focusActiveRef={focusActiveRef}
          thinkingActiveRef={thinkingActiveRef}
          thinkingActive={thinkingActive}
          talkingActive={talkingActive}
          toScheduleNotifyRef={toScheduleNotifyRef}
          showIntroBubble={showIntroBubble}
          onIntroBubbleClick={onIntroBubbleClick}
          showDialog={showDialog}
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
