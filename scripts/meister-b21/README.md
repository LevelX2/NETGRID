# Meister B2.1

Neue Entwicklungsserie nach der gemeinsamen Modulprüfung auf der
Spielversion `2c2dd927e92`. Im Hauptcheckout, in den erreichbaren
NETGRID-Berichtsordnern der Worktrees und unter G:/NETGRID-Work waren
das B2-Manifest und die zugehörigen vollständigen Einzelprotokolle nicht
als zusammenhängende Serie auffindbar. Die 80 Starts sind neu. Keine
Gleichsetzung mit früheren Startnummern oder den C3-Daten.

1. In einem sauberen festen Worktree einmal
   `node --import tsx scripts/meister-b21/design.mts` aufrufen. Das private
   Manifest bindet die Deckstände und je zwei Seeds pro Start an diesen
   Commit. Die ersten 80 Paarungen des Entwicklungspools liefern die
   Deckverteilung. Je Liste beginnt jedes Verfahren gleich oft.
2. `node scripts/meister-b21/run.mjs pilot` ausführen. Die beiden
   Ergebnisordner aus den Quittungen an
   `node --import tsx scripts/corp-decision-series.mts` übergeben und
   das einzelne Paar prüfen. Der Pilot geht nicht in die Wertung ein.
3. Am gleichen Commit die Kennungen 001 bis 080 an `run.mjs` übergeben.
   Getrennte Prozesse nur mit disjunkten Kennungen. Beispiel für ein
   Paar ist `node scripts/meister-b21/run.mjs 001`. Der bestehende
   Entscheidungsbericht führt Detail- und Kontrolllauf mit Replay aus.
   Je Verfahren gelten 600 Befehle und 30 Minuten. Eine technische
   Störung hält den betreffenden Prozess an. Fehlende Quittungen erst
   nach Ursachenprüfung nachholen. Keine Ersatzstarts.
4. Die relativen Pfade in `docs/Berichte/Projekt-Meister/B2.1/` verweisen
   auf die privaten Einzelberichte unter `docs/Berichte/`. Beides zusammen
   erhalten. Unvollständige Paare getrennt zählen. Nur vollständige
   Paare mit der Serienprüfung auswerten. Die ursprüngliche Serie B2
   dient als historische Orientierung, auch der Runner wurde verändert.
5. Mit `node --import tsx scripts/meister-b21/auswertung.mts Endstand`
   die Messung lesen. Jede erneute Auswertung benötigt einen neuen Namen.
   Status, Paarvergleich, Sichtung und B1-Antworten bleiben privat.
   Die Prüfung bindet jedes Spiel an die Version im Manifest. Der
   Analysecode kann nach der Messung ergänzt werden. Die Gegenwege in
   `Auswahl.md` samt isolierten Skripten gehören zum privaten Datensatz.

## Versuch zum Einbauzeitpunkt

Hypothese aus 045/39. Wenn der Einbau weder früheres Werten noch
besseren Schutz bringt, kann der Geldweg die Wahl des Forts offenhalten.
Der Versuch betrifft nur den privaten freien H-Vergleich am letzten Klick
zwischen einem angeforderten Grundgeld und dem geschützten Einbau einer
Agenda für einen anderen Auftrag im selben Fort. Die native HQ-Rechnung
verfolgt die gleiche Agenda im HQ und im Fort. Sie bewertet damit nicht
automatisch den Empfänger des Geldauftrags.

Beide Wege müssen ohne Finanzierungslücke und ohne gemessenen Zugriff
dasselbe zweite Wertungsfenster erreichen. Alle übrigen Wertanteile müssen
gleich sein. Nur wenn der Abzug für den späteren Einbau genau den gesamten
Abstand erklärt, rechnen wir einmal ohne diesen Abzug und lassen die
bestehende Rangfolge über den Gleichstand entscheiden. Keine Änderung
an P2/P3, unvollständigen Vergleichen, Kosten, Live-Spiel und Oldboy.
Der Versuch verwendet weder Kartenkennungen noch Startnummern zur Wahl.

**Vorab festgelegte Entwicklungsprobe.** Ein neuer Start für jede der
32 Paarungen aus den acht Corp- und vier Runnerlisten des Entwicklungspools.
Keine unabhängigen Trainingsprüfsätze. Je Start rotierende Reihenfolge
Oldboy, H und Versuch, identische Deckstände, Seeds und fester harter Runner,
600 Befehle pro Partie mit Replay. Bei technischer Störung Ursachenprüfung,
keine Ersatzstarts. Zahl der Eingriffe, erste Abweichung, Punkte, Siege,
getrennte Ausfälle und Laufzeiten berichten. Ohne Eingriff müssen sich
H und Versuch bis zum Endhash decken. Andernfalls müssen beim ersten
Eingriff Start, Vorgeschichte, Sicht, legale Angebote und Bindungen
übereinstimmen und die abweichenden Köpfe tatsächlich ausgeführt werden.

Dies ist eine Prüfung der Reichweite. Kein Einsatzbeschluss, auch bei
positiver Bilanz. Ohne neue Eingriffe endet der Versuch. Bei Eingriffen
die betroffenen Partien einzeln prüfen. Eine größere Bestätigungsstudie
setzt mindestens einen zusätzlichen Sieg gegenüber H ohne neue Niederlage
und eine plausible Wirkung im Einzelfall voraus. Bei wenigen Wechseln
die tatsächlichen gegensätzlichen Paare nennen. Keine Verlängerung durch
Nachziehen, keine Bewertung als unabhängiger Spielstärkenachweis.

Am sauberen Messcommit einmal `node --import tsx scripts/meister-b21/serie.mts plan`,
dann mit den Argumenten 01 bis 32 jeweils einmal statt `plan` aufrufen.
Zum Schluss `report` aufrufen. Die privaten Dateien liegen unter
`docs/Berichte/Projekt-Meister/B2.1/Fenster/`. Für die freie Neuauflage
muss der Zielordner unbenutzt sein.
