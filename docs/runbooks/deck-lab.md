# NETGRID-Decklabor

Das Decklabor rechnet feste KI-Versuchspläne ohne Browser, Spielserver und Modellaufrufe. Die CLI antwortet mit JSON. Laufende Etappen bleiben isoliert. Nach Abschluss gelangen geprüfte KI-Partien in die lokale Deckwertung und beim nächsten VPS-Update in die Netzversion. Für alle Beispiele aus dem NETGRID-Checkout arbeiten. Nur der Start eines beauftragten Laufs, ein Wiederholungsauftrag und die dokumentierten Gegenproben lösen Simulationen aus.

Für den Vergleich von Deckvarianten zuerst die
[Fragestellung und Gegenprobe](../architecture/deck-library/deckbuilding.md#from-card-distribution-to-a-comparison)
festlegen. Dort sind auch die bisherigen Deckklassen und die offenen
Fragen zur weiteren Auswertung verlinkt.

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

### Main-Prüfung vor dem Serienstart

Vor jedem tatsächlichen Serienstart im Hauptcheckout prüft der Dispatcher
den aktuellen lokalen `main`-Stand in einem frischen Serienprozess. Eine
reguläre Serie wird bei Bedarf darauf aktualisiert, solange sie in `queued`
in Etappe 0 steht und weder Spielversuche noch bearbeitete Fälle oder
gespeicherte Messungen enthält. Decks und Reihenfolge, Regeln, Format,
Profile, Seeds, Etappen und Limits bleiben gleich. Bereits begonnene Serien,
laufende Partien und alle erfolgreichen Spiele behalten ihren gebundenen
Stand. Diagnosen und isolierte Worktree-Läufe bleiben ausdrücklich gebunden.

Bei einer Aktualisierung bleiben ID und Warteschlangenposition erhalten.
Das neue Arbeitsverzeichnis enthält Plan, Simulator und Datenbank sowie
`refresh.json` mit der bisherigen Bindung. Die alte Ablage wird erhalten.
Die Startprüfung führt keinen Pull und keinen Remote-Abgleich aus.
Schmutzige Laufzeitquellen (`lab_refresh_source_dirty`), ein Standwechsel
während der Vorbereitung (`lab_refresh_main_changed`) oder abweichende
Eingaben (`lab_refresh_inputs_changed`) sperren den betroffenen Auftrag
sichtbar vor seinem ersten Versuch. Ursache prüfen und erst danach
gezielt `resume` verwenden. Bei `lab_job_changed` den Auftrag neu lesen;
der Steuerbefehl bezog sich auf eine inzwischen ersetzte Ablage.

Ein schon laufender Dispatcher lädt neuen Steuerungscode nicht nach.
Bei einem Versionswechsel deshalb zuerst IDs und Zustände der wartenden
Serien sichern und ausschließlich die ausführbaren, unbegonnenen Serien
pausieren. Ohne andere Freigabe die laufende Etappe zu Ende laufen lassen.
Für den am 23.12.2026 ausdrücklich priorisierten Wechsel auf möglichst neue
Patches hat Lui stattdessen freigegeben: die aktuelle Partie unverändert
beenden, danach die begonnene alte Serie über `pause` bewusst parken und
frische Serien bevorzugen. Eingaben, Simulator, erfolgreiche Ergebnisse und
offene Reststarts der alten Serie bleiben erhalten. Diese Parkpause gehört
nicht zu den anschließend aufzuhebenden Wechselpausen; keine automatische
Wiederaufnahme oder Wiederholung alter Erfolge.

Sobald der alte Dispatcher beendet ist (`dispatcherActive: false`), nur die
für diesen Wechsel pausierten unbegonnenen Serien wieder freigeben.
`resume` beziehungsweise `wake` startet dann die neue Fassung. Bewusste
andere Pausen und Sperren erhalten; keine laufende Partie abbrechen.
Die Aktivierung an der ersten frischen Plan-/Simulatorbindung und einer
regulären Messung prüfen, erst danach den ausführbaren Vorrat neu berechnen
und ergänzen. Eine bewusst geparkte Teilserie zählt nicht zum Vorrat;
ihre vollständigen vorhandenen Messungen und noch ausstehende Wertung im
Betreuungsbericht getrennt von fehlenden Messbelegen festhalten.

Vollständig unbegonnene ältere Pläne erhalten beim Neuaufbau die aktuelle
seedfreie Match-ID-Fassung 2. Die alten IDs wurden noch für keinen Versuch
verwendet; Seeds, Zufallsfolgekonfiguration und alle übrigen Spieleingaben
bleiben erhalten. Beide ID-Fassungen stehen im refresh-Nachweis. Begonnene
Legacy-Pläne und ihre Originalnachspiele werden dadurch nicht migriert;
ihre gesonderte Messsperre bleibt bestehen.

Eine inzwischen geänderte Standarddeckliste ist eine Eingabeabweichung,
keine reine Buildaktualisierung. Alte Liste, Version, Hash und Seeds erhalten;
die gebundene Reihe nicht durch die neue Listenfassung ersetzen. Bei der
Vorratsplanung auch nachweislich betroffene, noch wartende Reihen abziehen,
deren Startprüfung erst später an die Reihe kommt. Ihr formaler Status
`queued` beweist bei bekanntem `lab_refresh_inputs_changed` keinen
ausführbaren Vorrat. Einen solchen Planvergleich ohne Spielstarts ausführen
und betroffene IDs sowie alte/neue Deckversion im Betreuungsbericht festhalten.

Für den 0-Start-Abgleich historisch gebundener Fehlstarteingaben den
ursprünglichen Plan-Generator verwenden und dessen Commit/Quellhash
festhalten. Später ergänzte Konfigurationsfelder wie `replayPolicy` können
sonst bereits den InputHash ändern, obwohl Decks und Seeds gleich sind.
Originale Eingaben nicht still umschreiben und neue Felder nicht aus einem
aktuellen Generatorergebnis löschen, um einen alten Hash zu erzwingen.
Die private Prüfhilfe und ihre Generatorbindung mit dem Auftrag bereitstellen.

### Windows und Wiederanlauf

Beim ersten echten Start im primären Windows-Checkout sorgt `resumeAtLogon` standardmäßig für die Benutzeraufgabe **NETGRID - Decklabor**. Die Aufgabe ruft nach der Windows-Anmeldung `drain` aus diesem Checkout auf. Sie läuft unter dem angemeldeten Benutzer ohne gespeichertes Passwort und endet bei leerer Warteschlange. Eine fremde oder abweichende Aufgabe wird nicht überschrieben. Vorab lässt sich die Einrichtung mit [install-logon.ps1](../../scripts/deck-lab/install-logon.ps1) und `-Ensure -WhatIf` prüfen. Bei blockierter Registrierung den konkreten Fehler mit dem Skript prüfen. In einem temporären Worktree oder mit explizitem `"resumeAtLogon": false` bleibt die Einrichtung aus. Eine vorhandene Aufgabe bleibt bestehen.

Ist der Rechner ausgeschaltet oder der Benutzer abgemeldet, wird keine Rechenzeit zugesichert. Zeigt ein aktiver Auftrag nach einem Abbruch `dispatcherActive: false`, kann `corepack pnpm --silent deck:lab wake` die gesamte Warteschlange wieder aufnehmen. Eine offene, noch unbestätigte Partie beginnt mit identischen Startwerten neu. Der unterbrochene Versuch bleibt vermerkt. Bewusst pausierte, abgeschlossene oder blockierte Aufträge werden übersprungen.

## Tägliche Laborbetreuung

Lui hat am 21.12.2026 die tägliche lokale Betreuung mit **48 Stunden
geschätztem Spielvorrat** freigegeben. Die Codex-Automation
**NETGRID · Tägliche Decklaborbetreuung**
(`aab2eb5f-5d02-4e8e-b374-b6e8d523936a`) läuft täglich um **04:00 Uhr
Europe/Berlin** im fortlaufenden Betreuungschat auf diesem Gerät. Sie arbeitet
im Hauptcheckout `C:\Projekte\NETGRID`; Codeprüfung und Korrekturen erfolgen
in eigenen Worktrees. Die Automation ist von der Windows-Anmeldeaufgabe für
den Dispatcher getrennt. Rechner und lokale Codex-Ausführung müssen verfügbar
sein. Die Uhrzeit wurde am 24.12.2026 auf Wunsch von Lui von 08:00 Uhr
auf 04:00 Uhr vorgezogen, um gleichzeitige Systembenutzung zu verringern.
Die 48 Stunden sind eine Planung anhand gemessener Laufzeiten, keine
Laufzeitgarantie. Bei Widerruf wird die Automation pausiert.

Die dauerhafte Freigabe umfasst die lokale Integration **geprüfter Fixes aus
Laboraufträgen** einschließlich zugehöriger Tests und Dokumentation nach
`main`. Sie gilt nicht für andere Dot-Aufträge. Lui hat am 21.12.2026
ergänzend den **regulären Push des geprüften `main`-Stands nach
`origin/main` vor neuen Dot-Übergaben** freigegeben, damit Dot die genaue
Codebasis über GitHub erhält. PR, Force-Push, andere Remoteziele,
Remote-Merge, Deployment und Löschungen sind nicht freigegeben. Fremde
Änderungen bleiben erhalten. Rückstau wird gemeldet, nicht automatisch
höher priorisiert.

Jede Betreuung beginnt mit Gitstand, Laborstatus, Messdatenbank und aktueller
Dot-Liste samt betroffenen Auftragsseiten. Bei konkurrierender Betreuung
keine doppelte Bearbeitung beginnen. Anschließend gilt diese Reihenfolge:

1. **Gelieferte Laborfixes prüfen und integrieren.** Patchbasis und bisherige
   Integration abgleichen. Neue Änderungen im eigenen Worktree fachlich
   prüfen und nur direkt betroffene Regressionen sowie passende gezielte
   Gates ausführen. Paketregeln, KI-Preflight und Testregeln beachten.
   Bestandene Fixes lokal committen und nach `main` übernehmen. Fehlerhafte
   oder unvollständige Rückgaben auf derselben Auftragsseite konkret zur
   Nacharbeit geben. Blockierte Pakete halten unabhängige Schritte nicht auf.
2. **Nur noch offene Originalfehlstarts nachspielen.** Den
   [gebundenen Nachlauf](#fehlerkorrektur-durch-dot-und-gezielte-nachspiele)
   mit unveränderten Eingaben auf dem korrigierten Stand verwenden. Bereits
   erfolgreiche Starts über alle Builds hinweg erhalten; keine Gesamtserie
   und keine erneute vollständige Fehlerliste nach jedem Fix starten.
3. **Gültige Ergebnisse einmalig übernehmen.** Den dokumentierten
   [Abgleich](#automatischer-abgleich) mit Sicherung und Zuordnungsprüfung
   verwenden. Unterschiedliche Builds dürfen in die allgemeine Wertung
   einfließen. Fehlende vollständige Messbelege melden; kompakte Endmatrizen
   ersetzen keine Zugmessungen und rechtfertigen kein erneutes erfolgreiches
   Spiel. Diagnosen, Fehler und gestoppte Partien bleiben ungewertet.
4. **Auf 48 Stunden Vorrat auffüllen.** Nur offene Starts aus `running` und
   `queued` zählen; `open` enthält bereits die laufende Partie. Ersetzte,
   gestoppte, pausierte oder blockierte Reihen auslassen. Die Reichweite aus
   jüngsten abgeschlossenen Versuchen und vollständigen Serien schätzen;
   Zeitfenster, Fallzahl und Rechenweg berichten. Bei plausibel verschiedenen
   Geschwindigkeiten die schnellere beobachtete Rate verwenden, die Formate
   nach Möglichkeit getrennt schätzen. Einen jüngsten vergleichbaren,
   schnelleren Serienlauf nicht allein wegen einer während der Betreuung
   verschobenen 24-Stunden-Grenze aus der Planung verlieren; bei Bedarf das
   dokumentierte Vergleichsfenster auf 48 Stunden erweitern. Unter 48 Stunden
   kleine vollständige Serien ergänzen, bis der Zielvorrat erreicht ist. Vorher Ressourcen,
   Plan und Fingerprint prüfen. Ohne belastbare Messbasis oder ausreichende
   Ressourcen die konkrete Lücke melden, nicht unbegrenzt auffüllen.
   Aktive Standarddecks auf Normal gegen Normal mit frischen Seedgruppen
   verwenden; seltene Paarungen und verschiedene Mechaniken bevorzugen und
   bereits gespielte sowie wartende Paarungen berücksichtigen. Neue Reihen
   an den geprüften aktuellen `main`-Commit binden. Laufende Reihen behalten
   ihren Simulator. Die technische Main-Prüfung muss vor jedem tatsächlichen
   Serienstart greifen, auch zwischen den täglichen Betreuungen; sie
   aktualisiert nur vollständig unbegonnene Reihen nach Eingabeabgleich.
   Nach einer Änderung des Dispatchers dessen kontrollierten Versionswechsel
   gemäß „Main-Prüfung vor dem Serienstart“ berücksichtigen. Einen unerwartet inaktiven Dispatcher bei ausführbarem Vorrat
   über `wake` wieder aufnehmen; bewusste Pausen und Sperren respektieren.
5. **Neue Fehler mit aktueller Nutzerpriorität an Dot geben.** Seit der
   Ergänzung vom 23.12.2026 neue Fehlerbeseitigungen als **P2** einordnen,
   solange die Testüberarbeitung noch als P3 wartet. Damit haben ausführbare
   Fehlerkorrekturen Vorrang vor dieser Testpflege. Bestehende Aufträge nicht
   pauschal umstufen; Rückstau allein begründet weiterhin keine Höherstufung.
   Ohne diese Bedingung gilt für neue aufschiebbare Laborpakete die bisherige
   P3-Vorgabe. Nur noch ungelöste und nicht bereits
   beauftragte Originalstarts einreihen. Zunächst nach Originalserie und
   gleicher Deckpaarung bündeln; bei belegter gemeinsamer Ursache bestehende
   Aufträge ergänzen. Gleiche Fehlercodes allein genügen dafür nicht.
   Kleine Pakete im privaten Space Netgrid mit **BEREIT** und der so
   bestimmten Priorität auf eigener Seite und in der Liste speichern und
   zurücklesen. Ein reiner Vorbereitungsauftrag bleibt lokal
   **VORBEREITET**; er reiht noch keinen neuen Auftrag ein. Bestehende Prioritäten
   erhalten. Vor einer neuen oder mit neuer Codebasis aktualisierten Übergabe
   die geprüften eigenen Laboränderungen einschließlich betroffener Tests
   und Dokumentation lokal committen. Hauptcheckout, sauberen Arbeitsbaum,
   Upstream und ausgehende Commits prüfen; fremde Änderungen nicht pauschal
   aufnehmen. `main` regulär nach `origin/main` pushen und anschließend die
   Übereinstimmung des vollständigen lokalen und entfernten Commits prüfen.
   Den Auftrag an genau diesen GitHub-Commit samt Build binden. Private
   Berichte, Datenbanken, Spielprotokolle, Seeds, Trainings-/Analysedaten und
   Zugangsdaten gehören nicht in diesen Code-Push. Benötigte Fehlstartdaten
   separat als [private Textanlagen](#private-textanlagen-für-dot) bereitstellen. Bei fehlgeschlagenem
   Push, unklarem Upstream oder abweichendem Commit die Übergabe blockiert
   melden; keinen neuen Auftrag als BEREIT einreihen und die fehlende
   GitHub-Codebasis nicht durch einen Patchanhang ersetzen.
   Aktuelle relevante Fachverträge mitgeben; der
   [Vorschlag für Referenzgegner](../architecture/deck-library/deck-performance.md#auswertung-der-vollständigen-referenzmatrix)
   ändert bestehende Pläne noch nicht. Dot behebt gezielt die Ursache und liefert Patch,
   fokussierte Prüfungen und Bericht. Erfolgreiche Partien und Serienläufe
   gehören nicht in diese Pakete. Bei fehlendem Space-Zugriff lokal
   vorbereiten und die blockierte Übergabe melden.

Die vorhandene vollständige Referenzmatrix mit **1.440 gewerteten Partien**
wird nicht erneut gespielt. Die 55 erfolgreichen Restfall-Nachspiele aus
Zufall 07–11 benötigen zunächst vorhandene vollständige Messbelege; der
ausdrücklich gestoppte Langfall `zufall-08-normal-b12472/b8-r1-c5` bleibt
ausgeschlossen. Der bestehende Zufall-12-Auftrag behält P2.

Je Betreuungslauf einen datierten lokalen Bericht unter
`docs/Berichte/Decklabor/Betreuung/` ablegen. Übernommene Commits, Prüfungen,
neue Wertungen, offene Originalstarts samt Dot-Seiten, laufenden Fall mit
Build, Speicherung und Lebenszeichen, Vorrat und Messbasis sowie Rückstau
festhalten. Dauerhafte Erkenntnisse in die aktuellen Fachverträge
zurückführen. Erfolgreiche Starts, abgearbeitete Rückgaben und bestehende
Aufträge vor jeder Aktion abgleichen, damit Wiederanläufe keine Dubletten
erzeugen. Kein routinemäßiger Mailversand.

### Täglich 1.000 Engine-Zufallspartien mit gemischten Decks

Lui hat am 24.12.2026 zusätzlich **1.000 neue gemischte Zufallspartien je
Tag** auf dem aktuellen lokalen `main` ausdrücklich freigegeben. Der
bestehende 04-Uhr-Job führt sie nach Prüfung gelieferter Fixes und Auffüllen
des KI-Spielvorrats, vor der Übergabe neuer Fehlerpakete aus. Mit dem
zusätzlichen Sofortauftrag vom 24.12.2026 wurde der Block **200000–200999**
bereits exklusiv reserviert und einmal vollständig ausgeführt. Dieser Block
darf am 25.12. nicht erneut ausgeführt werden, auch nicht bei roten Fällen oder einer
Unterbrechung. Der erste reguläre 04-Uhr-Termin am 25.12. hat anschließend
den Block **201000–201999** vollständig verbraucht. Neue Tagesblöcke immer
aus `nextFirst` des vorhandenen Nummernstands reservieren; historische
Bereiche sind keine Startervorgabe. Die Zufallstests ersetzen
weder den 48-Stunden-Vorrat noch die Referenzmatrix und gelangen **niemals
in die Messdatenbank oder Deckwertung**.

Die Quelle ist `tests/cards/random-play/random-play.test.ts`. Der Filter
`mixed decks` wählt ausschließlich die gemischte Variante. Jeder Fall ist
ein eigener Vitest-Test, sodass normale Testfehler die übrigen Fälle nicht
abbrechen. Die Aktionen werden deterministisch zufällig gewählt, ohne
KI-Modellaufruf. Ein Fall prüft höchstens 300 Aktionen beziehungsweise bis
zum Sieger und anschließend den Replay-Hash; ein grüner Test bedeutet nicht
notwendig eine vollständig beendete Wettkampfpartie.

Für geringen KI-Aufwand einen einzigen Testprozess mit einem Worker und
JSON-Bericht verwenden, nicht 1.000 einzelne Modell- oder Testaufrufe:

```powershell
$env:NETGRID_RANDOM_PLAY_GAMES = '1000'
$env:NETGRID_RANDOM_PLAY_FIRST = '200000' # aus dem reservierten Tagesblock
corepack pnpm exec vitest run --dir tests cards/random-play -t "mixed decks" --maxWorkers=1 --no-file-parallelism --bail=0 --reporter=json --outputFile="<absoluter lokaler Berichtspfad>/vitest.json"
```

Bei vorhandenem lokalem Teststarter denselben Aufruf gemäß
[Testregeln](testing.md#testläufe-ausführen) über `run-tests.ps1` ausführen.
Die Umgebungsvariablen nur dem Kindprozess mitgeben oder ihre bisherigen
Werte in `finally` wiederherstellen. Der Bericht liegt unter
`docs/Berichte/Decklabor/Betreuung/<Datum>/Random-Play/`, einschließlich
unveränderter Rohmeldungen, Laufzeit, Exitcode und vollständigem Commit.

Den Nummernstand dauerhaft und unversioniert in
`data/local/deck-lab/random-play-daily/state.json` führen. Vor dem Start
über den Windows-Mutex `Local\NETGRID-Decklab-RandomMixedDaily` exklusiv
sperren und den Tagesblock mit Datum Europe/Berlin, 1.000 Nummern,
Commit und Berichtspfad atomar reservieren; `nextFirst` dabei um 1.000
erhöhen. Ein Wiederanlauf am selben Tag verwendet denselben Block und legt
keinen zweiten an. Einen ausgefallenen Tag nicht still nachholen; Lücken
und unterbrochene Blöcke im Bericht ausweisen. Fehlende oder beschädigte
bereits benutzte Nummernstände nicht auf 200000 zurücksetzen.

Vor jedem neuen Block den aktuellen `main`-Commit bestimmen und die
Testquellen, den Standarddeckkatalog und die Kartenquellen an diesen Stand
binden. Bei fremden offenen Änderungen oder paralleler Integration einen
sauberen isolierten Checkout desselben Commits verwenden; fremde Änderungen
bleiben erhalten. Ein Standwechsel während der Vorbereitung sperrt den
Start. Begonnene Blöcke behalten ihren Stand. Keine Codeänderung während
ihres Testprozesses zulassen. Fehlende gebundene Quellen sichtbar melden.

Den JSON-Bericht maschinell auf genau die reservierten 1.000 gemischten
Testnummern prüfen. Bestandene, fehlgeschlagene, nicht ausgeführte und
unbekannte Fälle getrennt zählen; übersprungene Standarddecktests zählen
nicht zu den 1.000. Ein Exitcode ungleich null beweist allein weder einen
Spielfehler noch die vollständige Ausführung. Erfolgreiche Fälle niemals
erneut ausführen. Nach einer Unterbrechung nur nachweislich unbegonnene
Nummern auf dem gebundenen Stand fortsetzen; bei unklarer Ausführung die
Lücke melden, statt den Block erneut zu starten. Start und Abschluss je
Nummer zusätzlich dauerhaft in einem Fortschrittsjournal sichern. Der
private Reporter `data/local/deck-lab/random-play-daily/progress-reporter.mjs`
schreibt dafür nach `NETGRID_MIXED_JOURNAL` im Kindprozess. Er ändert keine
Testinhalte; JSON-Rohbericht und Journal werden am Ende gegeneinander geprüft.
Der private `run-once.mjs` des Sofortlaufs ist an dessen isolierten Checkout
gebunden und kein Starter für neue Tagesblöcke auf einem neueren `main`.

Nur Fehlerdetails durch die KI untersuchen. Nach belegter Ursache bündeln,
vorhandene Dot-Aufträge auf Überschneidungen prüfen und neue Pakete
ausdrücklich als **P2** im privaten Netgrid-Space übergeben. Jedes Paket
enthält Partienummern, ursprünglichen vollständigen Commit, unveränderte
Fehlermeldungen, Reproduktionsbefehl und relevante Quellen. Der normale
geprüfte Code-Push vor der Übergabe gilt auch hier. Dot soll die Ursache
beheben und einen gezielten Regressionstest ergänzen. Nach lokal geprüftem
Fix nur die betroffene offene Nummer mit `NETGRID_RANDOM_PLAY_GAMES=1` und
`NETGRID_RANDOM_PLAY_FIRST=<Nummer>` sowie dem Filter `mixed decks`
nachspielen; kein neuer 1.000er-Lauf und keine erfolgreichen Fälle. Die
ursprüngliche Deck-/Zufallsgeneratorbindung prüfen; geänderte Decks oder
Kartenpools nicht still als denselben Reproduktionsfall behandeln. Auch
erfolgreiche Nachspiele bleiben reine Engine-Prüfungen ohne Deckwertung.

**Vorrangige Einzelsperre:** Für die drei Originalfälle 200341, 200589 und
200875 hat Lui am 24.12. ausdrücklich noch keine Nachspiele erlaubt, auch
nicht nach einem vorbereiteten Fix. Bis zu seiner späteren ausdrücklichen
Freigabe sind dort nur statische Analyse und Quellen-/Importprüfung mit
null Spielstarts zulässig. Die täglich freigegebenen neuen Nummernblöcke
bleiben davon unabhängig. Die Sperre steht auch auf allen drei privaten
Auftragsseiten und im gespeicherten Betreuungsauftrag.

### Private Textanlagen für Dot

Dot kann gewöhnliche ZIP-Dateien über den Seitenzugriff nicht auslesen.
Jede benötigte Datei einzeln als UTF-8-Quelltext auf der privaten Auftragsseite
im Space Netgrid verlinken. Für den Transport bei Bedarf `.txt` anhängen.
Originalbytes und Zeilenenden erhalten. Zu jedem Link den ursprünglichen
relativen Pfad, die Bytezahl und SHA-256 angeben.

- Für Laborfälle `Originale.json`, `Labor-Paket-Pruefung.mts`,
  `Generator-Bindung.json` und die darin genannten Generatorquellen mitgeben.
- Für gemischte Zufallstests die Originalbefunde je Nummer sowie Manifest,
  Nummern- und Quellenbindung, Test, Deckkatalog und Ergebnisübersicht je
  Tagesblock getrennt bereitstellen.

Vor **BEREIT** jede Dateireferenz über `read_page_reference` als Quelltext
vollständig lesen. Bei mehrseitigen Antworten alle Cursor verfolgen.
Die Summe der gelesenen UTF-8-Bytes, die Dateigröße und SHA-256 mit dem
lokalen Original vergleichen. Links und Status auf Seite und Liste zurücklesen.
Uploadbestätigung und Link allein belegen die Lesbarkeit nicht.
Fehlende oder unlesbare Anlagen auf derselben Seite nachreichen. Nur eine
dadurch behobene Anlagensperre aufheben. Die Korrektur erlaubt keine weiteren
Spielstarts und ändert weder bestehende Nachspielsperren noch die Abnahme.

### Quellenzugriff für Dot

Ein unvollständiger lokaler Cloud-Cache beweist keinen GitHub-Zugriffsfehler.
Connectorzugriff und ausführbaren Cloud-Checkout getrennt prüfen. Dot hat
am 24.12. den regulären HTTPS-Git-Fetch einer exakten SHA sowie einen
vollständigen schlanken sparse Checkout mit passenden Quelltrees,
Dateihashes und Importen erfolgreich nachgewiesen. Große Bildbestände
nicht mitklonen; keine manuellen Blob-/Base64-Transfers als Dauerlösung.
Nach einem Cloud-Reset denselben regulären Git-Weg verwenden. Keine
Zugangsdaten auslesen und keine Repository-/Netzwerkgrenze umgehen.

Vor neuen Übergaben bleibt der geprüfte GitHub-main-Stand verbindlich.
Liegen davor fremde, nicht zur Laborveröffentlichung freigegebene Commits,
keinen stillen Sammelpush ausführen. Fehlerpakete vollständig lokal als
VORBEREITET mit genauem Veröffentlichungsblocker erhalten und später an
derselben Vorbereitung anknüpfen. Erst nach freigegebenem normalem Push
und vollständigem SHA-Abgleich im Space als BEREIT/P2 einreihen.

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

Neue Pläne binden `matchIdVersion: 2` im Plan-Hash. Die Match-ID wird separat aus Seedgruppe und Platz abgeleitet. Der Partie-Seed und der Simulationsseed bleiben bei gleicher Belegung unverändert. Die geänderte Match-ID beeinflusst den StateHash.

Bereits registrierte Pläne ohne Versionsfeld behalten nach Prüfung des Plan-Hashs ihr bisheriges Verfahren für Fortsetzung, Wiederholung und Auswertung. In diesen eingefrorenen Reihen enthält die Match-ID weiterhin den Seed. Für eine Reihe mit getrennten Kennungen einen neuen Plan und eine neue Lauf-ID verwenden.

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

### Fehlerkorrektur durch Dot und gezielte Nachspiele

1. **Offene Starts bestimmen.** Originalauftrag, Fallnummer, beide
   Deckschnappschüsse, Match-ID, Seeds, Profile, Regeln und Limits sichern.
   Den letzten Versuch und frühere Nachspiele mit der lokalen Wertung
   abgleichen. Ein alter Auftrag kann nach erfolgreichem separatem Nachspiel
   weiter `review` melden. Den Fehlerzähler daher nicht als Zahl der noch
   fehlenden Wertungen übernehmen.
2. **Nur die Fehler an Dot geben.** Im Netgrid-Space je Auftrag die offenen
   Fehlstarts, den erreichbaren Code-Stand und die konkreten Befunde ablegen.
   Gleiche Fehlercodes nach Seite, Zeitpunkt und zuständigem Modul trennen.
   Dot untersucht zunächst einen passenden Einzelfall je vermuteter Ursache,
   korrigiert sie und prüft sie gezielt mit einer Gegenprobe. Weitere
   Beispiele nur bei eigener offener Frage. Nach einem Fix weder die Serie
   noch die Fehlerliste neu starten. Abgeschlossene Fälle bleiben erledigt.

   **Begrenzte Fehlerrekonstruktion durch Dot.** Seit dem 29.12.2026 darf
   Dot bei fehlendem Entscheidungszustand einen ausdrücklich zugeordneten,
   weiterhin offenen Fehlstart isoliert bis zur ursprünglichen Fehlerstelle
   rekonstruieren. Vorhandene Belege zuerst nutzen. Vor Freigabe auf der
   Auftragsseite Erfolge über alle Builds und Nachläufe ausschließen und
   die Grenze je Fall angeben. Originalcommit, Simulator, Generator und
   Eingaben unverändert binden. Bei KI-Partien höchstens die protokollierte
   Aktionszahl erreichen und den Zustandshash vergleichen. Den auslösenden
   Entscheidungsaufruf dort beobachten, ohne die Folgeaktion anzuwenden.
   Beim Aktionslimit endet die Diagnose vor einem weiteren Aufruf. Bei
   gemischten Engine-Tests gilt die Freigabe nur für die offene Einzelnummer
   bis zur belegten Fehlerstelle. Ohne sichere Grenze keine Ausführung.
   Beim ersten Fehler oder bei einer Abweichung sofort stoppen. Zustand,
   gültige Aktionen, betroffene Bindungen und Ausnahme samt Stack, soweit
   vorhanden, ausschließlich privat sichern. Keine vollständige Partie,
   keine Wertung. Bestehende Einzelsperren und die Legacy-Sperre bleiben
   bestehen. Die Freigabe für die Diagnose ändert den lokalen Nachlauf
   nach geprüftem Fix nicht.

3. **Lokal nachspielen.** Nach Prüfung und Übernahme des Patches nur noch
   offene Originalstarts einzeln mit unveränderten Eingaben prüfen. Das
   normale `retry` benutzt den eingefrorenen Simulator des alten Auftrags.
   Für einen neuen Build einen separat gebundenen Nachlauf verwenden.
   Vorher und nachher Eingabe, Simulator, Revision, Ergebnis und gegebenenfalls
   Fehlerstelle dokumentieren. Eine neue Fehlerstelle getrennt beurteilen.
   Das unveränderte Worker-Rohresultat vor der Validierung dauerhaft sichern,
   damit auch ein Bindungsfehler als Diagnose erhalten bleibt. Ein solches
   Resultat wird erst nach bestandener Validierung gewertet.
4. **Einmalig werten.** Ein reguläres Ende mit passender Einzelmessung,
   Zügen beider Seiten, gültigem Replay und übereinstimmendem Endzustand
   kann die fehlende Beobachtung ersetzen. Vor einer Übernahme über
   Buildgrenzen die Originalzuordnung explizit prüfen, da die Revision
   zum Stichprobenschlüssel gehört. Den tatsächlichen Build speichern.
   Die allgemeine Wertung darf mehrere Builds enthalten. Für gezielte
   Änderungsvergleiche die Stände getrennt ausweisen. Reine Diagnose- und
   Kontrollpartien, Fehler und manuell gestoppte Spiele bleiben ungewertet.

**Aktuelle Nachlaufsperre für Legacy-Pläne:** Der aktuelle Simulator ersetzt
explizite seedhaltige Match-IDs, während die registrierten v1-Pläne ihre
ursprüngliche Match-ID weiterhin verbindlich erwarten. Das führt beim
neuen Nachlauf zu `lab_match_binding`. Vor weiteren Originalnachspielen
diese Grenze ursächlich klären; weder IDs noch Seeds oder Messwerte
umschreiben und die Validierung nicht lockern. Neue v2-Pläne und bereits
erfolgreiche Beobachtungen bleiben unverändert. Der private P3-Auftrag
[Legacy-Messbindung](https://chatgpt.com/space/page_b73f8da90624819185f3286446252b53)
führt die Klärung. Ein bereits ausgeführter Versuch ohne erhaltenes,
vollständiges Rohresultat bleibt ungewertet und wird nicht automatisch
wiederholt. Abnahme und Wiederfreigabe der Nachläufe ausdrücklich
dokumentieren, bevor diese Sperre aufgehoben wird.

Der Dispatcher arbeitet die eingereihten Aufträge ab. Bei Nachschub die
vorhandenen und wartenden Paarungen berücksichtigen und frische Seedgruppen
verwenden. Die Main-Prüfung aktualisiert nur vollständig unbegonnene Serien
unmittelbar vor ihrer Ausführung. Ein bereits begonnener Auftrag behält
seinen Simulator auch nach einem Main-Wechsel. Die Warteschlange erzeugt
selbst keine zusätzlichen Serien.

## Ablage und Übernahme

Index und Sperre liegen lokal unter `data/local/deck-lab/` des Hauptcheckouts. Jeder Auftrag erhält ein [eigenes Arbeitsverzeichnis](netgrid-cleanup.md#lokale-arbeitsverzeichnisse-für-entwicklungsjobs) unter `Selfplay`. Darin liegen der aufgelöste Plan, der mit esbuild eingefrorene Simulator und `lab.sqlite`. Der Simulator benötigt bei der Wiederaufnahme die gebundene Node-Version. Die App auf den Standardports bleibt unberührt. Arbeitspfade und Berichte erhalten, solange sie für Wiederaufnahme oder Nachweise gebraucht werden.

Nach jedem Block und am Ende erscheinen unter `docs/Berichte/Decklabor/<ID>/` im Hauptcheckout eigenständige HTML- und JSON-Berichte. Sie unterscheiden vollständige Blöcke von sämtlichen gültigen Beobachtungen. Die [fünf Kennzahlen](../architecture/deck-library/deck-performance.md) werden mit den bestehenden Rechenregeln gebildet. Die JSON-Datei enthält zusätzlich Stichprobenstreuungen der bestimmbaren Einzelwerte, Spielenden, längste Pausen und einzelne Fälle. Fehlende Werte bleiben offen. Die Messdaten ersetzen kein privates Spieljournal.

### Automatischer Abgleich

Der Dispatcher im Hauptcheckout prüft nach jeder vollständig abgearbeiteten
Etappe die regulären Standarddeck-Aufträge mit Zweck `reference` oder
`selfplay`. Auch bei `review` zählen alle bestätigten Partien. Fehlversuche
bleiben separat zur Diagnose erhalten. Eine erfolgreiche Wiederholung ergänzt
nur die fehlende Beobachtung. Bei ungleichen Fallzahlen sind für kontrollierte
Vergleiche weiterhin die ausgewogenen Blöcke im Laborbericht maßgeblich.

`corepack pnpm --silent deck:lab sync` holt den Abgleich für alle ruhenden
Etappen mit Status `completed`, `stage` oder `review` nach. Der Befehl startet
keine Spiele. Er prüft Plan, Simulator, Datenbank, Fehlversuche, Zuordnung
der Partien, Replaystatus, Messwerte und Prüfsummen. Vor neuen Einträgen
erstellt er eine SQLite-Sicherung unter `Backups/AI-Evidence`. Eine Transaktion
schreibt Messungen, Deckwertungen und die Zuordnung in
`deck_performance_lab`. Die Stichprobe bleibt eindeutig. Bei einem Fehler
zeigt der betroffene Auftrag `lab_sync:` mit der Ursache. Die Warteschlange
rechnet weiter. Nach Behebung erneut `sync` ausführen.

Selbstspiele (`selfplay`) verwenden die [Replaystichprobe](../architecture/ai/simulation-test-matrix.md#automatische-replayprüfung).
Die lokale Wertung berücksichtigt auch ungeprüfte reguläre Ergebnisse.
Referenz- und Diagnosepartien verlangen ein vollständiges Replay. Der
Referenzexport zählt ungeprüfte Selbstspiele unter `skipped` und exportiert
nur bestätigte Partien. Für eine vollständig exportierbare Serie den Zweck
`reference` wählen.

Der [Linux-Export](linux-release-output.md#aus-einem-commit-bauen) ruft
`deck:lab release-data` auf. Dieser Befehl synchronisiert ebenfalls und stellt
die geprüften Referenzen lokal unter `data/local/deck-lab/releases/` bereit.
Auch bei einer älteren laufenden Dispatcher-Version erfasst der nächste
Export alle bis dahin abgeschlossenen Etappen. Ein lokaler Abgleich startet
weder eine Netzwerkübertragung noch eine Veröffentlichung.

### Manuelle Teilübernahme

`corepack pnpm --silent deck:lab adopt ID --through 10` übernimmt auf ausdrücklichen Auftrag die ersten zehn lückenlosen Blöcke in die zentrale Registry. Die manuelle Teilübernahme allein gibt keine laufende oder vorzeitig gestoppte Serie für den VPS frei. Das Labor sichert die Registry vor dem Schreiben, erhält Quelle, Revision und Zweck und nutzt die reguläre Dublettenprüfung. Diagnoseläufe sind ausgeschlossen. Dies ist eine Übernahme von [Deckmessungen](ai-selfplay-evidence-registry.md#automatische-deckmessung). Für eine gesondert beauftragte Metaserie mit vollständigen Aktionsnachweisen gilt weiterhin deren eigener Vertrag. Kein automatischer Versand, Paketbau oder Upload.

Die gezielten Prüfungen laufen über `corepack pnpm test:deck-lab`. Sie verwenden eigene Testziele. `NETGRID_LAB_TEST_DIR` dient ausschließlich isolierten Prüfungen, deaktiviert die Anmeldeaufgabe und sperrt die produktive Übernahme.

## Stillstände und Diagnose-Nachspiele

Eine Pause umfasst aufeinanderfolgende **vollständige eigene Züge** ohne
Fortschritt nach Messfassung 3. Züge des Gegners erhöhen den Zähler nicht.
Eine Pause am Spielende zählt. Das Labor erfasst bei der Speicherung beide
Seiten getrennt. `status.lastStall` zeigt den letzten beim Speichern erkannten
Fall. Vorhandene Serien lassen sich direkt aus den validierten Zugmessungen
auswerten. Dafür braucht man keine neue Partie.

| Ab eigenen Zügen | Standard | Verwendung |
| ---: | --- | --- |
| 3 | `notice` | Im Überblick anzeigen |
| 5 | `review` | Für eine Einzelprüfung vormerken |
| 8 | `debug` | Für die automatische Auswahl zulassen |
| 12 | `urgent` | Längste Fälle zuerst untersuchen |

Die Schwellen sind Arbeitswerte. Ein fehlender Start oder ein alternatives
Spielende erscheint auch ohne lange Pause in der Übersicht. Bei überlappenden
Zeiträumen werden beide Seiten mit demselben Nachspiel untersucht. Eine
Pause belegt weder Untätigkeit noch einen KI-Fehler. Auch Vorbereitung,
Abwarten und Verteidigung können in diese Gruppe fallen.

### Auftrag ausführen

```powershell
corepack pnpm --silent deck:lab scan referenz-01-normal
corepack pnpm --silent deck:lab diagnose referenz-01-normal --case b10-r5-c4
corepack pnpm --silent deck:lab diagnose referenz-01-normal --limit 3
corepack pnpm --silent deck:lab collect referenz-01-normal --limit 2
```

Die Beispiele sind unabhängige Aufträge. `scan` erstellt eine Übersicht.
`diagnose` prüft einen benannten Fall oder bis zu N verschiedene Fälle der
priorisierten Liste. `collect --limit N` prüft bei der Abholung zuerst
Spielfehler und anschließend bis zu N priorisierte Stillstände. Ohne Limit
bleibt die Abholung auf die bisherige Fehlerprüfung beschränkt. `scan` und
`diagnose` akzeptieren optional `--input <Datei>` mit ganzzahligen, streng
ansteigenden Schwellen, etwa `{"notice":3,"review":4,"debug":7,"urgent":10}`.
Die Parameter gelten für diesen Aufruf.

Die Warteschlange wird bei jedem Aufruf aus den gültigen Fällen einschließlich
Teilblöcken und den bereits bearbeiteten Diagnosen gebildet. Zuerst zählt die
längste Pause, bei Gleichstand die Zahl der auffälligen Partien derselben
Paarung und Seite. Die automatische Auswahl nimmt je Listenpaar und Seite
der längsten Pause nur einen Fall. Eine andere Partie derselben Gruppe
lässt sich ausdrücklich per `--case` prüfen. Bei einem Fehler endet der
Diagnoseauftrag sichtbar. Nach Klärung lässt sich der fehlgeschlagene Fall
per `--case` erneut starten. Unbestätigte Versuche bleiben ungewertet.
Eine eigene SQLite-Sperre erlaubt jeweils einen Diagnoseprozess. Er nutzt
einen separaten Worker und kann neben der normalen Serie laufen.

### Befunde und vollständige Spielprotokolle

Unter `docs/Berichte/Decklabor/<ID>/Diagnosen/` stehen Übersichten, HTML,
JSON mit Aktionsindex und ein vorbereiteter Dot-Auftrag je Nachspiel. Der
Auftrag wird lokal vorbereitet. Bei beauftragter Übergabe im Netgrid-Space
den Aktionsindex und die zugehörige Datei `trace.jsonl.gz` beifügen.
Die Ausgabe des Nachspiels nennt beide Pfade. Das Archiv enthält eine
Kopfzeile mit Startkonfiguration und anschließend eine JSON-Zeile je Aktion
in verketteten Gzip-Teilströmen. Alle Teilströme lesen. Die technische
Analyse umfasst beide Hände, vollständige Zustände, legale Angebote,
KI-Eingaben, erfasste Entscheidungsdetails und die Anwendung der Aktion.
Der damalige Wissensstand ergibt sich aus der Eingabe der handelnden KI.
Die Zahl legaler Aktionen sagt nichts über die Güte der Alternativen aus.

Befunde über eine lokale JSON-Datei an den Fall und die Prüfsumme seines
Archivs binden. Das folgende Beispiel hält eine offene Frage fest.

```json
{"case":"b10-r5-c4","sha256":"<sha256 aus dem Fallbericht>","code":"unclear","note":"Zahlbare Alternativen am ersten betroffenen Zug noch prüfen.","closed":false}
```

```powershell
corepack pnpm --silent deck:lab finding referenz-01-normal --case b10-r5-c4 --input befund.json
corepack pnpm --silent deck:lab cleanup-plan referenz-01-normal
```

Zulässige Ursachen sind `defect`, `planning`, `evaluation`, `card`, `deck`,
`opponent`, `strategy`, `measurement` und `unclear`. Offene Befunde können
ergänzt werden. Erst nach fachlicher Prüfung `closed` auf `true` setzen.
`unclear` bleibt offen. Der Stand liegt getrennt von der Messung in
`diagnostics.sqlite` im Auftragsverzeichnis.

`cleanup-plan` zeigt ausschließlich abgeschlossene Fälle mit geprüftem
Befund, kompaktem Nachweis und unverändertem Archiv. Nach ausdrücklicher
Freigabe genau dieser Liste entfernt `deck:lab cleanup <ID> --expect
<Fingerprint>` ausschließlich die dort genannten Debugarchive. Bei
geändertem Umfang erneut prüfen. Messungen, eingefrorener Simulator,
`evidence.json`, Befunde und Berichte bleiben erhalten. Bei einem Abbruch
während der Bereinigung den Dateibestand des betroffenen Falls prüfen.
Offene, fehlgeschlagene oder unterbrochene Nachspiele werden nicht bereinigt.
