---
name: netgrid-deckbau
description: NETGRID-Standarddecks und neue Entwürfe nach Ziel und Strategie klassifizieren, statische Kartenverteilung, Finanzierbarkeit und erwartete Spielroute nachvollziehbar analysieren. Nutze dies für Deckbaufragen, Vergleiche, seltene Karten, Testdeck-Entwurf oder Pflege der Deckbau-Wissensbasis.
---

# NETGRID-Deckbau

Dieser Skill bewertet und dokumentiert. Er ändert weder Decklisten noch
Spielregeln oder KI; neue Partien, produktive Änderungen und Veröffentlichung
erfordern den entsprechenden Auftrag. Führe die Arbeit am ausdrücklich
gebundenen Repository-Stand ohne private Zusatzdateien aus.

## Quellen

- `docs/architecture/deck-library/deck-purpose-method.md`: sechs Klassen,
  Erfolgskriterien, Mischformen und Belegstatus.
- `docs/architecture/deck-library/deckbuilding-knowledge.md`: quellengestützte
  Erkenntnisse K01–K12, Formate, Wahrscheinlichkeit, Ausnahmen und Pflege.
- `docs/architecture/deck-library/deck-purpose-classification.json` und
  `deck-purpose-classification.md`: aktive Standarddeck-Zuordnung, keine
  Produktquelle für Spielstart.
- `data/decks/standard-deck-catalog-1.0.0.json` und
  `data/decks/standard-deck-guides-2.0.0.json`: ID, Version, tatsächliche
  Kartenliste, Herkunft und Guide.
- `docs/architecture/deck-library/format-validation.md` und
  `deck-performance.md`: aktueller gemeinsamer Validator bzw. Messvertrag.
- `docs/architecture/card-rules/card-authoring-sources.json` und aktuelle
  CardSpecs: mechanische Werte; historische Texte sind nicht Regelautorität.

## Wiederholbarer Ablauf

1. Auftrag/Ziel, exakte Deck-ID/Version, Seite, Format und Basiscommit
   bestimmen. Standardklassifikation mit dem unten genannten Test validieren.
   Geänderte Deckversion oder Kartenmenge verlangt erneute Zuordnung, keinen
   stillen Ersatz. Der gemeinsame Guide-Resolver prüft aktuelle Analyse- und
   Eingabehashes, Strategieversion, Titel/ID/Menge der Schlüsselkarten.
   Zweckstatus und Klasse nicht verwechseln: direkt, begründet vorgeschlagen
   oder offen (Hauptklasse null, eigener Kandidat und Alternative möglich).
   Turniereinsatz nur der konkret belegten historischen Variante zuordnen,
   nicht automatisch gegenwärtige Eignung. Bei Entwürfen Zweck ausdrücklich angeben; keine Behauptung,
   dass der Standardguide dafür gilt.
2. Bestehenden Bericht und optional die detaillierte JSON-Auswertung erzeugen:

   ```sh
   node --import tsx scripts/score-standard-decks.ts output.html \
     --details-json details.json --draw-counts=5,10,15
   node --import tsx --test scripts/lib/deck-purpose-classification.test.mts \
     scripts/lib/deckbuilding-analysis.test.mts
   ```

   Optionale bestehende Deckimport-JSON-Pfade können weiterhin hinter
   `output.html` stehen. Dateien in temporärem privaten Pfad speichern.
   Der bisherige HTML-Bericht bleibt erhalten; zusätzliche Details stehen
   ausschließlich in JSON. Ziehzahlen sind frei wählbare nichtnegative
   Ganzzahlen; mehr als Deckgröße wird ausdrücklich als nicht verfügbar markiert.

3. Aus dem Detailprofil tatsächliche Kopien/Anteile mit Bezugsgröße,
   physische Kartenbeiträge, Rollenüberschneidungen und Kostenstufen
   entnehmen. Nicht mehrere Rollen summieren als disjunkte Kartenmenge.
   Fehlende/variable Preise, bedingte Kandidaten und mechanisch nicht
   belegbare Quoten markieren. Der gemeinsame Formatvalidator führt für
   jedes Format getrennte Legalität, technische Spielbarkeit und Karten-
   KI-Status. Diese KI-Kennzeichnung beweist keine tatsächliche Planwahl.
4. Rolle/Spielplan prüfen: Korp Agendadichte/-punkte, bezahlbare frühe Stopper,
   Abschreckung, Zentral-/Remote-Schutz, Score-Reserve; Runner Abdeckung und
   alternative ICE-Wege, konkrete MU-/Aufbaukosten, beispielhafte Run-Kosten,
   Zugriff und Schaden-/Tag-/Trace-Schutz. Suche, Nachschub, gebundene
   Creditquelle, Voraussetzungen und Timing getrennt. Keinen unbekannten
   Preis als Null ansetzen. Statische Brecherbeispiele verwenden feste Stärke
   3 und zwei Subroutinen; reale legal gebundene Kosten können abweichen.
   Frühe direkte Stopperkandidaten dürfen keine zusätzlichen Rez-Kosten
   verlangen (Glacier braucht 1 Agendapunkt). Tarnpflichtige Breaker verlangen
   tatsächlich zugängliche erlaubte Quellen; 4 normale Credits ersetzen keine
   4 Tarncredits. Einzigartige Nutzung gilt nur in den zutreffenden Formaten
   und ist nicht dasselbe wie Kopienbegrenzung/Decklegalität.
5. Prüfe Redundanz: erste/zweite Kopie in fünf/zehn/anderen zufälligen Karten
   ist Verfügbarkeit; Finanzierung und legale Gelegenheit sind separat.
   Für seltene Karten (Vorkommen in genau einem aktiven Standarddeck)
   Cardspec/Guide, gewünschte Gelegenheit und besondere Interaktion nennen.
   Karten nicht aus Decks entfernen, nur weil sie selten oder teuer sind.
6. Ergänze tatsächlichen Guide-Hauptplan und Ausweichplan. Ein spezialisierter
   Spielplan (z. B. Tag-and-Bag gegen schnellen Zentralzugriff) ohne dokumentierte
   Versuchsabsicht ist kein Experiment. Für Experimentaldeck: konkrete offene
   Frage, Vergleich unter gleichen Bedingungen, beobachtbare Zielgröße,
   vorab formulierte Widerlegung; eine nachträglich vorgeschlagene Frage
   muss so bezeichnet werden. Bei Kartentests den konkreten Namen,
   Einsatzgelegenheit und prüfbaren Effekt nennen. Für jeden Deckbefund
   mindestens eine plausible Gegenprobe formulieren, unabhängig vom Zweck. Bei verfügbarem
   passendem Messmaterial Version/Build, Steuerung Mensch/KI, Gegner, N,
   Replayvalidität und Messfassung erfassen. Nicht vorhandene Daten markieren.
   Scheidet ein Plan aus, zwischen Deckschwäche, fehlender Gelegenheit,
   KI-Entscheidung und Regel-/Technikfehler unterscheiden.
7. Ergebnis nach Schema unten schreiben. Versioniertes Wissen ergänzen,
   nicht zu einem vagen allgemeinen Ratschlag reduzieren.

## Einheitlicher Befund

- **Bindung:** ID, Version, Seite, bevorzugtes Format und Validatorergebnis;
  Hauptklasse oder Zweck offen, Kandidat/Alternative, Nebenzweck, Herkunft,
  historische Nutzung, heutige Eignung, Belegstatus.
- **Ziel:** konkrete beobachtbare Zielerreichung gemäß Klasse.
- **Bestand:** N, Typen und funktionale Kopien/Anteile, Preise, beispielhafte
  Kernkarten, Mehrfachziehungen; Überlappungen und Quellen.
- **Plan:** Eröffnung, Aufbau, Abschluss und Ausweichroute mit
  Voraussetzungen, Kosten/Timing; berechenbare Verfügbarkeit getrennt.
- **Engpass/Hypothese:** eine falsifizierbare Aussage, geeigneter Gegenfall,
  erwartete beobachtbare Folge; keine unautorisierte Partie starten.
- **Belege/Grenzen:** Guide/Quelle, ggf. Vergleichspartien mit Versionsbindung,
  Unsicherheit, nicht belegbare Aussage, getrennte KI-/Regelprüfung.
- **Empfehlung:** nächster sinnvoller überprüfbarer Schritt, differenziert nach
  Klasse. Kein automatischer Deckwechsel und keine globale Qualitätsnote.

## Wissenspflege

Beispiel: Nächste Auswertung findet bei Gestohlenes Feuer 5× Prometheus in
45 Karten; 73,43 % Chance in den ersten zehn Karten, aber 12 Credits und
3 MU für regulären Install. Als Kartentest werden Einsatzgelegenheiten
gemessen; als Turnierhypothese zählt, ob Finanzierung und Abschluss
tatsächlich rechtzeitig gelingen. Eine spätere Gegenprobe könnte zeigen,
dass eine Reserve nur via eigene Aktion auszahlbar ist. In K10 werden dann
Scope, exakte Karten-/Softwareversion, beobachtete Abläufe und Ausnahme
ergänzt. Der neue Beleg ändert nicht nachträglich eine mathematische
Handchance. Wenn Methodik eine tatsächliche Fähigkeit verfehlt, strukturierte
CardSpec-Rolle allgemein korrigieren, rote Gegenprobe vor Änderung und grüne
danach. Historische und neue Erkenntnisse getrennt halten.

## Vorhandene Leistungsdaten und mögliche spätere Vergleichsreihen

Bei passenden Rohdaten oder belegten Berichten den fünf getrennten Kennzahlen
aus deck-performance.md folgen: Wirtschaftlichkeit (Netto-Credits je
Wirtschaftsklick; ohne zuordenbaren Klick kein Wert), Durchsatz (direkte
Installationen, Ereignisse und Operationen je angefangenem eigenen Zug),
Tempo (Startmedian mit fehlenden Starts als eigene Gruppe; wenn die Mitte
dort liegt, bleibt Tempo offen), Spielfluss (Anteil vollständiger eigener
Züge mit mindestens einem Fortschritt), Wirksamkeit (gewertete Punkte je
zehn eigene Züge, alternativer Sieg zählt das volle Punkteziel). Steuerung
Mensch/KI, Gegner, Build, Deckversion, Fallzahl, Replay/Sieggrund und
unvollständige Daten getrennt. Keine dieser Messungen aus einer Kartenliste
ableiten. In N1 keine neuen Partien.

Für einen später separat beauftragten iterativen Deckbau könnte ein
10×10-Referenzdesign dieselben Seeds und Kontrollgegner über Varianten
nutzen: erst Baseline mit Versionsbindung, dann nur gezielte Änderungen
und paarweiser Vergleich mit den fünf Zielgrößen und Zweckbeobachtungen.
KI-Lücken und technische Abbrüche separat ausweisen und nicht als Deckschwäche
bewerten. Die Stellenzahl 10×10 ist eine mögliche Planung, kein universeller
Stichprobenzielwert und kein Startauftrag.
