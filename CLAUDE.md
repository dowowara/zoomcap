# ZoomCap – Claude Code Kontext

## Was dieses Projekt ist
Eine Chrome Extension (Manifest V3) die professionelle Screen Recordings
mit cinematic Zoom-Effekten erstellt. Ziel: Kommerzielles Produkt, verkaufbar.

## Stack
- Chrome Extension Manifest V3
- TypeScript strict (KEIN any, KEINE @ts-ignore)
- Webpack 5 als Bundler
- Keine Frontend-Frameworks (vanilla TS/DOM)
- ffmpeg.wasm für MP4-Export

## Chrome Extension Architektur (KRITISCH zu verstehen)

```
background.js (Service Worker)
  └─ Orchestrierung, State, Messaging
  └─ KEIN DOM-Zugriff, KEIN MediaRecorder

offscreen.html/js (Offscreen Document)
  └─ MediaRecorder ← Canvas-Stream
  └─ CanvasCompositor (Zoom + Cursor Overlay)
  └─ ffmpeg.wasm für Export
  └─ Dauerhaft am Leben solange Recording läuft

content.js (Content Script)
  └─ Mouse-Events tracken (mousemove, click)
  └─ Koordinaten normalisiert senden
  └─ Cursor-Visibility-Events

popup.html/js
  └─ Start/Stop Recording UI
  └─ Schnell-Einstellungen
  └─ Status anzeigen

editor.html/js (neue Tab-Seite)
  └─ Timeline mit Zoom-Keyframes
  └─ Preview-Player
  └─ Export-UI
```

## Kommunikation zwischen Teilen
IMMER über chrome.runtime.sendMessage() / chrome.runtime.onMessage
Niemals direkter Zugriff zwischen Extension-Teilen.

Nachrichtenformat: { type: MessageType, payload: T }
Alle MessageTypes in src/shared/types/index.ts definiert.

## Zoom-Engine (das Herzstück)
src/shared/zoom/SpringZoom.ts – Spring-Physics Implementierung
- requestAnimationFrame-basiert, KEIN setTimeout für Animationen
- Spring-Parameter: stiffness (200 default), damping (0.75 default)
- Immer normalisierte Koordinaten (0-1) intern
- Pixelwerte nur am Render-Zeitpunkt berechnen

## Canvas Compositor
src/offscreen/CanvasCompositor.ts
- Nimmt Screen-Stream als Video-Element
- Zeichnet jeden Frame auf Canvas mit Zoom-Transform
- Cursor wird NACH zoom-transform gezeichnet (nicht mitgezoomt)
- canvas.captureStream(fps) → MediaRecorder

## TypeScript-Regeln
- Alle Typen in src/shared/types/index.ts
- Alle Konstanten in src/shared/constants/index.ts
- Kein magic number inline (immer aus constants)
- strictNullChecks: IMMER null-checks
- exactOptionalPropertyTypes: aktiv

## Datei-Konventionen
- src/shared/ → Code der überall genutzt wird
- src/background/ → nur Service Worker Code
- src/offscreen/ → nur Offscreen Document Code
- src/content/ → nur Content Script Code
- src/popup/ → nur Popup UI Code
- src/editor/ → nur Editor UI Code

## Performance-Regeln
- Canvas-Rendering: IMMER requestAnimationFrame, nie setInterval
- Mouse-Events throttlen: max 60/s senden vom Content Script
- Keine großen Objekte in chrome.runtime.sendMessage (max ~64MB)
- Zoom-Keyframes: als Array speichern, NICHT als Map

## Was Claude NICHT tun darf
- NIEMALS chrome.tabCapture.capture() direkt im Service Worker aufrufen
- NIEMALS DOM-Elemente im background.js erstellen
- NIEMALS MediaRecorder im Service Worker starten
- NIEMALS externe APIs ohne explizite Erlaubnis aufrufen
- NIEMALS Credentials oder License Keys in Code schreiben

## Testing-Erwartung
- Zoom-Engine: Unit Tests (jest, kein DOM nötig)
- CanvasCompositor: Unit Tests mit Canvas-Mock
- Message-Handling: Unit Tests
- E2E: Playwright mit Chrome Extension Support

## Build-Commands
npm run build       → Production build
npm run dev         → Watch mode
npm run typecheck   → TypeScript check
npm run lint        → ESLint (0 warnings erlaubt)
npm run test        → Jest

## Nach jeder Änderung
npm run typecheck && npm run lint
