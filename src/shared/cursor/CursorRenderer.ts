// ============================================================
// ZoomCap – Cursor Renderer
// Screen Studio Style: Transparenter Ring + Click-Ripple
// Shared zwischen Editor-Preview und MP4-Export
// ============================================================

import type { CursorConfig } from '@shared/types'
import { CURSOR } from '@shared/constants'

/** Position + Event-Daten für einen Frame */
export interface CursorFrame {
  /** Normalisierte X-Position (0-1) */
  x: number
  /** Normalisierte Y-Position (0-1) */
  y: number
  /** Ob der Cursor sichtbar ist */
  visible: boolean
}

/** Click-Highlight Animation */
export interface ClickHighlight {
  /** Normalisierte X-Position (0-1) */
  x: number
  /** Normalisierte Y-Position (0-1) */
  y: number
  /** Startzeit in ms */
  startTimeMs: number
  /** Dauer in ms */
  durationMs: number
}

/**
 * Rendert den Cursor als transparenten Ring mit optionaler Click-Press-Animation.
 * @param clickProgress 0 = gerade geklickt, 1 = Animation fertig / kein Klick
 */
export function renderCursor(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  config?: Partial<CursorConfig>,
  clickProgress?: number,
): void {
  const size = config?.size ?? CURSOR.DEFAULT_SIZE
  const pixelX = x * width
  const pixelY = y * height

  // Click-Press-Animation: Ring kurz zusammenziehen (press), dann zurückfedern
  // t=0: normaler Ring | t=0.25: kleinster Ring (70%) | t=1: normaler Ring
  let ringRadius = size / 2
  if (clickProgress !== undefined && clickProgress < 1) {
    const pressScale = clickProgress < 0.25
      ? 1.0 - 0.3 * (clickProgress / 0.25)    // shrink: 1.0 → 0.7
      : 0.7 + 0.3 * ((clickProgress - 0.25) / 0.75)  // grow: 0.7 → 1.0
    ringRadius = (size / 2) * pressScale
  }

  // Schatten-Ring für Kontrast auf hellen Hintergründen
  ctx.beginPath()
  ctx.arc(pixelX, pixelY, ringRadius + 2.5, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)'
  ctx.lineWidth = 4
  ctx.stroke()

  // Hauptring – weißer transparenter Kreis
  ctx.beginPath()
  ctx.arc(pixelX, pixelY, ringRadius, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Kleiner Mittelpunkt als Positionsreferenz
  ctx.beginPath()
  ctx.arc(pixelX, pixelY, 2.5, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.fill()
}

/**
 * Rendert einen Click-Ripple-Ring (expanding + fading).
 * @param progress 0-1 (0=gerade geklickt, 1=animation vorbei)
 */
export function renderClickHighlight(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  progress: number,
  config?: Partial<CursorConfig>,
): void {
  if (progress < 0 || progress > 1) return

  const highlightColor = config?.highlightColor ?? CURSOR.DEFAULT_HIGHLIGHT_COLOR
  const pixelX = x * width
  const pixelY = y * height

  // Easing: schnell raus, langsam verblassen (ease-out cubic)
  const easedProgress = 1 - Math.pow(1 - progress, 3)

  // Ring expandiert von 16px auf 52px
  const minRadius = 16
  const maxRadius = 52
  const radius = minRadius + (maxRadius - minRadius) * easedProgress

  // Opacity faded aus
  const opacity = (1 - easedProgress) * 0.85

  // Ring-Breite wird schmaler
  const lineWidth = 2.5 * (1 - easedProgress * 0.6)

  ctx.beginPath()
  ctx.arc(pixelX, pixelY, radius, 0, Math.PI * 2)
  ctx.strokeStyle = applyOpacity(highlightColor, opacity)
  ctx.lineWidth = lineWidth
  ctx.stroke()

  // Innerer subtiler Fill-Puls (nur am Anfang)
  if (opacity > 0.4) {
    ctx.beginPath()
    ctx.arc(pixelX, pixelY, radius * 0.55, 0, Math.PI * 2)
    ctx.fillStyle = applyOpacity(highlightColor, opacity * 0.12)
    ctx.fill()
  }
}

/**
 * Gibt den Progress des aktuell aktivsten Clicks zurück (0-1).
 * Bevorzugt den zuletzt gestarteten Click.
 * Gibt undefined zurück wenn kein aktiver Click.
 */
export function getLatestClickProgress(
  clicks: ClickHighlight[],
  currentTimeMs: number,
): number | undefined {
  let bestProgress: number | undefined
  let latestStartTime = -Infinity

  for (const click of clicks) {
    const elapsed = currentTimeMs - click.startTimeMs
    if (elapsed >= 0 && elapsed <= click.durationMs) {
      if (click.startTimeMs > latestStartTime) {
        latestStartTime = click.startTimeMs
        bestProgress = elapsed / click.durationMs
      }
    }
  }

  return bestProgress
}

/**
 * Berechnet den Highlight-Progress für einen Zeitpunkt.
 * Gibt leeres Array zurück wenn kein aktives Highlight.
 */
export function getActiveHighlights(
  clicks: ClickHighlight[],
  currentTimeMs: number,
): Array<{ x: number; y: number; progress: number }> {
  const active: Array<{ x: number; y: number; progress: number }> = []

  for (const click of clicks) {
    const elapsed = currentTimeMs - click.startTimeMs
    if (elapsed >= 0 && elapsed <= click.durationMs) {
      active.push({
        x: click.x,
        y: click.y,
        progress: elapsed / click.durationMs,
      })
    }
  }

  return active
}

/**
 * Interpoliert Cursor-Position zwischen zwei Zeitpunkten.
 * Nutzt lineare Interpolation für direktes, lagfreies Movement.
 */
export function interpolateCursorPosition(
  events: Array<{ x: number; y: number; timeMs: number }>,
  currentTimeMs: number,
): CursorFrame | null {
  if (events.length === 0) return null

  // Vor dem ersten Event
  if (currentTimeMs <= events[0].timeMs) {
    return { x: events[0].x, y: events[0].y, visible: true }
  }

  // Nach dem letzten Event
  const lastEvent = events[events.length - 1]
  if (currentTimeMs >= lastEvent.timeMs) {
    return { x: lastEvent.x, y: lastEvent.y, visible: true }
  }

  // Zwischen zwei Events: linear interpolieren (kein smooth-step = kein künstliches Lag)
  for (let i = 0; i < events.length - 1; i++) {
    const a = events[i]
    const b = events[i + 1]
    if (currentTimeMs >= a.timeMs && currentTimeMs <= b.timeMs) {
      const timeDelta = b.timeMs - a.timeMs
      const t = timeDelta > 0 ? (currentTimeMs - a.timeMs) / timeDelta : 0
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        visible: true,
      }
    }
  }

  return null
}

/** Wendet Opacity auf eine rgba/rgb/hex CSS-Farbe an */
function applyOpacity(color: string, opacity: number): string {
  const clampedOpacity = Math.max(0, Math.min(1, opacity))

  // rgba/rgb
  const rgbMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (rgbMatch !== null) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${clampedOpacity})`
  }

  // Hex #RRGGBB oder #RGB
  if (color.startsWith('#')) {
    const hex = color.slice(1)
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16)
      const g = parseInt(hex.slice(2, 4), 16)
      const b = parseInt(hex.slice(4, 6), 16)
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${clampedOpacity})`
      }
    } else if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16)
      const g = parseInt(hex[1] + hex[1], 16)
      const b = parseInt(hex[2] + hex[2], 16)
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${clampedOpacity})`
      }
    }
  }

  // Fallback: Weiß
  return `rgba(255, 255, 255, ${clampedOpacity})`
}
