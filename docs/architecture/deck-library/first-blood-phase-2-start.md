# First Blood · Startprompt für Phase 2

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

[Arbeitsplan](projekt-first-blood-phase-2.md) · [Reviewentscheidungen](first-blood-phase-2-review.md) · [Gesamtplan](first-blood/first-blood.md)

**Ausgeführt unter Fassung 2.** Der folgende Wortlaut gehört zur
[abgeschlossenen Diagnose](first-blood-fb-07.md). Den aktuellen Stand nach
[FB-14](first-blood-fb-14-deckwissen.md) führt der [Arbeitsplan](projekt-first-blood-phase-2.md#reihenfolge-und-abhängigkeiten).

```text
Beginne Projekt First Blood, Phase 2, in C:\Projekte\NETGRID.
Bearbeite ausschließlich FB-07 bis zum dokumentierten Befund für Runner
und Korp. Die spielende KI bleibt unverändert. FB-08 und die erste
Abnahme nach FB-14 folgen erst nach einer eigenen Entscheidung.

Gehe vom aktuellen lokalen main aus. Halte den Ausgangscommit fest und
schütze parallele Änderungen. Beachte AGENTS.md, AGENTS.local.md,
docs/codex/CODEX_STATUS.md, packages/ai/AGENTS.md und docs/runbooks/testing.md.
Phase 1 ist abgeschlossen. Lies den verbindlichen Plan (Fassung 2)
docs/architecture/deck-library/projekt-first-blood-phase-2.md
und die Entscheidungen in
docs/architecture/deck-library/first-blood-phase-2-review.md.
Maßgeblich sind FB-07, die Vergleichsfälle aus FB-08 und die Prüfregeln
von FB-14.

Im Hauptcheckout liegen die vier lokalen Berichte unter
docs/Berichte/Projekt-First-Blood/Phase-2-Review-5d44a373da/.
Gegenproben.md enthält Stellungen, Skripte und Ausgaben zur Planfassung
5d44a373da, bestätigt auf 78e01b64bb. Prüfe die Gültigkeit für den heutigen
Stand. Verwende gültige Belege weiter und ergänze nur fehlende gezielte
Nachweise. Die 31 Replay-Prüfungen umfassen keine vollständigen Partien.

1. Runner zuerst. Verfolge bei TRQ 14 Fixer auf normal und hard den
verpassten siebten Punkt über Faked Hit. Beginne mit sechs Punkten,
fünf Credits, einem Klick und einer oder drei Handkarten. Vergleiche die
freie Wahl mit und ohne zusätzliche Diagnose und spiele die Alternative
separat nach. Trenne tatsächlich verwendete Daten von Nachrechnungen.
Prüfe Abschlusssignal, Ausschluss wegen Selbstschaden, Kandidatenprüfung,
Planauswahl und Ausführung. Unterscheide Lücken im aktuellen Zug,
fehlendes Deckwissen und verlorene Ziele über den Gegnerzug. Prüfe die
Gegenfälle mit fünf Punkten, abweichendem Agendaziel sowie offener und
verdeckter Abwehr. Bei gleicher Runner-Sicht dürfen Wahl und Gewissheit
keine verdeckte Abwehr verraten.

2. Korp unabhängig vorprüfen. Untersuche Vapor Ops mit OldBoy und Maestro
auf hard bei zwei und drei Klicks. Trenne den gemeinsamen Wertungsplan,
die Zulassung zum Vergleich, die wirklich genutzte Vorschau und separate
direkte Abfragen. Prüfe priority und outside_forecast. Fehlen zwei
tatsächlich bewertete konkurrierende Markerverwendungen, halte vor dem
Listentausch an und dokumentiere die technische Grenze und den offenen
Wissensnutzen für FB-11. Keine Priorität umgehen, keine Vorschau erweitern.

3. Binde für die erste Übertragung auf eigene Decks eine frische
Runner-Liste mit Gegenprobe und vorab festgelegten Soll- und
Fehleraussagen. Halte sie bis zur Ergebnissicherung von den
Entwicklungsfällen getrennt. Lege Rohdaten und Prüfsummen lokal im
Hauptcheckout unter docs/Berichte/Projekt-First-Blood/ getrennt nach
FB-07 und Ausgangsstand ab. Dokumentiere den reproduzierbaren Befund
und die Grenzen in docs/architecture/deck-library/first-blood-fb-07.md
und aktualisiere den Arbeitsstand.

Berichte getrennt, ob FB-08 fachlich bereit ist und ob FB-11 so messbar
ist. Keine Änderungen an produktiver KI, Engine, Karten, Hints, Training,
Anzeige oder Warnungen. Keine breiten Tests oder Spielserien. Beende die
Arbeit nach FB-07 ohne automatische Übernahme nach main oder Push.
```
