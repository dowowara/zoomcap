// ============================================================
// ZoomCap – Background Service Worker
// Orchestrierung, State-Management, Messaging-Hub
// KEIN DOM-Zugriff, KEIN MediaRecorder hier
// ============================================================

import type { RecordingState, Message, RecordingConfig, MouseEventData } from '@shared/types'
import { STORAGE_KEYS, DEFAULT_CONFIG } from '@shared/constants'

// --- State (in-memory cache, persistent in chrome.storage.session) ---
let recordingState: RecordingState = 'idle'
let activeSessionId: string | null = null
let activeTabId: number | null = null
let processingTimeout: ReturnType<typeof setTimeout> | null = null
let recordingStartTime = 0
let mouseEvents: Array<{ x: number; y: number; timeMs: number; type: string }> = []
let lastMouseMoveStoreTime = 0
let activeTriggerMode: 'every-click' | 'double-click' | 'manual' = 'every-click'

// --- Helpers ---

function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

async function getRecordingState(): Promise<RecordingState> {
  const result = await chrome.storage.session.get(['recordingState', 'activeSessionId', 'activeTabId'])
  recordingState = (result['recordingState'] as RecordingState | undefined) ?? 'idle'
  activeSessionId = (result['activeSessionId'] as string | undefined) ?? null
  activeTabId = (result['activeTabId'] as number | undefined) ?? null
  return recordingState
}

async function setRecordingState(state: RecordingState): Promise<void> {
  recordingState = state
  await chrome.storage.session.set({
    recordingState: state,
    activeSessionId,
    activeTabId,
  })

  // Badge-Text auf Icon: "REC" während Aufnahme
  if (state === 'recording') {
    await chrome.action.setBadgeText({ text: 'REC' })
    await chrome.action.setBadgeBackgroundColor({ color: '#EF4444' })
  } else if (state === 'processing') {
    await chrome.action.setBadgeText({ text: '...' })
    await chrome.action.setBadgeBackgroundColor({ color: '#FBBF24' })
  } else {
    await chrome.action.setBadgeText({ text: '' })
  }

  // Alle Extension-Teile informieren
  const message: Message<RecordingState> = {
    type: 'RECORDING_STATE_CHANGED',
    payload: state,
  }
  chrome.runtime.sendMessage(message).catch(() => {})
}

async function ensureOffscreenDocument(): Promise<void> {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  })
  if (existingContexts.length > 0) return

  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: [chrome.offscreen.Reason.DISPLAY_MEDIA],
    justification: 'Screen recording with canvas compositing',
  })
}

async function closeOffscreenDocument(): Promise<void> {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  })
  if (existingContexts.length > 0) {
    await chrome.offscreen.closeDocument()
  }
}

async function getConfig(): Promise<RecordingConfig> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.RECORDING_CONFIG)
  const stored = result[STORAGE_KEYS.RECORDING_CONFIG] as Partial<RecordingConfig> | undefined
  // Deep-merge mit Defaults um fehlende Felder nach Updates aufzufüllen
  return {
    ...DEFAULT_CONFIG,
    ...stored,
    webcam: { ...DEFAULT_CONFIG.webcam, ...stored?.webcam },
    zoom: { ...DEFAULT_CONFIG.zoom, ...stored?.zoom },
    cursor: { ...DEFAULT_CONFIG.cursor, ...stored?.cursor },
    background: { ...DEFAULT_CONFIG.background, ...stored?.background },
  }
}

// --- Recording Flow ---

async function startRecording(): Promise<void> {
  const currentState = await getRecordingState()
  if (currentState !== 'idle' && currentState !== 'done' && currentState !== 'error') return

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const tab = tabs[0]
  if (tab?.id === undefined) return

  activeTabId = tab.id
  activeSessionId = generateSessionId()
  await setRecordingState('countdown')

  try {
    await ensureOffscreenDocument()
    const config = await getConfig()

    const initMessage: Message<{ sessionId: string; config: RecordingConfig }> = {
      type: 'INIT_RECORDING',
      payload: { sessionId: activeSessionId, config },
    }
    const response = await chrome.runtime.sendMessage(initMessage) as { success: boolean; error?: string }

    // Prüfe ob Offscreen-Init erfolgreich war (getDisplayMedia akzeptiert)
    if (!response.success) {
      await setRecordingState('idle')
      return
    }

    // Mouse-Tracking starten
    if (activeTabId !== null) {
      const trackMessage: Message<undefined> = {
        type: 'START_MOUSE_TRACKING',
        payload: undefined,
      }
      await chrome.tabs.sendMessage(activeTabId, trackMessage).catch(() => {})
    }

    recordingStartTime = Date.now()
    mouseEvents = []
    lastMouseMoveStoreTime = 0
    activeTriggerMode = config.zoom.triggerMode
    // Alte Editor-Keyframes löschen für frische Session
    await chrome.storage.local.remove([STORAGE_KEYS.EDITOR_KEYFRAMES, STORAGE_KEYS.MOUSE_EVENTS]).catch(() => {})
    await setRecordingState('recording')
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error'
    await setRecordingState('error')
    const errMsg: Message<string> = { type: 'ERROR', payload: errorMessage }
    chrome.runtime.sendMessage(errMsg).catch(() => {})
  }
}

async function pauseRecording(): Promise<void> {
  const currentState = await getRecordingState()
  if (currentState !== 'recording') return

  const msg: Message<undefined> = { type: 'PAUSE_RECORDING', payload: undefined }
  await chrome.runtime.sendMessage(msg)
  await setRecordingState('paused')
}

async function resumeRecording(): Promise<void> {
  const currentState = await getRecordingState()
  if (currentState !== 'paused') return

  const msg: Message<undefined> = { type: 'RESUME_RECORDING', payload: undefined }
  await chrome.runtime.sendMessage(msg)
  await setRecordingState('recording')
}

async function stopRecording(): Promise<void> {
  const currentState = await getRecordingState()
  if (currentState !== 'recording' && currentState !== 'paused') return

  await setRecordingState('processing')

  // Safety-Timeout: wenn RECORDING_COMPLETE nicht kommt, nach 20s Editor trotzdem öffnen
  processingTimeout = setTimeout(() => {
    openEditorAndReset()
  }, 20000)

  try {
    if (activeTabId !== null) {
      const stopTrackMessage: Message<undefined> = {
        type: 'STOP_MOUSE_TRACKING',
        payload: undefined,
      }
      await chrome.tabs.sendMessage(activeTabId, stopTrackMessage).catch(() => {})
    }

    const stopMessage: Message<undefined> = {
      type: 'STOP_RECORDING',
      payload: undefined,
    }
    await chrome.runtime.sendMessage(stopMessage)
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error'
    await setRecordingState('error')
    clearProcessingTimeout()
    const errMsg: Message<string> = { type: 'ERROR', payload: errorMessage }
    chrome.runtime.sendMessage(errMsg).catch(() => {})
  }
}

function clearProcessingTimeout(): void {
  if (processingTimeout !== null) {
    clearTimeout(processingTimeout)
    processingTimeout = null
  }
}

async function openEditorAndReset(): Promise<void> {
  clearProcessingTimeout()
  // Mouse-Events für Cursor-Darstellung + Auto-Zoom im Editor speichern
  // Snapshot erstellen bevor wir leeren (verhindert Race Condition)
  const finalMouseEvents = [...mouseEvents]
  mouseEvents = []
  await chrome.storage.local.set({ [STORAGE_KEYS.MOUSE_EVENTS]: finalMouseEvents }).catch(() => {})
  await setRecordingState('done')
  await closeOffscreenDocument().catch(() => {})
  await chrome.tabs.create({ url: chrome.runtime.getURL('editor.html') })
}

// --- Extension Icon Click → Shortcut zum Stoppen ---

chrome.action.onClicked.addListener(async () => {
  // Feuert nur wenn kein Popup gesetzt ist (Fallback)
  const state = await getRecordingState()
  if (state === 'recording' || state === 'paused') {
    await stopRecording()
  }
})

// --- onInstalled ---

chrome.runtime.onInstalled.addListener(async () => {
  const initialState: RecordingState = 'idle'
  await chrome.storage.session.set({
    recordingState: initialState,
    activeSessionId: null,
    activeTabId: null,
  })
  await chrome.action.setBadgeText({ text: '' })
})

// --- Message Handler ---

chrome.runtime.onMessage.addListener(
  (message: Message, _sender, sendResponse: (response: unknown) => void) => {
    switch (message.type) {
      case 'GET_RECORDING_STATE':
        getRecordingState()
          .then((state) => sendResponse({ state, sessionId: activeSessionId, recordingStartTime }))
          .catch(() => sendResponse({ state: 'idle', sessionId: null, recordingStartTime: 0 }))
        return true

      case 'START_RECORDING':
        startRecording().then(() => sendResponse({ success: true })).catch(() => sendResponse({ success: false }))
        return true

      case 'STOP_RECORDING':
        stopRecording().then(() => sendResponse({ success: true })).catch(() => sendResponse({ success: false }))
        return true

      case 'PAUSE_RECORDING':
        pauseRecording().then(() => sendResponse({ success: true })).catch(() => sendResponse({ success: false }))
        return true

      case 'RESUME_RECORDING':
        resumeRecording().then(() => sendResponse({ success: true })).catch(() => sendResponse({ success: false }))
        return true

      case 'MOUSE_EVENT': {
        if (recordingState !== 'recording') return false
        const mouseData = message.payload as MouseEventData
        // Validate payload hat alle nötigen Felder
        if (typeof mouseData?.x !== 'number' || typeof mouseData?.y !== 'number' ||
            typeof mouseData?.viewportWidth !== 'number' || typeof mouseData?.viewportHeight !== 'number') {
          return false
        }

        const timeMs = Date.now() - recordingStartTime
        const vw = Math.max(1, mouseData.viewportWidth)
        const vh = Math.max(1, mouseData.viewportHeight)
        const normalizedX = Math.max(0, Math.min(1, mouseData.x / vw))
        const normalizedY = Math.max(0, Math.min(1, mouseData.y / vh))

        // Klick-Events basierend auf triggerMode filtern
        const isClick = mouseData.type === 'click' || mouseData.type === 'dblclick'
        const shouldStoreClick =
          activeTriggerMode === 'every-click' && isClick ||
          activeTriggerMode === 'double-click' && mouseData.type === 'dblclick' ||
          mouseData.type === 'rightclick'

        if (shouldStoreClick) {
          mouseEvents.push({ x: normalizedX, y: normalizedY, timeMs, type: mouseData.type })
        }
        // Mouse-Moves immer speichern (für Cursor-Darstellung)
        if (mouseData.type === 'move') {
          // Mouse-Moves throttled speichern (max 30/s für Cursor-Darstellung)
          if (timeMs - lastMouseMoveStoreTime >= 33) {
            mouseEvents.push({ x: normalizedX, y: normalizedY, timeMs, type: 'move' })
            lastMouseMoveStoreTime = timeMs
          }
        }
        return false
      }

      case 'RECORDING_COMPLETE': {
        openEditorAndReset()
          .then(() => sendResponse({ success: true }))
          .catch(() => sendResponse({ success: false }))
        return true
      }

      case 'ERROR': {
        clearProcessingTimeout()
        setRecordingState('error').catch(() => {})
        return false
      }

      default:
        return false
    }
  }
)

// --- State beim SW-Start aus Session Storage laden ---
// Service Worker kann jederzeit sterben und neu starten.
// In-memory State muss immer aus Storage restauriert werden.

getRecordingState().then((state) => {
  // Stuck states nach SW-Restart bereinigen
  if (state === 'countdown' || state === 'processing') {
    setRecordingState('idle').catch(() => {})
  }
  // Recording State kann nicht über SW-Restart überleben
  // (MediaRecorder lebt im Offscreen Document, nicht im SW)
  if (state === 'recording' || state === 'paused') {
    closeOffscreenDocument()
      .then(() => setRecordingState('idle'))
      .catch(() => setRecordingState('idle').catch(() => {}))
  }
}).catch(() => {})
