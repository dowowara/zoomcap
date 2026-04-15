// ============================================================
// ZoomCap – Spring-based Zoom Engine
// Das Herzstück: smooth, physics-based zoom interpolation
// Kein CSS, kein setTimeout – reines rAF + spring physics
// ============================================================

import { ZOOM } from '../constants'
import type { ZoomConfig, ZoomKeyframe, ZoomState } from '../types'

export type { ZoomState }

/**
 * Spring-Physics Berechnung für einen Wert
 * Basiert auf dem kritisch gedämpften Feder-Algorithmus
 */
function springStep(
  current: number,
  target: number,
  velocity: number,
  stiffness: number,
  damping: number,
  deltaMs: number
): { value: number; velocity: number } {
  const deltaS = Math.min(deltaMs / 1000, 0.064) // Max 64ms step, verhindert tunneling
  const springForce = -stiffness * (current - target)
  const dampingForce = -damping * velocity
  const acceleration = springForce + dampingForce
  const newVelocity = velocity + acceleration * deltaS
  const newValue = current + newVelocity * deltaS
  return { value: newValue, velocity: newVelocity }
}

export class SpringZoomEngine {
  private state: ZoomState
  private config: ZoomConfig
  private rafId: number | null = null
  private onUpdate: (state: ZoomState) => void

  constructor(config: ZoomConfig, onUpdate: (state: ZoomState) => void) {
    this.config = config
    this.onUpdate = onUpdate
    this.state = {
      currentFactor: 1.0,
      targetFactor: 1.0,
      currentX: 0.5,
      currentY: 0.5,
      targetX: 0.5,
      targetY: 0.5,
      velocityFactor: 0,
      velocityX: 0,
      velocityY: 0,
      isZoomed: false,
      lastUpdateMs: performance.now(),
    }
  }

  /** Zoom zu einem Punkt triggern */
  zoomTo(x: number, y: number, factor?: number): void {
    this.state.targetX = Math.max(0, Math.min(1, x))
    this.state.targetY = Math.max(0, Math.min(1, y))
    this.state.targetFactor = factor ?? this.config.factor
    this.state.isZoomed = true
    this.startLoop()
  }

  /** Zoom zurücksetzen */
  zoomOut(): void {
    this.state.targetFactor = 1.0
    this.state.isZoomed = false
    this.startLoop()
  }

  /** Auf Keyframe springen (für Editor-Playback) */
  applyKeyframe(keyframe: ZoomKeyframe): void {
    this.state.targetX = keyframe.x
    this.state.targetY = keyframe.y
    this.state.targetFactor = keyframe.factor
    this.state.isZoomed = keyframe.factor > 1.0
    this.startLoop()
  }

  /** Config updaten (z.B. aus Settings) */
  updateConfig(config: Partial<ZoomConfig>): void {
    this.config = { ...this.config, ...config }
  }

  /** aktuellen State abrufen */
  getState(): Readonly<ZoomState> {
    return this.state
  }

  /**
   * Physik manuell einen Step vorantreiben.
   * @param overrideDeltaMs – festes Delta für deterministischen Export (z.B. 1000/60).
   *   Ohne Parameter: nutzt performance.now() Delta (für Echtzeit-Preview/Offscreen).
   */
  stepPhysics(overrideDeltaMs?: number): void {
    let deltaMs: number
    if (overrideDeltaMs !== undefined) {
      deltaMs = overrideDeltaMs
    } else {
      const now = performance.now()
      deltaMs = now - this.state.lastUpdateMs
      if (deltaMs < 1) return
      this.state.lastUpdateMs = now
    }

    const { stiffness, damping } = this.config

    // Zoom-Factor: sanfte, überdämpfte Transition
    const factorResult = springStep(
      this.state.currentFactor,
      this.state.targetFactor,
      this.state.velocityFactor,
      stiffness,
      damping,
      deltaMs
    )
    this.state.currentFactor = factorResult.value
    this.state.velocityFactor = factorResult.velocity

    // Position: noch weichere Parameter für smooth Cursor-Follow
    const posStiffness = ZOOM.CURSOR_FOLLOW_STIFFNESS
    const posDamping = ZOOM.CURSOR_FOLLOW_DAMPING

    const xResult = springStep(
      this.state.currentX,
      this.state.targetX,
      this.state.velocityX,
      posStiffness,
      posDamping,
      deltaMs
    )
    this.state.currentX = xResult.value
    this.state.velocityX = xResult.velocity

    const yResult = springStep(
      this.state.currentY,
      this.state.targetY,
      this.state.velocityY,
      posStiffness,
      posDamping,
      deltaMs
    )
    this.state.currentY = yResult.value
    this.state.velocityY = yResult.velocity

    // Snap to target wenn konvergiert
    const factorDiff = Math.abs(this.state.currentFactor - this.state.targetFactor)
    const xDiff = Math.abs(this.state.currentX - this.state.targetX)
    const yDiff = Math.abs(this.state.currentY - this.state.targetY)
    const velocityMag = Math.abs(this.state.velocityFactor) +
      Math.abs(this.state.velocityX) + Math.abs(this.state.velocityY)

    if (
      factorDiff <= ZOOM.EPSILON &&
      xDiff <= ZOOM.EPSILON &&
      yDiff <= ZOOM.EPSILON &&
      velocityMag <= ZOOM.EPSILON
    ) {
      this.state.currentFactor = this.state.targetFactor
      this.state.currentX = this.state.targetX
      this.state.currentY = this.state.targetY
      this.state.velocityFactor = 0
      this.state.velocityX = 0
      this.state.velocityY = 0
    }

    this.onUpdate({ ...this.state })
  }

  private startLoop(): void {
    if (this.rafId !== null) return
    this.tick()
  }

  private tick = (): void => {
    this.stepPhysics()

    const factorDiff = Math.abs(this.state.currentFactor - this.state.targetFactor)
    const xDiff = Math.abs(this.state.currentX - this.state.targetX)
    const yDiff = Math.abs(this.state.currentY - this.state.targetY)
    const velocityMag = Math.abs(this.state.velocityFactor) +
      Math.abs(this.state.velocityX) + Math.abs(this.state.velocityY)

    if (
      factorDiff > ZOOM.EPSILON ||
      xDiff > ZOOM.EPSILON ||
      yDiff > ZOOM.EPSILON ||
      velocityMag > ZOOM.EPSILON
    ) {
      this.rafId = requestAnimationFrame(this.tick)
    } else {
      this.rafId = null
    }
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }
}
