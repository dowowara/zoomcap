---
name: new-feature
description: Fügt ein neues Feature zu ZoomCap hinzu. Nutze bei neuen Recording-Modi, UI-Features oder Export-Optionen.
---

# New Feature – ZoomCap

## Checkliste für jedes neue Feature

1. Types in src/shared/types/index.ts erweitern
2. Konstanten in src/shared/constants/index.ts ergänzen
3. MessageType wenn nötig hinzufügen
4. Implementation:
   - background.js: Orchestrierung
   - offscreen.js: Media/Canvas Arbeit
   - content.js: Page-Events
   - popup.js: UI
5. Unit Tests schreiben
6. CLAUDE.md aktualisieren wenn neue Architektur-Entscheidungen

## Manifest V3 Checklist
- Neue Permission in manifest.json?
- DOM-Arbeit im Offscreen Document?
- Messaging via chrome.runtime?
- State in chrome.storage (nicht in-memory im SW)?

## Keine direkten Imports zwischen Extension-Teilen
background.js importiert NICHT aus offscreen/
Kommunikation NUR via Messages.
