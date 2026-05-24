import React, { useRef, useEffect, useCallback } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import {
  type SharedState,
  FLOOR_TEXTURE_URL,
  FLOOR_SIZE_FACTOR,
  FLOOR_TILE,
  FLOOR_REVEAL_RADIUS,
  FLOOR_FADE_WIDTH,
  FLOOR_Y,
  FLOOR_BRIGHTNESS,
  FLOOR_TINT,
  FLOOR_TINT_AMOUNT,
  FLOOR_OPACITY,
} from './config'

// ── FloorTexture ──────────────────────────────────────────────────────────────
// 월드 고정 텍스처 + 캐릭터를 따라가는 부드러운 노출 창

export function FloorTexture({
  sharedRef,
}: {
  sharedRef: React.MutableRefObject<SharedState>
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const texture = useTexture(FLOOR_TEXTURE_URL)

  const uniforms = useRef({
    uCharPos:     { value: new THREE.Vector2(0, 0) },
    uInner:       { value: 1 },
    uOuter:       { value: 2 },
    uBrightness:  { value: FLOOR_BRIGHTNESS },
    uTint:        { value: new THREE.Color(FLOOR_TINT).convertSRGBToLinear() },
    uTintAmount:  { value: FLOOR_TINT_AMOUNT },
    uOpacity:     { value: FLOOR_OPACITY },
  })

  useEffect(() => {
    texture.wrapS      = THREE.RepeatWrapping
    texture.wrapT      = THREE.RepeatWrapping
    texture.repeat.set(FLOOR_TILE, FLOOR_TILE)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    texture.needsUpdate = true
  }, [texture])

  // MeshBasicMaterial 셰이더에 거리 기반 알파(부드러운 페이드아웃)를 주입
  const handleBeforeCompile = useCallback((shader: any) => {
    shader.uniforms.uCharPos    = uniforms.current.uCharPos
    shader.uniforms.uInner      = uniforms.current.uInner
    shader.uniforms.uOuter      = uniforms.current.uOuter
    shader.uniforms.uBrightness = uniforms.current.uBrightness
    shader.uniforms.uTint       = uniforms.current.uTint
    shader.uniforms.uTintAmount = uniforms.current.uTintAmount
    shader.uniforms.uOpacity    = uniforms.current.uOpacity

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
          'diffuseColor.rgb *= uBrightness;',
          'diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uTintAmount);',
          'float floorDist  = distance(vFloorWorld.xz, uCharPos);',
          'float floorAlpha = 1.0 - smoothstep(uInner, uOuter, floorDist);',
          'diffuseColor.a  *= floorAlpha * uOpacity;',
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
      uniforms.current.uOuter.value = s.maxDim * (FLOOR_REVEAL_RADIUS + FLOOR_FADE_WIDTH)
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
