---
name: zoom-engine
description: Erweitert oder debuggt die Spring-Zoom-Engine. Nutze wenn Zoom-Verhalten angepasst, neue Easing-Kurven hinzugefügt oder Zoom-Bugs gefixt werden sollen.
---

# Zoom Engine – ZoomCap

## Dateien
- src/shared/zoom/SpringZoom.ts → Haupt-Engine
- src/shared/constants/index.ts → ZOOM-Konstanten

## Spring-Physik
Die Engine nutzt kritisch-gedämpfte Feder-Simulation:
- springForce = -stiffness * (current - target)
- dampingForce = -damping * velocity
- acceleration = springForce + dampingForce
- Max deltaS: 64ms (verhindert tunneling bei Tab-Switch)

## Standard-Presets (alle in ZOOM-Konstanten)
- Schnell: stiffness 300, damping 0.9
- Standard: stiffness 200, damping 0.75
- Weich: stiffness 120, damping 0.6

## Wichtige Regeln
- IMMER requestAnimationFrame – niemals setInterval/setTimeout für Animation
- Koordinaten intern normalisiert (0-1), Pixel erst beim Render
- Loop stoppt wenn alle Werte < ZOOM.EPSILON
- destroy() muss immer aufgerufen werden (Memory Leak vermeiden)

## Tests
tests/unit/SpringZoom.test.ts – alle Änderungen mit Tests absichern
