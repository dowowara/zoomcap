// ============================================================
// ZoomCap – Editor Entry Point
// Orchestriert PreviewPlayer, Timeline, KeyframeEditor, Export
// ============================================================

import './editor.css'
import { PreviewPlayer } from './PreviewPlayer'
import { Timeline } from './Timeline'
import { KeyframeEditor } from './KeyframeEditor'
import { ExportPipeline } from './ExportPipeline'
import type { ZoomKeyframe, BackgroundConfig, WindowFrameStyle, CropConfig } from '@shared/types'
import { STORAGE_KEYS, ZOOM } from '@shared/constants'
import { GRADIENT_PRESETS } from '@shared/rendering/BackgroundRenderer'
import { loadRecordingBlob } from '@shared/utils/RecordingStorage'
import { CropOverlay } from './CropOverlay'

// --- State ---
let keyframes: ZoomKeyframe[] = []
let selectedKeyframeId: string | null = null
let recordingBlob: Blob | null = null
let videoDurationMs = 0
let currentBgConfig: BackgroundConfig = { type: 'none' }
let trimStartMs = 0
let trimEndMs = 0  // 0 = kein Trim (bis Ende)
let currentCrop: CropConfig | null = null

// --- DOM Refs ---
function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (el === null) throw new Error(`Element #${id} not found`)
  return el as T
}

// --- Components ---
let previewPlayer: PreviewPlayer
let timeline: Timeline
let keyframeEditor: KeyframeEditor
let cropOverlay: CropOverlay | null = null

// --- Toast Notifications ---

function showToast(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
  const container = document.getElementById('toast-container')
  if (container === null) return

  const toast = document.createElement('div')
  toast.className = `toast toast-${type}`
  toast.textContent = message
  container.appendChild(toast)

  setTimeout(() => {
    toast.remove()
  }, 4000)
}

// --- Keyframe State Management ---

function updateKeyframes(updated: ZoomKeyframe[]): void {
  keyframes = [...updated].sort((a, b) => a.timeMs - b.timeMs)
  timeline.setKeyframes(keyframes)
  previewPlayer.setKeyframes(keyframes)
  saveKeyframes()
}

function findKeyframe(id: string): ZoomKeyframe | undefined {
  return keyframes.find((kf) => kf.id === id)
}

function saveKeyframes(): void {
  chrome.storage.local.set({
    [STORAGE_KEYS.EDITOR_KEYFRAMES]: keyframes,
  }).catch(() => {})
}

async function loadKeyframes(): Promise<ZoomKeyframe[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.EDITOR_KEYFRAMES)
  const stored = result[STORAGE_KEYS.EDITOR_KEYFRAMES] as ZoomKeyframe[] | undefined
  return stored ?? []
}

// --- Time Display ---

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const millis = Math.floor(ms % 1000)
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}

function updateTimeDisplay(currentMs: number): void {
  const timeDisplay = getEl<HTMLSpanElement>('time-display')
  timeDisplay.textContent = `${formatTime(currentMs)} / ${formatTime(videoDurationMs)}`
}

// --- Export ---

async function startExport(): Promise<void> {
  if (recordingBlob === null) return

  const overlay = getEl<HTMLDivElement>('export-overlay')
  const fill = getEl<HTMLDivElement>('export-progress-fill')
  const percent = getEl<HTMLSpanElement>('export-percent')
  const errorEl = getEl<HTMLParagraphElement>('export-error')

  overlay.style.display = 'flex'
  fill.style.width = '0%'
  percent.textContent = '0%'
  errorEl.style.display = 'none'

  const pipeline = new ExportPipeline({
    onProgress: (p) => {
      fill.style.width = `${p.percent}%`
      if (p.totalFrames > 0) {
        percent.textContent = `${Math.round(p.percent)}% (${p.framesProcessed}/${p.totalFrames})`
      } else {
        percent.textContent = `${Math.round(p.percent)}%`
      }
    },
    onComplete: (downloadUrl, filename) => {
      ExportPipeline.triggerDownload(downloadUrl, filename)
      showToast(`Exported: ${filename}`, 'success')
      setTimeout(() => {
        overlay.style.display = 'none'
        URL.revokeObjectURL(downloadUrl)
      }, 1000)
    },
    onError: (message) => {
      errorEl.textContent = message
      errorEl.style.display = 'block'
      showToast(message, 'error')
      setTimeout(() => {
        overlay.style.display = 'none'
      }, 5000)
    },
  })

  // MP4 mit Zoom-Keyframes + Cursor exportieren
  const fps = 60
  const mouseResult = await chrome.storage.local.get(STORAGE_KEYS.MOUSE_EVENTS)
  const exportMouseEvents = (mouseResult[STORAGE_KEYS.MOUSE_EVENTS] as Array<{ x: number; y: number; timeMs: number; type: string }> | undefined) ?? []
  pipeline.exportAsMP4(
    recordingBlob, keyframes, fps, exportMouseEvents, currentBgConfig,
    trimStartMs > 0 || (trimEndMs > 0 && trimEndMs < videoDurationMs)
      ? { startMs: trimStartMs, endMs: trimEndMs > 0 ? trimEndMs : videoDurationMs }
      : undefined,
    currentCrop ?? undefined,
  ).catch(() => {
    overlay.style.display = 'none'
  })
}

// --- Init ---

async function init(): Promise<void> {
  const loading = getEl<HTMLDivElement>('loading')
  const editorEl = getEl<HTMLDivElement>('editor')

  // Load recording blob from IndexedDB
  recordingBlob = await loadRecordingBlob()

  if (recordingBlob === null || recordingBlob.size === 0) {
    loading.innerHTML = '<p>No recording found. Record something first.</p>'
    return
  }

  // Init PreviewPlayer
  const previewContainer = getEl<HTMLDivElement>('preview-container')
  previewPlayer = new PreviewPlayer(previewContainer, {
    onTimeUpdate: (timeMs) => {
      timeline.setCurrentTime(timeMs)
      keyframeEditor.setCurrentTime(timeMs)
      updateTimeDisplay(timeMs)
    },
    onDurationReady: (durationMs) => {
      videoDurationMs = durationMs
      timeline.setDuration(durationMs)
      updateTimeDisplay(0)
    },
    onPlayStateChange: (playing) => {
      const playBtn = getEl<HTMLButtonElement>('play-btn')
      playBtn.innerHTML = playing ? '&#9646;&#9646;' : '&#9654;'
    },
  })

  // Init Timeline
  const timelineContainer = getEl<HTMLDivElement>('timeline-container')
  timeline = new Timeline(timelineContainer, {
    onSeek: (timeMs) => {
      previewPlayer.seekTo(timeMs)
      updateTimeDisplay(timeMs)
    },
    onKeyframeSelect: (id) => {
      selectedKeyframeId = id
      timeline.setSelectedKeyframe(id)
      if (id !== null) {
        const kf = findKeyframe(id)
        keyframeEditor.selectKeyframe(kf ?? null)
      } else {
        keyframeEditor.selectKeyframe(null)
      }
    },
    onKeyframeMove: (id, newTimeMs) => {
      const updated = keyframes.map((kf) =>
        kf.id === id ? { ...kf, timeMs: newTimeMs } : kf
      )
      updateKeyframes(updated)
    },
    onKeyframeDelete: (id) => {
      const updated = keyframes.filter((kf) => kf.id !== id)
      updateKeyframes(updated)
      if (selectedKeyframeId === id) {
        selectedKeyframeId = null
        keyframeEditor.selectKeyframe(null)
      }
    },
    onKeyframeToggle: (id) => {
      const updated = keyframes.map((kf) =>
        kf.id === id ? { ...kf, enabled: kf.enabled === false } : kf
      )
      updateKeyframes(updated)
      // Panel aktualisieren wenn dieser Keyframe gerade ausgewählt ist
      if (selectedKeyframeId === id) {
        const toggled = updated.find((kf) => kf.id === id)
        keyframeEditor.selectKeyframe(toggled ?? null)
      }
    },
    onTrimChange: (startMs, endMs) => {
      trimStartMs = startMs
      trimEndMs = endMs
      previewPlayer.setTrim(startMs, endMs)
    },
  })

  // Init KeyframeEditor
  const kfPanel = getEl<HTMLDivElement>('keyframe-panel')
  keyframeEditor = new KeyframeEditor(kfPanel, {
    onKeyframeUpdate: (kf) => {
      const updated = keyframes.map((existing) =>
        existing.id === kf.id ? kf : existing
      )
      updateKeyframes(updated)
      timeline.setSelectedKeyframe(kf.id)
    },
    onKeyframeAdd: (kf) => {
      updateKeyframes([...keyframes, kf])
      selectedKeyframeId = kf.id
      timeline.setSelectedKeyframe(kf.id)
    },
    onKeyframeDelete: (id) => {
      const updated = keyframes.filter((kf) => kf.id !== id)
      updateKeyframes(updated)
      selectedKeyframeId = null
    },
  })

  // Load saved keyframes
  keyframes = await loadKeyframes()
  timeline.setKeyframes(keyframes)
  previewPlayer.setKeyframes(keyframes)

  // Load recorded mouse events for cursor visualization
  const mouseResult = await chrome.storage.local.get(STORAGE_KEYS.MOUSE_EVENTS)
  const mouseEvents = (mouseResult[STORAGE_KEYS.MOUSE_EVENTS] as Array<{ x: number; y: number; timeMs: number; type: string }> | undefined) ?? []
  if (mouseEvents.length > 0) {
    previewPlayer.setMouseEvents(mouseEvents)
  }

  // Load video
  try {
    await previewPlayer.loadVideo(recordingBlob)
  } catch {
    loading.innerHTML = `<p>Video konnte nicht geladen werden (${recordingBlob.size} bytes, ${recordingBlob.type}). Versuche eine neue Aufnahme.</p>`
    loading.style.display = 'flex'
    editorEl.style.display = 'none'
    return
  }

  // Play/Pause button
  const playBtn = getEl<HTMLButtonElement>('play-btn')
  playBtn.addEventListener('click', () => {
    previewPlayer.togglePlayPause()
  })

  // Export button
  const exportBtn = getEl<HTMLButtonElement>('export-btn')
  exportBtn.addEventListener('click', () => {
    startExport()
  })

  // Crop button
  const cropBtn = getEl<HTMLButtonElement>('crop-btn')
  cropBtn.addEventListener('click', () => {
    if (cropOverlay === null) {
      cropOverlay = new CropOverlay(previewContainer, (crop) => {
        currentCrop = crop
        previewPlayer.setCrop(crop)
      })
      cropOverlay.show(previewPlayer.getVideoRect())
      cropBtn.classList.add('btn-active')
    } else {
      cropOverlay.destroy()
      cropOverlay = null
      currentCrop = null
      previewPlayer.setCrop(null)
      cropBtn.classList.remove('btn-active')
    }
  })

  // Auto-Zoom from clicks
  await initAutoZoom()

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Ignoriere Shortcuts wenn ein Input-Element fokussiert ist
    const target = e.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') return

    switch (e.code) {
      case 'Space':
        e.preventDefault()
        previewPlayer.togglePlayPause()
        break
      case 'Delete':
      case 'Backspace':
        if (selectedKeyframeId !== null) {
          const updated = keyframes.filter((kf) => kf.id !== selectedKeyframeId)
          updateKeyframes(updated)
          selectedKeyframeId = null
          keyframeEditor.selectKeyframe(null)
          timeline.setSelectedKeyframe(null)
        }
        break
      case 'ArrowLeft':
        e.preventDefault()
        previewPlayer.seekTo(Math.max(0, previewPlayer.getCurrentTimeMs() - (e.shiftKey ? 5000 : 1000)))
        break
      case 'ArrowRight':
        e.preventDefault()
        previewPlayer.seekTo(Math.min(videoDurationMs, previewPlayer.getCurrentTimeMs() + (e.shiftKey ? 5000 : 1000)))
        break
      case 'KeyK':
        // K = Add Keyframe at current time (like "K"eyframe)
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault()
          const newKf: ZoomKeyframe = {
            id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            timeMs: previewPlayer.getCurrentTimeMs(),
            x: 0.5,
            y: 0.5,
            factor: ZOOM.DEFAULT_FACTOR,
            durationMs: 3000,
            easing: 'spring',
          }
          updateKeyframes([...keyframes, newKf])
          selectedKeyframeId = newKf.id
          timeline.setSelectedKeyframe(newKf.id)
          keyframeEditor.selectKeyframe(newKf)
          showToast('Keyframe added', 'info')
        }
        break
      case 'Home':
        e.preventDefault()
        previewPlayer.seekTo(0)
        break
      case 'End':
        e.preventDefault()
        previewPlayer.seekTo(videoDurationMs)
        break
    }
  })

  // Background picker
  const bgSwatches = document.querySelectorAll<HTMLButtonElement>('.bg-swatch')
  const WINDOW_FRAME_STYLES = new Set<string>(['macos', 'macos-dark', 'browser', 'minimal'])

  bgSwatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      const bgName = swatch.dataset['bg'] ?? 'none'

      // Active state aktualisieren
      bgSwatches.forEach((s) => s.classList.remove('bg-swatch-active'))
      swatch.classList.add('bg-swatch-active')

      // BackgroundConfig erstellen
      if (bgName === 'none') {
        currentBgConfig = { type: 'none' }
      } else if (WINDOW_FRAME_STYLES.has(bgName)) {
        // Window Frame Preset
        currentBgConfig = {
          type: 'window-frame',
          gradient: GRADIENT_PRESETS['midnight'],
          padding: 40,
          borderRadius: 12,
          shadow: true,
          windowFrame: { style: bgName as WindowFrameStyle, url: 'lernazubi.com' },
        }
      } else {
        const gradient = GRADIENT_PRESETS[bgName]
        currentBgConfig = {
          type: 'gradient',
          gradient,
          padding: 40,
          borderRadius: 12,
          shadow: true,
        }
      }

      previewPlayer.setBackgroundConfig(currentBgConfig)
    })
  })

  // Show editor, hide loading
  loading.style.display = 'none'
  editorEl.style.display = 'grid'
  // Canvas-Größe jetzt korrekt berechnen (war während loading-Phase 0)
  previewPlayer.refreshDisplay()

  // Cleanup bei Tab-Schließung – verhindert Memory Leaks
  window.addEventListener('beforeunload', () => {
    previewPlayer.destroy()
    timeline.destroy()
    keyframeEditor.destroy()
    cropOverlay?.destroy()
  })
}

interface MouseEventRecord {
  x: number
  y: number
  timeMs: number
  type: string
}

function buildAutoZoomKeyframes(clicks: MouseEventRecord[]): ZoomKeyframe[] {
  const newKeyframes: ZoomKeyframe[] = []
  let lastTimeMs = -2000

  for (let i = 0; i < clicks.length; i++) {
    const click = clicks[i]
    const timeSinceLast = click.timeMs - lastTimeMs

    // Mindestens 800ms Abstand zwischen Keyframes
    if (timeSinceLast < 800) continue

    // Zoom-Duration: 3000ms = ~500ms rein, ~2000ms halten, ~500ms raus
    newKeyframes.push({
      id: `auto_${Date.now()}_${i}`,
      timeMs: click.timeMs,
      x: click.x,
      y: click.y,
      factor: ZOOM.DEFAULT_FACTOR,
      durationMs: 3000,
      easing: 'spring' as const,
    })
    lastTimeMs = click.timeMs
  }
  return newKeyframes
}

async function initAutoZoom(): Promise<void> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.MOUSE_EVENTS)
  const allEvents = (result[STORAGE_KEYS.MOUSE_EVENTS] as MouseEventRecord[] | undefined) ?? []

  // Nur echte Klick-Events für Auto-Zoom (keine Mouse-Moves)
  const clicks = allEvents.filter((e) => e.type === 'click' || e.type === 'dblclick' || e.type === 'rightclick')

  if (clicks.length === 0) return

  // Frische Session ohne gespeicherte Keyframes → Auto-Zoom sofort anwenden
  if (keyframes.length === 0) {
    const newKeyframes = buildAutoZoomKeyframes(clicks)
    if (newKeyframes.length > 0) {
      updateKeyframes(newKeyframes)
      showToast(`Auto-Zoom: ${newKeyframes.length} Keyframes von Klicks erstellt`, 'success')
    }
    // MOUSE_EVENTS NICHT löschen – werden für Export-Cursor-Rendering benötigt
    return
  }

  // Wenn bereits Keyframes existieren: Button anzeigen für erneutes Anwenden
  const autoZoomBtn = getEl<HTMLButtonElement>('auto-zoom-btn')
  autoZoomBtn.style.display = 'inline-block'
  autoZoomBtn.textContent = `Auto-Zoom (${clicks.length} clicks)`

  autoZoomBtn.addEventListener('click', () => {
    const newKeyframes = buildAutoZoomKeyframes(clicks)
    updateKeyframes([...keyframes, ...newKeyframes])
    showToast(`${newKeyframes.length} Zoom-Keyframes hinzugefügt`, 'success')
    autoZoomBtn.style.display = 'none'
  })
}

document.addEventListener('DOMContentLoaded', () => {
  init().catch((err) => {
    console.error('ZoomCap Editor init error:', err)
    const loading = document.getElementById('loading')
    if (loading !== null) {
      loading.innerHTML = `<p>Error loading editor: ${err instanceof Error ? err.message : 'Unknown error'}</p>`
    }
  })
})
