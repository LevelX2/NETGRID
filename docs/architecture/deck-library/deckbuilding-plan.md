# Deckbau und Decklabor

**Wie zuverlässig kann ein Deck das tun, wofür es gebaut wurde?**
Diese Frage verbindet die [Deckbibliothek](README.md#zweck-und-kuration-der-standarddecks)
mit dem [Decklabor](deck-lab.md). Bei einem Kartentest zählt, ob die
gewünschte Situation tatsächlich entsteht. Eine Niederlage kann dafür
aufschlussreich sein. Bei einem Turnierdeck zählt zusätzlich, wie verlässlich
es gegen verschiedene Gegner gewinnt.

## Was bereits umgesetzt ist

Stand 23.12.2026

| Frage | Wo steht die Antwort? |
| --- | --- |
| Wofür ist die Liste gedacht? | Die [Zweckzuordnung aller Standarddecks](deck-purpose-classification.md) nennt Hauptklasse, mögliche Nebenzwecke und Belege. Die [Methode](deck-purpose-method.md) beschreibt die sechs Klassen und ihre Erfolgskriterien. |
| Wie soll sie das Ziel erreichen? | Die Spielanleitung erklärt den Plan. Der [Deckbau-Skill](../../../.agents/skills/netgrid-deckbau/SKILL.md) prüft Kartenanteile, Ziehchancen, Kosten und Engpässe. Die [zwölf Pilotanalysen](deckbuilding-twelve-analyses.md) zeigen das Vorgehen. |
| Was ist in Partien passiert? | Die [fünf Kennzahlen](deck-performance.md#die-fünf-werte-zusammen-lesen) beschreiben Wirtschaftlichkeit, Durchsatz, Tempo, Spielfluss und Wirksamkeit. Für die Ursache einer Auffälligkeit braucht es den Spielverlauf. |

Über „Alle Klassen“ lässt sich die Liste der Standarddecks filtern.
Die Formatprüfung, das gewählte Deck, eigene Decks und die Zufallsauswahl
bleiben dabei unverändert. „Vorschlag“ kennzeichnet eine abgeleitete Klasse.
„Nicht eingestuft“ fasst offene Zwecke für den Filter zusammen und bildet
keine siebte Klasse.

Das geschlossene Feld bleibt unverändert. Der Filter teilt sich die vorhandene
Zeile mit der Formatoption. Die Klasse steht in der Liste vor den Formatzeichen
und entfällt bei Platzmangel. Die Deckanleitung enthält die Details auch
bei schmaler Anzeige. Bei Änderungen Breite, Höhe, Zeilenabstände und
vollständig sichtbare Deckzeilen bei gleichem Inhalt vergleichen.

Die [maschinenlesbare Zuordnung](deck-purpose-classification.json)
ist an die konkrete Liste und Anleitung gebunden. Bei einem Umbau müssen
Version, Kartenbestand, Schlüsselkarten und Zweck erneut geprüft werden.

## Warum 18 Experimentaldecks übrig blieben

Die erste Einteilung behandelte viele spezialisierte Spielpläne als
Experimente. Für einen Versuch brauchen wir eine offene Frage, einen
Vergleich und eine Beobachtung, die die Annahme widerlegen würde. So lässt
sich etwa prüfen, ob „R&D Express – Switchyard“ gegen dieselbe Verteidigung
früher einen bezahlbaren Zentralzugriff erreicht als „R&D Express“.

Von den ursprünglich 85 Experimentaldecks blieben 18 als Vorschläge
übrig. 29 erhielten einen anderen Hauptzweck, bei 38 blieb er offen.
Alle 18 Versuchsfragen wurden nachträglich formuliert. Sie belegen weder
die ursprüngliche Absicht der Autoren noch ein Versuchsergebnis.

Insgesamt waren von 139 Zuordnungen 14 direkt belegt, 83 begründete
Vorschläge und 42 offen. Der aktuelle Stand steht in der
[Einzelübersicht](deck-purpose-classification.md). Es gibt keine Sollquote.
Ein historischer Turniererfolg gilt für die damals gespielte Fassung.

## Von der Kartenverteilung zur Gegenprobe

1. **Die entscheidende Situation benennen.** Bei
   [Schlagzeilenjäger 1.1.0](chrysalid-rip-standard-decks.md#schlagzeilenjäger)
   sollen Techs zusätzliche Zugriffe auf F&E und Cops auf HQ ermöglichen.
   Die Liste bleibt als Kartentestdeck vorgeschlagen.
2. **Verfügbarkeit und Kosten prüfen.** Wie oft zieht der Runner die
   passende Crew rechtzeitig? Kann er sie installieren und den Angriff
   noch bezahlen? Umleiter braucht Tarnungscredits. Selbst mit genügend
   gewöhnlichen Credits kann der Runner an der ersten ICE-Schicht scheitern.
   Sinnvolle Kartenanteile hängen von Zweck, Strategie und Format ab.
3. **Vorhandene Partien auswerten.** Bei vergleichbarer Verteidigung die
   Zugriffe mit und ohne passende Crew gegenüberstellen. Festhalten, ob
   eine Gelegenheit fehlte, die Finanzierung scheiterte, die KI anders
   entschied oder eine Regel falsch aufgelöst wurde. Erst daraus lässt
   sich eine sinnvolle Änderung an der Liste ableiten.
4. **Eine Variante gezielt vergleichen.** Für eine eigene Messreihe wären
   zehn Gegner mit je zehn Starts pro Fassung eine mögliche Aufteilung.
   Die Ausgangsliste und die Variante mit denselben Gegnern und Seeds
   vergleichen. Format, Softwarestand und Steuerung festhalten, Mensch
   und KI getrennt auswerten. Maßgeblich ist der
   [Vergleichsplan](deck-performance.md#vergleich-planen). Die Zahl 10 × 10
   ist ein Beispiel und ändert keinen bestehenden Laborplan.

Belastbare Erkenntnisse mit Quelle, Deckversion, Geltungsbereich und
Gegenbeispiel in der [Deckbau-Wissensbasis](deckbuilding-knowledge.md#konflikte-quellenlücken-und-pflege)
festhalten. Ein Beispiel liefert „Gestohlenes Feuer“. Bei fünf Exemplaren
von Prometheus in 45 Karten liegt die Chance, mindestens eines unter den
ersten zehn Karten zu ziehen, ohne Suche bei 73,43 %. Wie häufig der Runner
auch die 12 Credits und 3 MU für die Installation aufbringt, ist eine
eigene Frage an die Spielverläufe.

## Offene Fragen

- **Offene Zwecke klären.** Bei den 42 offenen Fällen zuerst den
  ursprünglichen Auftrag, die genaue Variante und die Anleitung prüfen.
  Wo der Zweck unklar bleibt, mögliche Kandidaten getrennt führen.
- **Einstieg prüfen.** Derzeit hat kein Deck die Hauptklasse Einsteigerdeck.
  „Stealth Interface Starter“ ist ein Kandidat. Beobachten, ob Lernende
  die Brecherwahl und die Finanzierung des ersten Runs verstehen und sich
  von einem Fehlkauf erholen können.
