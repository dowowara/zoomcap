// ============================================================
// ZoomCap – CursorRenderer Unit Tests
// ============================================================

import {
  interpolateCursorPosition,
  getActiveHighlights,
  type ClickHighlight,
} from '@shared/cursor/CursorRenderer'

describe('interpolateCursorPosition', () => {
  const events = [
    { x: 0.1, y: 0.2, timeMs: 0 },
    { x: 0.5, y: 0.5, timeMs: 1000 },
    { x: 0.9, y: 0.8, timeMs: 2000 },
  ]

  it('returns first event position before first timestamp', () => {
    const result = interpolateCursorPosition(events, -100)
    expect(result).not.toBeNull()
    expect(result!.x).toBe(0.1)
    expect(result!.y).toBe(0.2)
  })

  it('returns last event position after last timestamp', () => {
    const result = interpolateCursorPosition(events, 3000)
    expect(result).not.toBeNull()
    expect(result!.x).toBe(0.9)
    expect(result!.y).toBe(0.8)
  })

  it('interpolates between two events at midpoint', () => {
    const result = interpolateCursorPosition(events, 500)
    expect(result).not.toBeNull()
    // At t=0.5 with smoothstep: 0.5^2 * (3 - 2*0.5) = 0.5
    expect(result!.x).toBeCloseTo(0.3, 1)
    expect(result!.y).toBeCloseTo(0.35, 1)
  })

  it('returns exact position at event timestamp', () => {
    const result = interpolateCursorPosition(events, 1000)
    expect(result).not.toBeNull()
    expect(result!.x).toBeCloseTo(0.5, 1)
    expect(result!.y).toBeCloseTo(0.5, 1)
  })

  it('returns null for empty events array', () => {
    expect(interpolateCursorPosition([], 100)).toBeNull()
  })

  it('always has visible=true', () => {
    const result = interpolateCursorPosition(events, 500)
    expect(result!.visible).toBe(true)
  })
})

describe('getActiveHighlights', () => {
  const clicks: ClickHighlight[] = [
    { x: 0.3, y: 0.4, startTimeMs: 100, durationMs: 400 },
    { x: 0.7, y: 0.6, startTimeMs: 1000, durationMs: 400 },
  ]

  it('returns empty array when no highlights active', () => {
    expect(getActiveHighlights(clicks, 600)).toEqual([])
  })

  it('returns active highlight with correct progress', () => {
    const active = getActiveHighlights(clicks, 300)
    expect(active).toHaveLength(1)
    expect(active[0].x).toBe(0.3)
    expect(active[0].y).toBe(0.4)
    expect(active[0].progress).toBeCloseTo(0.5, 2)
  })

  it('returns highlight at start (progress=0)', () => {
    const active = getActiveHighlights(clicks, 100)
    expect(active).toHaveLength(1)
    expect(active[0].progress).toBe(0)
  })

  it('returns highlight at end (progress=1)', () => {
    const active = getActiveHighlights(clicks, 500)
    expect(active).toHaveLength(1)
    expect(active[0].progress).toBe(1)
  })

  it('returns multiple overlapping highlights', () => {
    const overlapping: ClickHighlight[] = [
      { x: 0.1, y: 0.1, startTimeMs: 0, durationMs: 500 },
      { x: 0.2, y: 0.2, startTimeMs: 200, durationMs: 500 },
    ]
    const active = getActiveHighlights(overlapping, 300)
    expect(active).toHaveLength(2)
  })

  it('handles empty clicks array', () => {
    expect(getActiveHighlights([], 100)).toEqual([])
  })
})
