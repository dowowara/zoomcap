# ZoomCap – Architektur-Übersicht

## Extension-Teile und ihre Rollen

```
┌─────────────────────────────────────────────────────┐
│                  CHROME BROWSER                       │
│                                                       │
│  ┌──────────────┐    Messages    ┌────────────────┐  │
│  │  background  │◄──────────────►│    offscreen   │  │
│  │ (SW, kein   │                │ (DOM, Canvas,  │  │
│  │  DOM)        │                │  MediaRecorder)│  │
│  └──────┬───────┘                └───────┬────────┘  │
│         │ Messages                       │           │
│         ▼                                │           │
│  ┌──────────────┐                        │           │
│  │    popup     │                        │           │
│  │  (UI, 800px) │                        │           │
│  └──────────────┘                        │           │
│                                          │           │
│  ┌──────────────┐    Messages            │           │
│  │   content    │────────────────────────┘           │
│  │  (auf jeder  │ Mouse-Events                       │
│  │   Seite)     │                                    │
│  └──────────────┘                                    │
│                                                       │
│  ┌──────────────────────────────────────────────┐    │
│  │              editor (neue Tab-Seite)          │    │
│  │  Timeline | Keyframes | Preview | Export      │    │
│  └──────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

## Datenfluss bei Recording

1. User klickt "Record" in Popup
2. Popup → background: START_RECORDING
3. Background: Offscreen Document erstellen
4. Background → Offscreen: INIT_RECORDING mit Config
5. Offscreen: getDisplayMedia() aufrufen
6. Offscreen: CanvasCompositor starten
7. Offscreen: MediaRecorder auf Canvas-Stream starten
8. Background → Content: START_MOUSE_TRACKING
9. Content: Mouse-Events sammeln und senden
10. Content → Offscreen: MOUSE_EVENT (via background)
11. Offscreen: CanvasCompositor.handleMouseEvent()
12. User klickt "Stop"
13. Popup → background: STOP_RECORDING
14. Background → Offscreen: STOP_RECORDING
15. Offscreen: MediaRecorder.stop()
16. Offscreen: Chunks zu Blob zusammensetzen
17. Offscreen → Background: RECORDING_COMPLETE
18. Background: Editor-Tab öffnen
19. Editor: Video laden, Timeline anzeigen
