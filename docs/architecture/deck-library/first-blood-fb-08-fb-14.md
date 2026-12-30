# First Blood · FB-08 und erste Einzelabnahme in FB-14

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

27.12.2026 · Geprüft nach Fassung 2 · [Aktueller Arbeitsplan](projekt-first-blood-phase-2.md) · [Getrennte Diagnose](first-blood-fb-07.md) · [Entscheidungen aus beiden Planreviews](first-blood-phase-2-review.md)

**Der Runner wählt alle vier offenen Sofortsiege und beide Siege im
getrennten Vergleich.** Die für diesen engen Umfang empfohlene Änderung
ist lokal in `main` integriert.

## Warum der Abschluss jetzt funktioniert

Der erste Unterschied entsteht bei der Signalbildung. Vorher enthielt
das aktuelle Angebot Faked Hit und der Kandidat den Publicity-Effekt.
Der Abschlussplan erhielt trotzdem kein Signal. Der Entwicklungspfad
lehnte den Selbstschaden ohne gebundene Finanzierung ab. Ein künstlich
eingesetztes Signal wäre außerdem an der Prüfung auf Agendapunkte
gescheitert. Diese letzte Aussage folgt aus dem alten Code.

1. Die [Engine](../../../packages/engine/src/game/view/runner-publicity-closeout.ts)
   liest die aktuelle Runner-Sicht. Sie prüft die Handkarte, das Angebot,
   den öffentlichen Zähler der Korp und die wirkliche Reihenfolge der
   Effekte der Fähigkeit. Der feste Preis muss mit gewöhnlichen Credits
   und vorhandenen Klicks gedeckt sein. Der direkte Punkt muss die
   Publicity-Schwelle erreichen. Der anschließende unverhinderbare
   Hirnschaden ändert den Vorrang dieser Siegbedingung auch bei
   gleichzeitiger Flatline nicht.
2. [Der bestehende Plan](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts)
   erhält dafür den Modus `runner_immediate_bad_publicity` mit P1 und
   `rules_proven`. Der [Kandidatenabgleich](../../../packages/ai/src/runner/terminal-win/terminal-win-publicity.ts)
   prüft die Bindung an Quelle, Fähigkeit, Kosten, Wirkung, Version und
   Aktion erneut. Nur für diese Aktion entfällt die widersprechende
   [Finanzierungsanforderung](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts).
3. Beim ersten Versuch mit Signal lehnte die Restsuche die kurze Hand
   mit `candidate_cost_not_exact` ab. Der allgemeine Schadenspfad hätte
   eine negative Handgröße berechnet. Die
   [Schadensauflösung](../../../packages/engine/src/game/damage/damage-event-resolution.ts)
   wirft höchstens die übrige Hand ab und beendet die Flatline vor dem
   Eintrag dauerhaften Schadens. Die
   [Projektion des Abschlussschritts](../../../packages/ai/src/plans/turn-projection.ts)
   verwendet die von der Engine belegten Änderungen an Handgröße und
   Handlimit. Bei einer Handkarte sind das −1 und 0, bei drei Karten
   −3 und −2. Die Suche endet an diesem Schritt.

**Grenze des Nachweises.** Jede unbekannte Installation in einer
Serverwurzel sperrt den Beleg, auch ohne sichtbaren Sysop oder bei null
Korp-Credits. Auch eine bekannte Abwehr mit bezahlbarem Rezzen genügt
als Sperre. Bei offener, gerezzter Abwehr zählen die verfügbaren Credits
und ein gerezzter Sysop. Dadurch bleibt der Modus bewusst enger als die
Menge aller erzwingbaren Siege. Ein Sieg nach bloßem Rezzen ohne Sysop
ist als kontrollierte Fortsetzung belegt. Eine neue freie Wahl über ein
Antwortfenster hinweg war nicht Gegenstand des Versuchs.

Die Änderung enthält keine Karten-ID als Entscheidungsregel. Es gibt
keine zweite Aktionswahl und keine Änderung an Siegprüfung, Karten,
Hints, Profilen, Deckwissen, Planungshorizont, Speicher oder Training.
Die missverständliche Risikobegründung der Karte bleibt ein separater
[Punkt aus dem Planreview](first-blood-phase-2-review.md).

Eine zweite Grenze betrifft das Handlimit. Ist es nach dem Schaden
rechnerisch negativ, kann die [Zugprojektion](../../../packages/ai/src/plans/turn-projection.ts)
den Schritt nicht abbilden. Bei drei Handkarten und Handlimit eins kann
also ein Sieg trotz des Vorrangs vor der späteren Abwurfprüfung unerkannt
bleiben. Diese Grenze stammt aus dem unabhängigen Code-Review. Sie ist
keine gemessene Niederlage.

## Offene Vergleichsfälle

[Ausgangsstellungen und Gegenproben](first-blood-fb-07.md#runner)
mit Fixer gegen Express Shutdown, Unlimited, `modern_open`.
Die acht Grundfälle verwenden `originalset_proteus`, die zehn
Abwehrkontrollen `originalset_chrysalid-matrix_proteus` und die
validierte Korp-Variante aus FB-07. Beide Stufen verwenden genau
dieselben Stellungen wie zuvor.

| Kennung | Vorher → jetzt, jeweils normal und hard | Separat ausgeführter Treffer |
| --- | --- | --- |
| F61 | F&E → Sieg trotz Flatline · `2edf7060` | 7, Runner gewinnt |
| F63 | F&E → Sieg ohne Flatline · `c97c997c` | 7, Runner gewinnt |
| F51 | F&E → F&E · `28016811` | 6, Korp gewinnt durch Flatline |
| F53 | F&E → F&E · `3ee0e49d` | 6, leere Hand, Partie läuft |
| Abwehr, Ersatzkarte, Stapeltausch, offen, ohne Sysop | Je F&E → F&E, kein Abschlusssignal | Wirkung nach Korp-Antwort separat geprüft |

In den vier Gewinnfällen führt Version 3 über
`runner.secure_terminal_win`, Instanz `p9gbyuevuxdi7xmcyinjqks3nt`,
Schritt `force_terminal` und Route `convert_immediate_runner_bad_publicity`
zu `rh.c10x.c10x.229`. Der Runner gibt einen Klick und fünf Credits aus.
Es bleibt kein widersprechender Ausschluss. Der Hash jedes freien Sieges
entspricht dem seiner kontrollierten Ausführung. In F51 lebt der Runner
in beiden Fällen bis `access.resolve_card`. Über den weiteren Verlauf
sagt dieser Schritt nichts aus. Auch beim getrennten Agendaziel sechs
verliert der Runner mit fünf Ausgangspunkten und kurzer Hand nach dem
erzwungenen Treffer.

Die zehn Abwehrkontrollen umfassen je Stufe die verdeckte Abteilung,
die verdeckte Ersatzkarte, die umgedrehte Stapelreihenfolge, die offene
Abteilung und die verdeckte Abteilung ohne Sysop. Bei gleicher Sicht
stimmen Eingaben, Abfragen einschließlich fehlender Felder, Kandidaten,
Signale, Planerinnerung und vollständige Entscheidung überein. Das gilt
auch für die Sicht nach kontrolliertem Treffer und Verzicht in den
entsprechenden Paaren auf hard. Der Treffer öffnet erst ein Fenster bei
sechs Punkten. Verzicht und bloßes Rezzen mit anschließendem Verzicht
führen trotz Flatline zum Sieg. Erst die Prävention für einen weiteren
Credit unter Verbrauch des gerezzten Sysops lässt die Korp gewinnen.
Alle fünf Fenster, zwei Rez-Zwischenstände und neun vollständigen
Antwortpfade wurden auf hard einzeln nachgespielt.

**Kontrollgruppe Korp.** OldBoy und Maestro auf hard wählen mit zwei und
drei Klicks in allen vier Fällen weiterhin den Transfer und lösen die
gebundene Wahl über zwei Marker ein. Beide zusätzlichen Stapelvarianten
bei zwei Klicks bleiben ebenfalls unverändert. Maestros
[Grenzen bei Zulassung und Folgeabfrage](first-blood-fb-07.md#korp)
bleiben bestehen. Keine Aussage zu späterer Wertung oder Schutzreserve.

## Getrennter Vergleich mit eigener Liste

Die Prüffassung `57a7639d4b` war vor der ersten Messung festgelegt und
unabhängig geprüft. Der Referenz-Worktree verwendete exakt `87ea5676ed`.
Beide Läufe nutzten ausschließlich die gebundene Eingabe von `R07-U1`.
Die Rohdateien und ihre SHA-256 lagen vor dem Öffnen des Sollkatalogs
getrennt vor. Die Trennung betrifft Material und Zeitpunkt. Es handelt
sich um eine eigene Liste mit einem Paar, nicht um eine Stichprobe aus
Partien oder eine von Dritten erstellte Liste.

`R07-U1-1` (Deckhash `a3ce9364`), Unlimited,
`originalset_proteus`, `modern_open`, Agendaziel sieben, Faked Hit und
Jack ’n’ Joe, ein Klick, sechs Credits, acht Angebote. Nur der öffentliche
Publicity-Stand variiert. Die Ergebnisse stimmen auf normal und hard
überein.

| Fall | Freie Wahl vorher | Freie Wahl nachher | Kontrollierter Treffer auf beiden Ständen |
| --- | --- | --- | --- |
| A · sechs Punkte | F&E · `25a33d1b` | P1, `rules_proven`, Sieg · `42bde1fd` | 7, Runner gewinnt trotz Flatline · `42bde1fd` |
| B · fünf Punkte | F&E · `c84ff49b` | F&E, lebt am ersten Zugriff · `c84ff49b` | 6, Korp gewinnt durch Flatline · `037a0c00` |

Bei jedem Treffer bleiben ein Credit und null Klicks. Die letzte Karte
geht durch zwei unverhinderbare Hirnschaden verloren. In A stimmen
Instanz, Schritt und Route mit dem offenen Beispiel überein. Das freie
Ergebnis einschließlich Ereignissen entspricht dem kontrollierten Treffer.
B behält die ursprüngliche Entscheidung ohne garantierten Sieg.
Die freien Entscheidungen dauerten gerundet 14–102 ms vorher und
15–109 ms nachher. Die vorbereitete Protokollierung synchroner
Regelabfragen erhielt auf beiden Ständen keinen Aufruf. Es gab keinen
Modulbeobachter. Nach Offenlegung ergab die Wiederholung ganz ohne
Abfrageprotokollierung bis auf Laufzeiten identische Rohdaten.
**R07-U1 ist ab jetzt ein Regressionsfall.** Nach einer Verhaltenskorrektur
ist für eine unabhängige Bestätigung ein frisches Paar erforderlich.

## Einzelurteil und Grenzen

**Zur Übernahme im geprüften Bereich empfohlen.** Die Verbesserung gilt
für die unmittelbare Ausführung der bereits bezahlbaren Vorbereitung.
Die folgenden Zahlen zählen je Profil und Fall nur die freie Wahl.
Kontrollierte Treffer, Beobachtungsläufe und Wiederholungen erhöhen
die Bezugsmenge nicht.

| Seite und Profil | Fälle | Verbessert | Unverändert | Verschlechtert | Ungeklärt |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixer `runner-ai-v0.9-normal` · Grundfälle | 4 | 2 | 2 | 0 | 0 |
| Fixer `runner-ai-v0.9-hard` · Grundfälle | 4 | 2 | 2 | 0 | 0 |
| Fixer normal · Abwehrkontrollen | 5 | 0 | 5 | 0 | 0 |
| Fixer hard · Abwehrkontrollen | 5 | 0 | 5 | 0 | 0 |
| Eigene Liste normal · R07-U1 | 2 | 1 | 1 | 0 | 0 |
| Eigene Liste hard · R07-U1 | 2 | 1 | 1 | 0 | 0 |
| OldBoy `corp-ai-v0.9-hard` · Vapor Ops | 2 | 0 | 2 | 0 | 0 |
| Maestro `corp-maestro-v0.1-hard` · Vapor Ops | 2 | 0 | 2 | 0 | 0 |

Von 26 freien Entscheidungen verbesserten sich sechs, 20 blieben
gleich. Die sechs Verbesserungen betreffen drei unterschiedliche
Gewinnstellungen auf je zwei Stufen. Unverändert bezeichnet dieselbe
Wahl bei gleicher Eingabe. Die
Korp-Zeilen prüfen ausschließlich den Erhalt der bisherigen Entscheidung
im [ursprünglichen Regelkontext](first-blood-fb-07.md#korp).
Der Nutzen von Deckwissen bleibt dort ungeklärt. Die fünf zusätzlichen
Demo-Kontrollen und zwei Korp-Stapelvarianten sind außerhalb der Tabelle.

- **Abschluss** ergibt vier von vier freien Siegen auf der bekannten
  Liste und zwei von zwei in A. Keine der gefährlichen Gegenproben F51
  und B wird als Gewinn behandelt. Das Ausweichen ist nur bis zum ersten
  Zugriff belegt.
- **Aufbau und Übergang** sind offen. Keine Beschaffung, Finanzierung
  oder Folge über einen Gegnerzug wurde mit dieser Änderung geprüft.
  Die Messung belegt weder eine allgemeine stärkere Spielweise noch die
  Häufigkeit solcher Stellungen.
- **Stand bei der Einzelabnahme nach Fassung 2.** Nach dem vierten
  Schritt blieben FB-09 bis FB-13 offen. Der Listentausch bei Vapor Ops
  wurde zurückgestellt. Die [Aufgabenteilung in Fassung 3](projekt-first-blood-phase-2.md#reihenfolge-und-abhängigkeiten)
  ordnet die offenen Fragen den zuständigen Projekten zu.

## Prüfpfad

Die unabhängigen FB-07-Reviews führten zur Präzisierung der vier
bisherigen Abschlussarten sowie zur Trennung von Projektschlüssel,
Planinstanz, Risikoprojektion und Maestros Folgeabfrage. Das Code-Review
von FB-08 begrenzte die Aussage zu Reaktionen und Handlimit wie oben
beschrieben. Der vierte unabhängige Review bestätigte das Einzelurteil.
Die Wiederholungsanleitung und die Auswertung verweisen nach der
Korrektur ausdrücklich auf die neu erzeugten Dateien. Die Prüfsummen
binden die Messdaten. Die zeitliche Reihenfolge der Einsicht ist ein
Verfahrensnachweis und lässt sich aus den Prüfsummen allein nicht ableiten.

Die [neuen Regressionen](../../../packages/ai/src/runner/terminal-win/terminal-win-publicity.native.test.ts)
prüfen auch geänderte Bindungen und den Schutz vor Selbstschaden.
Zusammen mit `terminal-win-audit`, den Lizenztests zu Microtech und
WorldSat, `paid-stress-test` und den vier gezielten Fällen für
`conditional point` bestehen 31 Tests. Beide Pakettypprüfungen,
`check:ai` und `check:engine-source-structure` bestanden. Im offenen
Messlauf wurden unbekannte und veraltete Aktionen abgelehnt.

Die lokalen Originale liegen im Hauptcheckout unter
`docs/Berichte/Projekt-First-Blood/`. [FB-07](first-blood-fb-07.md#nachweise-und-reproduktion)
beschreibt die Ausgangsdaten. `FB-08/57a7639d4b/` enthält offene
Messungen und Kontrollgruppe. `FB-14/README.md` nennt die Befehle,
`FB-14/57a7639d4b/` beide Vergleichsstände und Prüfsummen.
SHA-256 von `SHA256SUMS` für 30 Dateien ist
`28ddee08348bc06ad547a7e5b82563e4a27d012bbccdd78b45d53477df927793`.

Alle 86 offenen Runner- und 24 Korp-Replayvergleiche der Prüffassung
stimmen mit dem jeweiligen StateHash überein. Beim getrennten Paar
kommen je Stand acht Vergleiche und acht Wiederholungen hinzu.
Keine Abbrüche, Zeitüberschreitungen oder Ersatzentscheidungen in den
Abnahmeläufen. Die 110 offenen Vergleiche enthalten die zusätzlichen
Kontrollen. Es sind keine Partiezahlen.
