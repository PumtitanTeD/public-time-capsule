import * as THREE from 'three'
import type { VesselKind, VesselTheme } from '../domain/types'

export interface VesselPalette {
  accent: number
  accentSoft: number
  deep: number
  warm: number
}

export const VESSEL_PALETTES: Record<VesselTheme, VesselPalette> = {
  'midnight-violet': { accent: 0x9b7bff, accentSoft: 0xcbb9ff, deep: 0x241549, warm: 0xffc98a },
  'dawn-amber': { accent: 0xffb774, accentSoft: 0xffd9b0, deep: 0x3a2216, warm: 0xffe0b8 },
  'deep-sea': { accent: 0x5fcfee, accentSoft: 0xb3ecfa, deep: 0x0c2c3a, warm: 0xa8f0d8 },
  'rose-quartz': { accent: 0xff9fc4, accentSoft: 0xffc7dd, deep: 0x3a1526, warm: 0xffe0ec },
  'forest-static': { accent: 0x7ff0b8, accentSoft: 0xc5f9e0, deep: 0x0c2c24, warm: 0xe6ff9a },
}

const TEXTURE_SPRITE = (() => {
  let cached: THREE.Texture | null = null
  return () => {
    if (cached) return cached
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (context) {
      const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
      gradient.addColorStop(0, 'rgba(255,255,255,1)')
      gradient.addColorStop(0.25, 'rgba(255,255,255,0.55)')
      gradient.addColorStop(1, 'rgba(255,255,255,0)')
      context.fillStyle = gradient
      context.fillRect(0, 0, size, size)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    cached = texture
    return texture
  }
})()

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

export interface VesselSceneOptions {
  vessel: VesselKind
  theme: VesselTheme
  animated: boolean
  onOpenProgress?: (progress: number) => void
}

/**
 * A small hand-written three.js scene: one star field plus a procedural vessel
 * (celestial orb / memory box / sealed letter). No external model or texture is
 * loaded — everything is geometry and canvas gradients in the local bundle.
 */
export class VesselScene {
  private readonly container: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly vesselGroup = new THREE.Group()
  private readonly starField: THREE.Points
  private elapsed = 0
  private lastTime = performance.now()
  private readonly disposables: Array<{ dispose: () => void }> = []
  private animationFrame = 0
  private pointer = new THREE.Vector2()
  private targetPointer = new THREE.Vector2()
  private options: VesselSceneOptions
  private openStart = 0
  private openPromise: { resolve: () => void } | null = null
  private destroyed = false
  private resizeObserver: ResizeObserver | null = null

  constructor(container: HTMLElement, options: VesselSceneOptions) {
    this.container = container
    this.options = options
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
    this.camera.position.set(0, 0.15, 5.2)

    const ambient = new THREE.AmbientLight(0x8d7bff, 0.85)
    const key = new THREE.DirectionalLight(0xfff2dd, 2.1)
    key.position.set(3, 4, 5)
    const rim = new THREE.PointLight(0x7fb8ff, 14, 12, 2)
    rim.position.set(-3, -1.4, 3)
    this.scene.add(ambient, key, rim)

    this.starField = this.buildStars()
    this.scene.add(this.starField, this.vesselGroup)
    this.rebuildVessel(options.vessel, options.theme)
    this.attachEvents()
    this.resize()
    this.loop()
  }

  private buildStars(): THREE.Points {
    const count = 900
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      const radius = 9 + Math.random() * 16
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.7
      positions[i * 3 + 2] = radius * Math.cos(phi) - 6
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.PointsMaterial({
      color: 0xd8d0ff,
      size: 0.09,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.disposables.push(geometry, material)
    return new THREE.Points(geometry, material)
  }

  private clearVesselGroup(): void {
    for (const child of [...this.vesselGroup.children]) {
      this.vesselGroup.remove(child)
      child.traverse((node) => {
        const mesh = node as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const material = mesh.material
        if (Array.isArray(material)) material.forEach((entry) => entry.dispose())
        else if (material) material.dispose()
      })
    }
  }

  private glow(color: number, scale: number, opacity = 0.55): THREE.Sprite {
    const material = new THREE.SpriteMaterial({
      map: TEXTURE_SPRITE(),
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const sprite = new THREE.Sprite(material)
    sprite.scale.set(scale, scale, 1)
    this.disposables.push(material)
    return sprite
  }

  rebuildVessel(vessel: VesselKind, theme: VesselTheme): void {
    this.options = { ...this.options, vessel, theme }
    const palette = VESSEL_PALETTES[theme]
    this.clearVesselGroup()

    if (vessel === 'celestial') {
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.02, 4),
        new THREE.MeshStandardMaterial({
          color: palette.accent,
          emissive: palette.deep,
          emissiveIntensity: 0.45,
          roughness: 0.24,
          metalness: 0.62,
        }),
      )
      const innerCore = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.58, 3),
        new THREE.MeshBasicMaterial({ color: palette.accentSoft, transparent: true, opacity: 0.55 }),
      )
      const wire = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.12, 1),
        new THREE.MeshBasicMaterial({
          color: palette.accentSoft,
          wireframe: true,
          transparent: true,
          opacity: 0.12,
        }),
      )
      const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(1.62, 0.012, 8, 120),
        new THREE.MeshBasicMaterial({ color: palette.accentSoft, transparent: true, opacity: 0.55 }),
      )
      ringA.rotation.set(Math.PI / 2.35, 0.25, 0)
      const ringB = ringA.clone()
      ringB.material = ringA.material.clone()
      ringB.scale.setScalar(0.82)
      ringB.rotation.set(Math.PI / 1.85, -0.6, 0.4)
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 18, 18),
        new THREE.MeshBasicMaterial({ color: palette.warm }),
      )
      moon.position.set(1.65, 0.42, 0)
      this.vesselGroup.add(
        core,
        innerCore,
        wire,
        ringA,
        ringB,
        moon,
        this.glow(palette.accent, 6.2, 0.55),
        this.glow(palette.accentSoft, 2.6, 0.65),
      )
      this.vesselGroup.children.forEach((child) => {
        if (child instanceof THREE.Mesh) {
          this.disposables.push(child.geometry, child.material as THREE.Material)
        }
      })
    } else if (vessel === 'memory-box') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 1.02, 1.55),
        new THREE.MeshStandardMaterial({
          color: 0x7a5232,
          emissive: palette.warm,
          emissiveIntensity: 0.12,
          roughness: 0.62,
          metalness: 0.25,
        }),
      )
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.16, 1.66),
        new THREE.MeshStandardMaterial({
          color: 0xa87845,
          metalness: 0.55,
          roughness: 0.4,
          emissive: palette.warm,
          emissiveIntensity: 0.18,
        }),
      )
      lid.position.y = 0.585
      lid.rotation.z = 0.03
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.56, 1.03, 1.56)),
        new THREE.LineBasicMaterial({ color: palette.warm, transparent: true, opacity: 0.55 }),
      )
      const seal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.05, 32),
        new THREE.MeshStandardMaterial({
          color: 0xb63a4c,
          emissive: 0x5a1018,
          roughness: 0.35,
          metalness: 0.3,
        }),
      )
      seal.rotation.x = Math.PI / 2
      seal.position.set(0, -0.18, 0.79)
      const inner = this.glow(palette.warm, 2.6, 0.4)
      inner.position.y = 0.1
      this.vesselGroup.add(body, lid, edges, seal, inner)
      this.vesselGroup.children.forEach((child) => {
        if (child instanceof THREE.Mesh) {
          this.disposables.push(child.geometry, child.material as THREE.Material)
        }
        if (child instanceof THREE.LineSegments) {
          this.disposables.push(child.geometry, child.material as THREE.Material)
        }
      })
    } else {
      const paper = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.12, 0.05),
        new THREE.MeshStandardMaterial({
          color: 0xf3e6ca,
          roughness: 0.82,
          metalness: 0.02,
          emissive: palette.warm,
          emissiveIntensity: 0.05,
        }),
      )
      const flapShape = new THREE.Shape()
      flapShape.moveTo(-0.85, 0)
      flapShape.lineTo(0.85, 0)
      flapShape.lineTo(0, -0.62)
      flapShape.lineTo(-0.85, 0)
      const flap = new THREE.Mesh(
        new THREE.ExtrudeGeometry(flapShape, { depth: 0.035, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({ color: 0xe6d5b2, roughness: 0.85 }),
      )
      flap.position.set(0, 0.56, 0.04)
      const wax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.07, 40),
        new THREE.MeshStandardMaterial({
          color: 0xb83448,
          emissive: 0x4a0d15,
          roughness: 0.3,
          metalness: 0.35,
        }),
      )
      wax.rotation.x = Math.PI / 2
      wax.position.set(0, 0.06, 0.1)
      const glow = this.glow(palette.accent, 3.4, 0.28)
      this.vesselGroup.add(paper, flap, wax, glow)
      this.vesselGroup.children.forEach((child) => {
        if (child instanceof THREE.Mesh) {
          this.disposables.push(child.geometry, child.material as THREE.Material)
        }
      })
    }

    this.vesselGroup.rotation.set(0, 0, 0)
  }

  private attachEvents(): void {
    this.container.addEventListener('pointermove', this.onPointerMove)
    this.container.addEventListener('pointerleave', this.onPointerLeave)
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize())
      this.resizeObserver.observe(this.container)
    }
    window.addEventListener('resize', this.resize)
  }

  private onPointerMove = (event: PointerEvent) => {
    const rect = this.container.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1
    this.targetPointer.set(x, y)
  }

  private onPointerLeave = () => {
    this.targetPointer.set(0, 0)
  }

  private resize = (): void => {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  playOpening(): Promise<void> {
    this.openStart = performance.now()
    return new Promise((resolve) => {
      this.openPromise?.resolve()
      this.openPromise = { resolve }
    })
  }

  private loop = (): void => {
    if (this.destroyed) return
    this.animationFrame = requestAnimationFrame(this.loop)
    const stamp = performance.now()
    const delta = Math.min((stamp - this.lastTime) / 1000, 0.05)
    this.lastTime = stamp
    this.elapsed += delta
    const elapsed = this.elapsed

    this.pointer.lerp(this.targetPointer, Math.min(1, delta * 3.2))

    const animated = this.options.animated
    let opening = 0
    if (this.openStart > 0) {
      opening = Math.min(1, (performance.now() - this.openStart) / 1500)
      this.options.onOpenProgress?.(opening)
      if (opening >= 1 && this.openPromise) {
        this.openPromise.resolve()
        this.openPromise = null
        this.openStart = 0
      }
    }

    const idle = animated ? 1 : 0
    this.vesselGroup.rotation.y += delta * 0.22 * idle + delta * 1.9 * (opening > 0 ? 1 : 0)
    const baseX = this.options.vessel === 'sealed-letter' ? 0 : Math.sin(elapsed * 0.4) * 0.08 * idle
    this.vesselGroup.position.y = Math.sin(elapsed * 0.8) * 0.06 * idle
    this.vesselGroup.rotation.z = this.pointer.x * 0.12 * idle
    this.vesselGroup.rotation.x = baseX + this.pointer.y * 0.1 * idle
    this.vesselGroup.scale.setScalar(1 + opening * 0.28)
    this.starField.rotation.y = elapsed * 0.012 * idle + opening * 0.4
    this.starField.position.z = opening * 1.6

    this.renderer.render(this.scene, this.camera)
  }

  setAnimated(animated: boolean): void {
    this.options = { ...this.options, animated }
  }

  destroy(): void {
    this.destroyed = true
    cancelAnimationFrame(this.animationFrame)
    this.container.removeEventListener('pointermove', this.onPointerMove)
    this.container.removeEventListener('pointerleave', this.onPointerLeave)
    window.removeEventListener('resize', this.resize)
    this.resizeObserver?.disconnect()
    this.clearVesselGroup()
    for (const item of this.disposables) item.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
    this.openPromise?.resolve()
  }
}
