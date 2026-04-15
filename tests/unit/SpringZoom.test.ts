// ============================================================
// ZoomCap – SpringZoomEngine Unit Tests
// ============================================================

import { SpringZoomEngine } from '@shared/zoom/SpringZoom'
import type { ZoomConfig, ZoomState } from '@shared/types'
import { ZOOM } from '@shared/constants'

// Mock requestAnimationFrame / cancelAnimationFrame / performance.now
let rafCallbacks: Array<{ id: number; callback: FrameRequestCallback }> = []
let nextRafId = 1
let mockNow = 0

beforeEach(() => {
  rafCallbacks = []
  nextRafId = 1
  mockNow = 0

  global.requestAnimationFrame = (callback: FrameRequestCallback): number => {
    const id = nextRafId++
    rafCallbacks.push({ id, callback })
    return id
  }

  global.cancelAnimationFrame = (id: number): void => {
    rafCallbacks = rafCallbacks.filter((entry) => entry.id !== id)
  }

  global.performance = {
    now: () => mockNow,
  } as Performance
})

function advanceFrames(count: number, dtMs: number = 16): void {
  for (let i = 0; i < count; i++) {
    mockNow += dtMs
    const callbacks = [...rafCallbacks]
    rafCallbacks = []
    for (const entry of callbacks) {
      entry.callback(mockNow)
    }
  }
}

function createConfig(overrides: Partial<ZoomConfig> = {}): ZoomConfig {
  return {
    factor: ZOOM.DEFAULT_FACTOR,
    durationMs: ZOOM.DEFAULT_DURATION_MS,
    damping: ZOOM.DEFAULT_DAMPING,
    stiffness: ZOOM.DEFAULT_STIFFNESS,
    triggerMode: 'every-click',
    followCursor: true,
    ...overrides,
  }
}

describe('SpringZoomEngine', () => {
  test('zoomTo() setzt targetFactor korrekt', () => {
    const updates: ZoomState[] = []
    const engine = new SpringZoomEngine(createConfig(), (state) => {
      updates.push({ ...state })
    })

    engine.zoomTo(0.5, 0.5, 3.0)
    const state = engine.getState()

    expect(state.targetFactor).toBe(3.0)
    expect(state.targetX).toBe(0.5)
    expect(state.targetY).toBe(0.5)
    expect(state.isZoomed).toBe(true)

    engine.destroy()
  })

  test('zoomTo() verwendet config.factor als Default', () => {
    const engine = new SpringZoomEngine(createConfig({ factor: 2.5 }), () => {})

    engine.zoomTo(0.3, 0.7)
    expect(engine.getState().targetFactor).toBe(2.5)

    engine.destroy()
  })

  test('zoomTo() klemmt Koordinaten auf 0-1', () => {
    const engine = new SpringZoomEngine(createConfig(), () => {})

    engine.zoomTo(-0.5, 1.5)
    const state = engine.getState()

    expect(state.targetX).toBe(0)
    expect(state.targetY).toBe(1)

    engine.destroy()
  })

  test('zoomOut() setzt targetFactor auf 1.0', () => {
    const engine = new SpringZoomEngine(createConfig(), () => {})

    engine.zoomTo(0.5, 0.5, 3.0)
    engine.zoomOut()

    const state = engine.getState()
    expect(state.targetFactor).toBe(1.0)
    expect(state.isZoomed).toBe(false)

    engine.destroy()
  })

  test('Spring konvergiert gegen target', () => {
    let lastState: ZoomState | null = null
    const engine = new SpringZoomEngine(createConfig(), (state) => {
      lastState = { ...state }
    })

    engine.zoomTo(0.8, 0.2, 2.0)

    // Genug Frames simulieren, dass die Spring konvergiert
    // Bei damping=0.75 und stiffness=200 braucht es viele Zyklen
    advanceFrames(600, 16)

    expect(lastState).not.toBeNull()
    expect(lastState!.currentFactor).toBeCloseTo(2.0, 1)
    expect(lastState!.currentX).toBeCloseTo(0.8, 1)
    expect(lastState!.currentY).toBeCloseTo(0.2, 1)

    engine.destroy()
  })

  test('Spring konvergiert bei zoomOut zurück auf 1.0', () => {
    let lastState: ZoomState | null = null
    const engine = new SpringZoomEngine(createConfig(), (state) => {
      lastState = { ...state }
    })

    engine.zoomTo(0.5, 0.5, 3.0)
    advanceFrames(300, 16)

    engine.zoomOut()
    advanceFrames(600, 16)

    expect(lastState).not.toBeNull()
    expect(lastState!.currentFactor).toBeCloseTo(1.0, 1)

    engine.destroy()
  })

  test('destroy() stoppt den Loop', () => {
    const engine = new SpringZoomEngine(createConfig(), () => {})

    engine.zoomTo(0.5, 0.5)
    expect(rafCallbacks.length).toBeGreaterThan(0)

    engine.destroy()
    expect(rafCallbacks.length).toBe(0)
  })

  test('Keine memory leaks – rafId cleared nach destroy', () => {
    let updateCount = 0
    const engine = new SpringZoomEngine(createConfig(), () => {
      updateCount++
    })

    engine.zoomTo(0.5, 0.5)
    advanceFrames(5)
    const countBeforeDestroy = updateCount

    engine.destroy()

    // Nach destroy sollten keine weiteren Updates kommen
    advanceFrames(10)
    expect(updateCount).toBe(countBeforeDestroy)
  })

  test('updateConfig() ändert die Konfig', () => {
    const engine = new SpringZoomEngine(createConfig({ factor: 2.0 }), () => {})

    engine.updateConfig({ factor: 3.5 })
    engine.zoomTo(0.5, 0.5)

    // Ohne expliziten factor-Parameter nutzt es config.factor
    expect(engine.getState().targetFactor).toBe(3.5)

    engine.destroy()
  })

  test('applyKeyframe() setzt alle Werte korrekt', () => {
    const engine = new SpringZoomEngine(createConfig(), () => {})

    engine.applyKeyframe({
      id: 'kf1',
      timeMs: 1000,
      x: 0.3,
      y: 0.7,
      factor: 2.5,
      durationMs: 350,
      easing: 'spring',
    })

    const state = engine.getState()
    expect(state.targetX).toBe(0.3)
    expect(state.targetY).toBe(0.7)
    expect(state.targetFactor).toBe(2.5)
    expect(state.isZoomed).toBe(true)

    engine.destroy()
  })
})
