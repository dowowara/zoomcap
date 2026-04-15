// ============================================================
// ZoomCap – Background Renderer
// Rendert Video auf Canvas mit Hintergrund-Effekten:
// Padding, Border-Radius, Schatten, Gradient/Blur/Solid
// Shared zwischen Editor-Preview und MP4-Export
// ============================================================

import type { BackgroundConfig, CropConfig } from '@shared/types'
import { getFrameHeight, renderWindowFrame } from './WindowFrameRenderer'

/** Standard-Gradient-Presets */
export const GRADIENT_PRESETS: Record<string, string> = {
  'indigo-purple': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'ocean': 'linear-gradient(135deg, #0c3483 0%, #a2b6df 100%)',
  'sunset': 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'forest': 'linear-gradient(135deg, #0ba360 0%, #3cba92 100%)',
  'midnight': 'linear-gradient(135deg, #0F0F13 0%, #1a1a2e 50%, #16213e 100%)',
  'warm': 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
}

/**
 * Rendert ein Video-Frame mit Hintergrund-Effekten auf ein Canvas.
 *
 * Layout:
 * ┌──────────────────────────────┐
 * │  Background (gradient/solid) │
 * │  ┌────────────────────────┐  │
 * │  │  Shadow (optional)     │  │
 * │  │  ┌──────────────────┐  │  │
 * │  │  │  Video (rounded)  │  │  │
 * │  │  └──────────────────┘  │  │
 * │  └────────────────────────┘  │
 * │           padding             │
 * └──────────────────────────────┘
 */
export function renderWithBackground(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  videoSource: CanvasImageSource,
  canvasWidth: number,
  canvasHeight: number,
  videoWidth: number,
  videoHeight: number,
  config: BackgroundConfig,
  crop?: CropConfig,
): { videoX: number; videoY: number; videoW: number; videoH: number } {
  const padding = config.padding ?? 0
  const borderRadius = config.borderRadius ?? 0
  const shadow = config.shadow ?? false
  const isWindowFrame = config.type === 'window-frame'

  // 1. Hintergrund zeichnen
  if (isWindowFrame) {
    // Window Frame: Hintergrund-Gradient hinter dem Fenster
    const bgConfig = config.gradient !== undefined
      ? { type: 'gradient' as const, gradient: config.gradient }
      : { type: 'solid' as const, color: config.color ?? '#1a1a2e' }
    renderBackground(ctx, canvasWidth, canvasHeight, bgConfig)
  } else {
    renderBackground(ctx, canvasWidth, canvasHeight, config)
  }

  // 2. Video-Bereich berechnen (mit Padding)
  const availableW = canvasWidth - padding * 2
  let availableH = canvasHeight - padding * 2

  // Window Frame: Platz für Titelbar abziehen
  let frameHeight = 0
  if (isWindowFrame && config.windowFrame !== undefined) {
    // Schätzung der Frame-Höhe (skaliert zur verfügbaren Breite)
    frameHeight = getFrameHeight(config.windowFrame.style, availableW)
    availableH -= frameHeight
  }

  if (availableW <= 0 || availableH <= 0) {
    return { videoX: 0, videoY: 0, videoW: canvasWidth, videoH: canvasHeight }
  }

  // Effektiver Video-Quell-Bereich (mit Crop)
  const srcX = crop !== undefined ? crop.x * videoWidth : 0
  const srcY = crop !== undefined ? crop.y * videoHeight : 0
  const srcW = crop !== undefined ? crop.w * videoWidth : videoWidth
  const srcH = crop !== undefined ? crop.h * videoHeight : videoHeight
  const effectiveAspect = srcW / srcH

  // Aspect-Ratio-Fit innerhalb des verfügbaren Bereichs
  const areaAspect = availableW / availableH

  let drawW: number
  let drawH: number
  if (effectiveAspect > areaAspect) {
    drawW = availableW
    drawH = availableW / effectiveAspect
  } else {
    drawH = availableH
    drawW = availableH * effectiveAspect
  }

  const drawX = padding + (availableW - drawW) / 2
  const drawY = padding + frameHeight + (availableH - drawH) / 2

  // 3. Schatten (optional)
  if (shadow) {
    const shadowX = isWindowFrame ? drawX : drawX
    const shadowY = isWindowFrame ? drawY - frameHeight : drawY
    const shadowH = isWindowFrame ? drawH + frameHeight : drawH
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
    ctx.shadowBlur = 32
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 10
    drawRoundedRect(ctx, shadowX, shadowY, drawW, shadowH, borderRadius)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.01)'
    ctx.fill()
    ctx.restore()
  }

  // 4. Window Frame Hintergrund (Fenster-Körper vor dem Video)
  if (isWindowFrame && config.windowFrame !== undefined) {
    const winBg = config.windowFrame.style === 'macos' ? '#ffffff' : '#1e1e1e'
    ctx.save()
    drawRoundedRect(ctx, drawX, drawY - frameHeight, drawW, drawH + frameHeight, borderRadius)
    ctx.fillStyle = winBg
    ctx.fill()
    ctx.restore()
  }

  // 5. Video mit abgerundeten Ecken zeichnen
  if (crop !== undefined) {
    // Source Crop: nur Ausschnitt des Videos zeichnen
    if (borderRadius > 0 && !isWindowFrame) {
      ctx.save()
      drawRoundedRect(ctx, drawX, drawY, drawW, drawH, borderRadius)
      ctx.clip()
      ctx.drawImage(videoSource as CanvasImageSource, srcX, srcY, srcW, srcH, drawX, drawY, drawW, drawH)
      ctx.restore()
    } else {
      ctx.drawImage(videoSource as CanvasImageSource, srcX, srcY, srcW, srcH, drawX, drawY, drawW, drawH)
    }
  } else if (borderRadius > 0 && !isWindowFrame) {
    ctx.save()
    drawRoundedRect(ctx, drawX, drawY, drawW, drawH, borderRadius)
    ctx.clip()
    ctx.drawImage(videoSource, drawX, drawY, drawW, drawH)
    ctx.restore()
  } else {
    ctx.drawImage(videoSource, drawX, drawY, drawW, drawH)
  }

  // 6. Window Frame Chrome (Titelbar) über dem Video rendern
  if (isWindowFrame && config.windowFrame !== undefined) {
    renderWindowFrame(
      ctx,
      config.windowFrame,
      drawX,
      drawY - frameHeight,
      drawW,
      frameHeight,
      borderRadius,
    )
  }

  return { videoX: drawX, videoY: drawY, videoW: drawW, videoH: drawH }
}

function renderBackground(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: BackgroundConfig,
): void {
  switch (config.type) {
    case 'solid': {
      ctx.fillStyle = config.color ?? '#1a1a2e'
      ctx.fillRect(0, 0, width, height)
      break
    }

    case 'gradient': {
      const gradientStr = config.gradient ?? GRADIENT_PRESETS['midnight']
      // CSS-Gradient parsen: linear-gradient(angle, color1, color2, ...)
      const colors = parseGradientColors(gradientStr)
      const angle = parseGradientAngle(gradientStr)

      // Gradient in Canvas umwandeln
      const rad = (angle * Math.PI) / 180
      const cos = Math.cos(rad)
      const sin = Math.sin(rad)
      const halfDiag = Math.sqrt(width * width + height * height) / 2
      const cx = width / 2
      const cy = height / 2

      const gradient = ctx.createLinearGradient(
        cx - cos * halfDiag, cy - sin * halfDiag,
        cx + cos * halfDiag, cy + sin * halfDiag,
      )

      for (let i = 0; i < colors.length; i++) {
        gradient.addColorStop(i / Math.max(1, colors.length - 1), colors[i])
      }

      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)
      break
    }

    case 'blur': {
      // Blur-Hintergrund: Video verschwommen als Hintergrund
      // (muss vom Caller extra gehandhabt werden – hier nur Fallback)
      ctx.fillStyle = '#1a1a2e'
      ctx.fillRect(0, 0, width, height)
      break
    }

    case 'none':
    default: {
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)
      break
    }
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.arcTo(x + w, y, x + w, y + radius, radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius)
  ctx.lineTo(x + radius, y + h)
  ctx.arcTo(x, y + h, x, y + h - radius, radius)
  ctx.lineTo(x, y + radius)
  ctx.arcTo(x, y, x + radius, y, radius)
  ctx.closePath()
}

/** Parst Farben aus einem CSS linear-gradient String */
function parseGradientColors(gradient: string): string[] {
  const match = gradient.match(/linear-gradient\([^,]+,(.+)\)/)
  if (match === null) return ['#1a1a2e', '#16213e']

  const colorsStr = match[1]
  const colors: string[] = []

  // Farben + optionale Prozent-Angaben extrahieren
  const parts = colorsStr.split(',').map(s => s.trim())
  for (const part of parts) {
    // "#hex 50%" oder "rgb(...) 100%" → nur die Farbe
    const colorMatch = part.match(/(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/)
    if (colorMatch !== null) {
      colors.push(colorMatch[1])
    }
  }

  return colors.length >= 2 ? colors : ['#1a1a2e', '#16213e']
}

/** Parst den Winkel aus einem CSS linear-gradient String */
function parseGradientAngle(gradient: string): number {
  const match = gradient.match(/linear-gradient\((\d+)deg/)
  return match !== null ? Number(match[1]) : 135
}
