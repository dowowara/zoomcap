---
name: canvas-effect
description: Fügt neue visuelle Effekte zum Canvas Compositor hinzu. Nutze für neue Cursor-Stile, Hintergrund-Effekte, Click-Animations oder Übergänge.
---

# Canvas Effects – ZoomCap

## Datei
src/offscreen/CanvasCompositor.ts

## Render-Reihenfolge (MUSS eingehalten werden)
1. Background (schwarz oder custom)
2. Video-Frame mit Zoom-Transform (ctx.save/restore!)
3. Cursor (ohne Zoom-Transform – erscheint immer in echter Größe)
4. Click-Highlights (ohne Zoom-Transform)
5. Overlay-Elemente (Labels, etc.)

## Kritisch: ctx.save/restore
Zoom-Transform IMMER in ctx.save/restore kapseln.
Cursor NACH ctx.restore zeichnen – nie mittransformieren.

## Performance
- Kein heavy computation in render loop
- Click-Highlights: Array filtern statt neu erstellen
- alpha-Berechnungen: gecachte Werte wenn möglich
- KEINE new Array() in der Render-Schleife

## Neue Effekte hinzufügen
1. State-Variable zur Klasse hinzufügen
2. Trigger-Methode (z.B. handleDoubleClick)
3. In render() nach Cursor-Block zeichnen
4. In destroy() aufräumen
