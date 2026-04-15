// ============================================================
// ZoomCap – Editor Preview Player
// Video-Playback mit Zoom-Preview über Canvas-Overlay
// ============================================================

import { SpringZoomEngine } from '@shared/zoom/SpringZoom'
import type { ZoomConfig, ZoomKeyframe, ZoomState, BackgroundConfig, CropConfig } from '@shared/types'
import { ZOOM, CURSOR } from '@shared/constants'
import {
  renderClickHighlight,
  getActiveHighlights,
  interpolateCursorPosition,
  type ClickHighlight,
} from '@shared/cursor/CursorRenderer'
import { renderWithBackground } from '@shared/rendering/BackgroundRenderer'

export interface PreviewPlayerCallbacks {
  onTimeUpdate: (timeMs: number) => void
  onDurationReady: (durationMs: number) => void
  onPlayStateChange: (playing: boolean) => void
}

export class PreviewPlayer {
  private container: HTMLElement
  private videoEl: HTMLVideoElement
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private zoomEngine: SpringZoomEngine
  private callbacks: PreviewPlayerCallbacks
  private rafId: number | null = null
  private keyframes: ZoomKeyframe[] = []
  private lastAppliedKeyframeId: string | null = null
  private objectUrl: string | null = null
  private mouseEvents: Array<{ x: number; y: number; timeMs: number }> = []
  private clickHighlights: ClickHighlight[] = []
  private backgroundConfig: BackgroundConfig = { type: 'none' }
  private cropConfig: CropConfig | null = null
  private trimStartMs = 0
  private trimEndMs = 0  // 0 = kein Trim
  private lastVideoRect = { videoX: 0, videoY: 0, videoW: 0, videoH: 0 }

  constructor(container: HTMLElement, callbacks: PreviewPlayerCallbacks) {
    this.container = container
    this.callbacks = callbacks

    // Video element
    this.videoEl = document.createElement('video')
    this.videoEl.className = 'preview-video'
    this.videoEl.playsInline = true
    this.videoEl.controls = false
    this.container.appendChild(this.videoEl)

    // Canvas overlay for zoom preview
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'preview-canvas'
    this.container.appendChild(this.canvas)

    const ctx = this.canvas.getContext('2d', { alpha: false })
    if (ctx === null) throw new Error('Canvas 2D context nicht verfügbar')
    this.ctx = ctx

    // Zoom engine for preview
    const defaultZoomConfig: ZoomConfig = {
      factor: ZOOM.DEFAULT_FACTOR,
      durationMs: ZOOM.DEFAULT_DURATION_MS,
      damping: ZOOM.DEFAULT_DAMPING,
      stiffness: ZOOM.DEFAULT_STIFFNESS,
      triggerMode: 'manual',
      followCursor: false,
    }
    this.zoomEngine = new SpringZoomEngine(defaultZoomConfig, this.onZoomUpdate)

    // Video events
    this.videoEl.addEventListener('loadedmetadata', () => {
      this.resizeCanvas()
      const dur = this.videoEl.duration
      if (!Number.isFinite(dur)) {
        // MediaRecorder WebM hat duration=Infinity
        // Dual-Strategy: durationchange UND seeked abwarten – whichever fires first
        // Chrome v99+: durationchange feuert zuverlässig nach 1e100-Seek
        // Ältere Chrome: nur seeked feuert, currentTime wird auf echte Duration geclampt
        let resolved = false
        const tryResolve = (source: 'durationchange' | 'seeked'): void => {
          if (resolved) return
          const d = this.videoEl.duration
          const best = (Number.isFinite(d) && d > 0)
            ? d
            : (source === 'seeked' ? this.videoEl.currentTime : 0)
          if (best > 0) {
            resolved = true
            this.videoEl.removeEventListener('durationchange', onDurationChange)
            this.videoEl.removeEventListener('seeked', onSeekEnd)
            this.videoEl.currentTime = 0
            this.callbacks.onDurationReady(best * 1000)
          }
        }
        const onDurationChange = (): void => tryResolve('durationchange')
        const onSeekEnd = (): void => tryResolve('seeked')
        this.videoEl.addEventListener('durationchange', onDurationChange)
        this.videoEl.addEventListener('seeked', onSeekEnd)
        // Seek zu 1e100 triggert Chrome die echte Duration zu berechnen
        this.videoEl.currentTime = 1e100
      } else {
        this.callbacks.onDurationReady(dur * 1000)
      }
    })

    // Ersten Frame rendern sobald Video-Daten bereit sind
    this.videoEl.addEventListener('loadeddata', () => {
      this.resizeCanvas()
      this.renderFrame()
    })

    // timeupdate wird NUR für Edge-Cases genutzt (Seek ohne aktiven Render-Loop)
    // Smooth-Updates kommen vom rAF-Loop in startRenderLoop

    this.videoEl.addEventListener('play', () => {
      this.callbacks.onPlayStateChange(true)
      this.startRenderLoop()
    })

    this.videoEl.addEventListener('pause', () => {
      this.callbacks.onPlayStateChange(false)
      this.stopRenderLoop()
      this.renderFrame()
    })

    this.videoEl.addEventListener('ended', () => {
      this.callbacks.onPlayStateChange(false)
      this.stopRenderLoop()
    })
  }

  async loadVideo(blob: Blob): Promise<void> {
    this.objectUrl = URL.createObjectURL(blob)
    this.videoEl.src = this.objectUrl

    // Warten bis Video geladen und erster Frame bereit
    await new Promise<void>((resolve, reject) => {
      const onCanPlay = (): void => {
        this.videoEl.removeEventListener('canplay', onCanPlay)
        this.videoEl.removeEventListener('error', onError)
        resolve()
      }
      const onError = (): void => {
        this.videoEl.removeEventListener('canplay', onCanPlay)
        this.videoEl.removeEventListener('error', onError)
        reject(new Error('Video failed to load'))
      }
      this.videoEl.addEventListener('canplay', onCanPlay)
      this.videoEl.addEventListener('error', onError)
      this.videoEl.load()
    })
  }

  setKeyframes(keyframes: ZoomKeyframe[]): void {
    this.keyframes = [...keyframes].sort((a, b) => a.timeMs - b.timeMs)
    this.lastAppliedKeyframeId = null
  }

  /** Sets recorded mouse events for cursor visualization */
  setMouseEvents(events: Array<{ x: number; y: number; timeMs: number; type: string }>): void {
    this.mouseEvents = events
    // Extract clicks for highlight animation
    // Nur Doppelklicks als sichtbarer Highlight – kein Cursor-Ring bei normalen Klicks
    this.clickHighlights = events
      .filter((e) => e.type === 'dblclick')
      .map((e) => ({
        x: e.x,
        y: e.y,
        startTimeMs: e.timeMs,
        durationMs: CURSOR.DEFAULT_HIGHLIGHT_DURATION_MS,
      }))
  }

  setBackgroundConfig(config: BackgroundConfig): void {
    this.backgroundConfig = config
    this.renderFrame()
  }

  setCrop(crop: CropConfig | null): void {
    this.cropConfig = crop
    this.renderFrame()
  }

  getCrop(): CropConfig | null {
    return this.cropConfig
  }

  setTrim(startMs: number, endMs: number): void {
    this.trimStartMs = startMs
    this.trimEndMs = endMs
  }

  /** Gibt die letzte bekannte Video-Render-Position zurück (für CropOverlay) */
  getVideoRect(): { videoX: number; videoY: number; videoW: number; videoH: number } {
    return this.lastVideoRect
  }

  play(): void {
    this.videoEl.play().catch(() => {})
  }

  pause(): void {
    this.videoEl.pause()
  }

  togglePlayPause(): void {
    if (this.videoEl.paused) {
      this.play()
    } else {
      this.pause()
    }
  }

  seekTo(timeMs: number): void {
    if (!Number.isFinite(timeMs) || timeMs < 0) return
    const duration = this.videoEl.duration
    if (Number.isNaN(duration)) return
    // Trim-Grenzen einhalten
    let clampedMs = timeMs
    if (this.trimStartMs > 0 && clampedMs < this.trimStartMs) clampedMs = this.trimStartMs
    if (this.trimEndMs > 0 && clampedMs > this.trimEndMs) clampedMs = this.trimEndMs
    // Bei duration=Infinity (WebM) direkt setzen, sonst begrenzen
    this.videoEl.currentTime = Number.isFinite(duration)
      ? Math.min(clampedMs / 1000, duration)
      : clampedMs / 1000
    this.applyKeyframeAtTime(clampedMs)
    this.renderFrame()
  }

  /** Canvas-Größe anpassen und aktuellen Frame neu rendern (z.B. nach Layout-Änderung) */
  refreshDisplay(): void {
    this.resizeCanvas()
    if (this.videoEl.readyState >= 2) {
      this.renderFrame()
    }
  }

  getCurrentTimeMs(): number {
    return this.videoEl.currentTime * 1000
  }

  getDurationMs(): number {
    const d = this.videoEl.duration
    return Number.isFinite(d) ? d * 1000 : 0
  }

  isPlaying(): boolean {
    return !this.videoEl.paused
  }

  private resizeCanvas(): void {
    const rect = this.container.getBoundingClientRect()
    this.canvas.width = rect.width
    this.canvas.height = rect.height
  }

  private applyKeyframeAtTime(timeMs: number): void {
    let activeKeyframe: ZoomKeyframe | null = null

    for (const kf of this.keyframes) {
      if (kf.enabled === false) continue  // deaktivierte Keyframes überspringen
      if (timeMs >= kf.timeMs && timeMs <= kf.timeMs + kf.durationMs) {
        activeKeyframe = kf
        break
      }
    }

    if (activeKeyframe !== null) {
      if (this.lastAppliedKeyframeId !== activeKeyframe.id) {
        // Neuer Keyframe: auf Klick-Position einzoomen
        this.zoomEngine.applyKeyframe(activeKeyframe)
        this.lastAppliedKeyframeId = activeKeyframe.id
      } else if (this.mouseEvents.length > 0) {
        // Gleicher Keyframe aktiv: Zoom-Zentrum dem Cursor folgen lassen (Screen Studio Style)
        const cursorPos = interpolateCursorPosition(this.mouseEvents, timeMs)
        if (cursorPos !== null && cursorPos.visible) {
          this.zoomEngine.zoomTo(cursorPos.x, cursorPos.y, activeKeyframe.factor)
        }
      }
    } else {
      if (this.lastAppliedKeyframeId !== null) {
        this.zoomEngine.zoomOut()
        this.lastAppliedKeyframeId = null
      }
    }
  }

  private onZoomUpdate = (_state: ZoomState): void => {
    // State is read in render loop
  }

  private startRenderLoop(): void {
    if (this.rafId !== null) return
    const render = (): void => {
      const currentTimeMs = this.videoEl.currentTime * 1000

      // Trim Out: bei Trim-Ende automatisch stoppen
      if (this.trimEndMs > 0 && currentTimeMs >= this.trimEndMs) {
        this.videoEl.pause()
        return
      }

      this.applyKeyframeAtTime(currentTimeMs)
      this.callbacks.onTimeUpdate(currentTimeMs)  // 60fps → smooth Playhead
      this.renderFrame()
      this.rafId = requestAnimationFrame(render)
    }
    this.rafId = requestAnimationFrame(render)
  }

  private stopRenderLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  private renderFrame(): void {
    const { ctx, canvas, videoEl } = this
    const { width, height } = canvas

    if (width === 0 || height === 0) {
      this.resizeCanvas()
      return
    }

    if (videoEl.readyState < 2) return

    const zoomState = this.zoomEngine.getState()

    ctx.clearRect(0, 0, width, height)

    // Video mit Hintergrund-Effekten rendern (Padding, Gradient, Border-Radius)
    const { videoX: drawX, videoY: drawY, videoW: drawW, videoH: drawH } =
      renderWithBackground(ctx, videoEl, width, height, videoEl.videoWidth, videoEl.videoHeight, this.backgroundConfig, this.cropConfig ?? undefined)
    this.lastVideoRect = { videoX: drawX, videoY: drawY, videoW: drawW, videoH: drawH }

    const scale = zoomState.currentFactor
    if (scale > 1.001) {
      // Zoom: Canvas leeren und neu mit Zoom-Transform rendern
      ctx.clearRect(0, 0, width, height)
      const cx = drawX + zoomState.currentX * drawW
      const cy = drawY + zoomState.currentY * drawH
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(scale, scale)
      ctx.translate(-cx, -cy)
      renderWithBackground(ctx, videoEl, width, height, videoEl.videoWidth, videoEl.videoHeight, this.backgroundConfig, this.cropConfig ?? undefined)
      ctx.restore()
      // Doppelklick-Highlights NACH restore rendern
      this.renderCursorOverlay(ctx, drawX, drawY, drawW, drawH, width, height)
    } else {
      this.renderCursorOverlay(ctx, drawX, drawY, drawW, drawH, width, height)
    }
  }

  private renderCursorOverlay(
    ctx: CanvasRenderingContext2D,
    drawX: number, drawY: number, drawW: number, drawH: number,
    canvasW: number, canvasH: number,
  ): void {
    if (this.clickHighlights.length === 0) return

    const currentTimeMs = this.videoEl.currentTime * 1000

    // Nur Doppelklick-Highlights – kein permanenter Cursor-Ring
    const highlights = getActiveHighlights(this.clickHighlights, currentTimeMs)
    for (const hl of highlights) {
      const hlX = drawX + hl.x * drawW
      const hlY = drawY + hl.y * drawH
      renderClickHighlight(ctx, hlX / canvasW, hlY / canvasH, canvasW, canvasH, hl.progress)
    }
  }

  destroy(): void {
    this.stopRenderLoop()
    this.zoomEngine.destroy()
    if (this.objectUrl !== null) {
      URL.revokeObjectURL(this.objectUrl)
      this.objectUrl = null
    }
    this.videoEl.src = ''
    this.container.innerHTML = ''
  }
}
