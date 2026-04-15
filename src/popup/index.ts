// ============================================================
// ZoomCap – Popup UI
// Start/Stop, Recording-Timer, Schnell-Einstellungen
// ============================================================

import './popup.css'
import type { RecordingState, RecordingConfig, Message, ZoomConfig } from '@shared/types'
import { STORAGE_KEYS, DEFAULT_CONFIG, ZOOM, RECORDING } from '@shared/constants'

// --- DOM Elements ---

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (el === null) throw new Error(`Element #${id} not found`)
  return el as T
}

// --- State ---

let currentState: RecordingState = 'idle'
let recordingStartTime = 0
let timerInterval: ReturnType<typeof setInterval> | null = null

// --- Timer ---

function startTimer(): void {
  // Nur überschreiben wenn noch nicht gesetzt (z.B. vom Background)
  if (recordingStartTime === 0) {
    recordingStartTime = Date.now()
  }
  updateTimerDisplay()
  timerInterval = setInterval(updateTimerDisplay, 500)
}

function stopTimer(): void {
  if (timerInterval !== null) {
    clearInterval(timerInterval)
    timerInterval = null
  }
}

function updateTimerDisplay(): void {
  const elapsed = Date.now() - recordingStartTime
  const totalSec = Math.floor(elapsed / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  const timerEl = document.getElementById('rec-timer')
  if (timerEl !== null) {
    timerEl.textContent = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }
}

// --- UI Update ---

function updateUI(state: RecordingState): void {
  currentState = state

  const idleView = getElement<HTMLDivElement>('idle-view')
  const recordingView = getElement<HTMLDivElement>('recording-view')
  const processingView = getElement<HTMLDivElement>('processing-view')
  const statusText = getElement<HTMLSpanElement>('status-text')

  // Alle Views ausblenden
  idleView.style.display = 'none'
  recordingView.style.display = 'none'
  processingView.style.display = 'none'

  switch (state) {
    case 'idle':
    case 'done':
    case 'error':
      idleView.style.display = 'block'
      stopTimer()
      break
    case 'countdown':
      processingView.style.display = 'block'
      break
    case 'recording':
      recordingView.style.display = 'block'
      if (timerInterval === null) {
        startTimer()
      }
      updatePauseButton(false)
      break
    case 'paused':
      recordingView.style.display = 'block'
      stopTimer()
      updatePauseButton(true)
      break
    case 'processing':
      processingView.style.display = 'block'
      stopTimer()
      break
  }

  const statusLabels: Record<RecordingState, string> = {
    idle: 'Ready',
    countdown: 'Starting...',
    recording: 'Recording',
    paused: 'Paused',
    processing: 'Saving...',
    done: 'Done!',
    error: 'Error',
  }
  statusText.textContent = statusLabels[state]
  statusText.className = `status status-${state}`
}

function updatePauseButton(isPaused: boolean): void {
  const pauseBtn = document.getElementById('pause-btn')
  const recDot = document.getElementById('rec-dot')
  if (pauseBtn !== null) {
    pauseBtn.textContent = isPaused ? 'Resume' : 'Pause'
  }
  if (recDot !== null) {
    recDot.classList.toggle('paused', isPaused)
  }
}

// --- Settings ---

async function loadSettings(): Promise<void> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.RECORDING_CONFIG)
  // Merge mit DEFAULT_CONFIG um fehlende Felder (z.B. nach Update) aufzufüllen
  const stored = result[STORAGE_KEYS.RECORDING_CONFIG] as Partial<RecordingConfig> | undefined
  const config: RecordingConfig = {
    ...DEFAULT_CONFIG,
    ...stored,
    webcam: { ...DEFAULT_CONFIG.webcam, ...stored?.webcam },
    zoom: { ...DEFAULT_CONFIG.zoom, ...stored?.zoom },
    cursor: { ...DEFAULT_CONFIG.cursor, ...stored?.cursor },
    background: { ...DEFAULT_CONFIG.background, ...stored?.background },
  }

  const fpsSelect = getElement<HTMLSelectElement>('fps-select')
  const resolutionSelect = getElement<HTMLSelectElement>('resolution-select')
  const qualitySelect = getElement<HTMLSelectElement>('quality-select')
  const audioToggle = getElement<HTMLInputElement>('audio-toggle')
  const zoomSlider = getElement<HTMLInputElement>('zoom-factor')
  const zoomValue = getElement<HTMLSpanElement>('zoom-value')
  const triggerSelect = getElement<HTMLSelectElement>('trigger-mode')

  fpsSelect.value = String(config.fps)
  // Resolution: wenn gespeicherter Wert nicht in den Optionen → "auto"
  const resValue = `${config.width}x${config.height}`
  const resOption = resolutionSelect.querySelector(`option[value="${resValue}"]`)
  resolutionSelect.value = resOption !== null ? resValue : (config.width === 0 ? 'auto' : '1920x1080')
  qualitySelect.value = String(config.videoBitrate)
  audioToggle.checked = config.captureAudio
  getElement<HTMLInputElement>('webcam-toggle').checked = config.webcam.enabled
  zoomSlider.value = String(config.zoom.factor)
  zoomValue.textContent = `${config.zoom.factor}x`
  triggerSelect.value = config.zoom.triggerMode
}

async function saveSettings(): Promise<void> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.RECORDING_CONFIG)
  const config: RecordingConfig = (result[STORAGE_KEYS.RECORDING_CONFIG] as RecordingConfig | undefined) ?? { ...DEFAULT_CONFIG }

  const fpsSelect = getElement<HTMLSelectElement>('fps-select')
  const resolutionSelect = getElement<HTMLSelectElement>('resolution-select')
  const qualitySelect = getElement<HTMLSelectElement>('quality-select')
  const audioToggle = getElement<HTMLInputElement>('audio-toggle')
  const zoomSlider = getElement<HTMLInputElement>('zoom-factor')
  const triggerSelect = getElement<HTMLSelectElement>('trigger-mode')

  const fpsValue = Number(fpsSelect.value)
  config.fps = fpsValue === 30 ? 30 : 60

  // Resolution
  const resValue = resolutionSelect.value
  if (resValue === 'auto') {
    config.width = 0
    config.height = 0
  } else {
    const parts = resValue.split('x').map(Number)
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1]) && parts[0] > 0 && parts[1] > 0) {
      config.width = parts[0]
      config.height = parts[1]
    } else {
      config.width = RECORDING.DEFAULT_WIDTH
      config.height = RECORDING.DEFAULT_HEIGHT
    }
  }

  // Quality/Bitrate
  config.videoBitrate = Number(qualitySelect.value)

  // Audio + Webcam
  config.captureAudio = audioToggle.checked
  config.webcam = { ...config.webcam, enabled: getElement<HTMLInputElement>('webcam-toggle').checked }

  // Zoom
  const zoomFactor = parseFloat(zoomSlider.value)
  config.zoom = {
    ...config.zoom,
    factor: Math.max(ZOOM.MIN_FACTOR, Math.min(ZOOM.MAX_FACTOR, zoomFactor)),
    triggerMode: triggerSelect.value as ZoomConfig['triggerMode'],
  }

  await chrome.storage.local.set({ [STORAGE_KEYS.RECORDING_CONFIG]: config })
}

// --- Init ---

async function init(): Promise<void> {
  // State vom Background holen
  const response = await chrome.runtime.sendMessage({
    type: 'GET_RECORDING_STATE',
    payload: undefined,
  } satisfies Message<undefined>) as { state: RecordingState; recordingStartTime?: number }
  // Timer mit echtem Startzeitpunkt initialisieren
  if (response.recordingStartTime !== undefined && response.recordingStartTime > 0) {
    recordingStartTime = response.recordingStartTime
  }
  updateUI(response.state)

  // Settings laden
  await loadSettings()

  // Start Button
  const recordBtn = getElement<HTMLButtonElement>('record-btn')
  recordBtn.addEventListener('click', async () => {
    if (currentState === 'idle' || currentState === 'done' || currentState === 'error') {
      await saveSettings()
      await chrome.runtime.sendMessage({
        type: 'START_RECORDING',
        payload: undefined,
      } satisfies Message<undefined>)
    }
  })

  // Pause/Resume Button
  const pauseBtn = getElement<HTMLButtonElement>('pause-btn')
  pauseBtn.addEventListener('click', async () => {
    if (currentState === 'recording') {
      await chrome.runtime.sendMessage({
        type: 'PAUSE_RECORDING',
        payload: undefined,
      } satisfies Message<undefined>)
    } else if (currentState === 'paused') {
      await chrome.runtime.sendMessage({
        type: 'RESUME_RECORDING',
        payload: undefined,
      } satisfies Message<undefined>)
    }
  })

  // Stop Button
  const stopBtn = getElement<HTMLButtonElement>('stop-btn')
  stopBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({
      type: 'STOP_RECORDING',
      payload: undefined,
    } satisfies Message<undefined>)
  })

  // Zoom-Slider live update
  const zoomSlider = getElement<HTMLInputElement>('zoom-factor')
  const zoomValue = getElement<HTMLSpanElement>('zoom-value')
  zoomSlider.addEventListener('input', () => {
    zoomValue.textContent = `${zoomSlider.value}x`
  })
  zoomSlider.addEventListener('change', () => {
    saveSettings().catch(() => {})
  })

  // Alle Settings speichern bei Änderung
  for (const id of ['fps-select', 'resolution-select', 'quality-select', 'trigger-mode']) {
    getElement<HTMLSelectElement>(id).addEventListener('change', () => {
      saveSettings().catch(() => {})
    })
  }
  for (const toggleId of ['audio-toggle', 'webcam-toggle']) {
    getElement<HTMLInputElement>(toggleId).addEventListener('change', () => {
      saveSettings().catch(() => {})
    })
  }

  // State-Änderungen lauschen
  chrome.runtime.onMessage.addListener((message: Message) => {
    if (message.type === 'RECORDING_STATE_CHANGED') {
      updateUI(message.payload as RecordingState)
    }
  })
}

document.addEventListener('DOMContentLoaded', () => {
  init().catch((err) => {
    console.error('ZoomCap Popup init error:', err)
  })
})
