// ============================================================
// ZoomCap – Crop Overlay
// Interaktives Crop-Rechteck über dem Preview-Canvas.
// Zeigt 8 Resize-Handles + Move-Cursor im Innenbereich.
// Gibt normalisierte CropConfig (0-1) via Callback zurück.
// ============================================================

import type { CropConfig } from '@shared/types'

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'move'

interface VideoRect {
  videoX: number
  videoY: number
  videoW: number
  videoH: number
}

export class CropOverlay {
  private container: HTMLElement
  private overlay: HTMLElement
  private cropBox: HTMLElement
  private onCropChange: (crop: CropConfig) => void

  // Crop state in pixel, relativ zum Video-Rect
  private videoRect: VideoRect = { videoX: 0, videoY: 0, videoW: 1, videoH: 1 }
  // Crop in normalized 0-1 coordinates
  private crop: CropConfig = { x: 0, y: 0, w: 1, h: 1 }

  // Drag state
  private dragging: HandleDir | null = null
  private dragStartX = 0
  private dragStartY = 0
  private dragStartCrop: CropConfig = { x: 0, y: 0, w: 1, h: 1 }

  private readonly MIN_SIZE = 0.05

  constructor(container: HTMLElement, onCropChange: (crop: CropConfig) => void) {
    this.container = container
    this.onCropChange = onCropChange

    // Dark overlay that covers the container
    this.overlay = document.createElement('div')
    this.overlay.className = 'crop-overlay'

    // The bright crop rectangle
    this.cropBox = document.createElement('div')
    this.cropBox.className = 'crop-box'

    // 8 resize handles
    const dirs: HandleDir[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
    for (const dir of dirs) {
      const handle = document.createElement('div')
      handle.className = `crop-handle crop-handle-${dir}`
      handle.dataset['dir'] = dir
      handle.addEventListener('mousedown', this.onHandleMouseDown)
      this.cropBox.appendChild(handle)
    }

    // Clicking inside crop box (not on handles) = move
    this.cropBox.addEventListener('mousedown', this.onBoxMouseDown)

    this.overlay.appendChild(this.cropBox)
    this.container.appendChild(this.overlay)

    document.addEventListener('mousemove', this.onMouseMove)
    document.addEventListener('mouseup', this.onMouseUp)
  }

  show(videoRect: VideoRect): void {
    this.videoRect = videoRect
    // Default crop: full video
    this.crop = { x: 0, y: 0, w: 1, h: 1 }
    this.updateBoxPosition()
    this.overlay.style.display = 'block'
  }

  updateVideoRect(videoRect: VideoRect): void {
    this.videoRect = videoRect
    this.updateBoxPosition()
  }

  private updateBoxPosition(): void {
    const { videoX, videoY, videoW, videoH } = this.videoRect
    const { x, y, w, h } = this.crop

    const left = videoX + x * videoW
    const top = videoY + y * videoH
    const width = w * videoW
    const height = h * videoH

    const containerRect = this.container.getBoundingClientRect()

    // Position box relative to container
    this.cropBox.style.left = `${left}px`
    this.cropBox.style.top = `${top}px`
    this.cropBox.style.width = `${width}px`
    this.cropBox.style.height = `${height}px`

    // Dark vignette via box-shadow
    const outerW = containerRect.width
    const outerH = containerRect.height
    const spreadH = Math.max(outerW, outerH) + 100
    this.cropBox.style.boxShadow = `0 0 0 ${spreadH}px rgba(0, 0, 0, 0.6)`
  }

  private onHandleMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const dir = (e.currentTarget as HTMLElement).dataset['dir'] as HandleDir
    this.startDrag(dir, e.clientX, e.clientY)
  }

  private onBoxMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    // Only if target is the box itself, not a handle
    if ((e.target as HTMLElement).classList.contains('crop-handle')) return
    e.preventDefault()
    e.stopPropagation()
    this.startDrag('move', e.clientX, e.clientY)
  }

  private startDrag(dir: HandleDir, clientX: number, clientY: number): void {
    this.dragging = dir
    this.dragStartX = clientX
    this.dragStartY = clientY
    this.dragStartCrop = { ...this.crop }
  }

  private onMouseMove = (e: MouseEvent): void => {
    if (this.dragging === null) return

    const { videoW, videoH } = this.videoRect
    const dx = (e.clientX - this.dragStartX) / videoW
    const dy = (e.clientY - this.dragStartY) / videoH
    const { x, y, w, h } = this.dragStartCrop
    const min = this.MIN_SIZE

    let nx = x, ny = y, nw = w, nh = h

    switch (this.dragging) {
      case 'move':
        nx = Math.max(0, Math.min(1 - w, x + dx))
        ny = Math.max(0, Math.min(1 - h, y + dy))
        break
      case 'nw':
        nx = Math.max(0, Math.min(x + w - min, x + dx))
        ny = Math.max(0, Math.min(y + h - min, y + dy))
        nw = w - (nx - x)
        nh = h - (ny - y)
        break
      case 'n':
        ny = Math.max(0, Math.min(y + h - min, y + dy))
        nh = h - (ny - y)
        break
      case 'ne':
        ny = Math.max(0, Math.min(y + h - min, y + dy))
        nh = h - (ny - y)
        nw = Math.max(min, Math.min(1 - x, w + dx))
        break
      case 'e':
        nw = Math.max(min, Math.min(1 - x, w + dx))
        break
      case 'se':
        nw = Math.max(min, Math.min(1 - x, w + dx))
        nh = Math.max(min, Math.min(1 - y, h + dy))
        break
      case 's':
        nh = Math.max(min, Math.min(1 - y, h + dy))
        break
      case 'sw':
        nx = Math.max(0, Math.min(x + w - min, x + dx))
        nw = w - (nx - x)
        nh = Math.max(min, Math.min(1 - y, h + dy))
        break
      case 'w':
        nx = Math.max(0, Math.min(x + w - min, x + dx))
        nw = w - (nx - x)
        break
    }

    this.crop = { x: nx, y: ny, w: nw, h: nh }
    this.updateBoxPosition()
    this.onCropChange(this.crop)
  }

  private onMouseUp = (): void => {
    this.dragging = null
  }

  destroy(): void {
    document.removeEventListener('mousemove', this.onMouseMove)
    document.removeEventListener('mouseup', this.onMouseUp)
    this.overlay.remove()
  }
}
