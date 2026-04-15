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
  /** Webcam-Overlay */
  webcam: WebcamConfig
  /** Hintergrund-Style */
  background: BackgroundConfig
  zoom: ZoomConfig
  cursor: CursorConfig
}

// --- Webcam Config ---
export interface WebcamConfig {
  enabled: boolean
  /** Position der Bubble */
  position: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right'
  /** Größe in Pixel (Durchmesser) */
  size: number
  /** Border-Farbe */
  borderColor: string
  /** Border-Breite */
  borderWidth: number
}

// --- Background ---
export type BackgroundType = 'none' | 'solid' | 'gradient' | 'blur' | 'image' | 'window-frame'

export type WindowFrameStyle = 'macos' | 'macos-dark' | 'browser' | 'minimal'

export interface WindowFrameConfig {
  style: WindowFrameStyle
  /** Fake URL displayed in the address bar */
  url?: string
}

export interface BackgroundConfig {
  type: BackgroundType
  color?: string
  gradient?: string
  blurAmount?: number
  padding?: number
  borderRadius?: number
  shadow?: boolean
  /** Only used when type === 'window-frame' */
  windowFrame?: WindowFrameConfig
}

// --- Trim ---
export interface TrimConfig {
  /** Start of kept region in ms (0 = no trim) */
  startMs: number
  /** End of kept region in ms (0 = no trim, use full duration) */
  endMs: number
}

// --- Crop ---
export interface CropConfig {
  /** Left edge, normalized 0-1 of video width */
  x: number
  /** Top edge, normalized 0-1 of video height */
  y: number
  /** Width, normalized 0-1 of video width */
  w: number
  /** Height, normalized 0-1 of video height */
  h: number
}

// --- Mouse Event (content script → offscreen) ---
export interface MouseEventData {
  x: number
  y: number
  type: 'move' | 'click' | 'dblclick' | 'rightclick' | 'scroll'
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
  /** Wenn false: Keyframe wird übersprungen (default: true wenn undefined) */
  enabled?: boolean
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
  format: 'webm' | 'mp4'
  fps: 30 | 60
  width: number
  height: number
}

// --- Export Progress ---
export interface ExportProgress {
  phase: 'preparing' | 'encoding' | 'muxing' | 'complete'
  framesProcessed: number
  totalFrames: number
  percent: number
}

// --- Messages zwischen Extension-Teilen ---
export type MessageType =
  | 'START_RECORDING'
  | 'STOP_RECORDING'
  | 'PAUSE_RECORDING'
  | 'RESUME_RECORDING'
  | 'INIT_RECORDING'
  | 'START_MOUSE_TRACKING'
  | 'STOP_MOUSE_TRACKING'
  | 'GET_RECORDING_STATE'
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

// --- Zoom State (wird von SpringZoomEngine genutzt) ---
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

// --- Presets ---
export interface Preset {
  id: string
  name: string
  config: Partial<RecordingConfig>
}
