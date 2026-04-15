// ============================================================
// ZoomCap – Webcam Bubble Renderer
// Zeichnet kreisförmige Webcam-Bubble auf Canvas
// Shared zwischen Editor-Preview und MP4-Export
// ============================================================

import type { WebcamConfig } from '@shared/types'
import { WEBCAM } from '@shared/constants'

/**
 * Berechnet die Position der Webcam-Bubble auf dem Canvas.
 */
export function getWebcamBubbleRect(
  canvasWidth: number,
  canvasHeight: number,
  config: WebcamConfig,
): { x: number; y: number; size: number } {
  const size = config.size
  const margin = WEBCAM.MARGIN

  let x: number
  let y: number

  switch (config.position) {
    case 'bottom-left':
      x = margin
      y = canvasHeight - margin - size
      break
    case 'bottom-right':
      x = canvasWidth - margin - size
      y = canvasHeight - margin - size
      break
    case 'top-left':
      x = margin
      y = margin
      break
    case 'top-right':
      x = canvasWidth - margin - size
      y = margin
      break
  }

  return { x, y, size }
}

/**
 * Rendert eine kreisförmige Webcam-Bubble auf das Canvas.
 * @param videoSource - HTMLVideoElement oder OffscreenCanvas mit Webcam-Feed
 */
export function renderWebcamBubble(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  videoSource: CanvasImageSource,
  canvasWidth: number,
  canvasHeight: number,
  config: WebcamConfig,
): void {
  if (!config.enabled) return

  const { x, y, size } = getWebcamBubbleRect(canvasWidth, canvasHeight, config)
  const centerX = x + size / 2
  const centerY = y + size / 2
  const radius = size / 2

  ctx.save()

  // Schatten
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 4

  // Border (weißer Ring)
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius + config.borderWidth, 0, Math.PI * 2)
  ctx.fillStyle = config.borderColor
  ctx.fill()

  // Schatten zurücksetzen
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0

  // Kreisförmige Maske für Video
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
  ctx.clip()

  // Video in den Kreis zeichnen (aspect-ratio cover)
  ctx.drawImage(videoSource, x, y, size, size)

  ctx.restore()
}

/**
 * Rendert einen Platzhalter-Bubble (wenn kein Webcam-Stream verfügbar).
 */
export function renderWebcamPlaceholder(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  config: WebcamConfig,
): void {
  if (!config.enabled) return

  const { x, y, size } = getWebcamBubbleRect(canvasWidth, canvasHeight, config)
  const centerX = x + size / 2
  const centerY = y + size / 2
  const radius = size / 2

  ctx.save()

  // Border
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius + config.borderWidth, 0, Math.PI * 2)
  ctx.fillStyle = config.borderColor
  ctx.fill()

  // Dunkler Kreis
  ctx.beginPath()
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
  ctx.fillStyle = '#1a1a2e'
  ctx.fill()

  // Kamera-Icon (einfacher Kreis + Linien)
  ctx.fillStyle = '#4B5563'
  ctx.font = `${Math.round(size * 0.3)}px system-ui`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('cam', centerX, centerY)

  ctx.restore()
}
