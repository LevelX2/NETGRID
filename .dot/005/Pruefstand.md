# DOT-005 · Übernommener Prüfstand

## Code und Ursprung

- GitHub-Basis: e874dea3a6f0c87104cb0a06a26c8c45463d5065.
- Übernommener Produktstand: 8506e00d4500b3b6f411f7ac54594c5532709044.
- Herkunft: vollständiger Dot-Patch B auf e7124d87b40d10409cdcf74aaf47353d78953317.
- Originalpatch B: 104.756 Bytes, SHA-256
  637cbf16289d1c9f7e0097aa79734719335e80a496db5c74fb9b198832ec448a.
- 38 Produkt-/Test-/Architekturdateien. 31 Diff-Dateiblöcke sind bytegleich
  zu Patch A; dessen Engine-Nachweise können für diese unveränderten Pfade
  weiterverwendet werden.
- Zusätzlich ergänzt Codex lediglich die Fehlerdiagnose des vorhandenen
  singleResult-Assertions mit Quelle, Sprache, Sicht, Modus und Titeln.
  Die Erwartung genau einer regulären Abschlussmeldung bleibt unverändert.
- CI-/Testregeln liegen in einem getrennten Commit
  713e8891ae41b2e75fde449d58ac9db60219f0d9.

## Bestätigte Nachweise

Patch A bestand lokal mit 49 Webfällen und 43 Engine-/Parameter-/Sichtschutzfällen.
Drei zusätzliche gerenderte Gegenproben waren grün, die Bugmarker-Gegenprobe rot.
Der vollständige Web-Typecheck, I18n (4.913 Schlüssel in DE/EN/FR, 72 Oberflächen)
und Paketgrenzen (4.604 Dateien) waren grün.

Dot meldete für B 8/8 gerenderte Gegen- und Kontrollfälle, 5/5 gemeinsame
Projektionsfälle sowie einen fokussierten strikten Typecheck der betroffenen
Wurzeln und ihrer echten Abhängigkeiten. Die originale Datei B wurde vor
Übernahme anhand Größe und SHA-256 geprüft; Apply und Whitespace sind sauber.

Der neue lokale Fünf-Dateien-Lauf auf dem Produktstand ergab
**56 bestanden / 1 fehlgeschlagen aus 57 Fällen**. Die acht erweiterten
Reviewfälle einschließlich Bugmarker in beiden Sichten und Modi sind grün.
Ebenso Angel Gibson, gemeinsame Projektion und Choice-Progress.
Die normale Ersatzteilkatalog-Zusammenfassung bleibt rot.

Der anschließende Lauf nur dieses Falles bestätigt denselben Fehler:

```text
corepack pnpm --filter @netgrid/web exec vitest run app/chronicle-resolved-choices.test.tsx -t retains.the.public.reveal --maxWorkers=1
```

Quelle 1247, DE, Runner, einfacher Modus: Die öffentliche Suche wird nach
der fertigen Installationszusammenfassung noch einmal separat wiederholt.
Dies ist ein Darstellungsfehler, kein Anlass, den fachlich korrekten Test
auf zwei Meldungen umzuschreiben. Der genaue Isttext steht im Auftrag und
in der Assertion-Ausgabe.

## Noch offen

- Ursache der doppelten Haupterzählung beheben und gleichzeitig unabhängige
  Supplemente erhalten.
- Korrigierten Rückgabekopf gezielt prüfen und durch Codex lokal abnehmen.
- Ein erforderlicher abschließender vollständiger Web-Typecheck wird nach
  den zusammengehörigen Änderungen gebündelt. Auf diesem neuen Stand wurde
  wegen der bereits bekannten funktionalen Regression kein weiterer
  vollständiger lokaler Typecheck gestartet.
- Große CI-Prüfung nur auf manuellen Nutzerstart. Bei Einrichtung des
  Draft-PR keinen großen Lauf auslösen.
- Keine Integration in main, kein Deployment und keine Releasekennzeichnung.

## Einrichtung der manuellen CI

Der Pull-Request-Auslöser wurde nur im Arbeitsbranch aus ci.yml entfernt;
workflow_dispatch und workflow_call bleiben vorhanden. nightly.yml bleibt
unverändert. Der YAML-/Formatcheck mit Prettier ist grün.
Die signierte Paketveröffentlichung bleibt an manuell geprüften geschützten
main gebunden. Spätere Änderungen am Workflow unterliegen erneut dem Review.