// ============================================================
// ZoomCap – Content Script
// Mouse-Events tracken und an Background weiterleiten
// Kein DOM-Rendering, nur Event-Capture
// ============================================================

import type { Message, MouseEventData } from '@shared/types'

// --- Throttle ---

const MOUSE_THROTTLE_MS = 1000 / 60 // 60 Events/s
const DBLCLICK_THRESHOLD_MS = 400 // Max ms zwischen zwei Klicks für Doppelklick

let isTracking = false
let abortController: AbortController | null = null
let lastMouseSendTime = 0
let lastClickTime = 0
let lastClickX = 0
let lastClickY = 0

function isExtensionContextValid(): boolean {
  try {
    // chrome.runtime.id wird undefined wenn Extension reloaded wird
    // In manchen Chrome-Versionen wird chrome.runtime selbst undefined
    return !!(chrome?.runtime?.id)
  } catch {
    return false
  }
}

function sendMouseEvent(data: MouseEventData): void {
  if (!isExtensionContextValid()) {
    // Extension-Kontext ungültig: Tracking beenden um weitere Fehler zu vermeiden
    stopTracking()
    return
  }
  try {
    const message: Message<MouseEventData> = {
      type: 'MOUSE_EVENT',
      payload: data,
    }
    chrome.runtime.sendMessage(message).catch(() => {})
  } catch {
    // Extension-Kontext wurde während des Calls ungültig
    stopTracking()
  }
}

function onMouseMove(e: MouseEvent): void {
  const now = performance.now()
  if (now - lastMouseSendTime < MOUSE_THROTTLE_MS) return
  lastMouseSendTime = now

  sendMouseEvent({
    x: e.clientX,
    y: e.clientY,
    type: 'move',
    timestamp: Date.now(),
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  })
}

function onClick(e: MouseEvent): void {
  const now = Date.now()
  const dx = Math.abs(e.clientX - lastClickX)
  const dy = Math.abs(e.clientY - lastClickY)
  const timeSinceLastClick = now - lastClickTime

  // Doppelklick-Erkennung: zwei Klicks < 400ms und < 30px Abstand
  const isDblClick = timeSinceLastClick < DBLCLICK_THRESHOLD_MS && dx < 30 && dy < 30

  sendMouseEvent({
    x: e.clientX,
    y: e.clientY,
    type: isDblClick ? 'dblclick' : 'click',
    timestamp: now,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  })

  lastClickTime = now
  lastClickX = e.clientX
  lastClickY = e.clientY
}

function onContextMenu(e: MouseEvent): void {
  sendMouseEvent({
    x: e.clientX,
    y: e.clientY,
    type: 'rightclick',
    timestamp: Date.now(),
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  })
}

// --- Tracking Lifecycle ---

function startTracking(): void {
  if (isTracking) return
  isTracking = true
  lastClickTime = 0
  lastClickX = 0
  lastClickY = 0

  abortController = new AbortController()
  const { signal } = abortController

  document.addEventListener('mousemove', onMouseMove, { signal, passive: true })
  document.addEventListener('click', onClick, { signal, passive: true })
  document.addEventListener('contextmenu', onContextMenu, { signal, passive: true })
}

function stopTracking(): void {
  if (!isTracking) return
  isTracking = false

  if (abortController !== null) {
    abortController.abort()
    abortController = null
  }

  lastMouseSendTime = 0
}

// --- Message Listener ---
// try-catch: chrome.runtime kann in seltenen Fällen beim Laden undefined sein

try {
  chrome.runtime.onMessage.addListener(
    (message: Message, _sender, sendResponse: (response: unknown) => void) => {
      switch (message.type) {
        case 'START_MOUSE_TRACKING':
          startTracking()
          sendResponse({ success: true })
          return false

        case 'STOP_MOUSE_TRACKING':
          stopTracking()
          sendResponse({ success: true })
          return false

        default:
          return false
      }
    }
  )
} catch {
  // Extension-Kontext beim Laden nicht verfügbar
}
