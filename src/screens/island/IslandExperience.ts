/**
 * IslandExperience — Island_remake 의 vanilla Three.js 코드를 React 친화적으로 재구성
 *
 * 원본은 singleton (`new Experience()` 가 매번 같은 인스턴스 반환) + window.experience 글로벌이라
 * React 마운트/언마운트에 부적합했음. 이번엔 일반 클래스로 만들어 dispose 시 자원 정리.
 *
 * 구성:
 *  - Scene / PerspectiveCamera / WebGLRenderer
 *  - Resources: env map cube texture + 4개 GLB (drei 가 아니라 GLTFLoader 직접 사용)
 *  - World: Sea + 5개 섬(My + 4) + Environment(sunLight + envMap)
 *  - DragCamera: 마우스/터치 드래그로 카메라 X/Z 이동 (lerp 보간)
 *  - 자체 RAF 루프 (외부 영향 없도록 내부에서 관리)
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import coordinate from './coordinate.json'

// ── 상수 ──────────────────────────────────────────────────────────────────────

const ASSET_BASE = `${import.meta.env.BASE_URL}island`

const ENV_MAP_FILES = [
  `${ASSET_BASE}/textures/environmentMap/px.jpg`,
  `${ASSET_BASE}/textures/environmentMap/nx.jpg`,
  `${ASSET_BASE}/textures/environmentMap/py.jpg`,
  `${ASSET_BASE}/textures/environmentMap/ny.jpg`,
  `${ASSET_BASE}/textures/environmentMap/pz.jpg`,
  `${ASSET_BASE}/textures/environmentMap/nz.jpg`,
]

// 모델 이름 → 파일 경로
const MODEL_PATHS: Record<string, string> = {
  house01Red:  `${ASSET_BASE}/models/House_red.glb`,
  building_01: `${ASSET_BASE}/models/building.glb`,
  building_02: `${ASSET_BASE}/models/building2.glb`,
  building_03: `${ASSET_BASE}/models/building3.glb`,
}

// land 의 p 키 → 모델 키
const HOUSE_KIND_TO_MODEL: Record<string, string> = {
  photoshop: 'building_01',
  work:      'building_03',
  illust:    'building_02',
  interview: 'house01Red',
}

// 좌표 변환: hex grid → world 좌표 (원본 Converter.js)
function hexToXY(x: number, y: number, d = 1): { x: number; y: number } {
  const gap = 1 - 0.14
  const dp = d * Math.cos(Math.PI / 6) + gap
  return { x: x * dp - y * dp / 2, y: y * dp * Math.sin(Math.PI / 3) }
}

// ── 타입 ──────────────────────────────────────────────────────────────────────

type CoordTile = { x: number; y: number; p?: string }
type CoordMap  = Record<string, CoordTile[]>

interface LoadedAssets {
  envMap: THREE.CubeTexture
  models: Record<string, THREE.Group>
}

// ── 메인 클래스 ───────────────────────────────────────────────────────────────

export default class IslandExperience {
  private canvas: HTMLCanvasElement
  private container: HTMLElement
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private renderer: THREE.WebGLRenderer

  // 드래그 카메라
  private cameraTarget = new THREE.Vector3(0, 20, 24)
  private mouseIsDown = false
  private prevOffset: [number, number] | null = null
  private dragSpeed = 0.04

  // 루프
  private rafId: number | null = null
  private destroyed = false

  // 정리 대상 (geometry / material / texture)
  private disposables: Array<{ dispose: () => void }> = []

  // 자원
  private loadingPromise: Promise<LoadedAssets>

  // resize observer
  private resizeObserver: ResizeObserver | null = null

  constructor(canvas: HTMLCanvasElement, container: HTMLElement) {
    this.canvas = canvas
    this.container = container

    this.scene = new THREE.Scene()
    this.camera = this._createCamera()
    this.renderer = this._createRenderer()

    this._bindResize()
    this._bindDrag()

    // 자원 로드 후 World 구성
    this.loadingPromise = this._loadAssets()
    this.loadingPromise.then((assets) => {
      if (this.destroyed) return
      this._buildSea()
      this._buildEnvironment(assets.envMap)
      this._buildLands(assets.models)
    }).catch((err) => console.error('[IslandExperience] asset load failed:', err))

    // 루프 시작
    this._tick()
  }

  // ── 초기화 ─────────────────────────────────────────────────────────────────

  private _createCamera(): THREE.PerspectiveCamera {
    const cam = new THREE.PerspectiveCamera(50, this._aspect(), 0.1, 100)
    cam.position.set(0, 20, 24)
    cam.rotation.x = -0.7
    this.scene.add(cam)
    return cam
  }

  private _createRenderer(): THREE.WebGLRenderer {
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true })
    r.toneMapping = THREE.CineonToneMapping
    r.toneMappingExposure = 1.75
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFSoftShadowMap
    r.setClearColor('#211d20')
    this._applyRendererSize(r)
    return r
  }

  private _aspect(): number {
    const w = this.container.clientWidth || 1
    const h = this.container.clientHeight || 1
    return w / h
  }

  private _applyRendererSize(r: THREE.WebGLRenderer) {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    r.setSize(w, h, false)
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  }

  private _bindResize() {
    this.resizeObserver = new ResizeObserver(() => {
      this.camera.aspect = this._aspect()
      this.camera.updateProjectionMatrix()
      this._applyRendererSize(this.renderer)
    })
    this.resizeObserver.observe(this.container)
  }

  // ── 드래그 카메라 ──────────────────────────────────────────────────────────

  private _onStart = (x: number, y: number) => {
    this.mouseIsDown = true
    this.prevOffset = [x, y]
  }
  private _onMove = (x: number, y: number) => {
    if (!this.mouseIsDown || !this.prevOffset) return
    const dx = x - this.prevOffset[0]
    const dy = y - this.prevOffset[1]
    this.cameraTarget.x -= dx * this.dragSpeed
    this.cameraTarget.z -= dy * this.dragSpeed
    this.prevOffset = [x, y]
  }
  private _onEnd = () => {
    this.mouseIsDown = false
    this.prevOffset = null
  }

  private _bindDrag() {
    const c = this.canvas
    c.addEventListener('mousedown',  this._mouseDown)
    c.addEventListener('mousemove',  this._mouseMove)
    c.addEventListener('mouseup',    this._mouseUp)
    c.addEventListener('touchstart', this._touchStart, { passive: true })
    c.addEventListener('touchmove',  this._touchMove,  { passive: true })
    c.addEventListener('touchend',   this._touchEnd)
  }

  private _mouseDown = (e: MouseEvent) => this._onStart(e.clientX, e.clientY)
  private _mouseMove = (e: MouseEvent) => this._onMove(e.clientX, e.clientY)
  private _mouseUp   = () => this._onEnd()
  private _touchStart = (e: TouchEvent) => this._onStart(e.touches[0].clientX, e.touches[0].clientY)
  private _touchMove  = (e: TouchEvent) => this._onMove(e.touches[0].clientX, e.touches[0].clientY)
  private _touchEnd   = () => this._onEnd()

  // ── 루프 ────────────────────────────────────────────────────────────────────

  private _tick = () => {
    if (this.destroyed) return
    // 카메라 위치 lerp
    this.camera.position.lerp(this.cameraTarget, 0.1)
    this.renderer.render(this.scene, this.camera)
    this.rafId = requestAnimationFrame(this._tick)
  }

  // ── 자원 로드 ──────────────────────────────────────────────────────────────

  private _loadAssets(): Promise<LoadedAssets> {
    return new Promise((resolve, reject) => {
      let loaded = 0
      const total = 1 + Object.keys(MODEL_PATHS).length
      const models: Record<string, THREE.Group> = {}
      let envMap: THREE.CubeTexture | null = null

      const done = () => {
        loaded++
        if (loaded === total && envMap) resolve({ envMap, models })
      }

      // env map
      new THREE.CubeTextureLoader().load(
        ENV_MAP_FILES,
        (tex) => { envMap = tex; done() },
        undefined,
        reject,
      )

      // GLB 모델들
      const gltf = new GLTFLoader()
      for (const [key, path] of Object.entries(MODEL_PATHS)) {
        gltf.load(path, (g) => { models[key] = g.scene; done() }, undefined, reject)
      }
    })
  }

  // ── 월드 구성 ──────────────────────────────────────────────────────────────

  private _buildSea() {
    const geo = new THREE.BoxGeometry(200, 10, 200, 10)
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#84bde8').convertSRGBToLinear().multiplyScalar(2.5),
      ior: 1.0,
      transmission: 0.24,
      roughness: 1,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.receiveShadow = true
    mesh.position.set(0, -5, 0)
    this.scene.add(mesh)
    this.disposables.push(geo, mat)
  }

  private _buildEnvironment(envMap: THREE.CubeTexture) {
    envMap.colorSpace = THREE.SRGBColorSpace
    this.scene.environment = envMap

    const sun = new THREE.DirectionalLight('#ffffff', 2.2)
    sun.castShadow = true
    sun.shadow.camera.left   = -40
    sun.shadow.camera.right  =  40
    sun.shadow.camera.top    =  40
    sun.shadow.camera.bottom = -40
    sun.shadow.camera.far    =  40
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.normalBias = 0.05
    sun.position.set(4, 6, 3)
    this.scene.add(sun)

    // 모든 StandardMaterial 에 envMap 적용
    const intensity = 1.9
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.envMap = envMap
        obj.material.envMapIntensity = intensity
        obj.material.needsUpdate = true
      }
    })
  }

  private _buildLands(models: Record<string, THREE.Group>) {
    const coords = coordinate as CoordMap

    interface IslandSpec {
      id: keyof typeof coordinate
      position: [number, number]
      friend: boolean
      my: 'my' | 'other'
      number: number
    }

    const islands: IslandSpec[] = [
      { id: 'My_Land' as keyof typeof coordinate,    position: [0, 0],     friend: true,  my: 'my',    number: 0 },
      { id: 'Land_one' as keyof typeof coordinate,   position: [-10, -10], friend: true,  my: 'other', number: 1 },
      { id: 'Land_two' as keyof typeof coordinate,   position: [-2, -19],  friend: false, my: 'other', number: 2 },
      { id: 'Land_three' as keyof typeof coordinate, position: [-15, -21], friend: false, my: 'other', number: 3 },
      { id: 'Land_four' as keyof typeof coordinate,  position: [15, -8],   friend: true,  my: 'other', number: 4 },
    ]

    for (const spec of islands) {
      const tiles = coords[spec.id as string] ?? []
      for (const t of tiles) {
        const { x: cx, y: cy } = hexToXY(t.x, t.y, 1)
        const wx = cx + spec.position[0]
        const wz = cy + spec.position[1]

        const group = new THREE.Group()
        group.position.set(wx, 0, wz)

        // 색상 결정
        let landColor = '#789d54'
        let isForest = false
        if (spec.friend) {
          if (t.p === 'main' || t.p) {
            // 마크/하우스 타일은 기본 녹색
          } else if (Math.random() > 0.4) {
            isForest = true
            landColor = '#60823e'
          }
        } else {
          landColor = '#949693'
        }

        // Land 본체 (육각 기둥)
        const landGeo = new THREE.CylinderGeometry(1, 1, 1, 6)
        const rgb = new THREE.Color(landColor)
        rgb.g += Math.random() * 0.05
        rgb.b += Math.random() * 0.01
        const landMat = new THREE.MeshPhysicalMaterial({
          color: rgb.convertSRGBToLinear().multiplyScalar(3.0),
          flatShading: true,
        })
        const landMesh = new THREE.Mesh(landGeo, landMat)
        landMesh.castShadow = true
        landMesh.receiveShadow = true
        group.add(landMesh)
        this.disposables.push(landGeo, landMat)

        // Wavesfoam (육각 흰색 거품 — Land 둘레)
        const foam = this._makeWavesFoam(1)
        group.add(foam.mesh)
        this.disposables.push(foam.geo, foam.mat)

        // 마크 / 모델
        if (spec.friend) {
          if (t.p === 'main') {
            const markColor = spec.my === 'my' ? '#3592cc' : '#ff5454'
            this._addLandMark(group, markColor)
          } else if (t.p && HOUSE_KIND_TO_MODEL[t.p]) {
            this._addLandMark(group, '#FFD700')
            this._addHouse(group, models, t.p)
          }
        }

        // Forest
        if (isForest) {
          this._addForest(group)
        }

        this.scene.add(group)
      }
    }
  }

  private _makeWavesFoam(size: number) {
    const r = size + 1.2
    const half = r / 2
    const sin60 = Math.sin(Math.PI / 3)
    const cos60 = Math.cos(Math.PI / 3)
    // hex 꼭짓점 6개 (y=0.01)
    const verts: number[] = []
    for (let i = 1; i <= 6; i++) {
      const angle = (Math.PI / 3) * i
      verts.push(half * Math.sin(angle), 0.01, half * Math.cos(angle))
    }
    // 중심 기준 fan: 첫 꼭짓점이 중심 역할
    const indices = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3))
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1))
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff').multiplyScalar(1.4),
      flatShading: true,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.receiveShadow = true
    // 변수 사용 경고 회피
    void sin60; void cos60
    return { mesh, geo, mat }
  }

  private _addLandMark(group: THREE.Group, color: string) {
    const size = 1
    const brownGeo = new THREE.CylinderGeometry(size - 0.08, size - 0.08, 0.4, 6)
    const brownMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#36341d'),
      flatShading: true,
    })
    const brown = new THREE.Mesh(brownGeo, brownMat)
    brown.castShadow = true
    brown.receiveShadow = true
    brown.position.y = 0.5
    group.add(brown)

    const colorGeo = new THREE.CylinderGeometry(size - 0.2, size - 0.2, 0.5, 6)
    const colorMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color),
      flatShading: true,
    })
    const top = new THREE.Mesh(colorGeo, colorMat)
    top.castShadow = true
    top.receiveShadow = true
    top.position.y = 0.6
    group.add(top)

    this.disposables.push(brownGeo, brownMat, colorGeo, colorMat)
  }

  private _addHouse(group: THREE.Group, models: Record<string, THREE.Group>, kind: string) {
    const key = HOUSE_KIND_TO_MODEL[kind]
    const src = models[key]
    if (!src) return
    const m = src.clone()
    m.scale.set(0.4, 0.4, 0.4)
    m.position.set(0, 0.9, 0)
    m.rotation.y = -Math.PI / 2
    m.traverse((c) => { if (c instanceof THREE.Mesh) c.castShadow = true })
    group.add(m)
  }

  private _addForest(group: THREE.Group) {
    const color = new THREE.Color('#628464').convertSRGBToLinear().multiplyScalar(3)
    const specs: Array<[number, number, [number, number, number]]> = [
      [0.30, 0.9, [ 0.27, 1,  0.30]],
      [0.34, 1.0, [-0.30, 1,  0.30]],
      [0.45, 1.1, [-0.40, 1, -0.30]],
      [0.35, 0.9, [ 0.12, 1, -0.50]],
      [0.16, 0.4, [ 0.50, 1,  0.10]],
    ]
    for (const [radius, height, pos] of specs) {
      const g = new THREE.CylinderGeometry(0, radius, height, 4)
      const mat = new THREE.MeshPhysicalMaterial({ color: color.clone(), flatShading: true })
      const tree = new THREE.Mesh(g, mat)
      tree.castShadow = true
      tree.rotation.y = Math.PI / 4
      tree.position.set(pos[0], pos[1], pos[2])
      group.add(tree)
      this.disposables.push(g, mat)
    }
  }

  // ── 정리 ────────────────────────────────────────────────────────────────────

  destroy() {
    this.destroyed = true
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    this.resizeObserver?.disconnect()

    const c = this.canvas
    c.removeEventListener('mousedown',  this._mouseDown)
    c.removeEventListener('mousemove',  this._mouseMove)
    c.removeEventListener('mouseup',    this._mouseUp)
    c.removeEventListener('touchstart', this._touchStart)
    c.removeEventListener('touchmove',  this._touchMove)
    c.removeEventListener('touchend',   this._touchEnd)

    // scene 의 모든 geometry/material 정리
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose?.()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (m && typeof (m as any).dispose === 'function') (m as any).dispose()
        }
      }
    })
    for (const d of this.disposables) d.dispose?.()
    this.renderer.dispose()
  }
}
