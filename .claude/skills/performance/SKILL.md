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
