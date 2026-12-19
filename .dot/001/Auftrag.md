# DOT-001 · NETGRID Corporation · Neuer G2-Pilot mit Fortwahl

## Auftrag und Ergebnis

Führe in `LevelX2/NETGRID` eigenständig den neuen G2-Piloten
`g2-3c8970b2f5-fortwahl-v1` durch. Prüfe, wie oft die Corporation auf dem aktuellen Planungsstand eine echte, für das Lernen verwertbare Alternative bekommt. Spiele **80 neue Ursprünge** in der vorgegebenen Reihenfolge aus. Sichere die Daten regelmäßig über einen öffentlichen Draft-PR auf GitHub. Eine belastbare negative Empfehlung ist ausdrücklich ein gültiges Ergebnis.

Arbeite bis zum vollständigen, überprüften Pilotergebnis oder einem konkreten Blocker. Ein vorhandener Teilstand ist ein Grund zur Wiederaufnahme. Eine erfolgreiche Vorprüfung oder das Anlegen eines PR allein schließt den Auftrag nicht ab.

Beantworte am Ende insbesondere diese Fragen.

1. Wie viele Starts liefern mindestens zwei ausführbare verschiedene Erstbefehle und wie viele tatsächlich ausgespielte gültige Vergleiche entstehen?
2. Wie oft ändert ein Gegenweg den Sieger zugunsten oder zulasten der Corp? Wie viele informative Ursprünge entstehen je Worker-Stunde?
3. Liefert ein zweiter Gegenweg genügend zusätzlichen Ertrag? Wo gehen Alternativen zwischen Planmodul, gemeinsamem Angebot, Auswahl und Ausführung verloren?
4. Welche der neuen Möglichkeiten für Fortwahl, Schutz, HQ und Zeitdruck erscheinen in den Partien? Wann bleiben bei legaler Agenda nur Geldaktionen übrig?
5. Erfüllt der Pilot die unveränderten G2-Kriterien? Empfehle bei positivem Ergebnis die Anzahl der Gegenwege für ein späteres Haupttraining. Bei negativem Ergebnis benenne die wichtigsten belegten Ursachen und gezielte Gegenproben.

**Der Auftrag endet nach der Pilotbewertung.** Keine Reserveblöcke, kein Haupttraining, kein Fit, keine Modellaktivierung, keine unabhängige Prüfung. Keine Veränderung der regulären KI, der Spielregeln, der Decklisten, der fachlichen G2-Auswahl oder der Schwellen. Keine Nachoptimierung anhand von Pilotergebnissen.

## 1. Bindende Spielbasis

Verwende den für diese Serie geprüften GitHub-Stand. Die vier Arbeitspakete und PR #45 sind bereits integriert. Die fachliche Basis bleibt für den gesamten Piloten fest. Auftrag und spätere Pilotsteuerung liegen in separaten Commits auf dieser Basis.

| Bindung | Erwarteter Wert |
| --- | --- |
| GitHub-Basis | `3c8970b2f5331ce51f7b590232f9f694796b2194` |
| Baum der Basis | `dd082bae3c8356ad7fc2e8c6dae10942a5fd228a` |
| `packages` | `320a951a10402dcf9fc6c27a9e078c00e2b3c4b7` |
| `data` | `e9816aaf732361e2396ce09a24c1a13b9132803e` |
| `scripts` vor Pilotanpassungen | `f31b512dbc76b0711cccb430e0aafff0d3f4e804` |
| Git-Blob `pnpm-lock.yaml` | `531aeed188161b16e954e69622c447137f86ea4e` |
| G2 aus PR #45 | `ff104dd2d868ae7408145866ddbff008a74d258e` |
| Vier Arbeitspakete | `4be56f7172`, integriert über `179ac9ced7` |

Im vollständigen Git-Checkout prüfen, bei flachem Checkout die benötigte Historie gezielt nachladen.

```sh
set -eu
BASE=3c8970b2f5331ce51f7b590232f9f694796b2194
git fetch origin main
git merge-base --is-ancestor "$BASE" origin/main
git merge-base --is-ancestor ff104dd2d868ae7408145866ddbff008a74d258e "$BASE"
git merge-base --is-ancestor 4be56f7172 "$BASE"
git merge-base --is-ancestor 179ac9ced7 "$BASE"
git rev-parse "$BASE^{tree}"
git ls-tree "$BASE" packages data scripts pnpm-lock.yaml
```

Vergleiche die Werte mit der Tabelle. Bei zwischenzeitlich weitergelaufenem `main` die oben gebundene Basis verwenden und die Abweichung berichten. Keinen Patch aus PR #38 oder #45 nachträglich anwenden. Kein Wechsel auf die alte empirische Basis `8ddc872261`. Die 13 abgeschlossenen Ursprünge und 27 Partien des unterbrochenen Piloten dienen ausschließlich als historischer Kontext. Keine Übernahme von Starts, Ergebnissen, Checkpoints, Zählern oder Zeitbuchungen in die neue Serie.

Lies `AGENTS.md`, `packages/ai/AGENTS.md`, `docs/runbooks/testing.md`, `docs/runbooks/corp-g2-learning.md`, `corp-g2-entscheidung.md` und `corp-g2-public-manifest.json` im selben Runbook-Ordner. Hinzu kommen die Abschnitte zu Planvarianten und blockierten Standorten in `docs/architecture/ai/corp-plan-contracts.md`. Prüfe den tatsächlichen Code unter `scripts/corp-g2-*` und die verwendeten `corp-paired-*`-Module. Für diese neue Serie gelten die nachstehenden Rückgaberegeln anstelle der früheren ausschließlichen ZIP-Übergabe. Die historischen Versuche müssen unverändert reproduzierbar bleiben.

### Was die vier Arbeitspakete bedeuten

- **Standortwahl.** Ein blockiertes vorbereitetes Fort darf einen konkret ausführbaren Neubau nicht allein über eine gemeinsame Projekt-ID verdrängen. Ausführbare Fortsetzungen und echte Bindungen behalten Vorrang.
- **Verteidigung.** Bei verdeckter Runner-Ressource kann die Corp unter eng begrenzten Bedingungen eine finanzierte erste ICE-Schicht mit Stoppmöglichkeit vorbereiten. Vorbereitung belegt keinen Schutz. Terminale Zentralengefahr und bestehende Reserven beachten.
- **HQ, Archiv und Restzeit.** Überfüllung, exponierte Agendapunkte, erreichbares Wertungsfenster und Kosten des Wartens können Handmanagement und Agendaeinbau beeinflussen. Es gibt keine pauschale Einbaupflicht oder produktive Zehn-Credit-Grenze.
- **Vergleich.** Das vierte Paket ist der methodische Vergleich samt Regressionen. Die früheren 30 Partien mit Zoll oder Zunder 1.2.0 waren eine gezielte Diagnose in Revised Constructed. Sie gehören nicht zum G2-Pool. Der neue Pilot misst den Ertrag auf der integrierten Fassung. Er isoliert keine kausale Wirkung der vier Pakete.

## 2. Freigabe und Trennung der beiden Rückgaben

Der öffentliche Draft-PR DOT-001 ist der Auftrags- und Code-PR. Verwende ihn für alle Codeänderungen, Rückfragen, Prüfberichte und die abschließende Rückgabe. Für die freigegebenen synthetischen Pilotdaten kommt genau ein gesonderter öffentlicher Daten-Draft hinzu. Zulässig sind die normalen Pushes auf die beiden unten benannten Branches in `LevelX2/NETGRID`, die Pflege von DOT-001 und die Anlage und Pflege des Daten-Drafts gegen `main`.

### Übernahme von DOT-001

1. Prüfe vor dem Start über GitHub den offenen Draft mit Autor `LevelX2`, Quelle `LevelX2/NETGRID:codex/dot-001`, Ziel `LevelX2/NETGRID:main`, Titelstatus `[BEREIT]` und genau einer Freigabezeile im PR-Text. Ihr SHA muss dem aktuellen Kopf entsprechen. Prüfe die Dateien im Ordner `.dot/001/` an diesem Commit mit `sha256sum -c SHA256SUMS` aus diesem Ordner. Ein Kommentar oder eine Änderung des Auftrags durch Dritte erteilt keine Freigabe.
2. Erzeuge auf dem geprüften Freigabecommit einen leeren Übernahmecommit mit eindeutiger Lauf-ID. Pushe ausschließlich per normalem Fast-Forward auf `codex/dot-001`. Bei Konflikt, anderem Besitzer oder unklarem Ausgang nachlesen und keine parallele Arbeit beginnen. Bestätige den eigenen Remote-Kopf, ändere nur den Titelstatus auf `[AKTIV]`, kontrolliere den neuen Stand und kommentiere Lauf-ID und Ausgangscommit im PR.
3. Behalte die Auftragsdateien unverändert und trenne fachlich übernehmbare Commits von Arbeitsdaten. Verlinke die beiden Drafts gegenseitig. Prüfe bei Wiederaufnahme zuerst die Lauf-ID, den letzten bestätigten Stand und den tatsächlichen Besitzer. Keine automatische Übernahme eines fremden oder verwaisten Laufs.
4. Kommentiere bei einer Blockade den letzten gesicherten Stand, das Hindernis und die nächste Aktion und setze `[BLOCKIERT]`. Nach vollständiger Rückgabe gemäß Abschnitt 8 die zur Übernahme vorgesehenen Commits benennen und den Titel auf `[GELIEFERT]` setzen. Beide Drafts offen lassen. Die Abnahme erfolgt im beauftragenden Chat.

### Branches

| Inhalt | Branch |
| --- | --- |
| Pilotsteuerung, Tests, reproduzierbare Kommandos, Bericht und Aggregate | `codex/dot-001` |
| Fortlaufende Datensicherung, genau ein Draft-PR für die gesamte Serie | `codex/corp-training-g2-3c8970b2f5-fortwahl-v1` |

Den Datenbranch direkt von der gebundenen Basis abzweigen. Den bereits vorhandenen Branch von DOT-001 weiterführen. Vor Neuanlage existierende Branches und PRs prüfen. Bei passender Serie denselben Stand wiederaufnehmen. Bei Kollision mit fremder Arbeit nichts überschreiben. Keine Änderungen an PR #45, kein Push auf `main`, kein Force-Push, kein Merge, keine Löschung und keine externen Dienste. Der Daten-PR bleibt ein Sicherungsstand. Die normalen Spielpakete werden nicht um Rohdaten erweitert.

Veröffentliche im Code-PR den ausführbaren Pilotcontroller und seine Tests vor dem ersten langen Lauf. Fixiere den tatsächlich verwendeten Code-Commit und die Prüfsummen aller versuchsrelevanten Quellen. Nenne diesen Commit im Datenmanifest. Spätere reine Berichts-Commits ändern die Ausführungsbindung nicht.

## 3. Neue Versuchsbindung und Startplan

Verwende `.dot/001/01-Pilotplan.json` aus dem Freigabecommit. Prüfe ihren SHA-256 und erzeuge die ersten 80 Pilotursprünge mit `developmentStarts` nochmals unabhängig aus der unten stehenden Entwicklungsauswahl und der exakten Serien-ID. In dieser Serie werden ausschließlich die freigegebenen Entwicklungsfamilien benötigt. Für die Wahl der 80 Ursprünge sind keine externen Testfamilien erforderlich.

- Datei-SHA-256 über die unveränderte UTF-8-Datei mit LF: `f8052b2eadd6470f2fb9de7b17849399b5722b76a131d1563cee66e25adcddfc`
- SHA-256 nach `hash(plan.pilot)` aus `scripts/corp-paired-decks.mts`: `462763594267de49fbbba77881ed61d7b320f9ff4267582972861ef81cb392a0`
- SHA-256 nach `hash(plan)`: `d0ef959509138089e42c9926d0a880ca817a8e6a8becfbf1189a9bc2da8baa32`

Gleiche die Hashes vor der ersten Partie ab. Bei Abweichung die Ursache klären. Keine andere Reihenfolge, Ersatzpaarung oder neuen Seeds wählen.

**Corporation**

```text
asdi-corporate-war standard_corp_trq10_a3_2
chrome-overadvance standard_corp_chrome_rush_bureau
classic-control-grid standard_classic_corp_superserum_control_grid_2026_07_01
classic-deflection standard_classic_corp_remote_lab_deflection_2026_07_01
ivory-bastion standard_corp_ivory_bastion
proteus-hidden-node standard_proteus_corp_hidden_node_control_2026_05_25
rent-war-engine standard_corp_rent_to_own_war_engine
shadoe-tags standard_corp_shadoe_tag_bag
speed-rush standard_corp_original_speed_v10
tycho-ice-stack standard_corp_tycho_ice_stack
universal-advance standard_corp_universal_fast_advance
variable-proteus-ice standard_proteus_corp_variable_ice_gauntlet_2026_05_25
```

**Runner**

```text
blink-pressure standard_runner_blink_pressure_rig
breaker-toolbox standard_proteus_runner_breaker_lab_2026_05_25
classic-prep standard_classic_runner_prep_economy_pressure_2026_07_01
hq-bit-denial standard_runner_bit_denial_lock
ice-destruction standard_runner_ice_destruction_runner
market-engine standard_runner_deep_market_engine
mystery-box standard_runner_trq25_p2r_1
rd-express standard_runner_rd_express
stealth-interface standard_runner_stealth_interface_starter
trq-drone standard_runner_trq15_a3_3
```

Die Zeilen enthalten zuerst die Familie und dann die Standarddeck-ID. Beide Listen sind nach Familie sortiert. Erzeuge für jede Zeile über `prepare(deckId)` den Eintrag mit den Feldern `family, deckId, version, contentHash, nativeDeckHash` in dieser Reihenfolge. Die letzte Angabe ist `snapshot.deckHash`. Prüfe native Decklegalität, Seite, zugelassene Sets, KI-Unterstützung, eindeutige Deckinhalte und Familienähnlichkeit. Vergleiche den gespeicherten Stand jedes Decks. Bei der Erzeugung der Paarungen stützt sich `developmentStarts` auf die Entwicklungsfamilien. Verwende dafür die reguläre Funktion und die ersten 80 Einträge mit `reservedPilot === false`. Die Reihenfolge der Felder des Dokuments lautet `id, base, development, pilot`, innerhalb von `development` zuerst `corp`, dann `runner`. Serialisiere mit `JSON.stringify(plan, null, 2) + "\n"`.

**Wichtige technische Abhängigkeit.** Das historische `corp-g2-run.mts` und `designDecks` binden die ursprüngliche Serie, den alten Git-Baum und einen gemischten privaten Familienplan. Ein direkter Aufruf des alten Controllers mit einem neuen Verzeichnis reicht nicht. Implementiere einen schlanken, separat gebundenen Pilot-Einstieg für diese Serie. Verwende die vorhandenen G2-Funktionen für Planerzeugung, Ausführung, Auswahl, Vergleich, Speicherung, Replay und Bewertung. Bewahre die alte Bindung. Keine global ersetzten Konstanten, deaktivierten Prüfungen oder erfundenen Testfamilien. Für die neue reine Pilotbindung validiere die Entwicklungsdaten eigenständig und vollständig. Keine Versiegelung, Erzeugung, Entschlüsselung oder Auswahl echter unabhängiger Teststellungen.

Der neue Pilot muss aus den beiden öffentlichen PRs allein wiederherstellbar sein. Er benötigt weder das alte private ZIP noch Zugang zu einer früheren unabhängigen Prüfung. Verwende ein eigenes geprüft wiederherstellbares Manifest mit Quellbindung, Code-, Plan-, Werkzeug- und Definitionshashes, Deckständen, Regeln, Schwellen und Limits. Das Dateiformat der Sicherungsdaten muss dies berücksichtigen. Verwende eine eindeutige Kombination aus Serien-ID, Ursprung, Variante und Versuch. Bei einer geänderten Spielbasis oder abweichender Algorithmik keine Resultate mischen.

## 4. Versuch und Grenzen

- Verwende Linux mit einem geeigneten POSIX-Dateisystem, Node `v24.24.0`, pnpm `10.33.2`, `TZ=UTC` und dem fixierten Lockfile. Prüfe Werkzeugversionen, freien Speicher, GitHub-Schreibrechte und Wiederaufnahmefähigkeit vor dem Lauf. Nutze `corepack pnpm install --frozen-lockfile`. Das aktive Versuchsverzeichnis liegt außerhalb der Checkouts, Verzeichnisse mit 0700 und Dateien mit 0600. Behalte die Rechteprüfung, atomare Ablage und Verzeichnis-Synchronisierung bei.
- Originalset, Proteus und Classic, Unlimited, hard gegen hard, sieben Agendapunkte. Keine Erweiterung des Kartenpools. Die Rules Engine ist alleinige Regelautorität. Verwende die unveränderten nativen Aktionen, Ereignisse und Zufallsnachweise. Höchstens 600 Aktionen, 420 Sekunden und 460 MiB Worker-Heap pro Partie nach G2. Die bestehende Obergrenze von 100 Worker-Stunden bleibt bestehen. Sie ist keine Erlaubnis für weitere Phasen. Buche tatsächliche Zeit, unterbrochene Reservierungen und verlorene Arbeit getrennt. Keine kostenpflichtigen Ressourcen hinzubuchen.
- Vier vorab festgelegte Blöcke mit je 20 Ursprüngen. Je Block zehn mit höchstens einem und zehn mit höchstens zwei Gegenwegen. Insgesamt 40 zu 40. Pro Gruppe zehn rein durch Seed priorisierte und 30 fachlich priorisierte Ursprünge. Unveränderte sechs Präferenzen gemäß `corp-g2-design.mts`. Die 20 ungerichteten Fälle und die je zehn Fälle pro Präferenz sind Auswahlvorgaben. Berichte, wie häufig die entsprechende Situation wirklich erreichbar war.
- Pro Ursprung genau eine B-Referenz und höchstens eine Entscheidung mit Intervention. Es sind höchstens 80 Referenzpartien und 120 Gegenpartien vorgesehen. Kein Auffüllen fehlender Alternativen. Dokumentiere Wiederholungen und technische Kontrollen separat.
- Verwende `G2_REFERENCE` einschließlich `defenseVariants: true`, `earlyDefense`, `planReview`, `goalPressure` und der übrigen Referenzoptionen. B spielt die deterministische freie Auswahl. Nutze `playG2`, `selectG2` und `compareG2` mit der vorhandenen Methode `single-free-window-stratified-rank-v1`. Ein unabhängiger zusätzlicher Weg erfordert einen anderen tatsächlich ausführbaren ersten Befehl. Zwei Absichten mit gleichem Erstbefehl getrennt diagnostizieren. Im Gegenlauf nur die vorab gewählte Entscheidung beeinflussen und ab dann beide Seiten wieder frei spielen lassen.
- Nur sichtbare Informationen an die bewertende KI geben. Deck-IDs, Hashes, spätere Zustände und Endergebnisse sind Nachweise und keine Lernmerkmale. Fehlende Projektion bleibt unbekannt. Keine Wertung aus unbeobachteten Alternativen ableiten.
- Prüfe bei jedem Paar den identischen Verlauf bis zur Intervention einschließlich Befehlen, Zufall, Zuständen, sichtbarer Eingabe, LegalActions, Angeboten, Reihenfolge und Bindungen. Prüfe am Ziel die erwartete abweichende native Aktion. Validiere reguläre Ergebnisse, Replay und Endhash über `validateRestoredReplay`. Ein späterer zufälliger Unterschied ist kein erfolgreicher Eingriff.
- Ein Limit, fehlender Sieger oder nicht ausgeführter Gegenweg erzeugt kein Siegerlabel. Fehlende freie Alternative, technische Probleme, Ressourcenlimit und verletzte Integrität gesondert ausweisen. Keine Ersatzseeds und kein stiller Fallback. Bei einem Integritätsfehler den betroffenen Lauf anhalten, den letzten nachweislich korrekten Stand sichern und den Befund melden.

## 5. Regelmäßige öffentliche Sicherung

Der ausschließlich für diese Serie verwendete Datenpfad ist
`training/corp/g2-3c8970b2f5-fortwahl-v1/`. Das Git-Verzeichnis für die Veröffentlichung ist vom aktiven Versuchsverzeichnis getrennt.

### Ablauf und Wiederaufnahme

1. **Stand 0.** Vor der ersten Pilotpartie Manifest, Plan, Bindungen, leere Zähler und Anleitung sichern. Code-Commit und Daten-Commit müssen auf GitHub erreichbar sein. Den öffentlichen Daten-Draft eröffnen und auf den Code-Draft verweisen.
2. **Frühe Wiederherstellungsprobe.** Spiele den ersten vorgesehenen Ursprung. Sichere ihn sofort als weiteren Commit. Lies diesen Stand über GitHub in einen neuen Checkout und ein leeres POSIX-Arbeitsverzeichnis ein. Prüfe die Dateien, Journalbindung, Replays, Zähler und nächste offene Arbeit. Ein erneuter Start desselben Präfixes darf keine fertige Partie nochmals berechnen oder verbuchen. Falls noch kein Replay existiert, die Replay-Prüfung beim ersten verfügbaren Spiel nachholen.
3. **Regelbetrieb.** Sichere bei den Gesamtständen 5, 10, 15, 20 und so fort bis 80. Auch nach einer Wiederaufnahme höchstens fünf weitere abgeschlossene Ursprünge vor der nächsten bestätigten Sicherung. Ein Ursprung zählt einmal, wenn B und alle vorgesehenen Gegenwege abschließend verbucht sind. Starts ohne freie Alternative und technische Ausschlüsse zählen zum Takt. Ein einzelner fertiger Weg eines offenen Ursprungs darf separat gesichert werden. Verwende pro 20er-Block die kumulativen Präfixgrenzen 5, 10, 15 und 20. Im ersten Block kommt vorab die Grenze 1 hinzu. Nach jedem Präfix erst die Sicherung bestätigen. Starte keine unbeaufsichtigte vollständige 20er-Serie ohne diese Zwischenhalte.
4. **Zusätzliche Sicherungen.** Vor jeder Pause, bei Phasenwechsel, vor Übergabe, bei einem absehbaren Cloud-Limit und am Ende auch ein unvollständiges Intervall sichern. Unfertige Dateien nie als abgeschlossene Ergebnisse veröffentlichen. Erhalte fertige B- oder T-Läufe und kennzeichne offene Wege. Vor einer Unterbrechung Reservierungen und Budgetzustand berücksichtigen.
5. **Remote-Nachweis.** Neue Belege einzeln hinzufügen. Bereits gesicherte Partien unverändert lassen. Index und Prüfsummen fortschreiben. Einen normalen Push durchführen. Den tatsächlichen GitHub-Branchkopf und den Kopf des Draft-PR mit dem lokalen Commit abgleichen. Nur dieser bestätigte Stand zählt als gesichert. Im PR den aktuellen Fortschritt und die Commit-ID nachführen. Bei Fehler erneut versuchen und bis zur Bestätigung keine neuen Ursprünge starten. Keine großen redundanten Vollarchive pro Intervall.
6. **Neustart.** Den letzten bestätigten Stand aus beiden PRs holen. Commit, Dateiliste, SHA-256, Versuchsbindung und Journal vollständig prüfen. In einem frischen Arbeitsverzeichnis die erforderlichen Dateirechte herstellen. Die geprüften Daten wiederherstellen und Zähler neu ableiten. Offene Reservierungen nur nach bestätigtem Worker-Stopp gemäß G2-Recovery behandeln. Bereits dauerhaft geschriebene Ergebnisse wiederverwenden. Fehlende oder beschädigte Nachweise sichtbar ausweisen. Keine Gutschrift verbrauchter oder nachweislich verlorener Rechenzeit. Bei unbekannter Verlustdauer die Unsicherheit berichten. Beim ersten tatsächlich fehlenden Weg fortsetzen.
7. **Abschluss.** Aus einem frischen Abruf des letzten Daten-Commits alle Buchungen, sämtliche fertigen Spiele, Endhashes, Zuordnungen und Aggregate erneut prüfen. Dokumentiere den letzten bestandenen Restore im Code-PR und gib beide endgültigen Commit-IDs zurück.

### Freigegebener Umfang

Veröffentliche nach einer positiven Inhaltsprüfung ausschließlich Daten dieser synthetischen Pilotserie. Erzeuge eine definierte Dateiauswahl und prüfe sie anhand von Plan, Phase, Variante, Seed, Decks und Journalbindung.

- Öffentlicher Startplan und neues Manifest, `index.json` und `SHA256SUMS`. Der Index enthält Serien-ID, Ausführungscommit, Versuchsbindung, Status, Journalnummer, verbrauchte Zeit, fertige und offene Wege, Ausschlussgründe, letzte Wiederherstellungsprüfung und nächsten Arbeitsschritt. Prüfsummen über alle Nutzdateien und den Index, ohne die Prüfsummendatei selbst.
- Geprüfte Journal-, Reservierungs- und Ergebnisdaten mit Budgetbelegen. Protokolliere Unterbrechungen als solche. Bewahre die für den Neuaufbau benötigten Dateien bytegenau. Verwende von Anfang an veröffentlichbare strukturierte Fehlercodes. Private Fehlerdetails außerhalb der öffentlichen Daten verwahren.
- Synthetische Pilotpartien B, T1 und gegebenenfalls T2 mit den zugehörigen komprimierten Belegen für Befehle, Planangebote, Auswahl, Ausführung, Ergebnisse und native Replays. Kennzeichne den Datensatz als Offline-Analyse. Die Sichtgrenzen der Spielanwendung bleiben unverändert.

### Ausdrücklich zurückgehalten

Keine unabhängigen Teststellungen, reservierten Testzuordnungen, externen Seeds, Deckfamilien der unabhängigen Prüfung, abgeleiteten Startlisten, Einzelpartien, Testberichte, Schlüssel oder verschlüsselten Prüfarchive veröffentlichen oder für diesen Piloten anfordern. Das gilt auch für `family-plan.json` mit gemischten Gruppen, `external-seal.json`, `external-admission.json`, `independent-starts-frozen.json` und alle `g2-independent-*`.

Das bisherige private ZIP und die Ausgabe von `corp-g2-private-checkpoint.py` sind für diesen Zweck ausgeschlossen. Keine menschlichen Partien, Konten, privaten Pfade, Datenbanken, Secrets, Rohlogs oder Arbeitsverzeichnisse hochladen. Prüfe vor jedem Push auch entpackte Inhalte, alle ausgehenden Commits, PR-Text, Anhänge, Kommentare und sichtbare CI-Ausgaben. Eine Löschung im Folgecommit macht eine vorherige Veröffentlichung nicht rückgängig. Unklare Daten vor dem Push zurückhalten. Den Schutz der unabhängigen Prüfung auch bei einer Störung wahren.

## 6. Vorabprüfungen und technische Abnahme

Zeige zu Beginn Basis, Werkzeugversionen, Planhashes, freien Speicher, Reservierungsgrenzen und Sicherungstakt. Nenne die PR-Links, sobald sie existieren. Arbeite nach erfolgreicher Prüfung selbstständig weiter.

Mindestens diese fachlichen Prüfungen in der gebundenen Umgebung durchführen und die zusätzlichen neuen Pilottests regulär einbeziehen.

```sh
node --import tsx --test --test-concurrency=1 scripts/corp-g2-*.test.mts
corepack pnpm exec tsc -p scripts/tsconfig.corp-g2.json
corepack pnpm --filter @netgrid/ai exec vitest run \
  src/corp/score/remote-pressure.native.test.ts \
  src/runtime/corp-discard-choice-selection.test.ts \
  src/evaluation/decision-checkpoints/match-d602f9af7bf40b06-prebuild-remote.test.ts \
  src/simulation/corp-strategy-choice.native.test.ts \
  --maxWorkers=1 --testTimeout=120000
corepack pnpm check:ai-source-structure
corepack pnpm check:ai-hint-metadata-contracts
corepack pnpm check:package-boundaries
```

Erfasse neue Dateien in der Typprüfung. Prüfe neue Sicherungswerkzeuge in ihrer jeweiligen Sprache. Die vollständige KI-Typprüfung wurde lokal für die Integration durchgeführt. Bei genügend Cloud-Speicher zusätzlich separat ausführen. Abbrüche mit konkretem Status ausweisen. Keine abgeschlossene Prüfung behaupten, wenn nur der Aufruf gestartet wurde.

Prüfe vor dem ersten langen Lauf mit synthetischen Testdaten mindestens folgende Fehlerfälle.

- Falsche Basis, geänderte Definition, falsche Deckbindung oder falscher Planhash werden vor einem Pilotstart abgewiesen.
- Unterbrechung nach B vor T1 und nach T1 vor T2. Ein bereits gespeichertes Ergebnis wird nach dem Neustart genau einmal berücksichtigt. Offene Reservierungen behalten ihre Kosten.
- Unvollständige Dateien, manipulierte Prüfsummen, widersprüchliche Aktionsbelege und fremde Serien werden abgewiesen. Ein alter Stand überschreibt keinen neueren.
- Ein blockierter Push oder eine abweichende Remote-ID verhindert den nächsten Block. Mit einer künstlichen verbotenen Datei und einem unerlaubten Feld innerhalb eines komprimierten Testbelegs prüfen, dass der Export sie vor dem Push erkennt. Keine echten zurückgehaltenen Daten für diese Probe verwenden.
- Die private POSIX-Ablage besteht die vier Dateisystemtests. Git-Checkout und Wiederherstellung erhalten die erwarteten Bytefolgen und stellen die Schutzrechte im Arbeitsordner wieder her.

## 7. Auswertung mit unveränderten Kriterien

Verwende `assessPilot` aus `scripts/corp-g2-storage.mts`. Berechne die Zähler unabhängig aus dem wiederhergestellten Journal nach. Zeige die absoluten Zähler, Nenner, ungeglätteten Raten und alle Gründe aus `reasons`. Eine informative Ausgangslage hat mindestens einen gültigen Gegenweg mit anderem Sieger als B. Auch zwei solche Wege zählen auf Ursprungsebene nur einmal. Punkteunterschiede bei gleichem Sieger sind kein Siegessignal.

| Kriterium für ein positives Pilotergebnis | Grenze |
| --- | --- |
| Vollständige Ursprünge | 80, je 40 pro Gruppe |
| Mindestens ein gültiger Vergleich | mindestens 70 %, also 56 von 80 |
| Informative Ursprünge | mindestens 8 |
| Informative Ursprünge pro Worker-Stunde | mindestens 2 |
| Technische Ausschlüsse auf Ursprungsebene | höchstens 5 %, also 4 von 80 |
| Integritätsverletzungen | 0 |

Nur bei positivem Pilotergebnis den späteren Weg empfehlen. Zwei Gegenwege sind gerechtfertigt, wenn der zweite bei mindestens 40 % der Zweiergruppe gültig ausgeführt wurde, also bei mindestens 16 von 40, und die Zweiergruppe mindestens 15 % mehr informative Ursprünge pro Worker-Stunde erreicht. Die Einsergruppe muss dafür eine positive messbare Rate haben. Ansonsten einen Weg empfehlen. Bei negativem oder unvollständigem Piloten keine Trainingsfreigabe. Unabhängig vom Ergebnis endet der Auftrag hier.

### Zusätzliche fachliche Diagnose ohne Eingriff in die Auswahl

- Getrennt nach Gruppe, Deckfamilie, Präferenz und tatsächlicher Planrolle ausweisen, wie viele Angebote erzeugt, zusammengefasst, frei verglichen, gewählt und ausgeführt wurden. Kandidaten, eindeutige Erstbefehle und Absichten mit gleichem Befehl auseinanderhalten. Fehlende Messwerte als unbekannt kennzeichnen.
- Bei ICE zwischen eigenständiger Verteidigung, angefordertem Wertungsschutz, neuem Fort, bestehendem Fort und Zentralen unterscheiden. Zusätzliche Angebote, Einbau, spätere Rez, tatsächliche Begegnung und Run-Ergebnis separat messen. Nur beobachtete Zusammenhänge behaupten.
- Für die reguläre freie Referenz B und getrennt für Gegenwege zählen, wann die Corp bei legaler Agenda und mindestens zehn Credits Geld nimmt. Einen ganzen Geldzug als drei aufeinanderfolgende einfache Geldaktionen im selben Corp-Zug zählen, wenn beim ersten Klick drei Klicks, mindestens zehn Credits und mindestens ein legaler Agendaeinbau vorliegen. Zusätzlich das engere Muster aus Schutzanforderung und abgewiesenem ICE am selben Ziel ausweisen, soweit belegbar. Zehn Credits sind nur eine Messgrenze.
- Ersten legalen und ersten tatsächlichen Agendaeinbau, Wertungen, Archivverluste nach Abwurf, F&E-Ende, HQ-Druck und fehlende Zeitfenster untersuchen. Bei sichtbaren Lücken klären, an welchem Übergang die Alternative aus dem Angebot verschwindet. Die diagnostischen Kennzahlen greifen nicht in die Gewinnerlabels ein.
- Berichte neben Siegerwechseln die Zahl der Ursprünge mit mindestens einem Sieggewinn oder Siegverlust, die gültigen Wege und die reine Anzahl der Partien. Stelle den Zusatznutzen von T2 einschließlich der zusätzlichen Laufzeit dar. Keine pauschale Spielstärkeaussage aus selektierten Gegenwegen und kein Vorher-nachher-Vergleich mit dem historischen Teilpiloten als Wirkungsbeweis.

## 8. Rückgabe an mich

Antworte auf Deutsch und beginne mit dem tatsächlichen Ergebnis und deiner Empfehlung.

1. Verlinke beide Draft-PRs mit letztem bestätigten Commit und nenne den unveränderten Ausführungscommit sowie den letzten erfolgreichen Neuaufbau.
2. Zeige die Pilotkennzahlen insgesamt und je Gruppe, die Entscheidung für jede Schwelle, die zusätzlichen Diagnoseergebnisse und alle fehlenden Nachweise. Berichte Worker-Zeit, reale Laufzeit und Aufwand für Sicherung und Wiederherstellung getrennt.
3. Belege die wichtigsten Fälle durch Ursprung, Weg, Aktionsindex, tatsächliche Alternative, beobachtete Folge und Fundstelle. Zeige sowohl Verbesserungen als auch Verschlechterungen, soweit aufgetreten. Priorisiere die bis zu drei wichtigsten Ursachen für unergiebige Vergleiche.
4. Lege eine ausführbare Anleitung für die Wiederherstellung aus den zwei PRs und die genaue Fortsetzung bei. Gib bei Unterbrechung den bestätigten Fortschritt, die offenen Wege, das Restbudget und den genauen nächsten Befehl an.
5. Bestätige, dass keine unabhängige Prüfung geöffnet, kein Haupttraining gestartet, kein Modell aktiviert und nichts gemergt wurde.

**Abnahmepunkt** ist ein verifizierter, aus GitHub wiederherstellbarer 80er-Pilot mit ehrlicher Entscheidung über den Ertrag. Bei einem echten Blocker ist die Rückgabe ein klar gekennzeichneter, maximal gesicherter Zwischenstand.
