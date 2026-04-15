// ============================================================
// ZoomCap – Window Frame Renderer
// Rendert Browser-/App-Fenster-Rahmen über dem Video-Frame.
// Reine Canvas-Geometrie, keine externen Assets.
// ============================================================

import type { WindowFrameConfig, WindowFrameStyle } from '@shared/types'

/** Referenz-Titelbar-Höhe bei 1280px Videobreite (in px) */
const FRAME_HEIGHT_REF: Record<WindowFrameStyle, number> = {
  'macos':      30,
  'macos-dark': 30,
  'browser':    54,   // 22px Tab + 32px Adressleiste
  'minimal':    24,
}

/**
 * Gibt die Höhe des Fenster-Frames in Canvas-Pixeln zurück,
 * skaliert zur aktuellen Video-Darstellungsbreite.
 */
export function getFrameHeight(style: WindowFrameStyle, videoDrawW: number): number {
  return Math.round(FRAME_HEIGHT_REF[style] * videoDrawW / 1280)
}

/**
 * Rendert den Fenster-Rahmen (Titelbar, Traffic Lights, URL-Bar) auf den Canvas.
 * Muss NACH dem Video aufgerufen werden.
 *
 * @param frameX    Linker Rand des Rahmens (= videoX)
 * @param frameY    Oberer Rand des Rahmens (= videoY - frameHeight)
 * @param frameW    Breite des Rahmens (= videoW)
 * @param frameH    Höhe des Rahmens in Canvas-Pixeln
 * @param borderRadius  Abrundung der oberen Ecken des Rahmens
 */
export function renderWindowFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  config: WindowFrameConfig,
  frameX: number,
  frameY: number,
  frameW: number,
  frameH: number,
  borderRadius: number,
): void {
  const scale = frameW / 1280

  switch (config.style) {
    case 'macos':
      renderMacOSFrame(ctx, config.url, frameX, frameY, frameW, frameH, borderRadius, scale, false)
      break
    case 'macos-dark':
      renderMacOSFrame(ctx, config.url, frameX, frameY, frameW, frameH, borderRadius, scale, true)
      break
    case 'browser':
      renderBrowserFrame(ctx, config.url, frameX, frameY, frameW, frameH, borderRadius, scale)
      break
    case 'minimal':
      renderMinimalFrame(ctx, config.url, frameX, frameY, frameW, frameH, borderRadius, scale)
      break
  }
}

// ── macOS ──────────────────────────────────────────────────

function renderMacOSFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  url: string | undefined,
  fx: number, fy: number, fw: number, fh: number,
  r: number, scale: number, isDark: boolean,
): void {
  ctx.save()

  // Titlebar-Hintergrund mit abgerundeten oberen Ecken
  ctx.beginPath()
  roundedTopRect(ctx, fx, fy, fw, fh, r)
  const tbGrad = ctx.createLinearGradient(fx, fy, fx, fy + fh)
  if (isDark) {
    tbGrad.addColorStop(0, '#3c3c3e')
    tbGrad.addColorStop(1, '#2c2c2e')
  } else {
    tbGrad.addColorStop(0, '#f2f2f2')
    tbGrad.addColorStop(1, '#e0e0e0')
  }
  ctx.fillStyle = tbGrad
  ctx.fill()

  // Untere Trennlinie
  ctx.beginPath()
  ctx.moveTo(fx, fy + fh)
  ctx.lineTo(fx + fw, fy + fh)
  ctx.strokeStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.18)'
  ctx.lineWidth = Math.max(1, Math.round(scale))
  ctx.stroke()

  ctx.restore()

  // Traffic Lights
  const tlY = fy + fh / 2
  const tlR = Math.max(4, Math.round(5.5 * scale))
  const tlSpacing = Math.max(14, Math.round(18 * scale))
  const tlX = fx + Math.max(14, Math.round(16 * scale))
  const tlColors = ['#FF5F57', '#FEBC2E', '#28C840']

  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(tlX + i * tlSpacing, tlY, tlR, 0, Math.PI * 2)
    ctx.fillStyle = tlColors[i]
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'
    ctx.lineWidth = 0.5
    ctx.stroke()
    ctx.restore()
  }

  // URL-Pill
  if (url !== undefined && url.length > 0) {
    const pillH = Math.max(14, Math.round(16 * scale))
    const pillW = Math.min(fw * 0.42, Math.max(120, Math.round(220 * scale)))
    const pillX = fx + (fw - pillW) / 2
    const pillY = fy + (fh - pillH) / 2
    const pillR = pillH / 2

    ctx.save()
    ctx.beginPath()
    roundedRect(ctx, pillX, pillY, pillW, pillH, pillR)
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)'
    ctx.fill()

    const fontSize = Math.max(9, Math.round(11 * scale))
    ctx.font = `${fontSize}px -apple-system, system-ui, sans-serif`
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.65)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(truncateUrl(url, pillW, fontSize), fx + fw / 2, fy + fh / 2)
    ctx.restore()
  }
}

// ── Chrome-style Browser ───────────────────────────────────

function renderBrowserFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  url: string | undefined,
  fx: number, fy: number, fw: number, fh: number,
  r: number, scale: number,
): void {
  const tabH = Math.round(22 * scale)
  const addrH = fh - tabH

  ctx.save()

  // Tab Bar (abgerundete obere Ecken)
  ctx.beginPath()
  roundedTopRect(ctx, fx, fy, fw, tabH, r)
  ctx.fillStyle = '#292929'
  ctx.fill()

  // Aktiver Tab-Pill
  const tabW = Math.min(fw * 0.22, Math.max(100, Math.round(160 * scale)))
  const tabX = fx + Math.round(8 * scale)
  const tabY = fy + Math.round(4 * scale)
  const tabPillH = tabH - Math.round(4 * scale)
  ctx.beginPath()
  roundedTopRect(ctx, tabX, tabY, tabW, tabPillH, Math.round(4 * scale))
  ctx.fillStyle = '#1e1e1e'
  ctx.fill()

  // Tab-Label
  const tabFontSize = Math.max(8, Math.round(10 * scale))
  ctx.font = `${tabFontSize}px -apple-system, system-ui, sans-serif`
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const label = url !== undefined && url.length > 0 ? truncateUrl(url, tabW - Math.round(20 * scale), tabFontSize) : 'New Tab'
  ctx.fillText(label, tabX + Math.round(8 * scale), tabY + tabPillH / 2)

  // Address Bar
  ctx.beginPath()
  ctx.rect(fx, fy + tabH, fw, addrH)
  ctx.fillStyle = '#1e1e1e'
  ctx.fill()

  // Adressleiste-Trennlinie unten
  ctx.beginPath()
  ctx.moveTo(fx, fy + fh)
  ctx.lineTo(fx + fw, fy + fh)
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.restore()

  // URL-Feld in der Adressleiste
  if (url !== undefined && url.length > 0) {
    const fieldH = Math.max(14, Math.round(18 * scale))
    const fieldW = Math.min(fw * 0.5, Math.max(200, Math.round(300 * scale)))
    const fieldX = fx + (fw - fieldW) / 2
    const fieldY = fy + tabH + (addrH - fieldH) / 2

    ctx.save()
    ctx.beginPath()
    roundedRect(ctx, fieldX, fieldY, fieldW, fieldH, Math.round(3 * scale))
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fill()

    const fontSize = Math.max(9, Math.round(10.5 * scale))
    ctx.font = `${fontSize}px -apple-system, system-ui, sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(truncateUrl(url, fieldW - Math.round(12 * scale), fontSize), fx + fw / 2, fy + tabH + addrH / 2)
    ctx.restore()
  }

  // Nav-Pfeil-Buttons (links)
  const navY = fy + tabH + addrH / 2
  const navX = fx + Math.round(14 * scale)
  const navR = Math.max(4, Math.round(5 * scale))

  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = Math.max(1.5, Math.round(1.5 * scale))
  ctx.lineCap = 'round'

  // Back arrow
  ctx.beginPath()
  ctx.moveTo(navX + navR * 0.6, navY - navR * 0.6)
  ctx.lineTo(navX, navY)
  ctx.lineTo(navX + navR * 0.6, navY + navR * 0.6)
  ctx.stroke()

  // Forward arrow
  const fwdX = navX + Math.round(18 * scale)
  ctx.beginPath()
  ctx.moveTo(fwdX - navR * 0.6, navY - navR * 0.6)
  ctx.lineTo(fwdX, navY)
  ctx.lineTo(fwdX - navR * 0.6, navY + navR * 0.6)
  ctx.stroke()
  ctx.restore()
}

// ── Minimal ────────────────────────────────────────────────

function renderMinimalFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  url: string | undefined,
  fx: number, fy: number, fw: number, fh: number,
  r: number, scale: number,
): void {
  ctx.save()

  ctx.beginPath()
  roundedTopRect(ctx, fx, fy, fw, fh, r)
  ctx.fillStyle = '#18181b'
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(fx, fy + fh)
  ctx.lineTo(fx + fw, fy + fh)
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.restore()

  if (url !== undefined && url.length > 0) {
    const fontSize = Math.max(9, Math.round(11 * scale))
    ctx.save()
    ctx.font = `${fontSize}px -apple-system, system-ui, sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(truncateUrl(url, fw * 0.6, fontSize), fx + fw / 2, fy + fh / 2)
    ctx.restore()
  }
}

// ── Helpers ────────────────────────────────────────────────

/** Zeichnet einen Pfad: nur obere Ecken abgerundet, untere Ecken spitz */
function roundedTopRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.arcTo(x + w, y, x + w, y + rad, rad)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.lineTo(x, y + rad)
  ctx.arcTo(x, y, x + rad, y, rad)
  ctx.closePath()
}

/** Zeichnet einen vollständig abgerundeten Rechteck-Pfad */
function roundedRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.arcTo(x + w, y, x + w, y + rad, rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad)
  ctx.lineTo(x + rad, y + h)
  ctx.arcTo(x, y + h, x, y + h - rad, rad)
  ctx.lineTo(x, y + rad)
  ctx.arcTo(x, y, x + rad, y, rad)
  ctx.closePath()
}

/** Kürzt URL auf Basis der verfügbaren Pixelbreite */
function truncateUrl(url: string, availableW: number, fontSize: number): string {
  const charsAvailable = Math.floor(availableW / (fontSize * 0.58))
  if (url.length <= charsAvailable) return url
  return url.slice(0, Math.max(6, charsAvailable - 3)) + '…'
}
