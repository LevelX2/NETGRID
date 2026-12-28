# Meister · Stellungsprognose aus Sicht der Corp

[Projekt Meister](projekt-meister.md#phase-e--lernen) ·
[Lernplan 3a](learned-evaluation.md#3a-optionale-stellungsbewertung) ·
[First Blood](../deck-library/first-blood-fb-03.md#was-aus-der-liste-hervorgeht)

## Vorab festgelegtes Messverfahren für E5 bis E7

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

**Wiederholung nach Änderungen der KI.** `freeze` verlangt unveränderte
Pakete, Decks und Abhängigkeiten gegenüber `644be6a61c`. Bei einem
neueren Arbeitsstand für die Erfassung die Fassung `a389613b6e` von
E5 verwenden. Sie ergänzt die Aufnahme, ohne die Spielpakete zu ändern.
Dafür vom Hauptcheckout aus einen eigenen, frischen
[KI-Worktree](../../runbooks/netgrid-cleanup.md#worktree-profile)
anlegen.

```powershell
./scripts/new-netgrid-worktree.ps1 -Name meister-erfassung -Profile AI -Base a389613b6e
```

Dort mit Node 24.22.3 und den zum Lockfile passenden Abhängigkeiten
nur `node scripts/meister-prognose/run.mjs e5-neu freeze` ausführen.
Den dabei erzeugten frischen Ordner `e5-neu` mit `capture.cjs`,
`manifest.json` und dem noch leeren Ordner `results` unter demselben
relativen Pfad in einen Worktree mit diesem Auswertungsstand kopieren.
Dort darf der Zielordner noch nicht existieren. Ab `check` alle Aufrufe
im Auswertungs-Worktree ausführen. Die Spielberechnung verwendet weiterhin
das geprüfte, eingefrorene Simulatorpaket. Für die spätere Prüfung
einer vorhandenen Serie die ursprünglichen Belege und den dazugehörigen
Auswertungscode verwenden. Bei einer kompletten Wiederholung können
Laufzeiten, Speicherbedarf und damit die Prüfsummen der Einzelbelege
abweichen. Für den fachlichen Vergleich zählen die Befehle, Endstände,
Merkmale, Modelle und Kennzahlen.

## E6 · Reproduktion und Auswertung

Die [Auswertung](../../../scripts/meister-prognose/evaluate.mjs)
verwendet Python 3.11.9 und NumPy 2.4.6 über `python` im Suchpfad.
Die Anzahl der Rechenthreads wird für die lineare Algebra auf eins
begrenzt. Die [Modelle](../../../scripts/meister-prognose/models.py)
werden deterministisch aus den ersten Hauptstellungen der Trainingspartien
gebildet. Beide logistischen Regressionen verwenden eine L2-Strafe von
0,01 auf die Koeffizienten der standardisierten Werte. Die Konstante
bleibt frei. Bei unbekanntem `remoteEventShare` tragen eine Null und
ein eigenes Kennzeichen die Information. Die Bäume lernen den verbleibenden
Fehler der bisherigen Prognose in 40 Schritten mit Lernrate 0,1. Jeder
Baum hat höchstens zwei Verzweigungsebenen. Beide Teile einer Verzweigung
brauchen jeweils das Gewicht von mindestens drei vollständigen Partien.
Für diesen Vergleich wurde kein zusätzliches Netz festgelegt.

```powershell
python -B scripts/meister-prognose/test_forecast.py
node scripts/meister-prognose/evaluate.mjs e5-neu 200
```

Der [Modellentscheid](../../../scripts/meister-prognose/decision.mjs)
schreibt je Prüfpunkt `validation-<Umfang>.json` im privaten Serienordner.
Nur bei einer vorgesehenen Erweiterung zuerst `run.mjs`, dann
`evaluate.mjs` mit dem genannten neuen Umfang starten. Sobald
`decision.json` vorliegt, ist die Wahl festgelegt. Die Schlussmessung
verwendet denselben Umfang mit dem Präfix `final-`, zum Beispiel

```powershell
node scripts/meister-prognose/run.mjs e5-neu final-200 4
node scripts/meister-prognose/evaluate.mjs e5-neu final-200
```

Bei jeder Fortsetzung werden die Bindungen der Kontrollstarts erneut
geprüft. Vor dem Übergang zum nächsten Umfang oder zur Schlussmessung
müssen die ursprünglichen Belege, die Analysequellen, alle Modellparameter
und die berechnete Validierung dieselben Prüfsummen liefern. Die
Schlussmessung speichert die Wahl und sämtliche Kennzahlen in `final.json`.
Kein Modell verlässt die Auswertung.

Die [Kennzahlen](../../../scripts/meister-prognose/metrics.py) werden je
Gruppe neu gewichtet. Die AUC zählt Gleichstände halb und bleibt bei
nur einer Siegerseite unbestimmt. Für den mittleren absoluten
Kalibrierfehler (ECE) vergleichen wir Prognose und tatsächlichen Sieganteil
in sechs Bereichen mit Grenzen bei 10, 30, 50, 70 und 90 Prozent.
Die Grenze gehört jeweils zum oberen Bereich. Der Bericht enthält
je belegtem Bereich die Grenzen, die Zahl der Stellungen, den
Gewichtsanteil, die mittlere Prognose und den tatsächlichen Sieganteil.
Die gepaarten Ziehungen verwenden den Startwert `20261227`.

## E6 · Ergebnis auf der Spielbasis 644be6a61c

**Versuch nach 200 Starts beendet.** In der Serie `e5-01` bestätigte
das Replay alle 200 Partien mit insgesamt 52.123 Aktionen.
Ein Trainingsstart erreichte das Limit von 600 Aktionen. Die übrigen
199 Partien ergaben 64 Corp- und 135 Runner-Siege. Von 3.417 ersten
Hauptstellungen erfüllten 1.284 in 187 Partien die Bedingung für eine
freie Wahl im beobachteten Portfolio. 1.463 spätere freie Fenster
blieben getrennt. Das Training verwendete die 1.651 ersten Hauptstellungen
der 99 Trainingspartien mit Sieg.

Auf der Validierung hatten die Bäume von den beiden erweiterten Modellen
den kleineren Brier-Fehler. Er lag um 0,0175 über dem der Grundwerte.
Damit fehlte der vorab geforderte Hinweis für mehr Partien. Erst danach
wurden die letzten 60 Starts mit festgeschriebener Wahl gespielt.

| Freie erste Wahl | Partien | Stellungen | Brier Quote | Grundwerte | Linear | Bäume | Vorteil Bäume mit 95-%-Intervall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Validierung | 39 | 261 | 0,2063 | 0,1854 | 0,2150 | 0,2029 | −0,0175 [−0,0422 bis +0,0081] |
| Bekannte Paarungen | 20 | 155 | 0,2589 | 0,1657 | 0,2116 | 0,1892 | −0,0236 [−0,0649 bis +0,0185] |
| Fremde Familien | 37 | 230 | 0,1941 | 0,1448 | 0,1651 | 0,1638 | −0,0190 [−0,0398 bis +0,0024] |

**Die Grundwerte bleiben die Referenz.** Auf den drei fremden Corp-
und zwei fremden Runner-Familien blieb der geschätzte Vorteil der Bäume
auch nach Weglassen jeder einzelnen Familie negativ. Beide Richtungen
sind im Intervall möglich. Das vollständige lineare Modell war hier
besser kalibriert (ECE 0,0563 gegenüber 0,0907 bei den Grundwerten und
0,0930 bei den Bäumen). Dennoch lagen Brier-Fehler und Trennschärfe
hinter den Grundwerten. Die AUC betrug 0,7379 für das vollständige
lineare Modell, 0,8222 für die Grundwerte und 0,7132 für die Bäume.

Früh im Spiel erreichten die Grundwerte auf den fremden Familien nur
0,5651 AUC, ab Zug 20 dagegen 0,8732. Die frühe Gruppe umfasste 41
Stellungen in 28 Partien. Ein guter Gesamtwert bedeutet daher wenig
für frühe Entscheidungen. Auch in den späteren freien Fenstern der
Schlussgruppe war der Brier-Fehler der Grundwerte mit 0,1124 kleiner
als bei der vollständigen Regression (0,1393) und den Bäumen (0,1431).
Aus diesen Ergebnissen folgt keine neue Wahlregel. Eine Bewertung
konkreter Handlungsfolgen bleibt eine eigene Frage.

Die privaten Tabellen nach Spielphase und Familie, die Sperrgründe
und Kalibrierungsbereiche stehen in `E6-Auswertung.md` und `final.json`
unter `docs/Berichte/Projekt-Meister/Prognose/e5-01/`.

## E7 · Zusatzinformation aus First Blood

Die [Deckauskunft](../../../scripts/meister-prognose/first-blood.mts)
verwendet `analyzeFirstBlood` für die gebundene eigene Liste. Im
[Profil](../../../packages/ai/src/first-blood-facts.ts) liefert
[`stopsRun`](../../../packages/ai/src/first-blood-mechanics.ts) die
gedruckte Eigenschaft. [`copies`](../../../packages/ai/src/first-blood-paths.ts)
zählt genau einmal je ICE-Kopie mit mindestens einer solchen Subroutine.
Der Nenner umfasst die gesamte Liste. Der Anteil ist vor Spielbeginn
bekannt und bleibt über alle Stellungen einer Liste unverändert.
Aktuelle Kosten, Mittelbindung und mögliche Antworten des Runners
müsste weiterhin der jeweilige Plan prüfen.

Nach der abgeschlossenen E6-Messung mit derselben Serie ausführen.

```powershell
node --import tsx --test scripts/meister-prognose/first-blood.test.mts
python -B scripts/meister-prognose/test_knowledge.py
node --import tsx scripts/meister-prognose/knowledge.mjs e5-neu
```

Der [Vergleich](../../../scripts/meister-prognose/knowledge.mjs)
prüft die Liste anhand des Deckstands und der Inhaltsprüfsumme sowie
die Start- und Ergebnisbelege gegen `final.json`.
Die [beiden Regressionen](../../../scripts/meister-prognose/knowledge.py)
teilen sich Trainingsfälle, Ziel, Gewichtung und Optimierungsverfahren.
Die einzige Erweiterung ist die numerische Spalte für den ICE-Anteil.
Das Referenzmodell muss genau die Parameter der vollständigen linearen
Regression aus E6 ergeben. Pro Gruppe die Abdeckung und Kennzahlen
der Referenz erneut mit E6 abgleichen. `knowledge.json` enthält die
gebundenen Listenfakten, Prüfsummen und Ergebnisse des Vergleichs.
Die Tests prüfen unter anderem eine andere Kartenreihenfolge,
veränderte Listen und einen gegenläufigen Zusammenhang nur in der
Schlussgruppe.

### Befund für den Anteil von ICE mit gedrucktem Run-Ende

**Kein belastbarer Zusatznutzen dieses Listenmerkmals.** Die Serie
`e5-01` verwendete in E7 dieselben 200 Starts und dieselben
Trainingsstellungen wie E6. First Blood lieferte für sämtliche zwölf
Corp-Listen gebundene Fakten aus `fb02-facts-v5`. Der Anteil variierte
auf den sechs Trainingslisten zwischen 13,33 % und 34,62 %.

| Freie erste Wahl | Brier linear | Mit Listenmerkmal | Vorteil mit 95-%-Intervall | ECE ohne / mit | AUC ohne / mit |
| --- | ---: | ---: | --- | --- | --- |
| Validierung | 0,2150 | 0,2123 | +0,0027 [−0,0047 bis +0,0102] | 0,1028 / 0,0986 | 0,6479 / 0,6637 |
| Bekannte Paarungen | 0,2116 | 0,2139 | −0,0023 [−0,0103 bis +0,0045] | 0,1018 / 0,0757 | 0,7423 / 0,7350 |
| Fremde Familien | 0,1651 | 0,1688 | −0,0037 [−0,0085 bis +0,0008] | 0,0563 / 0,0520 | 0,7379 / 0,7195 |

Der kleine Vorteil auf der Validierung lag unter der Mindestverbesserung
von 0,005. In der Schlussgruppe war die Kalibrierung etwas besser.
Der Brier-Fehler stieg dort in allen drei Phasen, die AUC sank.
Nach Weglassen jeder einzelnen Corp- oder Runner-Familie blieb der
geschätzte Unterschied im Brier-Fehler zugunsten der Referenz.

Die 230 freien ersten Fenster in 37 Partien der Schlussgruppe verteilen
sich auf **nur drei fremde Corp-Listen**. Die Anteile betragen 6/45,
8/48 und 16/45. Auch in der Validierung gab es nur drei weitere
Corp-Listen. Wiederholungen mit neuen Seeds liefern keine zusätzlichen
Ausprägungen des Listenmerkmals. Das Intervall gilt für Partien innerhalb
dieser Auswahl. Ob andere Listenmerkmale oder ihr Einsatz in konkreten
Plänen helfen, bleibt offen. Der Versuch endet ohne weitere Starts,
Aktivierung oder Änderung an First Blood.

Der lokale Bericht `E7-Auswertung.md` in derselben Serie enthält
die Kopienzahlen, Ergebnisse nach Phase und Familie sowie die
Kalibrierungsbereiche.
