# Repeat Intrusion Patterns: Restpaket, Gruppe 4

Dieser Arbeitsstand wird erst als vollständige Gruppe in den gemeinsamen Entwurfs-PR #29 übernommen.

## RIP-R014 · Dauerzugriff / Perpetual Access (1301)

Gedruckte Quelle: Runner S. 2, Z. 2, Sp. 2. Programm ohne Untertyp; Installation 0, 1 MU, selten. Nur neu zu vergebende RIP-Marker werden umgelenkt. Existierende Marker, andere Markersorten und Entfernen von Markern sind unverändert. Mehrere aktive Kopien wenden den Ersatz je Platzierung genau einmal an; die zuerst installierte noch aktive Kopie erhält den Marker. Eine umgelenkte Platzierung löst den Ersatz nicht erneut aus. Die Kopie bleibt auch mit fünf Markern bis zum tatsächlichen Runende im Spiel; erst dort prüft sie ihre aktuelle Markermenge und benutzt die normale, verhinderbare Programmtrash-Abwicklung.

Mit Musterentwicklung werden zwei unterschiedliche Zielplatzierungen nachweislich einzeln auf dieselbe Kopie umgeleitet. Vier Marker am Runende genügen nicht; bei fünf bleibt die zweite Kopie unberührt. Labyrinth markiert einen tatsächlich noch installierten verwendeten Breaker, aber nicht Icepick nach dessen Rückkehr auf die Hand. Ein absichtlich abgeschalteter Ersatz im isolierten Test ließ drei der vier ursprünglichen Gegenproben wie vorgesehen rot werden; dieser Testeingriff ist nicht Teil des Produktcodes.

Die native Runner-KI bindet die echte kostenlose Installation als Vorbereitung gegen sichtbares, gerezztes markierendes ICE, statt einen Credit zu nehmen. Sie erhält diesen besonderen Entscheidungsgrund nicht aus einem verdeckten ICE. Die echte Spielchronik zeigt Ursache, ursprüngliches Ziel, Empfänger, Betrag und neuen Bestand sowie den tatsächlichen Trash am Runende aus beiden Perspektiven (DE, EN und FR).

[Bildoriginal](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-r014.png) (unverändertes natives PNG mit Herkunftsmetadaten, SHA-256 `05546958cc0bbc42560513d2b292b8165aaa18fe09e14c4581afd524b09f4e35`). [DE](../../../data/local-assets/card-images/generated-repeat-intrusion-patterns/repeat_intrusion_patterns_rip-r014-de-a5a9483c75f484e1.webp) · [EN](../../../data/local-assets/card-images/generated-repeat-intrusion-patterns/repeat_intrusion_patterns_rip-r014-en-872962417e76684b.webp). Violett-oranger Zweifarben-Siebdruck mit flacher Aufsicht. Das Kollisionsmotiv, die vollständige Programmart, null Kosten, 1 MU und der Regeltext sind in Klein- und Großansicht überprüft. Kein Icebreaker und keine Stärkezahl.

Lokale Einzelabnahme: 50 Engine-/Replay-Tests in der Kombination mit Labyrinth, den Zugriffseffekten und sequenziellen Runend-Effekten; zusätzlich fünf direkte Kartenfälle einschließlich Jack-out. 273 KI-/Katalog-/Deck-/Server-Tests und der gezielte Nachlauf für beide KI-Schutzmechaniken. 139 Web-Tests; 280 RIP-Vollkarten und 891 aktive Displaykarten über zwölf Bildfamilien. Struktur- und Metadatenprüfungen liefen durch.
