# NETGRID-Decklabor

Das Decklabor rechnet feste KI-Versuchspläne ohne Browser, Spielserver und Modellaufrufe. Die CLI antwortet mit JSON. Die normale Deckanzeige bleibt bis zur ausdrücklichen Übernahme unberührt. Für alle Beispiele aus dem NETGRID-Checkout arbeiten. Nur der Start eines beauftragten Laufs, ein Wiederholungsauftrag und die dokumentierten Gegenproben lösen Simulationen aus.

## Start und Warteschlange

Der [Beispielauftrag](../../scripts/deck-lab/reference.json) verwendet [Referenzfeld 01](../../scripts/deck-lab/referenz-01.json) mit sechs Runnern und sechs Konzernen. Jeder Block enthält 36 Paarungen. Die Ziele 10, 20 und 40 sind kumulativ. Der erste Start gibt **360** Spiele frei. Die beiden nächsten Etappen erhöhen die Gesamtzahl auf 720 und 1.440. Die Vorschau spielt nichts.

```powershell
$inputFile = 'scripts/deck-lab/reference.json'
$plan = corepack pnpm --silent deck:lab plan --input $inputFile --json | ConvertFrom-Json
$plan
```

Erst nach Prüfung von Ziel, freien Ressourcen, Revision, Decks und Startumfang einen freigegebenen Lauf starten.

```powershell
corepack pnpm --silent deck:lab start --input $inputFile --expect $plan.fingerprint
corepack pnpm --silent deck:lab list
corepack pnpm --silent deck:lab status referenz-01-normal
```

Jeder weitere Auftrag mit eigener ID kommt in die dauerhafte Warteschlange. Bei gleicher ID und identischem Plan bleibt der bestehende Auftrag erhalten. Ein Konflikt wird abgewiesen. Ein einziger Steuerprozess vergibt jeweils eine Partie. Die SQLite-Schreibsperre des Dispatchers ist vom Auftragszustand unabhängig. Sie wird beim Prozessende freigegeben. Eine zweite Instanz kann keine zweite Vergabe starten.

Ein Start bedeutet, dass der Auftrag dauerhaft eingetragen und die Verarbeitung angestoßen wurde. Die Ausgabe kann bereits `running` oder noch `queued` zeigen. `status` meldet das aktuelle Lebenszeichen, laufenden Fall, letzte Speicherung, Versuchszahl und offene Fehler. `open` enthält die laufende Partie. Es gilt `verified + failed + open = stageTarget`. Die Restzeit ist eine Schätzung für diesen Auftrag anhand bisheriger erfolgreicher Versuche. `peakRss` ist der höchste beobachtete Prozessspeicher in Bytes.

| Zustand | Verhalten |
| --- | --- |
| `queued`, `running` | Automatische Vergabe in Reihenfolge der Auftragseinträge. |
| `pausing`, `paused` | Laufende Partie beenden, danach auf `resume` warten. Andere Aufträge laufen weiter. |
| `stage` | Etappe lückenlos. `advance` gibt das nächste Ziel frei. |
| `review` | Alle übrigen Fälle der Etappe sind abgearbeitet. Fehlfälle warten auf Abholung und gezielte Wiederholung. |
| `blocked` | Integrität, Laufzeitumgebung oder Speicherung prüfen. Der Auftrag bleibt gesperrt. |
| `stopping`, `stopped` | Nach der aktuellen Partie mit Teilbericht beenden. Daten erhalten. |
| `completed` | Letzte Etappe vollständig und geprüft. |

### Windows und Wiederanlauf

Beim ersten echten Start im primären Windows-Checkout sorgt `resumeAtLogon` standardmäßig für die Benutzeraufgabe **NETGRID - Decklabor**. Die Aufgabe ruft nach der Windows-Anmeldung `drain` aus diesem Checkout auf. Sie läuft unter dem angemeldeten Benutzer ohne gespeichertes Passwort und endet bei leerer Warteschlange. Eine fremde oder abweichende Aufgabe wird nicht überschrieben. Vorab lässt sich die Einrichtung mit [install-logon.ps1](../../scripts/deck-lab/install-logon.ps1) und `-Ensure -WhatIf` prüfen. Bei blockierter Registrierung den konkreten Fehler mit dem Skript prüfen. In einem temporären Worktree oder mit explizitem `"resumeAtLogon": false` bleibt die Einrichtung aus. Eine vorhandene Aufgabe bleibt bestehen.

Ist der Rechner ausgeschaltet oder der Benutzer abgemeldet, wird keine Rechenzeit zugesichert. Zeigt ein aktiver Auftrag nach einem Abbruch `dispatcherActive: false`, kann `corepack pnpm --silent deck:lab wake` die gesamte Warteschlange wieder aufnehmen. Eine offene, noch unbestätigte Partie beginnt mit identischen Startwerten neu. Der unterbrochene Versuch bleibt vermerkt. Bewusst pausierte, abgeschlossene oder blockierte Aufträge werden übersprungen.

## Auftragsdateien

Für eigene Pläne die Vorlage in eine lokale JSON-Datei kopieren. Die Vorschau prüft den aktuellen Quellstand und bindet einen vollständigen Commit. In der Vorlage kann `HEAD` durch den exakten Commit des aktuellen Checkouts ersetzt werden. Beide Seiten nutzen die reguläre KI mit `easy`, `normal` oder `hard`. Standard sind 1.800 Sekunden je Partie und mindestens 512 MiB freier Platz im Arbeitsverzeichnis. `timeoutSeconds` und `reserveMiB` sind einstellbar. Niedrigere Prozesspriorität ist keine harte CPU-Begrenzung.

Anstelle von `field` sind die beiden Arrays `runner` und `corp` mit aktiven Standarddeck-IDs zulässig. Beispiel für einen einzelnen Runner gegen zwei Konzerne als Ausschnitt einer Auftragsdatei.

```json
{
  "runner": ["standard_runner_rd_express"],
  "corp": ["standard_corp_neon_escrow", "standard_corp_zoll_oder_zunder"]
}
```

Änderungen an einem Referenzdeck werden gegen die gebundene Version und den Listenhash geprüft. Ein Vergleich verwendet dieselbe `seedSet`-Kennung, dieselbe Platzreihenfolge und eine neue Lauf-ID. Für unabhängige Gegenproben auch die Seedgruppe ändern. Jeder Fall hat die Form `b1-r1-c1`. Seed, Simulationsseed und Match-ID hängen von Seedgruppe und Platz ab. Neue Revisionen oder geänderte Listen begründen eigene Reihen. Für die spätere Interpretation alle abweichenden Einstellungen im Vergleich beachten.

## Abholen und Fehler bearbeiten

```powershell
corepack pnpm --silent deck:lab report referenz-01-normal
corepack pnpm --silent deck:lab collect referenz-01-normal
corepack pnpm --silent deck:lab retry referenz-01-normal --case b1-r1-c1
corepack pnpm --silent deck:lab advance referenz-01-normal --to 20
```

Die Befehle sind Einzelbeispiele. Nur gemeldete Fehlfälle wiederholen. Für reine Einsicht `status` oder `report` nutzen.

- Ein einzelner KI-Laufzeitfehler, ein Zeit- oder Aktionslimit wird gespeichert. Das Labor rechnet die übrigen Fälle und die nächsten Aufträge weiter. Es gibt keinen Ersatzseed und keine Wertung als Niederlage. Bei Replayabweichung, falscher Zuordnung, beschädigter Datei oder fehlender Messung wird der betroffene Auftrag angehalten.
- `collect` prüft einen ruhenden Lauf gegen den vollständigen Etappenplan und die SQLite-Daten. Für den letzten ungeprüften Spielfehler jedes noch fehlgeschlagenen Falls führt es einmal eine isolierte Gegenprobe mit demselben Simulator und denselben Startwerten durch. Das kann Zeit beanspruchen. Das Ergebnis lautet `reproduced`, `not_reproduced` oder `different_error`. Bei einem Timeout bestätigt dies nur das erneute Erreichen der Zeitgrenze. Ein unterbrochener Prozess oder ein Speicherfehler wird als Betriebsproblem geprüft, ohne ihn zum Spielfehler zu erklären.
- Bei der Abholung die Ausgabe `issues` mit Fall, Decks, Fehlertyp, gegebenenfalls Seite, zuständigem KI-Modul und Zustandsversion auswerten. Die Gegenprobe verändert keine Wertung. Auch ein nicht reproduzierter Fehler bleibt offen, bis ein ausdrückliches `retry` erfolgreich war. Bei einem bestätigten Programmfehler Ursache am ursprünglichen Fall untersuchen, Korrektur im eigenen Worktree prüfen und den geänderten Stand getrennt messen. Der Hintergrundprozess ändert keinen Code.
- `pause ID`, `resume ID` und `stop ID` steuern einzelne Aufträge. `compare ID BASIS` liefert die Profile gemeinsamer gültiger Fälle in Argumentreihenfolge sowie die Zahl einseitig vorhandener Spiele und die Einstellungen beider Reihen.

## Ablage und Übernahme

Index und Sperre liegen lokal unter `data/local/deck-lab/` des Hauptcheckouts. Jeder Auftrag erhält ein [eigenes Arbeitsverzeichnis](netgrid-cleanup.md#lokale-arbeitsverzeichnisse-für-entwicklungsjobs) unter `Selfplay`. Darin liegen der aufgelöste Plan, der mit esbuild eingefrorene Simulator und `lab.sqlite`. Der Simulator benötigt bei der Wiederaufnahme die gebundene Node-Version. Die App auf den Standardports bleibt unberührt. Arbeitspfade und Berichte erhalten, solange sie für Wiederaufnahme oder Nachweise gebraucht werden.

Nach jedem Block und am Ende erscheinen unter `docs/Berichte/Decklabor/<ID>/` im Hauptcheckout eigenständige HTML- und JSON-Berichte. Sie unterscheiden vollständige Blöcke von sämtlichen gültigen Beobachtungen. Die [fünf Kennzahlen](../architecture/deck-library/deck-performance.md) werden mit den bestehenden Rechenregeln gebildet. Die JSON-Datei enthält zusätzlich Stichprobenstreuungen der bestimmbaren Einzelwerte, Spielenden, längste Pausen und einzelne Fälle. Fehlende Werte bleiben offen. Die Messdaten ersetzen kein privates Spieljournal.

Erst auf ausdrücklichen Übernahmeauftrag darf `corepack pnpm --silent deck:lab adopt ID --through 10` die ersten zehn lückenlosen Blöcke in die zentrale Registry übernehmen. Das Labor sichert die Registry vor dem Schreiben, erhält Quelle, Revision und Zweck und nutzt die reguläre Dublettenprüfung. Diagnoseläufe sind ausgeschlossen. Dies ist eine Übernahme von [Deckmessungen](ai-selfplay-evidence-registry.md#automatische-deckmessung). Für eine gesondert beauftragte Metaserie mit vollständigen Aktionsnachweisen gilt weiterhin deren eigener Vertrag. Kein automatischer Versand, Paketbau oder Upload.

Die gezielten Prüfungen laufen über `corepack pnpm test:deck-lab`. Sie verwenden eigene Testziele. `NETGRID_LAB_TEST_DIR` dient ausschließlich isolierten Prüfungen, deaktiviert die Anmeldeaufgabe und sperrt die produktive Übernahme.
