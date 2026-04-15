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
