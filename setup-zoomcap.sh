#!/bin/bash

# ============================================================
#  ZoomCap – Screen Recorder Chrome Extension
#  Setup Script: Erstellt komplette Projektstruktur + Claude Code Config
#  Ausführen: chmod +x setup.sh && ./setup.sh
# ============================================================

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()  { echo -e "${BLUE}[setup]${NC} $*"; }
ok()   { echo -e "${GREEN}  ✓${NC} $*"; }

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}   ZoomCap × Claude Code Setup                        ${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# ══════════════════════════════════════════════════════════
# VERZEICHNISSTRUKTUR
# ══════════════════════════════════════════════════════════
log "Projektstruktur anlegen..."

mkdir -p src/background
mkdir -p src/offscreen
mkdir -p src/content
mkdir -p src/popup
mkdir -p src/editor
mkdir -p src/shared/types
mkdir -p src/shared/utils
mkdir -p src/shared/constants
mkdir -p src/shared/zoom
mkdir -p src/shared/cursor
mkdir -p src/shared/export
mkdir -p public/icons
mkdir -p tests/unit
mkdir -p tests/e2e
mkdir -p .claude/skills/new-feature
mkdir -p .claude/skills/new-component
mkdir -p .claude/skills/debug-extension
mkdir -p .claude/skills/zoom-engine
mkdir -p .claude/skills/canvas-effect
mkdir -p .claude/skills/export-pipeline
mkdir -p .claude/skills/performance
mkdir -p .claude/hooks
mkdir -p .claude/commands
mkdir -p docs/architecture

ok "Verzeichnisstruktur erstellt"

# ══════════════════════════════════════════════════════════
# PACKAGE.JSON
# ══════════════════════════════════════════════════════════
log "package.json schreiben..."

cat > package.json << 'EOF'
{
  "name": "zoomcap",
  "version": "0.1.0",
  "description": "Professional screen recorder with cinematic zoom effects",
  "scripts": {
    "dev": "webpack --watch --mode development",
    "build": "webpack --mode production",
    "build:dev": "webpack --mode development",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src --ext .ts,.tsx --max-warnings 0",
    "lint:fix": "eslint src --ext .ts,.tsx --fix",
    "format": "prettier --write src",
    "zip": "zip -r zoomcap.zip dist/ manifest.json"
  },
  "devDependencies": {
    "@types/chrome": "^0.0.260",
    "@types/jest": "^29.0.0",
    "@typescript-eslint/eslint-plugin": "^7.0.0",
    "@typescript-eslint/parser": "^7.0.0",
    "copy-webpack-plugin": "^12.0.0",
    "css-loader": "^7.0.0",
    "eslint": "^8.0.0",
    "html-webpack-plugin": "^5.0.0",
    "jest": "^29.0.0",
    "mini-css-extract-plugin": "^2.0.0",
    "prettier": "^3.0.0",
    "style-loader": "^4.0.0",
    "ts-jest": "^29.0.0",
    "ts-loader": "^9.0.0",
    "typescript": "^5.3.0",
    "webpack": "^5.0.0",
    "webpack-cli": "^5.0.0"
  },
  "dependencies": {
    "@ffmpeg/ffmpeg": "^0.12.0",
    "@ffmpeg/util": "^0.12.0"
  }
}
EOF

ok "package.json erstellt"

# ══════════════════════════════════════════════════════════
# MANIFEST.JSON
# ══════════════════════════════════════════════════════════
log "manifest.json schreiben..."

cat > manifest.json << 'EOF'
{
  "manifest_version": 3,
  "name": "ZoomCap",
  "version": "0.1.0",
  "description": "Professional screen recorder with cinematic zoom effects",
  "permissions": [
    "activeTab",
    "tabs",
    "storage",
    "offscreen",
    "scripting",
    "tabCapture",
    "desktopCapture"
  ],
  "host_permissions": ["<all_urls>"],
  "background": {
    "service_worker": "dist/background.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["dist/content.js"],
      "run_at": "document_start"
    }
  ],
  "action": {
    "default_popup": "dist/popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  },
  "web_accessible_resources": [
    {
      "resources": ["dist/offscreen.html", "dist/editor.html"],
      "matches": ["<all_urls>"]
    }
  ]
}
EOF

ok "manifest.json erstellt"

# ══════════════════════════════════════════════════════════
# TSCONFIG
# ══════════════════════════════════════════════════════════

cat > tsconfig.json << 'EOF'
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ES2020",
    "moduleResolution": "bundler",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "baseUrl": ".",
    "paths": {
      "@shared/*": ["src/shared/*"],
      "@background/*": ["src/background/*"],
      "@content/*": ["src/content/*"],
      "@offscreen/*": ["src/offscreen/*"],
      "@popup/*": ["src/popup/*"],
      "@editor/*": ["src/editor/*"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
EOF

ok "tsconfig.json erstellt"

# ══════════════════════════════════════════════════════════
# SHARED TYPES – Das Fundament
# ══════════════════════════════════════════════════════════
log "Shared Types schreiben..."

cat > src/shared/types/index.ts << 'EOF'
// ============================================================
// ZoomCap – Core Types
// Alle Typen zentral hier – niemals inline definieren
// ============================================================

// --- Recording State ---
export type RecordingState =
  | 'idle'
  | 'countdown'
  | 'recording'
  | 'paused'
  | 'processing'
  | 'done'
  | 'error'

// --- Zoom Config ---
export interface ZoomConfig {
  /** Zoom-Faktor 1.0 (kein Zoom) bis 4.0 (4x Zoom) */
  factor: number
  /** Animationsdauer in Millisekunden */
  durationMs: number
  /** Spring-Damping 0-1 */
  damping: number
  /** Spring-Stiffness */
  stiffness: number
  /** Ob Zoom bei jedem Klick oder erst ab 2 Klicks in 3s */
  triggerMode: 'every-click' | 'double-click' | 'manual'
  /** Zoom folgt Cursor oder bleibt fixiert */
  followCursor: boolean
}

// --- Cursor Config ---
export interface CursorConfig {
  /** Cursor anzeigen */
  visible: boolean
  /** Cursor-Größe in px */
  size: number
  /** Cursor-Farbe */
  color: string
  /** Click-Highlight anzeigen */
  showClickHighlight: boolean
  /** Highlight-Farbe */
  highlightColor: string
  /** Highlight-Animationsdauer ms */
  highlightDurationMs: number
  /** Cursor-Bewegung glätten */
  smoothing: boolean
}

// --- Recording Config ---
export interface RecordingConfig {
  /** Auflösung */
  width: number
  height: number
  /** FPS */
  fps: 30 | 60
  /** Bitrate in bits/s */
  videoBitrate: number
  /** Audio aufnehmen */
  captureAudio: boolean
  /** Mikrofon aufnehmen */
  captureMicrophone: boolean
  /** Hintergrund-Style */
  background: BackgroundConfig
  zoom: ZoomConfig
  cursor: CursorConfig
}

// --- Background ---
export type BackgroundType = 'none' | 'solid' | 'gradient' | 'blur' | 'image'

export interface BackgroundConfig {
  type: BackgroundType
  color?: string
  gradient?: string
  blurAmount?: number
  padding?: number
  borderRadius?: number
  shadow?: boolean
}

// --- Mouse Event (content script → offscreen) ---
export interface MouseEventData {
  x: number
  y: number
  type: 'move' | 'click' | 'rightclick' | 'scroll'
  timestamp: number
  /** Viewport-Dimensionen zum Normalisieren */
  viewportWidth: number
  viewportHeight: number
}

// --- Zoom Keyframe (für Editor Timeline) ---
export interface ZoomKeyframe {
  id: string
  timeMs: number
  x: number         // 0-1 normalisiert
  y: number         // 0-1 normalisiert
  factor: number
  durationMs: number
  easing: 'spring' | 'ease-in-out' | 'linear'
}

// --- Recording Session ---
export interface RecordingSession {
  id: string
  startTime: number
  endTime?: number
  config: RecordingConfig
  mouseEvents: MouseEventData[]
  zoomKeyframes: ZoomKeyframe[]
  chunks: Blob[]
}

// --- Export Config ---
export interface ExportConfig {
  format: 'webm' | 'mp4' | 'gif'
  quality: 'draft' | 'standard' | 'high' | 'ultra'
  fps: 30 | 60
  width: number
  height: number
}

// --- Messages zwischen Extension-Teilen ---
export type MessageType =
  | 'START_RECORDING'
  | 'STOP_RECORDING'
  | 'PAUSE_RECORDING'
  | 'RESUME_RECORDING'
  | 'MOUSE_EVENT'
  | 'ZOOM_TRIGGER'
  | 'RECORDING_STATE_CHANGED'
  | 'RECORDING_COMPLETE'
  | 'EXPORT_START'
  | 'EXPORT_PROGRESS'
  | 'EXPORT_COMPLETE'
  | 'ERROR'

export interface Message<T = unknown> {
  type: MessageType
  payload: T
}

// --- Presets ---
export interface Preset {
  id: string
  name: string
  config: Partial<RecordingConfig>
}
EOF

ok "Shared Types erstellt"

# ══════════════════════════════════════════════════════════
# SHARED CONSTANTS
# ══════════════════════════════════════════════════════════

cat > src/shared/constants/index.ts << 'EOF'
// ============================================================
// ZoomCap – Constants
// Alle Magic Numbers hier – niemals inline im Code
// ============================================================

export const RECORDING = {
  DEFAULT_FPS: 60,
  DEFAULT_WIDTH: 1920,
  DEFAULT_HEIGHT: 1080,
  DEFAULT_BITRATE: 8_000_000,  // 8 Mbps
  MAX_BITRATE: 20_000_000,
  MIN_BITRATE: 1_000_000,
  CHUNK_INTERVAL_MS: 100,       // MediaRecorder timeslice
} as const

export const ZOOM = {
  DEFAULT_FACTOR: 2.0,
  MIN_FACTOR: 1.0,
  MAX_FACTOR: 4.0,
  DEFAULT_DURATION_MS: 350,
  DEFAULT_DAMPING: 0.75,
  DEFAULT_STIFFNESS: 200,
  SPRING_MASS: 1.0,
  /** Frames für rAF-Interpolation */
  INTERPOLATION_STEPS: 60,
  /** Schwellwert ab dem Zoom als "angekommen" gilt */
  EPSILON: 0.001,
} as const

export const CURSOR = {
  DEFAULT_SIZE: 24,
  DEFAULT_COLOR: '#FFFFFF',
  DEFAULT_HIGHLIGHT_COLOR: 'rgba(99, 102, 241, 0.4)',  // Indigo
  DEFAULT_HIGHLIGHT_DURATION_MS: 400,
  SMOOTHING_FACTOR: 0.15,    // Easing für Cursor-Bewegung (0=kein, 1=kein)
  TRAIL_LENGTH: 8,
} as const

export const EXPORT = {
  DEFAULT_FORMAT: 'mp4' as const,
  FFMPEG_WASM_PATH: 'https://unpkg.com/@ffmpeg/core@0.12.4/dist/esm',
  MAX_GIF_FPS: 30,
  GIF_PALETTE_SIZE: 256,
} as const

export const STORAGE_KEYS = {
  RECORDING_CONFIG: 'zoomcap_config',
  PRESETS: 'zoomcap_presets',
  LAST_SESSION: 'zoomcap_last_session',
  LICENSE_KEY: 'zoomcap_license',
} as const

export const DEFAULT_CONFIG: import('../types').RecordingConfig = {
  width: RECORDING.DEFAULT_WIDTH,
  height: RECORDING.DEFAULT_HEIGHT,
  fps: 60,
  videoBitrate: RECORDING.DEFAULT_BITRATE,
  captureAudio: true,
  captureMicrophone: false,
  background: {
    type: 'none',
    padding: 40,
    borderRadius: 12,
    shadow: true,
  },
  zoom: {
    factor: ZOOM.DEFAULT_FACTOR,
    durationMs: ZOOM.DEFAULT_DURATION_MS,
    damping: ZOOM.DEFAULT_DAMPING,
    stiffness: ZOOM.DEFAULT_STIFFNESS,
    triggerMode: 'every-click',
    followCursor: true,
  },
  cursor: {
    visible: true,
    size: CURSOR.DEFAULT_SIZE,
    color: CURSOR.DEFAULT_COLOR,
    showClickHighlight: true,
    highlightColor: CURSOR.DEFAULT_HIGHLIGHT_COLOR,
    highlightDurationMs: CURSOR.DEFAULT_HIGHLIGHT_DURATION_MS,
    smoothing: true,
  },
} as const
EOF

# ══════════════════════════════════════════════════════════
# ZOOM ENGINE – Das Herzstück
# ══════════════════════════════════════════════════════════
log "Zoom Engine schreiben..."

cat > src/shared/zoom/SpringZoom.ts << 'EOF'
// ============================================================
// ZoomCap – Spring-based Zoom Engine
// Das Herzstück: smooth, physics-based zoom interpolation
// Kein CSS, kein setTimeout – reines rAF + spring physics
// ============================================================

import { ZOOM } from '../constants'
import type { ZoomConfig, ZoomKeyframe } from '../types'

export interface ZoomState {
  /** Aktueller Zoom-Faktor (animiert) */
  currentFactor: number
  /** Ziel-Faktor */
  targetFactor: number
  /** Aktuelles Zoom-Zentrum X (0-1 normalisiert) */
  currentX: number
  /** Aktuelles Zoom-Zentrum Y (0-1 normalisiert) */
  currentY: number
  /** Ziel-Zentrum */
  targetX: number
  targetY: number
  /** Spring-Velocity für Faktor */
  velocityFactor: number
  /** Spring-Velocity X */
  velocityX: number
  /** Spring-Velocity Y */
  velocityY: number
  /** Ist gerade aktiv zoomed */
  isZoomed: boolean
  /** Timestamp des letzten Updates */
  lastUpdateMs: number
}

/**
 * Spring-Physics Berechnung für einen Wert
 * Basiert auf dem kritisch gedämpften Feder-Algorithmus
 */
function springStep(
  current: number,
  target: number,
  velocity: number,
  stiffness: number,
  damping: number,
  deltaMs: number
): { value: number; velocity: number } {
  const deltaS = Math.min(deltaMs / 1000, 0.064) // Max 64ms step, verhindert tunneling
  const springForce = -stiffness * (current - target)
  const dampingForce = -damping * velocity
  const acceleration = springForce + dampingForce
  const newVelocity = velocity + acceleration * deltaS
  const newValue = current + newVelocity * deltaS
  return { value: newValue, velocity: newVelocity }
}

export class SpringZoomEngine {
  private state: ZoomState
  private config: ZoomConfig
  private rafId: number | null = null
  private onUpdate: (state: ZoomState) => void

  constructor(config: ZoomConfig, onUpdate: (state: ZoomState) => void) {
    this.config = config
    this.onUpdate = onUpdate
    this.state = {
      currentFactor: 1.0,
      targetFactor: 1.0,
      currentX: 0.5,
      currentY: 0.5,
      targetX: 0.5,
      targetY: 0.5,
      velocityFactor: 0,
      velocityX: 0,
      velocityY: 0,
      isZoomed: false,
      lastUpdateMs: performance.now(),
    }
  }

  /** Zoom zu einem Punkt triggern */
  zoomTo(x: number, y: number, factor?: number): void {
    this.state.targetX = Math.max(0, Math.min(1, x))
    this.state.targetY = Math.max(0, Math.min(1, y))
    this.state.targetFactor = factor ?? this.config.factor
    this.state.isZoomed = true
    this.startLoop()
  }

  /** Zoom zurücksetzen */
  zoomOut(): void {
    this.state.targetFactor = 1.0
    this.state.isZoomed = false
    this.startLoop()
  }

  /** Auf Keyframe springen (für Editor-Playback) */
  applyKeyframe(keyframe: ZoomKeyframe): void {
    this.state.targetX = keyframe.x
    this.state.targetY = keyframe.y
    this.state.targetFactor = keyframe.factor
    this.state.isZoomed = keyframe.factor > 1.0
    this.startLoop()
  }

  /** Config updaten (z.B. aus Settings) */
  updateConfig(config: Partial<ZoomConfig>): void {
    this.config = { ...this.config, ...config }
  }

  /** aktuellen State abrufen */
  getState(): Readonly<ZoomState> {
    return this.state
  }

  private startLoop(): void {
    if (this.rafId !== null) return
    this.tick()
  }

  private tick = (): void => {
    const now = performance.now()
    const deltaMs = now - this.state.lastUpdateMs
    this.state.lastUpdateMs = now

    const { stiffness, damping } = this.config

    // Faktor interpolieren
    const factorResult = springStep(
      this.state.currentFactor,
      this.state.targetFactor,
      this.state.velocityFactor,
      stiffness,
      damping,
      deltaMs
    )
    this.state.currentFactor = factorResult.value
    this.state.velocityFactor = factorResult.velocity

    // X interpolieren
    const xResult = springStep(
      this.state.currentX,
      this.state.targetX,
      this.state.velocityX,
      stiffness * 1.5, // X/Y etwas schneller als Faktor
      damping,
      deltaMs
    )
    this.state.currentX = xResult.value
    this.state.velocityX = xResult.velocity

    // Y interpolieren
    const yResult = springStep(
      this.state.currentY,
      this.state.targetY,
      this.state.velocityY,
      stiffness * 1.5,
      damping,
      deltaMs
    )
    this.state.currentY = yResult.value
    this.state.velocityY = yResult.velocity

    // Callback
    this.onUpdate({ ...this.state })

    // Loop weiterlaufen wenn noch nicht konvergiert
    const factorDiff = Math.abs(this.state.currentFactor - this.state.targetFactor)
    const xDiff = Math.abs(this.state.currentX - this.state.targetX)
    const yDiff = Math.abs(this.state.currentY - this.state.targetY)
    const velocityMag = Math.abs(this.state.velocityFactor) +
      Math.abs(this.state.velocityX) + Math.abs(this.state.velocityY)

    if (
      factorDiff > ZOOM.EPSILON ||
      xDiff > ZOOM.EPSILON ||
      yDiff > ZOOM.EPSILON ||
      velocityMag > ZOOM.EPSILON
    ) {
      this.rafId = requestAnimationFrame(this.tick)
    } else {
      // Snap to target, stop loop
      this.state.currentFactor = this.state.targetFactor
      this.state.currentX = this.state.targetX
      this.state.currentY = this.state.targetY
      this.state.velocityFactor = 0
      this.state.velocityX = 0
      this.state.velocityY = 0
      this.onUpdate({ ...this.state })
      this.rafId = null
    }
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }
}
EOF

# ══════════════════════════════════════════════════════════
# CANVAS COMPOSITOR
# ══════════════════════════════════════════════════════════

cat > src/offscreen/CanvasCompositor.ts << 'EOF'
// ============================================================
// ZoomCap – Canvas Compositor
// Nimmt Screen-Stream, zeichnet ihn auf Canvas mit Zoom-Transform
// Das ist WAS aufgenommen wird
// ============================================================

import { SpringZoomEngine } from '@shared/zoom/SpringZoom'
import type { RecordingConfig, MouseEventData, ZoomState } from '@shared/types'
import { CURSOR } from '@shared/constants'

export class CanvasCompositor {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private videoEl: HTMLVideoElement
  private zoomEngine: SpringZoomEngine
  private config: RecordingConfig
  private rafId: number | null = null

  // Cursor state (smooth)
  private cursorX = 0
  private cursorY = 0
  private targetCursorX = 0
  private targetCursorY = 0

  // Click highlight state
  private clickHighlights: Array<{
    x: number
    y: number
    startTime: number
    duration: number
  }> = []

  constructor(config: RecordingConfig) {
    this.config = config

    this.canvas = document.createElement('canvas')
    this.canvas.width = config.width
    this.canvas.height = config.height
    const ctx = this.canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('Canvas 2D context nicht verfügbar')
    this.ctx = ctx

    this.videoEl = document.createElement('video')
    this.videoEl.muted = true
    this.videoEl.playsInline = true

    this.zoomEngine = new SpringZoomEngine(config.zoom, this.onZoomUpdate)
  }

  /** Screen-Stream setzen und Compositing starten */
  async attachStream(stream: MediaStream): Promise<void> {
    this.videoEl.srcObject = stream
    await this.videoEl.play()
    this.startRenderLoop()
  }

  /** Mouse-Event verarbeiten */
  handleMouseEvent(event: MouseEventData): void {
    // Cursor-Ziel updaten
    this.targetCursorX = event.x / event.viewportWidth
    this.targetCursorY = event.y / event.viewportHeight

    if (event.type === 'click' || event.type === 'rightclick') {
      // Zoom triggern
      if (this.config.zoom.triggerMode === 'every-click') {
        const nx = event.x / event.viewportWidth
        const ny = event.y / event.viewportHeight
        this.zoomEngine.zoomTo(nx, ny)

        // Nach durationMs wieder rauszoomen
        setTimeout(() => {
          this.zoomEngine.zoomOut()
        }, this.config.zoom.durationMs * 3) // 3x durationMs halten
      }

      // Click highlight hinzufügen
      if (this.config.cursor.showClickHighlight) {
        this.clickHighlights.push({
          x: event.x / event.viewportWidth,
          y: event.y / event.viewportHeight,
          startTime: performance.now(),
          duration: this.config.cursor.highlightDurationMs,
        })
      }
    }
  }

  /** Canvas-Stream für MediaRecorder */
  getCaptureStream(): MediaStream {
    return this.canvas.captureStream(this.config.fps)
  }

  /** Manueller Zoom-Trigger (für Editor-Modus) */
  triggerZoom(x: number, y: number, factor?: number): void {
    this.zoomEngine.zoomTo(x, y, factor)
  }

  resetZoom(): void {
    this.zoomEngine.zoomOut()
  }

  private onZoomUpdate = (_state: ZoomState): void => {
    // State wird im render loop gelesen
  }

  private startRenderLoop(): void {
    const render = (): void => {
      this.render()
      this.rafId = requestAnimationFrame(render)
    }
    this.rafId = requestAnimationFrame(render)
  }

  private render(): void {
    const { ctx, canvas, videoEl } = this
    const { width, height } = canvas
    const zoomState = this.zoomEngine.getState()
    const now = performance.now()

    ctx.clearRect(0, 0, width, height)

    // Background
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, width, height)

    // Zoom-Transform berechnen
    const scale = zoomState.currentFactor
    const cx = zoomState.currentX * width   // Zoom-Zentrum in Pixeln
    const cy = zoomState.currentY * height

    // Transform: skaliere um Zoom-Zentrum
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)
    ctx.translate(-cx, -cy)

    // Video frame zeichnen
    if (videoEl.readyState >= 2) {
      ctx.drawImage(videoEl, 0, 0, width, height)
    }

    ctx.restore()

    // Cursor zeichnen (NACH zoom-transform, damit cursor nicht zoomed)
    if (this.config.cursor.visible) {
      // Smooth cursor
      const smoothing = CURSOR.SMOOTHING_FACTOR
      this.cursorX += (this.targetCursorX - this.cursorX) * smoothing
      this.cursorY += (this.targetCursorY - this.cursorY) * smoothing

      const cx = this.cursorX * width
      const cy = this.cursorY * height

      this.drawCursor(cx, cy)
    }

    // Click highlights zeichnen
    this.clickHighlights = this.clickHighlights.filter(h => {
      const elapsed = now - h.startTime
      if (elapsed >= h.duration) return false

      const progress = elapsed / h.duration
      const alpha = 1 - progress
      const radius = 20 + progress * 30

      ctx.beginPath()
      ctx.arc(h.x * width, h.y * height, radius, 0, Math.PI * 2)
      ctx.strokeStyle = this.hexToRgba(
        this.config.cursor.highlightColor, alpha
      )
      ctx.lineWidth = 3
      ctx.stroke()

      return true
    })
  }

  private drawCursor(x: number, y: number): void {
    const { size, color } = this.config.cursor
    const ctx = this.ctx

    // Outer circle
    ctx.beginPath()
    ctx.arc(x, y, size / 2, 0, Math.PI * 2)
    ctx.fillStyle = this.hexToRgba(color, 0.9)
    ctx.fill()

    // Inner dot
    ctx.beginPath()
    ctx.arc(x, y, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#000000'
    ctx.fill()
  }

  private hexToRgba(color: string, alpha: number): string {
    // Unterstützt rgba() direkt
    if (color.startsWith('rgba')) {
      return color.replace(/[\d.]+\)$/, `${alpha})`)
    }
    // Hex
    const r = parseInt(color.slice(1, 3), 16)
    const g = parseInt(color.slice(3, 5), 16)
    const b = parseInt(color.slice(5, 7), 16)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    this.zoomEngine.destroy()
    this.videoEl.srcObject = null
  }
}
EOF

ok "Zoom Engine + Canvas Compositor erstellt"

# ══════════════════════════════════════════════════════════
# CLAUDE.MD
# ══════════════════════════════════════════════════════════
log "CLAUDE.md schreiben..."

cat > CLAUDE.md << 'EOF'
# ZoomCap – Claude Code Kontext

## Was dieses Projekt ist
Eine Chrome Extension (Manifest V3) die professionelle Screen Recordings
mit cinematic Zoom-Effekten erstellt. Ziel: Kommerzielles Produkt, verkaufbar.

## Stack
- Chrome Extension Manifest V3
- TypeScript strict (KEIN any, KEINE @ts-ignore)
- Webpack 5 als Bundler
- Keine Frontend-Frameworks (vanilla TS/DOM)
- ffmpeg.wasm für MP4-Export

## Chrome Extension Architektur (KRITISCH zu verstehen)

```
background.js (Service Worker)
  └─ Orchestrierung, State, Messaging
  └─ KEIN DOM-Zugriff, KEIN MediaRecorder

offscreen.html/js (Offscreen Document)
  └─ MediaRecorder ← Canvas-Stream
  └─ CanvasCompositor (Zoom + Cursor Overlay)
  └─ ffmpeg.wasm für Export
  └─ Dauerhaft am Leben solange Recording läuft

content.js (Content Script)
  └─ Mouse-Events tracken (mousemove, click)
  └─ Koordinaten normalisiert senden
  └─ Cursor-Visibility-Events

popup.html/js
  └─ Start/Stop Recording UI
  └─ Schnell-Einstellungen
  └─ Status anzeigen

editor.html/js (neue Tab-Seite)
  └─ Timeline mit Zoom-Keyframes
  └─ Preview-Player
  └─ Export-UI
```

## Kommunikation zwischen Teilen
IMMER über chrome.runtime.sendMessage() / chrome.runtime.onMessage
Niemals direkter Zugriff zwischen Extension-Teilen.

Nachrichtenformat: { type: MessageType, payload: T }
Alle MessageTypes in src/shared/types/index.ts definiert.

## Zoom-Engine (das Herzstück)
src/shared/zoom/SpringZoom.ts – Spring-Physics Implementierung
- requestAnimationFrame-basiert, KEIN setTimeout für Animationen
- Spring-Parameter: stiffness (200 default), damping (0.75 default)
- Immer normalisierte Koordinaten (0-1) intern
- Pixelwerte nur am Render-Zeitpunkt berechnen

## Canvas Compositor
src/offscreen/CanvasCompositor.ts
- Nimmt Screen-Stream als Video-Element
- Zeichnet jeden Frame auf Canvas mit Zoom-Transform
- Cursor wird NACH zoom-transform gezeichnet (nicht mitgezoomt)
- canvas.captureStream(fps) → MediaRecorder

## TypeScript-Regeln
- Alle Typen in src/shared/types/index.ts
- Alle Konstanten in src/shared/constants/index.ts
- Kein magic number inline (immer aus constants)
- strictNullChecks: IMMER null-checks
- exactOptionalPropertyTypes: aktiv

## Datei-Konventionen
- src/shared/ → Code der überall genutzt wird
- src/background/ → nur Service Worker Code
- src/offscreen/ → nur Offscreen Document Code
- src/content/ → nur Content Script Code
- src/popup/ → nur Popup UI Code
- src/editor/ → nur Editor UI Code

## Performance-Regeln
- Canvas-Rendering: IMMER requestAnimationFrame, nie setInterval
- Mouse-Events throttlen: max 60/s senden vom Content Script
- Keine großen Objekte in chrome.runtime.sendMessage (max ~64MB)
- Zoom-Keyframes: als Array speichern, NICHT als Map

## Was Claude NICHT tun darf
- NIEMALS chrome.tabCapture.capture() direkt im Service Worker aufrufen
- NIEMALS DOM-Elemente im background.js erstellen
- NIEMALS MediaRecorder im Service Worker starten
- NIEMALS externe APIs ohne explizite Erlaubnis aufrufen
- NIEMALS Credentials oder License Keys in Code schreiben

## Testing-Erwartung
- Zoom-Engine: Unit Tests (jest, kein DOM nötig)
- CanvasCompositor: Unit Tests mit Canvas-Mock
- Message-Handling: Unit Tests
- E2E: Playwright mit Chrome Extension Support

## Build-Commands
npm run build       → Production build
npm run dev         → Watch mode
npm run typecheck   → TypeScript check
npm run lint        → ESLint (0 warnings erlaubt)
npm run test        → Jest

## Nach jeder Änderung
npm run typecheck && npm run lint
EOF

ok "CLAUDE.md erstellt"

# ══════════════════════════════════════════════════════════
# SKILLS
# ══════════════════════════════════════════════════════════
log "Claude Code Skills schreiben..."

cat > .claude/skills/zoom-engine/SKILL.md << 'EOF'
---
name: zoom-engine
description: Erweitert oder debuggt die Spring-Zoom-Engine. Nutze wenn Zoom-Verhalten angepasst, neue Easing-Kurven hinzugefügt oder Zoom-Bugs gefixt werden sollen.
---

# Zoom Engine – ZoomCap

## Dateien
- src/shared/zoom/SpringZoom.ts → Haupt-Engine
- src/shared/constants/index.ts → ZOOM-Konstanten

## Spring-Physik
Die Engine nutzt kritisch-gedämpfte Feder-Simulation:
- springForce = -stiffness * (current - target)
- dampingForce = -damping * velocity
- acceleration = springForce + dampingForce
- Max deltaS: 64ms (verhindert tunneling bei Tab-Switch)

## Standard-Presets (alle in ZOOM-Konstanten)
- Schnell: stiffness 300, damping 0.9
- Standard: stiffness 200, damping 0.75
- Weich: stiffness 120, damping 0.6

## Wichtige Regeln
- IMMER requestAnimationFrame – niemals setInterval/setTimeout für Animation
- Koordinaten intern normalisiert (0-1), Pixel erst beim Render
- Loop stoppt wenn alle Werte < ZOOM.EPSILON
- destroy() muss immer aufgerufen werden (Memory Leak vermeiden)

## Tests
tests/unit/SpringZoom.test.ts – alle Änderungen mit Tests absichern
EOF

cat > .claude/skills/canvas-effect/SKILL.md << 'EOF'
---
name: canvas-effect
description: Fügt neue visuelle Effekte zum Canvas Compositor hinzu. Nutze für neue Cursor-Stile, Hintergrund-Effekte, Click-Animations oder Übergänge.
---

# Canvas Effects – ZoomCap

## Datei
src/offscreen/CanvasCompositor.ts

## Render-Reihenfolge (MUSS eingehalten werden)
1. Background (schwarz oder custom)
2. Video-Frame mit Zoom-Transform (ctx.save/restore!)
3. Cursor (ohne Zoom-Transform – erscheint immer in echter Größe)
4. Click-Highlights (ohne Zoom-Transform)
5. Overlay-Elemente (Labels, etc.)

## Kritisch: ctx.save/restore
Zoom-Transform IMMER in ctx.save/restore kapseln.
Cursor NACH ctx.restore zeichnen – nie mittransformieren.

## Performance
- Kein heavy computation in render loop
- Click-Highlights: Array filtern statt neu erstellen
- alpha-Berechnungen: gecachte Werte wenn möglich
- KEINE new Array() in der Render-Schleife

## Neue Effekte hinzufügen
1. State-Variable zur Klasse hinzufügen
2. Trigger-Methode (z.B. handleDoubleClick)
3. In render() nach Cursor-Block zeichnen
4. In destroy() aufräumen
EOF

cat > .claude/skills/debug-extension/SKILL.md << 'EOF'
---
name: debug-extension
description: Debuggt Chrome Extension Probleme. Nutze bei Messaging-Fehlern, Permission-Problemen, Service Worker Issues oder Canvas/MediaRecorder Bugs.
---

# Debug Chrome Extension – ZoomCap

## Häufige Fehlerquellen

### Service Worker schläft ein
Problem: background.js wird nach Inaktivität gestoppt
Fix: chrome.offscreen.createDocument() neu aufrufen, State in chrome.storage sichern

### Message geht verloren
Prüfen:
- Sender und Empfänger lauschen auf gleichen MessageType?
- chrome.runtime.onMessage.addListener in beiden gesetzt?
- Payload-Typ stimmt mit Type überein?

### Canvas schwarz
Ursachen:
- videoEl.readyState < 2 (noch nicht geladen)
- stream.getVideoTracks().length === 0
- canvas.captureStream(fps) vor play() aufgerufen

### Zoom zittert
Ursachen:
- deltaMs zu groß (Tab war inaktiv)
- ZOOM.EPSILON zu groß → snap zu früh
- stiffness/damping Verhältnis nicht stimmig

### MediaRecorder kein Daten
Prüfen:
- mimeType: 'video/webm; codecs=vp9' explizit setzen
- timeslice bei mediaRecorder.start(100) gesetzt?
- ondataavailable Handler registriert VOR start()?

## Debug-Logs Aktivieren
Alle Logs hinter: if (DEBUG) console.log(...)
DEBUG = process.env.NODE_ENV === 'development'

## chrome.runtime.lastError
Nach JEDEM chrome API Call prüfen:
if (chrome.runtime.lastError) {
  console.error(chrome.runtime.lastError.message)
}
EOF

cat > .claude/skills/export-pipeline/SKILL.md << 'EOF'
---
name: export-pipeline
description: Arbeitet an der Export-Pipeline. Nutze für WebM, MP4 oder GIF Export, ffmpeg.wasm Integration oder Quality-Settings.
---

# Export Pipeline – ZoomCap

## Datei
src/shared/export/Exporter.ts (noch zu erstellen)

## Export-Flow
1. MediaRecorder Chunks sammeln (Array<Blob>)
2. Blob zusammensetzen: new Blob(chunks, { type: 'video/webm' })
3. Je nach Format:
   - WebM: direkt downloaden
   - MP4: ffmpeg.wasm transcode
   - GIF: ffmpeg.wasm mit palette-Optimierung

## ffmpeg.wasm
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'

// WICHTIG: ffmpeg.wasm läuft NUR im Offscreen Document
// Service Worker hat kein SharedArrayBuffer

## MP4-Konvertierung
ffmpeg.exec([
  '-i', 'input.webm',
  '-c:v', 'libx264',
  '-preset', 'fast',
  '-crf', '23',       // 0=lossless, 51=worst (23 = gutes Default)
  '-c:a', 'aac',
  '-b:a', '128k',
  'output.mp4'
])

## GIF-Optimierung (Zwei-Pass)
// Pass 1: Palette generieren
ffmpeg.exec(['-i', 'input.webm', '-vf', 'palettegen', 'palette.png'])
// Pass 2: Mit Palette rendern
ffmpeg.exec(['-i', 'input.webm', '-i', 'palette.png',
  '-lavfi', 'paletteuse', 'output.gif'])

## Progress-Reporting
ffmpeg.on('progress', ({ progress }) => {
  sendMessage({ type: 'EXPORT_PROGRESS', payload: { progress } })
})
EOF

cat > .claude/skills/performance/SKILL.md << 'EOF'
---
name: performance
description: Optimiert Performance-Kritische Bereiche. Nutze wenn Frames droppen, Memory leakt oder Export zu langsam ist.
---

# Performance – ZoomCap

## Render Loop Budget
Bei 60fps: 16.67ms pro Frame
Davon für Canvas-Rendering: max 10ms
Davon für Zoom-Berechnung: max 2ms

## Profiling
1. Chrome DevTools → Performance Tab
2. Extension-Seite (chrome-extension://...) öffnen
3. Record während Recording läuft
4. "Long Tasks" (>50ms) identifizieren

## Häufige Performance-Killer

### ctx.drawImage() zu groß
Fix: Video auf niedrigere Auflösung resizen wenn Zoom < 1.5x

### Zu viele Click-Highlights
Fix: Max 5 gleichzeitig, älteste entfernen

### Mouse-Events Flood
Content Script: throttle auf 60/s
Nicht jedes mousemove weiterleiten

### ffmpeg.wasm OOM
Fix: Webm in Chunks verarbeiten
Max 500MB gleichzeitig in ffmpeg

## Memory Leaks vermeiden
- VideoElement.srcObject = null bei Stop
- cancelAnimationFrame bei destroy()
- MediaRecorder.ondataavailable = null
- Chunks Array leeren nach Export
- SpringZoomEngine.destroy() aufrufen
EOF

cat > .claude/skills/new-feature/SKILL.md << 'EOF'
---
name: new-feature
description: Fügt ein neues Feature zu ZoomCap hinzu. Nutze bei neuen Recording-Modi, UI-Features oder Export-Optionen.
---

# New Feature – ZoomCap

## Checkliste für jedes neue Feature

1. Types in src/shared/types/index.ts erweitern
2. Konstanten in src/shared/constants/index.ts ergänzen
3. MessageType wenn nötig hinzufügen
4. Implementation:
   - background.js: Orchestrierung
   - offscreen.js: Media/Canvas Arbeit
   - content.js: Page-Events
   - popup.js: UI
5. Unit Tests schreiben
6. CLAUDE.md aktualisieren wenn neue Architektur-Entscheidungen

## Manifest V3 Checklist
- Neue Permission in manifest.json?
- DOM-Arbeit im Offscreen Document?
- Messaging via chrome.runtime?
- State in chrome.storage (nicht in-memory im SW)?

## Keine direkten Imports zwischen Extension-Teilen
background.js importiert NICHT aus offscreen/
Kommunikation NUR via Messages.
EOF

ok "Alle Skills erstellt"

# ══════════════════════════════════════════════════════════
# HOOKS
# ══════════════════════════════════════════════════════════
log "Hooks schreiben..."

cat > .claude/hooks/post-edit-quality.sh << 'HOOKEOF'
#!/usr/bin/env bash
set -euo pipefail

INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty' 2>/dev/null || echo "")

if [[ "$FILE" != *.ts && "$FILE" != *.tsx ]]; then
  exit 0
fi

# TypeScript check
TS_ERRORS=$(npx tsc --noEmit 2>&1 | grep "error TS" | head -5 || true)
if [ -n "$TS_ERRORS" ]; then
  echo "TypeScript-Fehler:"
  echo "$TS_ERRORS"
else
  echo "TypeScript OK"
fi
HOOKEOF
chmod +x .claude/hooks/post-edit-quality.sh

cat > .claude/hooks/notify-done.sh << 'HOOKEOF'
#!/usr/bin/env bash
if [[ "$OSTYPE" == "darwin"* ]]; then
  osascript -e 'display notification "ZoomCap: Claude fertig!" with title "Claude Code" sound name "Glass"' 2>/dev/null || true
fi
exit 0
HOOKEOF
chmod +x .claude/hooks/notify-done.sh

# ══════════════════════════════════════════════════════════
# SETTINGS.JSON
# ══════════════════════════════════════════════════════════

cat > .claude/settings.json << 'EOF'
{
  "permissions": {
    "allow": [
      "Bash(npm run *)",
      "Bash(npx *)",
      "Bash(git *)",
      "Bash(ls *)",
      "Bash(cat *)",
      "Bash(grep *)",
      "Bash(find *)",
      "Bash(mkdir *)",
      "Bash(cp *)",
      "Bash(mv *)",
      "Bash(touch *)",
      "Bash(cd *)",
      "Bash(echo *)",
      "Bash(pwd)",
      "Read(**)"
    ],
    "deny": [
      "Bash(rm -rf /)",
      "Bash(rm -rf ~)",
      "Read(./.env*)"
    ]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [{
          "type": "command",
          "command": "bash .claude/hooks/post-edit-quality.sh"
        }]
      }
    ],
    "Stop": [
      {
        "hooks": [{
          "type": "command",
          "command": "bash .claude/hooks/notify-done.sh"
        }]
      }
    ]
  }
}
EOF

# ══════════════════════════════════════════════════════════
# SLASH COMMANDS
# ══════════════════════════════════════════════════════════

cat > .claude/commands/build-check.md << 'EOF'
Führe einen vollständigen Build-Check durch:
1. npm run typecheck
2. npm run lint
3. npm run test
4. npm run build

Berichte alle Fehler mit konkreten Fixes.
EOF

cat > .claude/commands/add-zoom-preset.md << 'EOF'
Füge einen neuen Zoom-Preset hinzu: $ARGUMENTS

1. Neue Konstanten in src/shared/constants/index.ts
2. Preset-Objekt in DEFAULT_PRESETS Array
3. Popup-UI aktualisieren (Preset-Dropdown)
4. Unit Test für den neuen Preset
EOF

cat > .claude/commands/architecture-check.md << 'EOF'
Prüfe ob die Extension-Architektur korrekt eingehalten wird:

1. Gibt es DOM-Zugriffe in background.js? (verboten)
2. Gibt es MediaRecorder außerhalb offscreen.js? (verboten)
3. Werden Messages korrekt typisiert? (MessageType enum)
4. Gibt es direkte Imports zwischen Extension-Teilen? (verboten)
5. Werden alle Event-Listener in destroy() aufgeräumt?

Berichte Verstöße mit Datei + Zeile.
EOF

ok "Hooks + Commands + Settings erstellt"

# ══════════════════════════════════════════════════════════
# GITIGNORE
# ══════════════════════════════════════════════════════════

cat > .gitignore << 'EOF'
node_modules/
dist/
*.zip
.env
.env.local
coverage/
*.log
.DS_Store
EOF

# ══════════════════════════════════════════════════════════
# DOCS/ARCHITECTURE
# ══════════════════════════════════════════════════════════

cat > docs/architecture/OVERVIEW.md << 'EOF'
# ZoomCap – Architektur-Übersicht

## Extension-Teile und ihre Rollen

```
┌─────────────────────────────────────────────────────┐
│                  CHROME BROWSER                       │
│                                                       │
│  ┌──────────────┐    Messages    ┌────────────────┐  │
│  │  background  │◄──────────────►│    offscreen   │  │
│  │ (SW, kein   │                │ (DOM, Canvas,  │  │
│  │  DOM)        │                │  MediaRecorder)│  │
│  └──────┬───────┘                └───────┬────────┘  │
│         │ Messages                       │           │
│         ▼                                │           │
│  ┌──────────────┐                        │           │
│  │    popup     │                        │           │
│  │  (UI, 800px) │                        │           │
│  └──────────────┘                        │           │
│                                          │           │
│  ┌──────────────┐    Messages            │           │
│  │   content    │────────────────────────┘           │
│  │  (auf jeder  │ Mouse-Events                       │
│  │   Seite)     │                                    │
│  └──────────────┘                                    │
│                                                       │
│  ┌──────────────────────────────────────────────┐    │
│  │              editor (neue Tab-Seite)          │    │
│  │  Timeline | Keyframes | Preview | Export      │    │
│  └──────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

## Datenfluss bei Recording

1. User klickt "Record" in Popup
2. Popup → background: START_RECORDING
3. Background: Offscreen Document erstellen
4. Background → Offscreen: INIT_RECORDING mit Config
5. Offscreen: getDisplayMedia() aufrufen
6. Offscreen: CanvasCompositor starten
7. Offscreen: MediaRecorder auf Canvas-Stream starten
8. Background → Content: START_MOUSE_TRACKING
9. Content: Mouse-Events sammeln und senden
10. Content → Offscreen: MOUSE_EVENT (via background)
11. Offscreen: CanvasCompositor.handleMouseEvent()
12. User klickt "Stop"
13. Popup → background: STOP_RECORDING
14. Background → Offscreen: STOP_RECORDING
15. Offscreen: MediaRecorder.stop()
16. Offscreen: Chunks zu Blob zusammensetzen
17. Offscreen → Background: RECORDING_COMPLETE
18. Background: Editor-Tab öffnen
19. Editor: Video laden, Timeline anzeigen
EOF

ok "Dokumentation erstellt"

# ══════════════════════════════════════════════════════════
# ZUSAMMENFASSUNG
# ══════════════════════════════════════════════════════════

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Setup abgeschlossen!${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "${GREEN}Erstellt:${NC}"
echo "  Projektstruktur (src/, docs/, tests/)"
echo "  manifest.json (MV3)"
echo "  package.json + tsconfig.json"
echo "  src/shared/types/index.ts (alle Typen)"
echo "  src/shared/constants/index.ts (alle Konstanten)"
echo "  src/shared/zoom/SpringZoom.ts (Zoom Engine)"
echo "  src/offscreen/CanvasCompositor.ts (Rendering)"
echo "  CLAUDE.md (Claude Code Kontext)"
echo "  6 Skills (zoom-engine, canvas-effect, debug-extension, ...)"
echo "  Hooks (TypeScript-Check, Desktop-Notification)"
echo "  3 Slash Commands"
echo "  docs/architecture/OVERVIEW.md"
echo ""
echo -e "${YELLOW}Nächste Schritte:${NC}"
echo "  1. npm install"
echo "  2. claude"
echo "  3. Ersten Prompt einfügen (siehe FIRST_PROMPT.md)"
echo ""
