# ZoomCap – Extension testen

## Voraussetzungen
- Google Chrome (Version 116+)
- Node.js 18+
- `npm run build` muss fehlerfrei durchlaufen

## Extension laden

1. Chrome öffnen, `chrome://extensions/` aufrufen
2. **Entwicklermodus** aktivieren (Toggle oben rechts)
3. **"Entpackte Erweiterung laden"** klicken
4. Den `dist/` Ordner des Projekts auswählen
5. ZoomCap erscheint in der Extension-Liste

## Extension-Icon in Toolbar pinnen

1. Puzzle-Icon in der Chrome-Toolbar klicken
2. ZoomCap Pin-Icon klicken → Icon erscheint in der Toolbar

## Recording starten

1. Einen beliebigen Tab öffnen (z.B. eine Webseite)
2. **ZoomCap-Icon** in der Toolbar klicken → Popup öffnet sich
3. Optional: FPS, Zoom-Faktor und Trigger-Mode einstellen
4. **"Start Recording"** klicken
5. Chrome zeigt den **Tab-Auswahl-Dialog** → gewünschten Tab auswählen
6. Recording läuft – Button wird rot ("Stop Recording")

## Recording stoppen

1. **ZoomCap-Icon** klicken → Recording stoppt direkt (kein Popup)
2. Alternativ: Tab-Share in Chrome beenden (über den blauen "Sharing"-Indikator)
3. Status wechselt zu "Processing..."
4. **Editor-Tab** öffnet sich automatisch

## Editor verwenden

1. Video-Preview links zeigt die Aufnahme
2. **Space** drücken → Play/Pause
3. Timeline unten: Klicken zum Springen, Playhead ziehen
4. **"Add Keyframe"** Button rechts → Zoom-Keyframe an aktueller Position
5. Keyframe auf Timeline ziehen zum Verschieben
6. Keyframe rechtsklicken zum Löschen
7. Keyframe-Properties rechts editieren (Factor, Duration, X/Y, Easing)
8. **"Export MP4"** klicken → Download startet

## Häufige Probleme

### Extension wird nicht geladen
- Sicherstellen dass `dist/` Ordner ausgewählt wird (nicht das Projekt-Root)
- `npm run build` nochmal ausführen

### "Service Worker (Inactive)"
- Normal! Chrome deaktiviert den SW bei Inaktivität. Er wird bei Bedarf neu gestartet.

### Recording startet nicht
- Tab muss im Vordergrund sein
- Seite muss eine echte URL haben (nicht `chrome://` oder `chrome-extension://`)

### Kein Sound in der Aufnahme
- Audio-Capture muss im Tab-Share-Dialog erlaubt werden

## Nach Code-Änderungen

1. `npm run build` ausführen
2. `chrome://extensions/` → ZoomCap → **Aktualisieren** (Refresh-Icon) klicken
3. Offene Popup/Editor-Tabs schließen und neu öffnen
