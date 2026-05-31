/**
 * IslandScreen — Three.js 기반 "내 섬" 화면
 *
 * IslandExperience 엔진을 마운트/언마운트 라이프사이클에 맞춰 생성·정리한다.
 * 캔버스는 컨테이너에 꽉 차게 깔리고, 드래그로 카메라 이동.
 *
 * 주의: NanaScreen 처럼 display 토글로 살아남도록 App.tsx 에서 처리하므로
 *      이 컴포넌트는 한 번만 마운트되고, 탭 전환 시에도 WebGL 컨텍스트 유지.
 */
import React, { useEffect, useRef } from 'react'
import IslandExperience from './island/IslandExperience'

export default function IslandScreen() {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef    = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return
    const exp = new IslandExperience(canvasRef.current, containerRef.current)
    return () => exp.destroy()
  }, [])

  return (
    <div ref={containerRef} style={styles.container}>
      <canvas ref={canvasRef} style={styles.canvas} />
      {/* 상단 타이틀 (옵션 — 원본은 "내 섬 근황" 카드를 띄움) */}
      <div style={styles.title}>내 섬</div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#211d20',
  },
  canvas: {
    display: 'block',
    width: '100%',
    height: '100%',
    touchAction: 'none',
  },
  title: {
    position: 'absolute',
    top: 14,
    left: 18,
    color: '#ffffff',
    fontSize: 22,
    fontWeight: 800,
    letterSpacing: -0.5,
    textShadow: '0 2px 8px rgba(0,0,0,0.4)',
    pointerEvents: 'none',
  },
}
