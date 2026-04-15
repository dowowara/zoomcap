Prüfe ob die Extension-Architektur korrekt eingehalten wird:

1. Gibt es DOM-Zugriffe in background.js? (verboten)
2. Gibt es MediaRecorder außerhalb offscreen.js? (verboten)
3. Werden Messages korrekt typisiert? (MessageType enum)
4. Gibt es direkte Imports zwischen Extension-Teilen? (verboten)
5. Werden alle Event-Listener in destroy() aufgeräumt?

Berichte Verstöße mit Datei + Zeile.
