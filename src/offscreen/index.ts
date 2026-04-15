// ============================================================
// ZoomCap – Offscreen Document
// Direkt-Aufnahme: getDisplayMedia → MediaRecorder → IndexedDB
// Kein Canvas-Compositing – maximale Qualität
// Zoom-Effekte werden im Editor als Post-Processing angewendet
// ============================================================

import type { Message, RecordingConfig } from '@shared/types'
import { RECORDING } from '@shared/constants'
import { saveRecordingBlob, saveWebcamBlob, clearRecordingBlob } from '@shared/utils/RecordingStorage'

// --- State ---
let mediaRecorder: MediaRecorder | null = null
let recordedChunks: Blob[] = []
let displayStream: MediaStream | null = null
let webcamStream: MediaStream | null = null
let webcamRecorder: MediaRecorder | null = null
let webcamChunks: Blob[] = []

// --- Recording Logic ---

async function initRecording(
  sessionId: string,
  config: RecordingConfig,
): Promise<void> {
  // Alte Aufnahme löschen bevor neue startet
  await clearRecordingBlob()

  // Screen-Stream direkt aufnehmen – keine Canvas-Zwischenschicht
  // KEINE width/height Constraints → Chrome nutzt native Bildschirm-Auflösung.
  // ideal-Constraints skalieren auf HiDPI-Displays runter und kosten Qualität.
  displayStream = await navigator.mediaDevices.getDisplayMedia({
    video: {
      frameRate: { ideal: config.fps },
    },
    audio: config.captureAudio,
  })

  // MediaRecorder direkt auf dem Display-Stream – maximale Qualität
  recordedChunks = []
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm;codecs=vp8'

  mediaRecorder = new MediaRecorder(displayStream, {
    mimeType,
    videoBitsPerSecond: config.videoBitrate,
  })

  mediaRecorder.ondataavailable = (event: BlobEvent) => {
    if (event.data.size > 0) {
      recordedChunks.push(event.data)
    }
  }

  mediaRecorder.onstop = () => {
    finishRecording(sessionId)
  }

  // Track-Ende erkennen (User stoppt Screen-Share)
  const videoTracks = displayStream.getVideoTracks()
  if (videoTracks.length === 0) {
    throw new Error('No video track available in display stream')
  }
  videoTracks[0].addEventListener('ended', () => {
    stopRecording()
  })

  mediaRecorder.start(RECORDING.CHUNK_INTERVAL_MS)

  // Webcam parallel aufnehmen (wenn aktiviert)
  if (config.webcam.enabled) {
    try {
      webcamStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: 'user' },
        audio: false,
      })
      webcamChunks = []
      webcamRecorder = new MediaRecorder(webcamStream, { mimeType: 'video/webm;codecs=vp8' })
      webcamRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) webcamChunks.push(event.data)
      }
      webcamRecorder.start(RECORDING.CHUNK_INTERVAL_MS)
    } catch {
      // Webcam nicht verfügbar – kein Fehler, einfach ohne
      webcamStream = null
      webcamRecorder = null
    }
  }
}

function pauseRecording(): void {
  if (mediaRecorder !== null && mediaRecorder.state === 'recording') {
    mediaRecorder.pause()
  }
}

function resumeRecording(): void {
  if (mediaRecorder !== null && mediaRecorder.state === 'paused') {
    mediaRecorder.resume()
  }
}

function stopRecording(): void {
  if (mediaRecorder !== null && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop()
  }
  if (webcamRecorder !== null && webcamRecorder.state !== 'inactive') {
    webcamRecorder.stop()
  }

  if (displayStream !== null) {
    for (const track of displayStream.getTracks()) { track.stop() }
    displayStream = null
  }
  if (webcamStream !== null) {
    for (const track of webcamStream.getTracks()) { track.stop() }
    webcamStream = null
  }
}

function finishRecording(_sessionId: string): void {
  const blob = new Blob(recordedChunks, { type: 'video/webm' })
  recordedChunks = []

  // Webcam-Blob separat speichern (wenn vorhanden)
  const webcamBlob = webcamChunks.length > 0
    ? new Blob(webcamChunks, { type: 'video/webm' })
    : null
  webcamChunks = []

  const saveAll = webcamBlob !== null
    ? Promise.all([saveRecordingBlob(blob), saveWebcamBlob(webcamBlob)])
    : saveRecordingBlob(blob)

  saveAll
    .then(() => {
      const message: Message<undefined> = {
        type: 'RECORDING_COMPLETE',
        payload: undefined,
      }
      chrome.runtime.sendMessage(message).catch(() => {})
    })
    .catch(() => {
      const errMsg: Message<string> = {
        type: 'ERROR',
        payload: 'Failed to save recording to IndexedDB',
      }
      chrome.runtime.sendMessage(errMsg).catch(() => {})
    })
}

// --- Message Handler ---

chrome.runtime.onMessage.addListener(
  (message: Message, _sender, sendResponse: (response: unknown) => void) => {
    switch (message.type) {
      case 'INIT_RECORDING': {
        const payload = message.payload as {
          sessionId: string
          config: RecordingConfig
        }
        initRecording(payload.sessionId, payload.config)
          .then(() => sendResponse({ success: true }))
          .catch((err: unknown) => {
            const errorMessage = err instanceof Error ? err.message : 'Init failed'
            const errMsg: Message<string> = {
              type: 'ERROR',
              payload: errorMessage,
            }
            chrome.runtime.sendMessage(errMsg).catch(() => {})
            sendResponse({ success: false, error: errorMessage })
          })
        return true
      }

      case 'STOP_RECORDING':
        stopRecording()
        sendResponse({ success: true })
        return false

      case 'PAUSE_RECORDING':
        pauseRecording()
        sendResponse({ success: true })
        return false

      case 'RESUME_RECORDING':
        resumeRecording()
        sendResponse({ success: true })
        return false

      default:
        return false
    }
  }
)
