# Meister · Stellungsprognose aus Sicht der Corp

[Meister, Phase E](projekt-meister.md#stellungsprognose-ohne-eingriff) ·
[Lernplan 3a](learned-evaluation.md#3a-optionale-stellungsbewertung) ·
[First Blood](../deck-library/first-blood-fb-03.md#was-aus-der-liste-hervorgeht)

## Vorabplan für E5 bis E7

**Messfrage.** Wie viel besser lässt sich bei unveränderter Spielweise
der Sieger vor einer freien Corp-Wahl vorhersagen, wenn das Modell mehr
als Punkte, Credits und Zugnummer sieht? Ein messbarer Vorteil bedeutet
zunächst nur, dass die Stellung Information über den Sieger enthält.
Die Wahl zwischen konkreten Angeboten und die Spielstärke bleiben offen.

### E5 · Partien und Zuordnung

Der lokale Simulator spielt auf der unveränderten Basis `644be6a61c`
mit Oldboy und dem regulären Runner, beide auf `hard`. Unlimited, sieben
Agendapunkte, höchstens 600 Aktionen, native Deckstände, Replay für jede
Partie. Keine geänderte Auswahl, keine erzwungene Aktion und kein
Modellaufruf. Die C3-Versuche bleiben getrennt.

Aus den 12 Corp- und 10 Runner-Familien des Entwicklungspiloten
`Dot-G2-Pilot-3c8970b2f5` verwenden wir je Familie eine Standardliste.
Die Reserve für die unabhängige Spielstärkeprüfung und die FB-06-Fälle
bleiben unberührt. Neue, vorab gebundene Spiel- und Simulationsseeds
pro Start. Keine Wiederholung, Variante oder Verzweigung eines Starts
kann in eine andere Gruppe gelangen. Die Gruppennamen beziehen sich
ausschließlich auf diesen Entwicklungsversuch.

| Gruppe | Corp-Familien | Runner-Familien | Starts je 100 | Zweck |
| --- | ---: | ---: | ---: | --- |
| Training | 6 | 6 | 50 | Merkmalsaufbereitung und Modellanpassung |
| Bekannte Paarungen | 6 | 6 | 10 | Neue Seeds aus Trainingspaarungen nach der Modellwahl |
| Validierung | 3 | 2 | 20 | Auswahl und Datenumfang |
| Zurückgehalten | 3 | 2 | 20 | Einmalige Auswertung nach festem Modellentscheid |

Die Rollen der Familien bleiben an sämtlichen Prüfpunkten gleich.
Paarungen je Gruppe zyklisch ausgleichen. Beide Prüfgruppen erst
nach der Modellwahl spielen. Kein Ersatzstart für Abbrüche oder Limit.
Nur mit bestätigtem Replay und regulärem Sieg erhält eine Partie ein Ziel.
Technische Fehler vor Auswertung klären und betroffene Läufe gesondert
nachweisen. Ein erneuter Versuch zählt nur einmal.

**Erhebung.** Die native Projektion [corp-position-v1](learned-evaluation.md#erste-merkmalsfassung)
erfasst vor der Wahl die erste reguläre Corp-Hauptstellung pro Zug.
Für die Frage nach freien Entscheidungen liefert der Strategiebeobachter
(`observe`, `portfolio`) dieselbe Projektion sowie getrennte Angaben zur
Zulassung. Aufzeichnung ohne Bewertungsfunktion. Eine freie Wahl in
diesem beobachteten Portfolio benötigt einen ungebundenen Plan mit
mindestens zwei zugelassenen Angeboten und
ohne Sperrgrund. Die Eröffnung fällt dabei unter `outside_midgame`.
Sperrgründe und Abdeckung ausweisen. Die Zugehörigkeit zur Gruppe,
Angaben über die
Planwahl, Ausführung, spätere Karten, Decknamen, Familien, Seeds und
Prüfsummen bleiben außerhalb der Modellmerkmale. Weitere freie Wahlen
im selben Zug dienen als getrennte Kontrollgruppe. Zwei zusätzliche
Entwicklungsstarts mit und ohne Aufzeichnung prüfen Eingaben, Befehle,
Zufallsverlauf, Endstand und Replay. Sie zählen zu keinem Datensatz.

### E6 · Modellwahl vor der letzten Auswertung

Das Training nutzt alle ersten Hauptstellungen. Die Hauptfrage bezieht
sich auf die Teilmenge dieser Stellungen mit freier Wahl. Zusätzlich
alle ersten und separat die späteren freien Fenster ausweisen. Jede
Partie mit mindestens einem passenden Fenster zählt in der jeweiligen
Auswertung gleich viel. Phasen vorab nach der globalen Zugnummer
0–7, 8–19 und ab 20 trennen. Modelle erhalten dieselben Fälle.

Verglichen werden die Corp-Siegquote im Training, eine logistische
Regression aus Punkten und Credits beider Seiten sowie Zugnummer,
eine logistische Regression aus dem vollständigen Stellungsvektor und
kleine durch Gradient Boosting kombinierte Bäume. Die Vergleichsbasis
ist die einfache Regression. Eine unbekannte Beobachtung bleibt als
solche erkennbar. Verteilungen nur am Training schätzen. Eine heutige
handgesetzte Bewertung einzelner Angebote hat in diesem Versuch keine
einheitliche Bedeutung als Wert der Stellung vor dem Zug.

**Maßstab.** Der mittlere Brier-Score ist der mittlere quadratische
Prognosefehler. Ein positiver Unterschied ist der Fehler der Referenz
abzüglich des Fehlers der untersuchten Variante. Ergänzend AUC,
Kalibrierung, Abdeckung und Ergebnisse nach Familie und Phase ausweisen.
Ein gepaartes 95-%-Intervall entsteht durch 2.000 gemeinsame Ziehungen
ganzer Partien mit Zurücklegen. Es beschreibt Unsicherheit innerhalb
der gewählten Paarungen. Den Einfluss einzelner Familien durch
Weglassen jeweils einer Familie beider Seiten prüfen.

**Vorab festgelegte Entscheidung.** Auf der Validierung unter den
beiden erweiterten Modellen den geringeren Hauptfehler wählen, bei
weniger als 0,001 Unterschied das lineare Modell. Ein nützlicher
Zusatz verlangt mindestens 0,005 weniger Fehler, eine positive untere
Intervallgrenze und einen positiven Unterschied nach Weglassen jeder
einzelnen Familie. Mindestens 20 Partien mit freien ersten Wahlen,
beide Ausgänge und mindestens zwei Familien je Seite sind dafür nötig.

- Bei 200 und gegebenenfalls 500 geplanten Starts die bereits gespielten
  70 % aus Training und Validierung beurteilen. Bei erfülltem Maßstab
  direkt zur zurückgehaltenen Gruppe übergehen.
- Bei positivem Hinweis von mindestens 0,002 weniger Hauptfehler,
  aber noch unzureichender Absicherung, auf 500 bzw. 1.000 geplante
  Starts erweitern. Sonst die Datensammlung beenden. Ist die Gruppe zu
  klein, die Ursache belegen und das Ergebnis als offen ausweisen.
- Spätestens bei 1.000 den Modellentscheid festhalten. Pro gewähltem
  Umfang nur eine Schlussmessung auf den übrigen 30 %, auch zur
  Gegenprobe bei negativem Validierungsbefund. Die neuen Seeds bekannter
  Paarungen separat als Kontrolle berichten. Für eine positive Aussage
  müssen Validierung und Schlussmessung auf fremden Familien den Maßstab erreichen.
  Ohne belastbaren Zusatznutzen bleibt das einfachere Verfahren.

### E7 · Zusatzinformation aus der eigenen Liste

Eine zweite Fassung der vollständigen linearen Regression erhält genau
ein Zusatzmerkmal aus der Deckanalyse von First Blood. Von allen Karten
in der eigenen Liste zählen die ICE-Kopien mit mindestens einem gedruckten
`end_the_run`-Unterprogramm. Ihr Anteil beschreibt das Schutzangebot
vor der Partie.
Das ist weder eine aktuelle Rez-Möglichkeit noch eine Vorhersage des
nächsten Zugriffs. Das Merkmal ist aus der gebundenen eigenen Liste ohne
geheime Reihenfolge berechenbar. Bei fehlender Bindung oder fehlender
Variation im Training bleibt dieser Vergleich offen.

Decks, Stellungen, Aufteilung, Trainingsverfahren und Gewichtung bleiben
gleich. Die Auswertung folgt E6 mit der vollständigen linearen Regression
als Referenz. E7 ändert weder die Modellauswahl noch die Zahl der Starts.
Die kleine Zahl unbekannter Deckfamilien begrenzt die Aussagekraft eines
statischen Listenmerkmals. Ein möglicher Effekt in echten Planentscheidungen
wäre ein gesonderter Versuch.

## E5 · Reproduktion und Kontrollen

Mit der [Seriensteuerung](../../../scripts/meister-prognose/run.mjs) und
[Deckauswahl](../../../scripts/meister-prognose/design.mts) im Worktree
auf der oben genannten Spielbasis ausführen. Die Kennung bezieht sich
auf einen frischen Ordner unter `docs/Berichte/Projekt-Meister/Prognose/`.
Für die erste Serie ist `e5-01` vergeben. Die Aufnahme bleibt nach
`freeze` an das lokale Simulatorpaket und die Node-Fassung gebunden.

```powershell
node --import tsx --test scripts/meister-prognose/capture.test.mts
corepack pnpm --filter @netgrid/ai exec vitest run src/simulation/corp-position-recorder.test.ts
node scripts/meister-prognose/run.mjs e5-neu freeze
node scripts/meister-prognose/run.mjs e5-neu check 2
node scripts/meister-prognose/run.mjs e5-neu 200 4
```

Der letzte Aufruf spielt zunächst die 100 Trainings- und 40
Validierungsstarts. Die letzte Zahl begrenzt die Simulationsprozesse.
Den gleichen Aufruf erst nach Ende der laufenden Prozesse wiederholen.
Der [Leser](../../../scripts/meister-prognose/evidence.mjs) prüft
Zuordnung, Prüfsummen, Replay, Fensterfolge und Ziel. Jede Startdatei
zählt genau einmal. Ausschließlich die registrierten JSON-Dateien
auswerten. Die übrigen lokalen Dateien dienen der Sicherung.

Für `e5-01` ergaben zwei separate Kontrollstarts 174 und 218 Aktionen.
Bei je drei Ausführungen ohne Aufnahme, mit Stellungsaufnahme und mit
Portfoliobeobachtung stimmten Eingaben, Befehle, Zufallsverlauf,
Spielresultat und Endhash überein. Alle sechs Replays bestätigten den
Verlauf. Beide Aufnahmen lieferten dieselben 29 ersten Hauptstellungen.
Zehn davon waren im beobachteten Portfolio frei, elf spätere freie
Wahlen werden separat geführt. Die [Aufnahme](../../../scripts/meister-prognose/capture.mts)
hält Identität der ersten Stellung über Zug, Index, Version und
Merkmale fest. Die [Sichtkontrollen](../../../packages/ai/src/simulation/corp-position-recorder.test.ts)
prüfen unter anderem verborgene Handkarten, Reihenfolge und sichtbare Änderungen.
