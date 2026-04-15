// ============================================================
// ZoomCap – Editor Timeline
// Horizontale Timeline mit Zoom-Regionen, Playhead, Drag-Support
// + Trim In/Out Handles
// Reines DOM + CSS, kein Canvas
// ============================================================

import type { ZoomKeyframe } from '@shared/types'

export interface TimelineCallbacks {
  onSeek: (timeMs: number) => void
  onKeyframeSelect: (keyframeId: string | null) => void
  onKeyframeMove: (keyframeId: string, newTimeMs: number) => void
  onKeyframeDelete: (keyframeId: string) => void
  onKeyframeToggle: (keyframeId: string) => void
  onTrimChange: (startMs: number, endMs: number) => void
}

export class Timeline {
  private container: HTMLElement
  private track: HTMLElement
  private playhead: HTMLElement
  private trimInHandle: HTMLElement
  private trimOutHandle: HTMLElement
  private trimOverlayLeft: HTMLElement
  private trimOverlayRight: HTMLElement
  private callbacks: TimelineCallbacks
  private durationMs = 0
  private currentTimeMs = 0
  private keyframes: ZoomKeyframe[] = []
  private selectedKeyframeId: string | null = null
  private regionElements: Map<string, HTMLElement> = new Map()

  // Drag state
  private isDraggingPlayhead = false
  private isDraggingKeyframe = false
  private isDraggingTrimIn = false
  private isDraggingTrimOut = false
  private dragKeyframeId: string | null = null
  private dragStartX = 0
  private dragMoved = false

  // Trim state
  private trimStartMs = 0
  private trimEndMs = 0  // 0 = kein Trim (bis Ende)

  constructor(container: HTMLElement, callbacks: TimelineCallbacks) {
    this.container = container
    this.callbacks = callbacks

    this.track = document.createElement('div')
    this.track.className = 'timeline-track'
    this.container.appendChild(this.track)

    // Trim overlays (abgedunkelter Bereich außerhalb des Trim)
    this.trimOverlayLeft = document.createElement('div')
    this.trimOverlayLeft.className = 'timeline-trim-overlay timeline-trim-overlay-left'
    this.track.appendChild(this.trimOverlayLeft)

    this.trimOverlayRight = document.createElement('div')
    this.trimOverlayRight.className = 'timeline-trim-overlay timeline-trim-overlay-right'
    this.track.appendChild(this.trimOverlayRight)

    // Trim In Handle (linker Rand)
    this.trimInHandle = document.createElement('div')
    this.trimInHandle.className = 'timeline-trim-handle timeline-trim-handle-in'
    this.trimInHandle.title = 'Trim In – Drag to set start'
    this.track.appendChild(this.trimInHandle)

    // Trim Out Handle (rechter Rand)
    this.trimOutHandle = document.createElement('div')
    this.trimOutHandle.className = 'timeline-trim-handle timeline-trim-handle-out'
    this.trimOutHandle.title = 'Trim Out – Drag to set end'
    this.track.appendChild(this.trimOutHandle)

    this.playhead = document.createElement('div')
    this.playhead.className = 'timeline-playhead'
    this.track.appendChild(this.playhead)

    const timeLabels = document.createElement('div')
    timeLabels.className = 'timeline-labels'
    this.container.appendChild(timeLabels)

    this.track.addEventListener('mousedown', this.onTrackMouseDown)
    document.addEventListener('mousemove', this.onMouseMove)
    document.addEventListener('mouseup', this.onMouseUp)

    this.trimInHandle.addEventListener('mousedown', this.onTrimInMouseDown)
    this.trimOutHandle.addEventListener('mousedown', this.onTrimOutMouseDown)

    this.updateTrimOverlays()
  }

  setDuration(durationMs: number): void {
    this.durationMs = durationMs
    if (this.trimEndMs === 0) this.trimEndMs = durationMs
    this.renderMarkers()
    this.updateTrimOverlays()
  }

  setCurrentTime(timeMs: number): void {
    this.currentTimeMs = timeMs
    this.updatePlayheadPosition()
  }

  setKeyframes(keyframes: ZoomKeyframe[]): void {
    this.keyframes = [...keyframes].sort((a, b) => a.timeMs - b.timeMs)
    this.renderMarkers()
  }

  setSelectedKeyframe(keyframeId: string | null): void {
    this.selectedKeyframeId = keyframeId
    this.regionElements.forEach((el, id) => {
      el.classList.toggle('selected', id === keyframeId)
    })
  }

  setTrim(startMs: number, endMs: number): void {
    this.trimStartMs = startMs
    this.trimEndMs = endMs > 0 ? endMs : this.durationMs
    this.updateTrimOverlays()
  }

  getTrim(): { startMs: number; endMs: number } {
    return { startMs: this.trimStartMs, endMs: this.trimEndMs }
  }

  private timeMsToPercent(timeMs: number): number {
    if (this.durationMs <= 0) return 0
    return Math.max(0, Math.min(100, (timeMs / this.durationMs) * 100))
  }

  private percentToTimeMs(percent: number): number {
    if (this.durationMs <= 0 || !Number.isFinite(percent)) return 0
    return Math.max(0, Math.min(this.durationMs, (percent / 100) * this.durationMs))
  }

  private clientXToPercent(clientX: number): number {
    const rect = this.track.getBoundingClientRect()
    return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
  }

  private updatePlayheadPosition(): void {
    const percent = this.timeMsToPercent(this.currentTimeMs)
    this.playhead.style.left = `${percent}%`
  }

  private updateTrimOverlays(): void {
    const inPercent = this.timeMsToPercent(this.trimStartMs)
    const outPercent = this.durationMs > 0
      ? this.timeMsToPercent(this.trimEndMs > 0 ? this.trimEndMs : this.durationMs)
      : 100

    // Linker dunkler Bereich (vor Trim-In)
    this.trimOverlayLeft.style.left = '0%'
    this.trimOverlayLeft.style.width = `${inPercent}%`

    // Rechter dunkler Bereich (nach Trim-Out)
    this.trimOverlayRight.style.left = `${outPercent}%`
    this.trimOverlayRight.style.width = `${100 - outPercent}%`

    // Handles positionieren
    this.trimInHandle.style.left = `${inPercent}%`
    this.trimOutHandle.style.left = `${outPercent}%`
  }

  private renderMarkers(): void {
    this.regionElements.forEach((el) => el.remove())
    this.regionElements.clear()

    if (this.durationMs <= 0) return

    for (const kf of this.keyframes) {
      const startPercent = this.timeMsToPercent(kf.timeMs)
      const durationPercent = Math.max(0.3, (kf.durationMs / this.durationMs) * 100)
      const isDisabled = kf.enabled === false

      const region = document.createElement('div')
      region.className = 'timeline-zoom-region'
      if (kf.id === this.selectedKeyframeId) region.classList.add('selected')
      if (isDisabled) region.classList.add('disabled')
      region.style.left = `${startPercent}%`
      region.style.width = `${durationPercent}%`

      // Drag-Handle (linker Rand zum Verschieben)
      const handle = document.createElement('div')
      handle.className = 'tzr-handle'
      handle.addEventListener('mousedown', (e) => {
        e.stopPropagation()
        if (e.button !== 0) return
        this.isDraggingKeyframe = true
        this.dragKeyframeId = kf.id
        this.dragStartX = e.clientX
        this.dragMoved = false
      })
      region.appendChild(handle)

      // Label
      const label = document.createElement('span')
      label.className = 'tzr-label'
      label.textContent = isDisabled ? `${kf.factor.toFixed(1)}x ✕` : `${kf.factor.toFixed(1)}x`
      region.appendChild(label)

      // Klick auf Region = selektieren + zum Keyframe-Start springen
      region.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return
        e.stopPropagation()
        this.callbacks.onKeyframeSelect(kf.id)
        this.callbacks.onSeek(kf.timeMs)
        this.dragStartX = e.clientX
        this.dragMoved = false
      })

      // Doppelklick = Toggle enabled/disabled
      region.addEventListener('dblclick', (e) => {
        e.stopPropagation()
        this.callbacks.onKeyframeToggle(kf.id)
      })

      // Rechtsklick = Löschen
      region.addEventListener('contextmenu', (e) => {
        e.preventDefault()
        e.stopPropagation()
        this.callbacks.onKeyframeDelete(kf.id)
      })

      this.track.appendChild(region)
      this.regionElements.set(kf.id, region)
    }
  }

  private onTrackMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    // Nicht auf Regionen oder Trim-Handles reagieren
    const target = e.target as HTMLElement
    if (target.closest('.timeline-zoom-region') !== null) return
    if (target.closest('.timeline-trim-handle') !== null) return

    const percent = this.clientXToPercent(e.clientX)
    const timeMs = this.percentToTimeMs(percent)
    this.isDraggingPlayhead = true
    this.callbacks.onSeek(timeMs)
    this.callbacks.onKeyframeSelect(null)
  }

  private onTrimInMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    this.isDraggingTrimIn = true
  }

  private onTrimOutMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    this.isDraggingTrimOut = true
  }

  private onMouseMove = (e: MouseEvent): void => {
    if (this.isDraggingPlayhead) {
      const percent = this.clientXToPercent(e.clientX)
      const timeMs = this.percentToTimeMs(percent)
      this.callbacks.onSeek(timeMs)
    }

    if (this.isDraggingKeyframe && this.dragKeyframeId !== null) {
      if (Math.abs(e.clientX - this.dragStartX) > 3) {
        this.dragMoved = true
      }
      if (this.dragMoved) {
        const percent = this.clientXToPercent(e.clientX)
        const timeMs = this.percentToTimeMs(percent)
        this.callbacks.onKeyframeMove(this.dragKeyframeId, timeMs)
      }
    }

    if (this.isDraggingTrimIn) {
      const percent = this.clientXToPercent(e.clientX)
      const timeMs = this.percentToTimeMs(percent)
      const maxIn = this.trimEndMs > 0 ? this.trimEndMs - 100 : this.durationMs - 100
      this.trimStartMs = Math.max(0, Math.min(timeMs, maxIn))
      this.updateTrimOverlays()
      this.callbacks.onTrimChange(this.trimStartMs, this.trimEndMs)
    }

    if (this.isDraggingTrimOut) {
      const percent = this.clientXToPercent(e.clientX)
      const timeMs = this.percentToTimeMs(percent)
      this.trimEndMs = Math.min(this.durationMs, Math.max(timeMs, this.trimStartMs + 100))
      this.updateTrimOverlays()
      this.callbacks.onTrimChange(this.trimStartMs, this.trimEndMs)
    }
  }

  private onMouseUp = (): void => {
    this.isDraggingPlayhead = false
    this.isDraggingKeyframe = false
    this.isDraggingTrimIn = false
    this.isDraggingTrimOut = false
    this.dragKeyframeId = null
    this.dragMoved = false
  }

  destroy(): void {
    document.removeEventListener('mousemove', this.onMouseMove)
    document.removeEventListener('mouseup', this.onMouseUp)
    this.track.removeEventListener('mousedown', this.onTrackMouseDown)
    this.container.innerHTML = ''
    this.regionElements.clear()
  }
}
