# NETGRID-Decklabor

Dieses Runbook beschreibt den lokalen Betrieb im Hauptcheckout.
Die [Projektseite](../architecture/deck-library/deck-lab.md) erklärt
Ziele, Zuständigkeiten, Nachweise und Grenzen. Für Deckvarianten zuerst die
[Fragestellung und Gegenprobe](../architecture/deck-library/deckbuilding.md#from-card-distribution-to-a-comparison)
festlegen. Die CLI antwortet mit JSON.

## Bestand prüfen

Diese Abfragen starten keine Spiele und übernehmen keine Messungen.

```powershell
git status -sb
git log -1 --oneline
git rev-list --count HEAD
corepack pnpm --silent deck:lab list
```

Für die betroffene ID aus `list` mit `deck:lab status <ID>` die Revision,
den Build, den aktiven Fall, das letzte Lebenszeichen, die letzte Speicherung
und die Fehler prüfen. `deck:lab report <ID>` zeigt den Messstand.
Die folgenden Angaben vor jeder Fortsetzung zusammenführen.

| Quelle | Entscheidung |
| --- | --- |
| Warteschlange und Plan je Serie | Welche offenen Starts sind ausführbar? Die laufende Partie ist bereits in `open` enthalten. Bewusste Pausen, Sperren und bekannte Eingabeabweichungen abziehen. |
| Fall und letzter Versuch in `lab.sqlite`, separate Nachläufe, [zentrale Registry](ai-selfplay-evidence-registry.md#automatische-deckmessung) | Über die ursprüngliche Match-ID nach einem Erfolg auf jedem Build suchen. Decks, Startwerte und Messbelege abgleichen. Fehlt bei einem Erfolg nur die Wertung, die [Übernahme](#ablage-und-übernahme) prüfen. |
| [Private Dot-Liste](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c) und betroffene Auftragsseiten | Die letzte bestätigte Rückgabe mit der lokalen Abnahme vergleichen. Mehrere Aufträge können denselben Patch liefern. Den Fix einmal integrieren und die Originalfälle einzeln prüfen. |
| [Nummernstand und Journal](#täglich-1000-engine-zufallspartien-mit-gemischten-decks) | Reservierte, gestartete, beendete und gesperrte Nummern unterscheiden. Der letzte Tagesbericht allein bestimmt keinen neuen Nummernbereich. |

Für einen Einzelfall die zentrale Datei
`data/local/ai-selfplay-evidence.sqlite` **schreibgeschützt** öffnen.
An `?` die vollständige Match-ID aus den Originaleingaben binden.
Die Abfrage lässt die Revision bewusst offen.

```sql
SELECT g.id, g.revision, g.purpose, g.result->>'$.status' AS status,
       g.result->>'$.replayOk' AS replay_ok, g.result->>'$.finalHash' AS final_hash,
       l.job, COUNT(DISTINCT m.side) AS rated_sides
FROM deck_performance_games AS g
LEFT JOIN deck_performance_lab AS l ON l.game = g.id AND l.sample = g.sample
LEFT JOIN deck_performance_members AS m ON m.id = g.id AND m.sample = g.sample
WHERE g.result->>'$.matchId' = ?
GROUP BY g.id, l.job;
```

Ein Treffer mit `finished` verlangt den Abgleich von Liste, Profil,
Format, Seeds und Endzustand mit dem zugehörigen Versuch. `rated_sides`
zählt die Seiten in der aktuellen Auswahl. Ein ausgeschlossener Build,
eine andere Messfassung oder eine noch ausstehende Übernahme kann eine
Abweichung erklären. Auch bei null Treffern zuerst die lokale Fallablage
und getrennte Nachläufe prüfen. Ein früherer Erfolg sperrt den Neustart.

**Für reine Auskünfte hier aufhören.** `collect` kann Gegenproben spielen,
`diagnose` kann eine Partie rekonstruieren, `sync` schreibt in die Registry
und `wake` stößt die Vergabe an. Weder ein alter Übergabebericht noch
ein offenes Häkchen allein rechtfertigt einen Spielstart.

## Start und Warteschlange

Der [Beispielauftrag](../../scripts/deck-lab/reference.json) verwendet
[Referenzfeld 01](../architecture/deck-library/deck-lab.md#referenzfeld-01).
Ein Block umfasst 36 Paarungen. Die Etappenziele 10, 20 und 40 ergeben
kumulativ 360, 720 und 1.440 Spiele. Die **vollständige Referenzmatrix**
besteht bereits aus vier Teilfeldern. Weder die Beispiel-ID noch die
historische Seedgruppe für einen neuen Vorratsauftrag wiederverwenden.
Für einen neuen Vorratsauftrag eine [eigene Auftragsdatei](#auftragsdateien)
aus der Vorlage erstellen. Die Vorschau spielt nichts.

```powershell
$inputFile = Read-Host 'Pfad zur neuen Auftragsdatei'
$plan = corepack pnpm --silent deck:lab plan --input $inputFile --json | ConvertFrom-Json
$plan
```

Ziel, freien Speicher, Revision, Decks und Startumfang prüfen.
`sameSeedSet` zeigt bestehende Aufträge mit derselben Seedgruppe.
Erst für den freigegebenen Lauf mit genau dem geprüften Fingerabdruck
starten.

```powershell
corepack pnpm --silent deck:lab start --input $inputFile --expect $plan.fingerprint
```

Jeder weitere Auftrag mit eigener ID kommt in die dauerhafte Warteschlange. Bei gleicher ID und identischem Plan bleibt der bestehende Auftrag erhalten. Ein Konflikt wird abgewiesen. Ein einziger Steuerprozess vergibt jeweils eine Partie. Die SQLite-Schreibsperre des Dispatchers ist vom Auftragszustand unabhängig. Sie wird beim Prozessende freigegeben. Eine zweite Instanz kann keine zweite Vergabe starten.

Ein Start bedeutet, dass der Auftrag dauerhaft eingetragen und die Verarbeitung angestoßen wurde. Die Ausgabe kann bereits `running` oder noch `queued` zeigen. `status` meldet das aktuelle Lebenszeichen, laufenden Fall, letzte Speicherung, Versuchszahl und offene Fehler. `open` enthält die laufende Partie. Es gilt `verified + failed + open = stageTarget`. Die Restzeit ist eine Schätzung für diesen Auftrag anhand bisheriger erfolgreicher Versuche. `peakRss` ist der höchste beobachtete Prozessspeicher in Bytes.

| Zustand | Verhalten |
| --- | --- |
| `queued`, `running` | Automatische Vergabe in Reihenfolge der Auftragseinträge. |
| `pausing`, `paused` | Laufende Partie beenden, danach auf `resume` warten. Andere Aufträge laufen weiter. |
| `stage` | Etappe lückenlos. `advance` gibt das nächste Ziel frei. |
| `review` | Alle übrigen Fälle der Etappe sind abgearbeitet. Fehlfälle mit separaten Nachläufen und Wertung abgleichen. |
| `blocked` | Integrität, Laufzeitumgebung oder Speicherung prüfen. Der Auftrag bleibt gesperrt. |
| `stopping`, `stopped` | Nach der aktuellen Partie mit Teilbericht beenden. Daten erhalten. |
| `completed` | Letzte Etappe vollständig und geprüft. |

### Main-Prüfung vor dem Serienstart

Bei Start, Wiederaufnahme, Etappenwechsel und Fehlernachspiel prüft ein
frischer Serienprozess den sauberen lokalen `main`. Er lädt den Simulator
nur in den Arbeitsspeicher. Ein laufender Serienprozess bleibt auf seinem
Stand. Der nächste Prozess bindet den dann aktuellen Commit. Die Prüfung
führt keinen Pull aus. Decks und Reihenfolge, Regeln, Format, Profile,
Seeds, Etappen und Limits müssen übereinstimmen.

Nur bei vollständig unbegonnenen regulären Aufträgen wird der Plan bei
Bedarf erneuert. ID und Position bleiben gleich. `refresh.json` verweist
auf die bisherige Ablage. Bei Fortsetzung bleibt die Datenbank mit den
bisherigen Ergebnissen erhalten. In `lab_attempt_builds` stehen Revision,
Buildnummer und Simulatorprüfsumme je neuem Versuch. Maßgeblich für die
Wertung ist der jeweilige Versuch. Der Status zeigt den letzten Stand.
Gesonderte Diagnosen und isolierte Worktree-Läufe bleiben gebunden.
Schmutzige Laufzeitquellen (`lab_refresh_source_dirty`), ein Standwechsel
während der Vorbereitung (`lab_refresh_main_changed`) oder abweichende
Eingaben (`lab_refresh_inputs_changed`) sperren den betroffenen Auftrag
sichtbar vor seinem ersten Versuch. Ursache prüfen und erst danach
gezielt `resume` verwenden. Bei `lab_job_changed` den Auftrag neu lesen;
der Steuerbefehl bezog sich auf eine inzwischen ersetzte Ablage.

Der Dispatcher lädt `series.mjs` für jede Vergabe frisch. Änderungen
am Serienprozess greifen daher beim nächsten Start. Nur Änderungen am
bereits geladenen Steuerprozess selbst erfordern einen Wechsel. Dann
zuerst IDs und Zustände der wartenden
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

Die Codex-Automation **NETGRID · Tägliche Decklaborbetreuung**
(`aab2eb5f-5d02-4e8e-b374-b6e8d523936a`) läuft täglich um **04:00 Uhr
Europe/Berlin** im fortlaufenden Betreuungschat auf diesem Gerät. Sie arbeitet
im Hauptcheckout `C:\Projekte\NETGRID`. Codeprüfung und Korrekturen erfolgen
in eigenen Worktrees. Die Automation ist von der Windows-Anmeldeaufgabe für
den Dispatcher getrennt. Rechner und lokale Codex-Ausführung müssen verfügbar
sein. Ziel sind **48 Stunden ausführbarer Spielvorrat**. Die Schätzung beruht
auf gemessenen Laufzeiten und kann je nach Paarung abweichen. Bei Widerruf wird die Automation pausiert.

Die dauerhafte Freigabe umfasst die lokale Integration **geprüfter Fixes aus
Laboraufträgen** einschließlich zugehöriger Tests und Dokumentation nach
`main`. Sie gilt nicht für andere Dot-Aufträge. Lui hat am 21.12.2026
ergänzend den **regulären Push des geprüften `main`-Stands nach
`origin/main` vor neuen Dot-Übergaben** freigegeben, damit Dot die genaue
Codebasis über GitHub erhält. PR, Force-Push, andere Remoteziele,
Remote-Merge und Deployment bleiben ausgeschlossen. Für Löschungen gilt
ausschließlich die am 01.01.2027 freigegebene [automatische Archivierung](#serien-archivieren)
neuer, abgeschlossener und vollständig gewerteter Selbstspielserien.
Eine einmalige Freigabe vom selben Tag betrifft außerdem die 25 geprüften
Altserien mit 9.000 Partien. Weitere Altserien und fremde Änderungen bleiben erhalten. Rückstau wird gemeldet, nicht automatisch
höher priorisiert.

Jede Betreuung beginnt mit dem [Bestandsabgleich](#bestand-prüfen).
Bei paralleler Betreuung nur noch nicht übernommene Aufgaben bearbeiten.

1. **Gelieferte Laborfixes prüfen und integrieren.** Patchbasis und bisherige
   Integration abgleichen. Neue Änderungen im eigenen Worktree fachlich
   prüfen und nur direkt betroffene Regressionen sowie passende gezielte
   Gates ausführen. Paketregeln, KI-Preflight und Testregeln beachten.
   Bestandene Fixes lokal committen und nach `main` übernehmen. Fehlerhafte
   oder unvollständige Rückgaben auf derselben Auftragsseite konkret zur
   Nacharbeit geben. Blockierte Pakete halten unabhängige Schritte nicht auf.
2. **Nur noch offene Originalfehlstarts nachspielen.** Den
   [Einzelaufruf in der Originalserie](#fehlerkorrektur-durch-dot-und-gezielte-nachspiele)
   mit unveränderten Eingaben auf dem korrigierten Stand verwenden. Bereits
   erfolgreiche Starts über alle Builds hinweg erhalten; keine Gesamtserie
   und keine erneute vollständige Fehlerliste nach jedem Fix starten.
3. **Gültige Ergebnisse einmalig übernehmen.** Den dokumentierten
   [Abgleich](#automatischer-abgleich) mit Sicherung und Zuordnungsprüfung
   verwenden. Unterschiedliche Builds dürfen in die allgemeine Wertung
   einfließen. Fehlende vollständige Messbelege melden; kompakte Endmatrizen
   ersetzen keine Zugmessungen und rechtfertigen kein erneutes erfolgreiches
   Spiel. Diagnosen, Fehler und gestoppte Partien bleiben ungewertet.
   [Archivierte Serien](#serien-archivieren) sind bereits übernommen.
   Die Originalmessung vor der ersten Übernahme bleibt Pflicht.
   Nach dem Laborabgleich `archiveError` kontrollieren und
   Fehler getrennt von Spielfehlern melden. Keine Altserien nachspielen.
   Anschließend [Arbeitsdateien bereinigen](#arbeitsdateien-bereinigen).
4. **Auf 48 Stunden Vorrat auffüllen.**
   - Nur ausführbare Starts aus `running` und `queued` zählen. `open`
     enthält die laufende Partie. Ersetzte, gesperrte, gestoppte und
     pausierte Reihen sowie bekannte Eingabeabweichungen auslassen.
   - Pro Format die offenen Starts durch die beobachteten Starts je Stunde
     teilen und die Stunden addieren. Dazu die zuletzt abgeschlossenen
     Versuche und vollständige vergleichbare Serien heranziehen. Bei
     plausibel unterschiedlichen Raten mit der schnelleren rechnen.
     Das 24-Stunden-Fenster bei Bedarf auf 48 Stunden erweitern, damit
     eine jüngere, schnellere Serie im Vergleich bleibt. Zeitfenster,
     Fallzahl und Rechenweg im Bericht angeben.
   - Bei weniger als 48 Stunden kleine vollständige Serien ergänzen,
     bis der Zielvorrat erreicht ist. Ressourcen, Plan und Fingerabdruck
     vorab prüfen. Bei unklarer Messbasis oder knappen Ressourcen die
     konkrete Lücke melden.
   - Aktive Standarddecks auf Normal gegen Normal mit frischen Seedgruppen
     wählen. Bisherige und wartende Gegner berücksichtigen, seltene
     Paarungen und verschiedene Mechaniken bevorzugen.
   - Neue Aufträge an den geprüften lokalen `main` binden. Die
     [Startprüfung](#main-prüfung-vor-dem-serienstart) gilt auch zwischen
     den Betreuungsläufen. Nach Änderungen des Dispatchers das dortige
     Wechselverfahren beachten. Bei unerwartetem Stillstand und
     ausführbarem Vorrat `wake` nutzen. Bewusste Pausen erhalten.
5. **Gemischte Engine-Tests prüfen.** Den [Tagesblock](#täglich-1000-engine-zufallspartien-mit-gemischten-decks)
   einmal reservieren und ausführen. Journal und Rohbericht abgleichen.
   Neue Fehler vor der Übergabe getrennt von KI-Fehlstarts bündeln.
6. **Neue Fehler mit aktueller Nutzerpriorität an Dot geben.** Neue
   KI-Fehlerbeseitigungen als **P2** einordnen,
   solange die Testüberarbeitung noch als P3 wartet. Damit haben ausführbare
   Fehlerkorrekturen Vorrang vor dieser Testpflege. Bestehende Aufträge nicht
   pauschal umstufen; Rückstau allein begründet weiterhin keine Höherstufung.
   Ohne diese Bedingung gilt für neue aufschiebbare Laborpakete die bisherige
   P3-Vorgabe. Gemischte Engine-Fehler erhalten unabhängig davon P2.
   Nur ungelöste Originalstarts ohne bestehenden Auftrag einreihen. Zunächst nach Originalserie und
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

Die [vollständige Referenzmatrix](../architecture/deck-library/deck-lab.md#referenzfeld-01)
bleibt erhalten. Bestehende [Nachspielsperren und fehlende Belege](#fehlerkorrektur-durch-dot-und-gezielte-nachspiele)
bei jeder Betreuung berücksichtigen.

Je Betreuungslauf einen datierten lokalen Bericht unter
`docs/Berichte/Decklabor/Betreuung/` ablegen. Übernommene Commits, Prüfungen,
neue Wertungen, offene Originalstarts samt Dot-Seiten, laufenden Fall mit
Build, Speicherung und Lebenszeichen, Vorrat und Messbasis sowie Rückstau
festhalten. Dauerhafte Erkenntnisse in die aktuellen Fachverträge
zurückführen. Erfolgreiche Starts, abgearbeitete Rückgaben und bestehende
Aufträge vor jeder Aktion abgleichen, damit Wiederanläufe keine Dubletten
erzeugen. Kein routinemäßiger Mailversand.

### Täglich 1.000 Engine-Zufallspartien mit gemischten Decks

Täglich sind **1.000 neue gemischte Zufallsfälle** auf dem aktuellen
lokalen `main` freigegeben. Sie zählen weder zum KI-Vorrat noch zur
Referenzmatrix und gelangen **niemals in die Messdatenbank oder Deckwertung**.
Die erste Nummer eines neuen Blocks ist ausschließlich das vor der
Reservierung gelesene `nextFirst`. Ein Datum oder eine frühere Startnummer
aus einem Bericht darf dafür nicht als Vorgabe dienen.

Die Quelle ist `tests/cards/random-play/random-play.test.ts`. Der Filter
`mixed decks` wählt ausschließlich die gemischte Variante. Jeder Fall ist
ein eigener Vitest-Test, sodass normale Testfehler die übrigen Fälle nicht
abbrechen. Die Aktionen werden deterministisch zufällig gewählt, ohne
KI-Modellaufruf. Ein Fall prüft höchstens 300 Aktionen beziehungsweise bis
zum Sieger und anschließend den Replay-Hash; ein grüner Test bedeutet nicht
notwendig eine vollständig beendete Wettkampfpartie.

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

Erst **nach** der bestätigten Reservierung einen Testprozess mit einem
Worker auf dem gebundenen Stand ausführen. Für einen frischen Block die
folgenden Parameter aus dem gespeicherten Eintrag und der lokalen
Reporterdatei an den Kindprozess übergeben. Ein Wiederanlauf nach einem
Teilstart ist kein frischer Block.

| Parameter | Wert |
| --- | --- |
| Testauswahl | `corepack pnpm exec vitest run --dir tests cards/random-play -t "mixed decks" --maxWorkers=1 --no-file-parallelism --bail=0` |
| Umgebungsvariablen | `NETGRID_RANDOM_PLAY_FIRST` aus `batch.first`, `NETGRID_RANDOM_PLAY_GAMES=1000`, `NETGRID_MIXED_JOURNAL` als absoluter Pfad zu `progress.jsonl` |
| Zusätzlich erforderliche Reporter | `--reporter=json`, `--reporter=<absoluter Pfad zu progress-reporter.mjs>` und `--outputFile=<absoluter Pfad zu vitest.json>` |
| Privates Berichtsziel | `docs/Berichte/Decklabor/Betreuung/<Datum>/Random-Play/` mit Journal, JSON-Rohbericht, Quellenbindung, Commit, Laufzeit und Exitcode |

Bei vorhandenem lokalem Teststarter die [Testregeln](testing.md#testläufe-ausführen)
für `run-tests.ps1` beachten. Die Umgebung des aufrufenden Prozesses
unverändert lassen oder die bisherigen Werte in `finally` wiederherstellen.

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
und vollständigem SHA-Abgleich als BEREIT mit der [zutreffenden Priorität](#tägliche-laborbetreuung)
im Space einreihen.

## Auftragsdateien

Für eigene Pläne die Vorlage in eine lokale JSON-Datei kopieren. Die Vorschau prüft den aktuellen Quellstand und bindet einen vollständigen Commit. In der Vorlage kann `HEAD` durch den exakten Commit des aktuellen Checkouts ersetzt werden. Beide Seiten nutzen die reguläre KI mit `easy`, `normal` oder `hard`. Standard sind 1.800 Sekunden je Partie und mindestens 512 MiB freier Platz im Arbeitsverzeichnis. `timeoutSeconds` und `reserveMiB` sind einstellbar. Niedrigere Prozesspriorität ist keine harte CPU-Begrenzung.

Anstelle von `field` sind die beiden Arrays `runner` und `corp` mit aktiven Standarddeck-IDs zulässig. Beispiel für einen einzelnen Runner gegen zwei Konzerne als Ausschnitt einer Auftragsdatei.

```json
{
  "runner": ["standard_runner_rd_express"],
  "corp": ["standard_corp_neon_escrow", "standard_corp_zoll_oder_zunder"]
}
```

Änderungen an einem Referenzdeck werden gegen die gebundene Version und den Listenhash geprüft. Ein Vergleich verwendet dieselbe `seedSet`-Kennung, dieselbe Platzreihenfolge und eine neue Lauf-ID. Für unabhängige Gegenproben auch die Seedgruppe ändern. Jeder Fall hat die Form `b1-r1-c1`. Seed, Simulationsseed und Match-ID hängen von Seedgruppe und Platz ab. Für einen absichtlichen Bot-Vergleich oder eine geänderte Liste eine eigene Reihe anlegen. Ein korrigierter Fehlstart bleibt in seiner ursprünglichen Reihe. Für die spätere Interpretation alle abweichenden Einstellungen im Vergleich beachten.

Neue Pläne binden `matchIdVersion: 2` im Plan-Hash. Die Match-ID wird separat aus Seedgruppe und Platz abgeleitet. Der Partie-Seed und der Simulationsseed bleiben bei gleicher Belegung unverändert. Die geänderte Match-ID beeinflusst den StateHash.

Bei registrierten Plänen ohne Versionsfeld bleibt die alte Match-ID mit Seed für die Auswertung erhalten. Begonnene v1-Pläne sind für weitere Starts gesperrt. Die Umstellung unbegonnener Pläne beschreibt die [Startprüfung](#main-prüfung-vor-dem-serienstart).

## Abholen und Fehler bearbeiten

Nach dem [Bestandsabgleich](#bestand-prüfen) den passenden Einzelbefehl
wählen. Die folgende Übersicht ist keine Befehlsfolge. `ID` und `FALL`
stehen für den geprüften Auftrag und Fall.

| Befehl nach `corepack pnpm --silent deck:lab` | Wirkung |
| --- | --- |
| `report ID` | Vorhandene Messungen auswerten. |
| `collect ID` | Im Hauptcheckout prüfen und Befunde lesen, ohne Partien auszuführen. |
| `retry ID --case FALL` | Nur einen noch offenen, freigegebenen Fehlstart auf aktuellem lokalem `main` in der ursprünglichen Serie einreihen. |
| `advance ID --to 20` | Das nächste geplante Etappenziel freigeben, hier beispielhaft 20 Blöcke. |

- Ein einzelner KI-Laufzeitfehler, ein Zeit- oder Aktionslimit wird gespeichert. Das Labor rechnet die übrigen Fälle und die nächsten Aufträge weiter. Es gibt keinen Ersatzseed und keine Wertung als Niederlage. Bei Replayabweichung, falscher Zuordnung, beschädigter Datei oder fehlender Messung wird der betroffene Auftrag angehalten.
- `collect` prüft den ruhenden Lauf gegen Etappenplan und Datenbank. Die
  Ausgabe `issues` nennt Fälle, Decks, Fehler und den jeweiligen Build.
  Gegenproben mit dem alten Simulator gehören nicht zur regulären Abholung.
  Vor einem Nachspiel Ursache prüfen und Korrektur lokal integrieren.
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
   die Grenze je Fall angeben. Originalcommit, Generator und Eingaben
   unverändert binden. Bei flüchtigem Simulator das Paket aus dem Commit
   bilden und die Prüfsumme des Fehlversuchs vergleichen. Bei Abweichung
   keine Rekonstruktion beginnen. Bei KI-Partien höchstens die protokollierte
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

3. **Lokal nachspielen.** Nach Prüfung und Integration nur den offenen
   Originalfall über `corepack pnpm --silent deck:lab retry ID --case FALL`
   einreihen. Vorher über alle Builds und Nachläufe Erfolge, offene Belege
   und Sperren prüfen. Keine Parallelserie anlegen. Der Start prüft nochmals
   die zentrale Wertung und die ursprünglichen Eingaben. Das Nachspiel
   verlangt ein Replay. Neue Fehler bleiben mit der tatsächlichen Revision
   beim Originalfall. `status ID` und `collect ID` nach Abschluss prüfen.
4. **Einmalig werten.** Ein reguläres Ende mit passender Einzelmessung,
   Zügen beider Seiten, gültigem Replay und übereinstimmendem Endzustand
   kann die fehlende Beobachtung ersetzen. Vor einer Übernahme über
   Buildgrenzen die Originalzuordnung explizit prüfen, da die Revision
   zum Stichprobenschlüssel gehört. Den tatsächlichen Build speichern.
   Die allgemeine Wertung darf mehrere Builds enthalten. Für gezielte
   Änderungsvergleiche die Stände getrennt ausweisen. Reine Diagnose- und
   Kontrollpartien, Fehler und manuell gestoppte Spiele bleiben ungewertet.

**Erfolge ohne vollständigen Messbeleg.** Für 55 erfolgreiche Restfälle
aus Zufall 07–11 fehlen die vollständigen Zugmessungen. Vorhandene
Belege suchen. Kein erneuter Start und keine Wertung aus kompakten
Endmatrizen. Der ausdrücklich gestoppte Langfall
`zufall-08-normal-b12472/b8-r1-c5` bleibt ausgeschlossen.
Die [Einzelsperren der gemischten Engine-Tests](#täglich-1000-engine-zufallspartien-mit-gemischten-decks)
gelten unabhängig davon.

**Nachlaufsperre für Legacy-Pläne.** Die [geprüfte Diagnose](https://chatgpt.com/space/page_b73f8da90624819185f3286446252b53)
bestätigt die Ursache von `lab_match_binding`. Bei v1 enthält die
[Match-ID des Originalslots](../../scripts/deck-lab/plan.mjs) den Seed.
Der [Simulator](../../packages/ai/src/simulation/ai-game-simulator.ts)
ersetzt diese ID vor der Zustandsbildung. Die ID gehört zur Bindung der
KI-Entscheidungen, des StateHash und des Replays. Gleiche Seeds reichen
daher für eine identische Fortsetzung nicht aus. Die [Messprüfung](../../scripts/deck-lab/store.mjs)
verlangt zu Recht die ursprüngliche ID.

Die Abnahme der Diagnose gibt keinen Nachlauf frei. Keine IDs, Seeds oder
Messwerte umschreiben und die Validierung nicht lockern. v2-Pläne und
erfolgreiche Beobachtungen unverändert lassen. Ein bereits ausgeführter
Versuch ohne vollständiges Rohresultat bleibt ungewertet und für automatische
Wiederholungen gesperrt. Eine neue Zuordnung müsste den Originalslot über
alle Revisionen gegen Erfolge und Sperren prüfen und die tatsächliche
native Identität getrennt belegen. Sie braucht eine eigene fachliche
Entscheidung und Abnahme. Eine Wiederfreigabe ausdrücklich dokumentieren.

Nach erfolgreichem Abgleich die [Projektseite](../architecture/deck-library/deck-lab.md)
und betroffene Fachverträge bei neuen belastbaren Erkenntnissen fortschreiben.
Die lokale Abnahme auf der bestehenden Dot-Seite vermerken, den zugehörigen
Listeneintrag abhaken und beide zurücklesen. Bleibt ein Fall offen, den
Befund und den noch fehlenden Nachweis auf derselben Seite festhalten.

## Ablage und Übernahme

Index und Sperre liegen unter `data/local/deck-lab/`. Jeder Auftrag hat ein
[eigenes Arbeitsverzeichnis](netgrid-cleanup.md#lokale-arbeitsverzeichnisse-für-entwicklungsjobs)
unter `Selfplay` mit Plan und `lab.sqlite`. Reguläre Serien benötigen keine
dauerhafte Simulatordatei. Die App auf den Standardports bleibt unberührt.

Bei regulären Serien erzeugt der Dispatcher keine Zwischenberichte.
`report ID` und `collect ID` schreiben bei Bedarf das aktuelle Berichtspaar
`stand-aktuell.html` und `stand-aktuell.json` unter
`docs/Berichte/Decklabor/<ID>/`. Die Berichte unterscheiden vollständige
Blöcke und sämtliche gültigen Beobachtungen. Die [fünf Kennzahlen](../architecture/deck-library/deck-performance.md)
werden mit den bestehenden Rechenregeln gebildet. Für den jeweiligen
Stand zählen die Messungen und die tatsächliche Revision pro Fall.

### Serien archivieren

`status ID` zeigt unter `storage` die Ablage. `planned` wartet auf die
erste Startprüfung, `session` speichert komprimierte Zugmessungen und
verwendet einen flüchtigen Simulator. `archived` behält die dauerhaften
Einzelwerte und Pausen. `legacy`, `slim` und `frozen` kennzeichnen ältere
oder separat gebundene Aufträge.

Die [Archivierung](../../scripts/deck-lab/archive.mjs) folgt direkt auf
den [Laborabgleich](#automatischer-abgleich). Neu gestartete reguläre
Serien werden in `lab_archive_queue` vorgemerkt. Bei `review` und `stage`
werden die vollständig zugeordneten Partien der Etappe verdichtet.
Offene Fehler behalten ihre Diagnosedaten. `session` kann daher sowohl
Archivbelege als auch neue Messungen enthalten. Beim nächsten Abgleich
jeden Archivbeleg gegen die zentrale Messung prüfen. Niemals aus einem
Archivbeleg eine neue Messung erzeugen. Nach dem vollständigen Abschluss
entfallen ausführliche Fehlerdetails. Fall, Fehlercode und tatsächliche
Builds bleiben erhalten. Eine noch offene gesonderte Diagnose sperrt
die Verdichtung.

Vor dem Verdichten müssen Plan, Build, Ergebnis, Prüfsummen und die
Kennzahlen beider Seiten für jede einzelne Partie mit der zentralen
Messdatenbank übereinstimmen. Die Archivierung legt keine zusätzliche
Sicherung an und wartet auf keine Sicherungskopie. Die reguläre Sicherung
vor einem neuen Messimport und die tägliche Datenbanksicherung bleiben
davon unabhängig. `status ID` und `list` zeigen Fehler unter `archiveError`.
Der nächste Laborabgleich prüft vorgemerkte Serien erneut.

Die 25 zuerst umgestellten Altserien behalten ihre Archivbelege.
Auch in Altserien mit getrennten Nachläufen ist die Zuordnung zum
Originalfall maßgeblich. Ein altes `review` allein belegt keinen offenen
Fehlstart. Vorhandene Sperren, noch nicht bestätigte Messungen und
offene Nachweise bleiben geschützt.

Für die gezielte Prüfung und Fortsetzung gelten dieselben Grenzen.

1. `corepack pnpm --silent deck:lab archive-plan ID` prüft Plan,
   Einzelmessungen und Kennzahlen gegen die zentrale Datenbank. Ohne
   dauerhaften Simulator meldet die Vorschau `file: null` und null Bytes.
2. `corepack pnpm --silent deck:lab archive ID --expect FINGERABDRUCK`
   führt die Archivierung für die geprüfte Serie aus. Nach erneuter Prüfung
   ersetzt eine Transaktion die lokalen Zugdetails durch gebundene Pausenwerte.
   Bei älteren freigegebenen Serien mit Programmdatei folgt deren
   Entfernung erst nach Rücklesen und Verdichten der Datenbank.
3. `sync` prüft archivierte Messungen gegen die zentrale Zuordnung.
   Bei Abweichung die Sicherung prüfen. Kein neuer Import aus Summenwerten
   und kein Nachspiel. `report`, `compare` und `scan` lesen die Kennzahlen.
   Eine neue Ablaufdiagnose aus dem Archiv ist ausgeschlossen.

### Arbeitsdateien bereinigen

Luis Freigabe vom 01.01.2027 umfasst alte und künftige entbehrliche
Laborarbeitsdateien ohne zusätzliche Sicherung. Bei jeder Betreuung die
noch benötigten Nachweise anhand von Originalfall, Build und Wertung
abgrenzen. Vor dem Entfernen die eindeutigen Pfade, Eigentümer, offene
Aufträge, Prozessbezüge, Verknüpfungen und Prüfsummen kontrollieren.
Gelöschte Dateien und verbliebene Sperren im Tagesbericht zusammenfassen.

- Die aktuelle Planung, unveränderte Deckstände mit Hashes, Seeds,
  Spielbedingungen, tatsächliche Builds, Ergebnisse und Kennzahlen
  dauerhaft erhalten. Laufende Programme niemals während eines Spiels
  austauschen. Bei Pausen und Fehlern die offenen Originalfälle erhalten.
- Keine eingefrorenen Programme für reguläre Serien anlegen. Für
  abgeschlossene, isolierte Nachläufe den zentralen Ergebnisbeleg und
  die kompakte Zuordnung prüfen. Danach dürfen vorübergehende Simulatoren
  und ausführliche Rohdiagnosen entfallen. Kein Wiederholen erfolgreicher
  Partien zur Beschaffung fehlender Daten.
- Ersetzte automatisch erzeugte Serienberichte sind entbehrlich, wenn die
  Messungen und Fallzuordnungen geprüft und der Bericht neu erzeugbar
  sind. Verlinkte Einzelnachweise, offene Diagnosen und fremde Dateien
  schützen. Kurze Tagesberichte mit Zuordnungen und Entscheidungen erhalten.
- Nach lokaler Abnahme und eindeutig bestätigter Messung alte Dot-
  Arbeitskopien und erledigte Diagnoseausgaben entfernen. Aktive private
  Aufträge, Quellen offener Fälle und die Nachweise von Nachspielsperren
  erhalten. Bei Engine-Zufallstests Nummernstand, Journale, Tagesergebnisse,
  Quellenbindung und ungelöste Fehler schützen. Verwaiste reine Prüfkopien
  erst nach Prüfung auf eigene Änderungen und andere Nutzer entfernen.
- Die zentrale Datenbank und die rollierende Sicherung sind von dieser
  Bereinigung ausgenommen. Bei unsicherer Zuordnung die Datei belassen.

### Automatischer Abgleich

Der Dispatcher im Hauptcheckout prüft nach jeder vollständig abgearbeiteten
Etappe die regulären Standarddeck-Aufträge mit Zweck `reference` oder
`selfplay`. Auch bei `review` zählen alle bestätigten Partien. Fehlversuche
bleiben separat zur Diagnose erhalten. Eine erfolgreiche Wiederholung ergänzt
nur die fehlende Beobachtung. Bei ungleichen Fallzahlen sind für kontrollierte
Vergleiche weiterhin die ausgewogenen Blöcke im Laborbericht maßgeblich.

`corepack pnpm --silent deck:lab sync` holt den Abgleich für alle ruhenden
Etappen mit Status `completed`, `stage` oder `review` nach. Der Befehl startet
keine Spiele. Vor einer Übernahme prüft er Plan, Spielrevisionen, Datenbank, Fehlversuche, Zuordnung
der Partien, Replaystatus, Messwerte und Prüfsummen. Vor neuen Einträgen
aktualisiert er die einzige rollierende Vollsicherung der Registry unter
`Backups/AI-Evidence/deck-lab-rolling.sqlite`. Sie enthält den Stand vor
der jeweiligen Übernahme. Der tägliche Lauf aktualisiert dieselbe Datei
auch ohne neue Laborergebnisse mit dem aktuellen Stand.

Die [verlustfreie Komprimierung](ai-selfplay-evidence-registry.md#verlustfreie-speicherung-und-sicherung)
erfolgt beim Schreiben in die Registry. Beide SQLite-Dateien enthalten
dieselben Speicherformate. Keine separate tägliche Umstellung ausführen.

Für eine manuelle Aktualisierung dient `node scripts/deck-lab/rolling-backup.mjs`.
Die SQLite-Online-Sicherung wird im Zielverzeichnis separat erstellt und auf
Integrität, Fremdschlüssel, Registry-Schema und rückläufige Zeilenzahlen
der zentralen Spiel-, Berichts- und Messtabellen geprüft. Erst dann ersetzt
sie die geschlossene alte Datei atomar. Bei einem Konflikt oder Fehler
bleibt der vorige Stand erhalten. Eine nach einem Abbruch verbliebene
`.lock`-Sperre erst nach Prüfung der Prozesse und Dateien freigeben.
Der rollierende Pfad ist kein dauerhafter Beleg für einen bestimmten Lauf.
Auch `adopt`, Selbstspiel und Set-Spielversuche verwenden dieses Ziel.
Für zusätzliche Kopien gilt der [projektweite Sicherungsvertrag](ai-selfplay-evidence-registry.md#bericht-und-sicherung).
Nur ein ausdrücklicher Nutzerauftrag erlaubt eine solche Kopie.

Eine Transaktion
schreibt Messungen, Deckwertungen und die Zuordnung in
`deck_performance_lab`. Die Stichprobe bleibt eindeutig. Bei einem Fehler
zeigt der betroffene Auftrag `lab_sync:` mit der Ursache. Die Warteschlange
rechnet weiter. Nach Behebung erneut `sync` ausführen.

Selbstspiele (`selfplay`) verwenden die [Replaystichprobe](../architecture/ai/simulation-test-matrix.md#automatische-replayprüfung).
Die lokale Wertung berücksichtigt auch ungeprüfte reguläre Ergebnisse.
Referenz- und Diagnosepartien verlangen ein vollständiges Replay. Der
Referenzexport zählt ungeprüfte Selbstspiele unter `skipped` und berücksichtigt
nur bestätigte Partien. Für ein vollständiges Replay je Partie den Zweck
`reference` wählen. Die [Exportauswahl](../../scripts/deck-lab/sync.mjs)
verlangt darüber hinaus die aktuelle Messfassung, passende Versionen
und Listenhashes beider Standarddecks sowie Zugdaten beider Seiten.
Abweichende Fassungen oder Listen erscheinen unter `stale`, fehlende
Züge einer Seite unter `skipped`.

Der [Linux-Export](linux-release-output.md#aus-einem-commit-bauen) ruft
`deck:lab release-data` auf. Dieser Befehl synchronisiert ebenfalls und stellt
die geprüften Referenzen lokal unter `data/local/deck-lab/releases/` bereit.
Auch bei einer älteren laufenden Dispatcher-Version erfasst der nächste
Export alle bis dahin abgeschlossenen Etappen. Ein lokaler Abgleich startet
weder eine Netzwerkübertragung noch eine Veröffentlichung.

### Manuelle Teilübernahme

`corepack pnpm --silent deck:lab adopt ID --through 10` übernimmt auf
ausdrücklichen Auftrag die ersten zehn lückenlosen Blöcke in die zentrale
Registry. Die [CLI](../../scripts/deck-lab/cli.mjs) akzeptiert dafür nur
`completed`, `stage`, `review` oder `stopped`. Der gewählte Bereich muss
innerhalb der freigegebenen Etappe liegen. Diagnoseläufe sind ausgeschlossen.

**Pausierte Serien und Teilblöcke.** `paused` ist für `adopt` unzulässig.
Auch `sync` erfasst diese Serien nicht. Bei einer geparkten Reihe die
bereits bestätigten Fälle und ihre Zuordnung dokumentieren. Eine gesondert
freigegebene Einzelübernahme braucht vorab eine Sicherung, den Abgleich
der vollständigen Messungen mit den Originalfällen und anschließend die
Kontrolle auf Dubletten und gewertete Seiten. Die Serie dafür weder
fortsetzen noch stoppen. Bereits erfolgreiche Partien nicht neu spielen.

Die [Übernahme von Deckmessungen](ai-selfplay-evidence-registry.md#automatische-deckmessung)
erhält Quelle, Revision und Zweck. Vor dem Schreiben sichert das Labor die
Registry und prüft die Zuordnung. Die manuelle Übernahme allein gibt keine
laufende oder vorzeitig gestoppte Serie für den VPS frei. Für eine
gesondert beauftragte Metaserie mit vollständigen Aktionsnachweisen gilt
deren eigener Vertrag. Kein automatischer Versand, Paketbau oder Upload.

Die [Laborprüfungen](../../scripts/deck-lab/lab.test.mjs) und die
[Startprüfung](../../scripts/deck-lab/start-current.test.mjs) liegen in
getrennten Testdateien. `corepack pnpm test:deck-lab` ruft nur die erste
auf. Passende Fälle gemäß [Testregeln](testing.md) einzeln auswählen.
Die Tests verwenden eigene Testziele. `NETGRID_LAB_TEST_DIR` dient ausschließlich isolierten Prüfungen, deaktiviert die Anmeldeaufgabe und sperrt die produktive Übernahme.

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

`corepack pnpm --silent deck:lab scan <ID>` erstellt eine Übersicht aus
vorhandenen Messungen. Für die laufende Betreuung hier ansetzen und
gesicherte Befunde nutzen. Erfolgreiche Partien bleiben unangetastet.

Die folgenden Diagnosefunktionen spielen bereits gemessene Fälle erneut
und benötigen daher einen gesonderten Auftrag für genau diesen Umfang.
Sie sind kein Teil des täglichen Nachlaufs offener Fehlstarts.

- `diagnose ID --case FALL` untersucht eine benannte Partie.
- `diagnose ID --limit N` wählt bis zu N Fälle aus der priorisierten Liste.
- `collect ID --limit N` prüft zunächst Spielfehler und anschließend bis zu N Stillstände.

Ohne Limit bleibt `collect` auf die Fehlerprüfung beschränkt. `scan` und
`diagnose` akzeptieren optional `--input <Datei>` mit ganzzahligen, streng
ansteigenden Schwellen, etwa `{"notice":3,"review":4,"debug":7,"urgent":10}`.
Die Parameter gelten für diesen Aufruf.

Reguläre Serien mit flüchtigem Simulator unterstützen `scan` anhand der
gespeicherten Messungen. `diagnose` setzt einen gesondert gebundenen
Auftrag voraus. Ein Scan erzeugt keine Diagnosesperre für neue Serien.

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
den Aktionsindex und die benötigten Protokolldaten als [lesbare private
Textanlagen](#private-textanlagen-für-dot) bereitstellen. Das gebundene
Originalarchiv `trace.jsonl.gz` lokal unverändert erhalten. Die Ausgabe
des Nachspiels nennt beide Pfade. Das Archiv enthält eine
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
