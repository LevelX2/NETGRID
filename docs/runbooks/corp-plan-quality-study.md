# NETGRID: Diagnoseuntersuchung zur Corp-Planqualität

Basis: `5ef49173bd4cbbbfe69d236dffa0b014e066dfbb`.
Der historische Kopf von PR #33 ist ein Git-Vorfahre. Keine Änderung an
produktiver KI, Runner, Engine, Decks oder historischen Daten; keine
gelernten Gewichte geladen oder trainiert.

## Ausführen

Node 24, pnpm 10.33.2, Python 3. Pilot: zwölf neue Ursprungskonfigurationen,
je reguläre Corp A und deterministische Portfolio-Referenz B. Für vier
Ursprünge je Pfad prüfen erweiterte und Basisinstrumentierung denselben
Befehls-, Eingabe-, Plan-, RNG-, StateHash- und Endbeleg. Beide verwenden
den nativen Simulator und seine erneute Replay-Prüfung. Die für Policy B
technisch notwendige Capture-Schnittstelle bleibt auch im Kontrolllauf
angeschlossen; im Kontrolllauf werden keine erweiterten Quittungen ausgewertet.
Der Wirkungsnachweis ist getrennt pro Pfad, nicht der Vergleich von A und B.

```sh
corepack pnpm install --frozen-lockfile
python3 -B scripts/corp-plan-quality-test.py
corepack pnpm exec esbuild scripts/corp-plan-quality-worker.mts --bundle \
  --platform=node --format=cjs --outfile=/tmp/corp-plan-quality-worker.cjs
export QUALITY_DIR="$(mktemp -d)"
(
  flock -n 8 || exit 1
  python3 -B scripts/corp-plan-quality-run.py pilot "$QUALITY_DIR" /tmp/corp-plan-quality-worker.cjs
) 8>"$QUALITY_DIR/run.lock"
python3 -B scripts/corp-plan-quality-report.py "$QUALITY_DIR" pilot
```

Statt `pilot` kann nach bestandenen Kontrollen `broad` im selben privaten
Verzeichnis begonnen beziehungsweise fortgesetzt werden. Die breite Matrix
hat 12 × 10 Deckkombinationen und zwei neue Seeds je Kombination.
Eingefroren durch Quellbezug, deterministische Jobs und Worker-Bundle-SHA.
Je Start/Variante wird atomar eine Prüfsummenzeile erzeugt, nie überschrieben.
Unterbrechungen erscheinen getrennt von nativem Aktionslimit oder
Spielende. Kontrollversuche, verworfene Partien und Pilot werden nicht
als erfolgreiche breite Beobachtung gezählt. 420 Sekunden Walltime je
Worker, 600 Spielaktionen, anfänglich ein Worker, höchstens 40 kumulierte
Workerstunden. Bestätigte Dateien dürfen privat gesichert werden.
Vollständige Entscheidungsspielprotokolle, Zustände und DB gehören nicht
in Git; diese Werkzeuge speichern kompakte Hashbelege sowie ausgewählte
Quittungsmerkmale privat und geben separat Aggregate aus.

Ein fehlender strategischer Quittungstyp ist nicht mit der Abwesenheit
einer strategischen Handlungsmöglichkeit gleichzusetzen; er wird als
Messlücke ausgewiesen. Native abstrakte Replays ersetzen keine
unabhängige Suche nach nicht angebotenen Möglichkeiten und keinen
Nachweis der tatsächlichen Folgen verworfener Alternativen.

## Hauptbeobachtung und vertiefte Stichprobe

Der eingefrorene erste Pilot verwendete den Worker aus dem lokalen
Diagnose-Commit `95e4a1aa31c1b0c7a2087a90f1f5a9f2fa8e2146`
(Bundle-SHA256 `72e8fa02f7dbbbacc526d9ab2dd4ef1c2ff9c21c8a36df51a82e1b3dea59b6f9`).
Dieser Stand ist als erste private Patchversion separat erhalten.
Erweiterte Phasen messen außerdem die bereits vorhandenen Planangebote,
Suchköpfe und Ressourcenbelege. Vor zwei parallelen Workern müssen A und B
des ersten bereits belegten Ursprungs auch mit der ergänzten Erfassung
exakt reproduziert werden. Für B wird einmal die unabhängige Suchschnittstelle
zugeschaltet und dieselbe Verlaufsäquivalenz verlangt.

```sh
corepack pnpm exec esbuild scripts/corp-plan-quality-worker.mts --bundle \
  --platform=node --format=cjs --outfile=/tmp/corp-plan-quality-worker-v2.cjs
python3 -B scripts/corp-plan-quality-benchmark.py "$QUALITY_DIR" /tmp/corp-plan-quality-worker-v2.cjs
# Ausschließlich nach erfolgreich besiegeltem Benchmark: 2; sonst 1.
python3 -B scripts/corp-plan-quality-run.py broad "$QUALITY_DIR" /tmp/corp-plan-quality-worker-v2.cjs 2
python3 -B scripts/corp-plan-quality-report.py "$QUALITY_DIR" broad > broad-aggregate.json
python3 -B scripts/corp-plan-quality-sample.py "$QUALITY_DIR" broad > "$QUALITY_DIR/selected-private.json"
# Vor Tiefenaufbau breiten Quell-Diff rückgängig machen; siehe Auslieferbare Reproduktion.
corepack pnpm exec esbuild scripts/corp-plan-quality-worker.mts --bundle \
  --platform=node --format=cjs --outfile=/tmp/netgrid-corp-plan-quality-worker-deep.cjs
python3 -B scripts/corp-plan-quality-deep.py "$QUALITY_DIR" /tmp/netgrid-corp-plan-quality-worker-deep.cjs "$QUALITY_DIR/selected-private.json"
corepack pnpm exec esbuild scripts/corp-plan-quality-counterproof.mts --bundle \
  --platform=node --format=cjs --outfile=/tmp/corp-plan-quality-counterproof.cjs
python3 -B scripts/corp-plan-quality-counterproof.py "$QUALITY_DIR" /tmp/corp-plan-quality-counterproof.cjs
```

Jede Rechnungsphase unter demselben exklusiven `run.lock` ausführen.
Private Budgetreservierungen und Benchmarkbesiegelung bei einer
Wiederaufnahme mit übernehmen. Die Tiefenprobe prüft absichtlich nur
Credit-, Vorrück- und Wertungsaktionen sowie legale Installationen bereits
sichtbarer eigener ICE, maximal drei
Schritte bzw. 24 ausgeführte Kanten je Stellung; sie stoppt u.a. an
unbekannten Choices, beobachteter neuer Karteninformation, Zufall und
Prioritätswechseln. Sie belegt weder die spätere Rez-Bezahlbarkeit noch optimale Schutz- oder ICE-Folgen.
Die gebundene ältere Gegenprobe ist eine andere Kategorie: Sie nutzt den
vorhandenen freien Anbieter-Vergleich und kann eine anders gebundene
tatsächlich vorhandene Alternative spielen. Sie erzwingt keinen
fehlenden Vorschlag und erhält dafür die vollständigen Präfixbelege.

### Gebundene Version des laufenden Hauptworkers

Der tatsächlich begonnene Hauptlauf verwendet die beiden TS-Workerdateien
aus `5b2b290a00`, Bundle-SHA256
`92e8459e877f98d44f399ec19a7702cdff56acc1d586f1cce3a215b3cd03568d`.
Bei Wiederaufnahme dienen exakt diese Quelldateien und dieser Hash für
`broad`. Das spätere Telemetrie-Update ist als separater, neu gebauter
`/tmp/netgrid-corp-plan-quality-worker-deep.cjs` für die gezielten Replays
gedacht. Nichts am gebundenen Hauptlauf wird ausgetauscht. Jede spätere
unabhängige Tiefenprobe muss dieselbe gesamte Befehls-/RNG-/StateHash-Kette
wie das vorhandene B-Siegel bestätigen. Die tatsächlich beobachteten
Credit-, Klick- und Punkteänderungen sowie native Fortsetzungslinks werden
dort getrennt von der Projektion ausgegeben.

Nach Abschluss und nur innerhalb des Restbudgets kann die seltene
Zusatzkohorte aktiviert werden. `corp-plan-quality-rare-need.py` prüft
Beobachtungen unabhängig verschiedener Startursprünge pro seltenem Modul.
Ein Suchkopf belegt nicht unabhängig die fachliche Anwendbarkeit.

```sh
python3 -B scripts/corp-plan-quality-rare-need.py "$QUALITY_DIR"
# Nur wenn rareFollowUpNeeded wahr und Budget übrig:
python3 -B scripts/corp-plan-quality-run.py rare "$QUALITY_DIR" /tmp/corp-plan-quality-worker-v2.cjs
python3 -B scripts/corp-plan-quality-report.py "$QUALITY_DIR" rare
python3 -B scripts/corp-plan-quality-eligibility.py "$QUALITY_DIR" broad
```

### Private Sicherungskette

Die ersten privaten Versionen sind vollständige ZIP-Sicherungen.
Ab Version 20 besteht die Kette aus einer vollständigen Basis (Version 19)
und kleinen Deltas. Jedes Delta enthält die neuen versiegelten Datensätze,
einen kumulativen Index und die Prüfsumme und Versionsreferenz seines
Vorgängers. Es werden keine vorherigen Dateien gelöscht oder verändert.
Die Rückgabe enthält keine Vollprotokolle oder Spielzustände. Eine
neue Arbeitskopie der Sicherung wird in Versionsreihenfolge hergestellt:

```sh
python3 -B scripts/corp-plan-quality-checkpoint.py restore "$QUALITY_DIR" \
  /path/base-v19.zip /path/delta-v20.zip /path/delta-v21.zip
python3 -B scripts/corp-plan-quality-report.py "$QUALITY_DIR" broad
```

Sofern weitere Deltas vorliegen, alle gepinnten Versionen in aufsteigender
Reihenfolge angeben. Basis und Delta 20 wurden tatsächlich
wiederhergestellt und über den Reporter geprüft; aus der Kette kamen
89 gültige breite Partien und 44 gültige A/B-Paare. Dieser Nachweis ist
ein Zwischenstand, keine vollständige Deckabdeckung.

### Gegenproben bei Cloud-Neuanbindung

Auch die Gegenproben verwenden atomare Siegel. Beim Neustart unter
demselben Lock werden abgeschlossene Fälle verifiziert und nicht neu
berechnet. Die ursprüngliche Reihenfolge und Vergleichslogik bleiben
gleich. Die optionale zweite Worker-Slotzahl wird nur nach dem
bestätigten B-Replay-Benchmark und real gemessenem Gegenproben-Peak
zugelassen; jeder Job erhält vor dem Prozessstart eine eigene
Budgetreservierung. Bei einem beobachteten Workerfehler oder zu großem
addiertem RSS schaltet der Scheduler zurück auf einen Worker.

```sh
python3 -B scripts/corp-plan-quality-counterproof.py "$QUALITY_DIR" \
  /tmp/corp-plan-quality-counterproof.cjs 2
```

Die erste native 100er-Tiefenserie bleibt unverändert. Die optionale
Ergänzungsserie verwendet vorab ausgewählte, bisher im Deep-Panel
fehlende Deckgruppen, höchstens acht bereits ausgewählte B-Stellungen
je Deck. Sie läuft erst nach priorisierten Gegenproben und innerhalb des
Restbudgets; keine nachträgliche Wahl nach Siegern.

Die Ergänzung verwendet das separate, vor dem ersten ergänzenden
Worker erzeugte Auswahlmanifest. Ein Neustart prüft seine
Übereinstimmung, statt bereits angelaufene Deckgruppen aus der
Auswahl herauszunehmen. Die optionale explizite Betriebsart
`corp-plan-quality-deep.py ... supplement-private.json supplement-auto`
prüft den Zwei-Worker-Benchmark, beobachtete Spitzen und verfügbaren RAM.
Sie bleibt sonst seriell, zählt reservierte Workerzeit konservativ und
schreibt je Ursprung ein atomisches Siegel. Neue Versuche werden nur
unter dem gemeinsamen Run-Lock gestartet. Das ursprüngliche
100-Positionen-Panel bleibt ein eigener und unveränderter Nenner.

### Auslieferbare Reproduktion

Für einen erneuten empirischen Lauf zuerst den eingefrorenen Ausgangscommit
`5ef49173bd4cbbbfe69d236dffa0b014e066dfbb` in einer **separaten** Arbeitskopie
verwenden und ausschließlich die neuen Diagnose-Dateien dieses PRs dort
übernehmen. Der aktuelle main ist das Integrationsziel der Dokumentation,
nicht der empirische Ausgangsstand. Die unveröffentlichten Zwischenstände
der Worker sind mit zwei kleinen Quell-Diffs nachbaubar:

1. In der Diagnose-Arbeitskopie vorübergehend
   `git apply docs/runbooks/corp-plan-quality-pilot-worker.patch` anwenden,
   den Pilot-Worker bauen und den Patch mit `git apply -R …` rückgängig
   machen. Soll-SHA256:
   `72e8fa02f7dbbbacc526d9ab2dd4ef1c2ff9c21c8a36df51a82e1b3dea59b6f9`.
2. Für die breite Serie analog
   `docs/runbooks/corp-plan-quality-broad-worker.patch` verwenden.
   Soll-SHA256: `92e8459e877f98d44f399ec19a7702cdff56acc1d586f1cce3a215b3cd03568d`.
3. Ohne einen dieser Diffs aus der ausgelieferten Diagnosequelle den
   Tiefen- und Gegenproben-Worker bauen. Die Builds wurden in dieser
   Untersuchung als `/tmp/netgrid-corp-plan-quality-worker-deep.cjs`
   (SHA256 `b0564772ae72c2a452d6db104a2588bb33213b51ca331a7f255acb6b5daced3d`)
   und `/tmp/netgrid-corp-plan-quality-counterproof.cjs`
   (SHA256 `21534b084166dc0094752eeed627343c3bbfbca34e5769b4ed04f246229c6d9e`)
   gebunden. Nie einen Medien-, Paket- oder Engine-Stand austauschen,
   um einen Hash- oder Replay-Konflikt zu übergehen.

Bevorzugter ausführbarer Eingang: `bash scripts/corp-plan-quality-pipeline.sh`.
Beispiel nach privatem Restore (exklusive Sperre und Hashbindung sind
enthalten):

    bash scripts/corp-plan-quality-pipeline.sh supplement "$QUALITY_DIR" /tmp/netgrid-corp-plan-quality-worker-deep.cjs
    bash scripts/corp-plan-quality-pipeline.sh evidence "$QUALITY_DIR" > corp-plan-quality-evidence-checkpoint.json

Die reproduzierbare Konfiguration und öffentliche deterministische
Seed-Ableitung liegen in `scripts/corp-plan-quality-run.py`,
die exakte Auswahl in `scripts/corp-plan-quality-sample.py` und
`scripts/corp-plan-quality-supplement.py`. Restore eines privaten
Gesamtcheckpoints erfolgt mit demselben Restore-Befehl wie oben, aber
mit nur einem ZIP. Selektionsmanifeste können daraus neu abgeleitet werden.

Den technischen Anhang ohne private Dateien erneut rendern:

    python3 -B scripts/corp-plan-quality-appendix.py docs/runbooks > bericht-anhang.md

Der Anhang enthält zwölf reale gebundene Gegenpartien, zwölf native
Diagnosefenster, Rollenmatrix, Entscheidungstrichter und getrennte
Fortführungsereignisse.
