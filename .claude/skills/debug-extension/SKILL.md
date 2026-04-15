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
