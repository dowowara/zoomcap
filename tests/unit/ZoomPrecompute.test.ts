// ============================================================
// ZoomCap – Zoom State Precomputation Tests
// Tests the deterministic zoom state calculation used in export
// ============================================================

import { SpringZoomEngine } from '@shared/zoom/SpringZoom'
import type { ZoomKeyframe, ZoomConfig, ZoomState } from '@shared/types'
import { ZOOM } from '@shared/constants'

// Mock rAF/performance for SpringZoomEngine
let mockNow = 0
beforeEach(() => {
  mockNow = 0
  global.requestAnimationFrame = (_cb: FrameRequestCallback): number => 0
  global.cancelAnimationFrame = (): void => {}
  global.performance = {
    now: () => mockNow,
  } as Performance
})

function precomputeZoomStates(
  totalFrames: number,
  fps: number,
  keyframes: ZoomKeyframe[],
): ZoomState[] {
  const sorted = [...keyframes].sort((a, b) => a.timeMs - b.timeMs)
  const zoomConfig: ZoomConfig = {
    factor: ZOOM.DEFAULT_FACTOR,
    durationMs: ZOOM.DEFAULT_DURATION_MS,
    damping: ZOOM.DEFAULT_DAMPING,
    stiffness: ZOOM.DEFAULT_STIFFNESS,
    triggerMode: 'manual',
    followCursor: false,
  }
  const engine = new SpringZoomEngine(zoomConfig, () => {})
  const states: ZoomState[] = []
  const frameDurationMs = 1000 / fps
  let lastAppliedId: string | null = null

  for (let i = 0; i < totalFrames; i++) {
    const timeMs = i * frameDurationMs

    let activeKf: ZoomKeyframe | null = null
    for (const kf of sorted) {
      if (timeMs >= kf.timeMs && timeMs <= kf.timeMs + kf.durationMs) {
        activeKf = kf
        break
      }
    }

    if (activeKf !== null) {
      if (lastAppliedId !== activeKf.id) {
        engine.applyKeyframe(activeKf)
        lastAppliedId = activeKf.id
      }
    } else if (lastAppliedId !== null) {
      engine.zoomOut()
      lastAppliedId = null
    }

    engine.stepPhysics(frameDurationMs)
    states.push({ ...engine.getState() })
  }

  engine.destroy()
  return states
}

describe('precomputeZoomStates', () => {
  it('returns correct number of states', () => {
    const states = precomputeZoomStates(60, 60, [])
    expect(states).toHaveLength(60)
  })

  it('all states at factor=1 without keyframes', () => {
    const states = precomputeZoomStates(10, 60, [])
    for (const state of states) {
      expect(state.currentFactor).toBeCloseTo(1.0, 1)
    }
  })

  it('zoom converges toward keyframe factor', () => {
    const keyframes: ZoomKeyframe[] = [{
      id: 'kf1',
      timeMs: 0,
      x: 0.5,
      y: 0.5,
      factor: 2.0,
      durationMs: 1000,
      easing: 'spring',
    }]

    const states = precomputeZoomStates(60, 60, keyframes)

    // First frame should start moving toward 2.0
    expect(states[0].targetFactor).toBe(2.0)

    // After 60 frames (1 second), should be close to 2.0
    const lastState = states[59]
    expect(lastState.currentFactor).toBeGreaterThan(1.5)
  })

  it('zoom returns to 1.0 after keyframe ends', () => {
    const keyframes: ZoomKeyframe[] = [{
      id: 'kf1',
      timeMs: 0,
      x: 0.5,
      y: 0.5,
      factor: 2.0,
      durationMs: 500,
      easing: 'spring',
    }]

    // 2 seconds at 60fps = 120 frames
    const states = precomputeZoomStates(120, 60, keyframes)

    // At frame 60 (1s), keyframe has ended, should be zooming back
    expect(states[60].targetFactor).toBe(1.0)

    // At frame 119 (2s), should be close to 1.0
    expect(states[119].currentFactor).toBeCloseTo(1.0, 0)
  })

  it('is deterministic (same input → same output)', () => {
    const keyframes: ZoomKeyframe[] = [{
      id: 'kf1',
      timeMs: 100,
      x: 0.3,
      y: 0.7,
      factor: 2.5,
      durationMs: 500,
      easing: 'spring',
    }]

    const states1 = precomputeZoomStates(30, 30, keyframes)
    const states2 = precomputeZoomStates(30, 30, keyframes)

    for (let i = 0; i < 30; i++) {
      expect(states1[i].currentFactor).toBe(states2[i].currentFactor)
      expect(states1[i].currentX).toBe(states2[i].currentX)
      expect(states1[i].currentY).toBe(states2[i].currentY)
    }
  })

  it('handles multiple keyframes', () => {
    const keyframes: ZoomKeyframe[] = [
      { id: 'kf1', timeMs: 0, x: 0.2, y: 0.3, factor: 2.0, durationMs: 300, easing: 'spring' },
      { id: 'kf2', timeMs: 500, x: 0.8, y: 0.7, factor: 3.0, durationMs: 300, easing: 'spring' },
    ]

    const states = precomputeZoomStates(60, 60, keyframes)

    // Frame 0: kf1 active, target=2.0
    expect(states[0].targetFactor).toBe(2.0)

    // Frame 30 (500ms): kf2 active, target=3.0
    expect(states[30].targetFactor).toBe(3.0)
  })
})
