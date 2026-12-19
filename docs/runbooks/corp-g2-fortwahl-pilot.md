# DOT-001: G2-Pilot mit Fortwahl

Diese Offline-Serie benutzt ausschließlich die 80 freigegebenen
Entwicklungsursprünge unter `.dot/001`. Produktbasis ist
`3c8970b2f5331ce51f7b590232f9f694796b2194`. Der historische G2-Einstieg
und unabhängige Testdaten sind nicht Teil dieses Piloten. Keine
Modellgewichte werden trainiert oder aktiviert.

## Vorprüfung und leere Sicherung

Vom Checkout des freigegebenen ausführbaren Code-Commits auf Linux:

```bash
export TZ=UTC
corepack pnpm install --frozen-lockfile
D=/absolut/ausserhalb/des/code-checkouts
mkdir -m 700 "$D"
P=scripts/corp-g2-fortwahl.mts
node --import tsx "$P" verify "$D"
node --import tsx "$P" init "$D" "$(git rev-parse HEAD)"
node --import tsx "$P" restore "$D"
python scripts/corp-g2-fortwahl-export.py stage "$D" /neue/export-stufe --controller "$(git rev-parse HEAD)" --completed 0
```

Der native Restore überprüft Journal, Payload-Bindung und Replay-Endhash.
Der getrennte Export prüft freigegebene Pfade, die Entpackung der Belege,
Start-, Listen- und Variantenzuordnung sowie Ausschlussfelder. Er nimmt
keine privaten Logs, Quellenarbeitsverzeichnisse oder unfertigen Belege
mit. Vor jedem Export erst native Restore-Prüfung; unbekannte Belege nicht
veröffentlichen. Daten einzeln und unverändert unter
`training/corp/g2-3c8970b2f5-fortwahl-v1/` in den vorgesehenen Daten-Draft
sichern. Geänderte Ergebnisdateien nicht überschreiben.

## Öffentlichen Stand wiederherstellen und fortsetzen

1. Freigegebenen Code und den exakten, bestätigten Daten-Commit frisch aus
   GitHub beziehen. Sicherstellen, dass Code, Manifest und Index
   denselben Ausführungscommit nennen. Jeweils die tatsächlichen
   Remote-Branch- und PR-Heads abgleichen.
2. In einem neuen privaten Arbeitsverzeichnis aus dem eingecheckten
   Unterordner wiederherstellen:
   `python scripts/corp-g2-fortwahl-export.py restore DATENPFAD NEUES_PRIVATVERZEICHNIS`.
   Die Dateien müssen SHA-256, POSIX-Rechte und Bindung bestehen.
3. `node --import tsx scripts/corp-g2-fortwahl.mts restore NEUES_PRIVATVERZEICHNIS`.
   Fertige Ursprünge, Versuchszahl und aufgewendetes Budget gegen Index
   abgleichen. Nur wenn sicher kein Worker mehr läuft, eine offene
   Reservierung mit `recover ... confirmed-no-worker` behandeln.
4. Zum Start `node --import tsx "$P" run "$D" BESTÄTIGTER_DATEN_SHA 1`.
   Nach Ursprung 1 sofort sichern und separat neu wiederherstellen.
   Erst nach erfolgreicher kalter Wiederaufnahme als eigenen
   Daten-Commit indexieren. Ohne echten Nachweis niemals `--restored`
   setzen. Danach am jeweiligen GitHub-Stand in festen Präfixen bis
   5, 10, 15 usw. maximal bis 80 fortsetzen. Jeder Start prüft den
   tatsächlichen Datenbranch und den exakten Index.
5. Die beiden Drafts offen lassen. Die Pilotbewertung erteilt keine
   Freigabe für Haupttraining oder Produktion.

Die gebundenen Limits sind 600 Aktionen, 420 Sekunden und 460 MiB
Worker-Heap je Partie; maximal 100 Worker-Stunden insgesamt.
