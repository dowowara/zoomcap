// ============================================================
// ZoomCap – Constants
// Alle Magic Numbers hier – niemals inline im Code
// ============================================================

export const RECORDING = {
  DEFAULT_FPS: 60,
  DEFAULT_WIDTH: 1920,
  DEFAULT_HEIGHT: 1080,
  DEFAULT_BITRATE: 20_000_000,  // 20 Mbps – hohe Qualität für Roh-Aufnahme
  MAX_BITRATE: 30_000_000,
  MIN_BITRATE: 1_000_000,
  CHUNK_INTERVAL_MS: 1000,      // MediaRecorder timeslice (längere Chunks = bessere Kompression)
} as const

export const ZOOM = {
  DEFAULT_FACTOR: 2.0,
  MIN_FACTOR: 1.0,
  MAX_FACTOR: 4.0,
  DEFAULT_DURATION_MS: 500,
  /**
   * Damping + Stiffness: Für cinematischen Zoom (wie Screen Studio)
   * muss die Feder ÜBERDÄMPFT sein (kein Bounce/Oszillation).
   * Kritische Dämpfung: c = 2*sqrt(k) → bei k=50: c=14.1
   * Wir nutzen 1.2x kritische Dämpfung (overdamped) → c≈17
   */
  DEFAULT_DAMPING: 17,
  DEFAULT_STIFFNESS: 50,
  SPRING_MASS: 1.0,
  /** Frames für rAF-Interpolation */
  INTERPOLATION_STEPS: 60,
  /** Schwellwert ab dem Zoom als "angekommen" gilt */
  EPSILON: 0.001,
  /** Cursor-Follow Smoothing (0=instant, höher=smoother) */
  CURSOR_FOLLOW_STIFFNESS: 25,
  CURSOR_FOLLOW_DAMPING: 12,
} as const

export const CURSOR = {
  DEFAULT_SIZE: 36,           // Ring-Durchmesser (Radius = 18px)
  DEFAULT_COLOR: '#FFFFFF',
  DEFAULT_HIGHLIGHT_COLOR: 'rgba(255, 255, 255, 0.85)',
  DEFAULT_HIGHLIGHT_DURATION_MS: 500,
  SMOOTHING_FACTOR: 0.15,
  TRAIL_LENGTH: 8,
} as const

export const EXPORT = {
  DEFAULT_FORMAT: 'mp4' as const,
  /** H.264 High Profile Level 5.1 – breite HW-Unterstützung */
  WEBCODECS_CODEC: 'avc1.640033',
  WEBCODECS_BITRATE: 16_000_000,
  /** Alle N Frames ein Keyframe (GOP size) */
  WEBCODECS_KEYFRAME_INTERVAL: 60,
  FALLBACK_FORMAT: 'webm' as const,
} as const

export const WEBCAM = {
  DEFAULT_SIZE: 160,
  DEFAULT_POSITION: 'bottom-left' as const,
  DEFAULT_BORDER_COLOR: '#FFFFFF',
  DEFAULT_BORDER_WIDTH: 3,
  MARGIN: 24,
} as const

export const EDITOR = {
  TIMELINE_HEIGHT: 80,
  KEYFRAME_MARKER_SIZE: 14,
  PLAYHEAD_WIDTH: 2,
  MIN_ZOOM_DURATION_MS: 100,
  SCRUB_THROTTLE_MS: 50,
} as const

export const STORAGE_KEYS = {
  RECORDING_CONFIG: 'zoomcap_config',
  PRESETS: 'zoomcap_presets',
  LAST_SESSION: 'zoomcap_last_session',
  LICENSE_KEY: 'zoomcap_license',
  RECORDING_DATA: 'zoomcap_recording_data',
  EDITOR_KEYFRAMES: 'zoomcap_editor_keyframes',
  MOUSE_EVENTS: 'zoomcap_click_events',
} as const

export const DEFAULT_CONFIG: import('../types').RecordingConfig = {
  width: RECORDING.DEFAULT_WIDTH,
  height: RECORDING.DEFAULT_HEIGHT,
  fps: 60,
  videoBitrate: RECORDING.DEFAULT_BITRATE,
  captureAudio: true,
  captureMicrophone: false,
  webcam: {
    enabled: false,
    position: WEBCAM.DEFAULT_POSITION,
    size: WEBCAM.DEFAULT_SIZE,
    borderColor: WEBCAM.DEFAULT_BORDER_COLOR,
    borderWidth: WEBCAM.DEFAULT_BORDER_WIDTH,
  },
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
    followCursor: false,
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
