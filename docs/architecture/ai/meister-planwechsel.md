# Meister · Finanzierte Vorhaben beim Planwechsel

**Vorschlag für einen privaten Versuch mit dem Maestro Bot (H).**
Untersucht auf `6ac8369ffde`. Die Spielweise bleibt unverändert.
Ich empfehle, im freien Vergleich die Folgen für bereits finanzierte
Ziele an jedem geprüften Zugende zu berechnen. Bei Gleichstand kann
dann die verlässlichere Fortsetzung den Ausschlag geben.

## Wo die bisherige Wahl scheitert

**Hoch · Der gemeinsame Vergleich bricht ab.** In der
[Finanzierungsprobe](meister-gegenwege.md#finanzierung-von-corporate-war)
erreicht die Corp bei 212 ihr Ziel von 15 Credits für *Corporate War* in r1.
Bei 213 ist die Neuplanung zulässig (`scheduled_information_boundary`).
Der Einbau ist weiterhin angeboten und finanziert. Die drei möglichen
Anfänge haben zusammen sechs geprüfte Zugenden. Darunter sind auch
Einbauten von *Corporate Downsizing*. Der [HQ-Vergleich](../../../packages/ai/src/simulation/corp-agenda-hq.ts#L35)
kann nur eine einzige Agendakopie durch alle Wege verfolgen. Sobald er
eine zweite findet, meldet er `different_projects`. Die Vorauswahl
*Filter* bleibt ohne gemeinsamen Zahlenvergleich stehen. Der Fall liegt
vor dem letzten Klick. Für den [letzten Klick](../../../packages/ai/src/simulation/corp-plan-competition.ts#L131)
gilt eine eigene Prüfung.

**Hoch · Ein aufgelöster Vergleich allein ändert diese Wahl noch nicht.**
In der getrennten Rechnung teilen sich Grundgeld und Direkteinbau
die Spitze. Die [Rangfolge](../../../packages/ai/src/simulation/corp-plan-ranking.ts#L134)
meldet Gleichstand. Die [Auswahl](../../../packages/ai/src/plans/corp-strategy-choice.ts#L703)
behält dann die Vorauswahl, auch wenn sie unter beiden Führenden liegt.
Die Sonderregel für Zentralen greift hier nicht.

**Mittel · Vorschau und Ausführung können verschiedene Ziele bedienen.**
*Filter* gehört bei 213 zum Schutz von *Corporate Downsizing*. Keines
seiner beiden geprüften Enden enthält die bei 214 tatsächlich gewählte
Sicherung von *Corporate War* in r2. Die [Vorschau](../../../packages/ai/src/plans/corp-position-search.ts#L647)
grenzt den Empfänger eines Schutzauftrags bewusst ein. Die nächste
freie Planung darf wechseln. Der tatsächliche P2-Schritt dient der
Verlustvermeidung und darf nicht rückwirkend dem früheren Plan als
gesicherte Folge gutgeschrieben werden.

## Vorschlag für die freie Wahl

**Entscheidend ist, welche finanzierte Möglichkeit nach der Handlung
noch besteht.** Bereits ausgegebenes Geld erhält keinen Bonus. Die
Finanzierung verleiht dem früheren Plan kein Vetorecht.

1. **Aktuelles Vorhaben bestimmen.** Das zuständige Planmodul belegt
   Ziel, konkrete Karte und Ort, nächsten erreichbaren Schritt, Frist,
   Klicks und verwendbare Credits. Den [Finanzierungsauftrag](../../../packages/ai/src/plans/corp-funding-orders.ts#L10)
   mit dem ausgeführten Schritt verbinden und den Bedarf neu prüfen.
   Ein aktuelles Angebot kann auch ohne vorherigen Geldzug finanziert
   sein. Ein geänderter Planname, ein gleicher Kontostand oder dieselbe
   Aktion allein beweisen weder Fortsetzung noch Verlust.
2. **Folgen gemeinsam berechnen.** Pro bereits zulässigem Weg
   unterscheiden, ob der nächste Schritt erledigt, weiter finanzierbar,
   rechtzeitig nachfinanzierbar, verspätet, unmöglich oder ungeklärt
   ist. Für eine Agenda Punkte und bedingte Auszahlung getrennt führen.
   Die [Wertungsrechnung](../../../packages/ai/src/simulation/corp-score-windows.ts#L18)
   zieht die gemeinsame Aktivierungsreserve einmal ab. Der
   [Zeitplan](../../../packages/ai/src/simulation/corp-score-schedule.ts#L15)
   berücksichtigt fehlende Marker, Mindestguthaben, Einkommensschuld und
   verfügbare Klicks. Tatsächliche Zahlungen separat nachweisen.
   Die allgemeine [Stellungsvorschau](../../../packages/ai/src/plans/corp-position-value.ts#L90)
   allein belegt keine bedingte Auszahlung.
3. **Verschiedene Ziele vergleichbar machen.** Jede in einer zugelassenen
   Fortsetzung eingebaute Agenda aus der Ausgangshand einzeln
   verfolgen. Dieselbe Kopie am jeweiligen Ort oder noch in HQ bewerten.
   Pro Zugende nur den besten belegten Entwicklungswert aus HQ und
   installierten Agenden zählen. Gegenseitig ausschließende Verwendungen
   derselben Klicks und Credits nicht summieren. Der [beste Weg pro Anfang](../../../packages/ai/src/plans/corp-position-search.ts#L140)
   bleibt dessen einziger Beitrag zur Rangfolge. Alle geprüften Enden
   bleiben für die folgende Kontrolle erhalten.
4. **Wechsel absichern.** Nur im neuen Vergleich mehrerer Vorhaben
   versuchsweise verlangen, dass jeder vollständig geprüfte Ausgang des
   führenden Angebots den besten Ausgang der Vorauswahl übertrifft und
   die bestehenden Risikogrenzen einhält. Der Risikovergleich gilt
   für die maximale und erwartete Punkteausbeute des Runners sowie
   für einen neu möglichen gegnerischen Sieg. Das gilt für die vom Planer
   zugelassenen Fortsetzungen innerhalb seines Budgets. Es ist keine
   Garantie über alle legalen Züge oder künftigen Runner-Antworten.
   Eine offene Suche oder fehlende entscheidende Auskunft lässt den
   Vergleich offen. Bleibt die Vorauswahl unter den Führenden, bleibt
   sie bestehen.
5. **Gleichstand oberhalb der Vorauswahl auflösen.** Nur wenn genau
   einer der gleichauf führenden und abgesicherten Anfänge dasselbe
   aktuell finanzierte Ziel über alle seine geprüften Enden fristgerecht
   erhält oder erfüllt, diesen wählen. Bei mehreren möglichen Zielzuordnungen
   oder weiterem Gleichstand bleibt die Vorauswahl bestehen. Ein eindeutig
   besserer und abgesicherter anderer Plan darf das Ziel aufgeben.
   Die Wahl bindet nur den vorgesehenen ersten Schritt. Nach der
   tatsächlichen Aktion gelten die normalen Regeln zur Neuplanung.

Harte Verpflichtungen, gültige Bindungen, unmittelbare Siegzüge und
dringende Abwehr bleiben außerhalb dieses Versuchs. Die
[Zug- und Kampagnenplanung](turn-campaign-planner.md#34-kontinuität)
bleibt dafür zuständig. Der Vorschlag gilt zunächst nur für vollständige
Mehrschrittvergleiche vor dem letzten Klick. Er erweitert weder die
erlaubten Befehle noch das Suchbudget.

### Zuständigkeit für den gemeinsamen Vergleich

| Vorhaben | Was das Fachmodul für jeden Weg belegt | Wann die Möglichkeit verloren geht |
| --- | --- | --- |
| Agenda werten | Karte und Ort, Restmarker, Wertungsfrist, Auszahlung unter der jeweiligen Bedingung | Die Frist verstreicht oder die Auszahlung wird unerreichbar. Die Punkte können trotzdem erreichbar bleiben. |
| Fort schützen | Ziel, vorhandenes ICE, nötige Aktivierung und Zeitpunkt des möglichen Angriffs | Bis zum Angriff reicht das verwendbare Geld nicht mehr und es gibt keinen belegten gleichwertigen Schutz. |
| Operation vorbereiten | Karte, verfügbare Zahlquelle, Kosten, Zeitpunkt und garantierter Nettoertrag | Die Operation ist bis zur Frist nicht mehr bezahlbar oder ausführbar. Eine bereits ausgeführte Operation erfüllt das Zwischenziel. |

Das Planmodul belegt auch, ob ein Ersatz denselben Zweck erfüllt.
Die Wirtschaft liefert den sicheren Geldfluss. Der gemeinsame Planer
ordnet jeder Zahlung genau einen Verbrauch zu und prüft, welche Ziele
zusammen erreichbar sind. Kompatible Ziele können dieselbe Verteidigung
nutzen. Bei konkurrierenden Verwendungen zählt nur eine. Die Bewertung
erhält das Ergebnis des Vergleichs ohne Karten- oder Plankennungen.
Zunächst nur die Agendawege erproben. Verteidigung und Operationen
dienen als Gegenproben für die Übertragbarkeit.

## Gegenrechnung in 3/213

Die Werte stammen aus einer **zusätzlichen Rechnung** mit den vorhandenen
Gewichten. Der laufende Bot lieferte hier keine Zahlen. Höher ist besser.

| Erster Schritt | Geprüfte Folge | Wert | Auszahlung von Corporate War in r1 im nächsten Zug erreichbar |
| --- | --- | ---: | --- |
| Einbau in r1 | Ein Marker | −420,2 | Ja, bei voller Aktivierungsreserve mit einem Geldklick |
| Einbau in r1 | Grundgeld | −420,2 | Ja |
| Grundgeld | Corporate War in r1 | −420,2 | Ja |
| Grundgeld | Corporate Downsizing in r2 | −675,8 | Nein |
| Filter vor r2 | Corporate Downsizing in r2 | −679,75 | Nein |
| Filter vor r2 | Grundgeld | −683,6 | Nein |

Beide führenden Anfänge schlagen mit jedem geprüften Ende den besten
*Filter*-Weg. Nur der **Direkteinbau** wahrt die finanzierte Möglichkeit
in beiden Fällen. Er ersetzt *City Surveillance*. Die Gegenseite könnte
sich anders verhalten als im beobachteten Spiel.

Die Rechnung für Einbau und ersten Marker beginnt bei 15 Credits.
Nach dem Marker bleiben 14. Für die gemeinsame Verteidigung veranschlagt
die Vorschau einen Credit. Bei vollständiger Zahlung blieben 13.
Einmal Grundgeld und zwei Marker ergäben zwölf in drei Klicks.
Im [gespielten Gegenlauf](meister-gegenwege.md#finanzierung-von-corporate-war)
fiel diese Zahlung nicht an. Zwei Marker genügten und die Corp hatte
nach der Wertung 24 Credits und einen Klick. Der ebenfalls gespielte
Geldweg brachte 25 Credits bei null Klicks. Aus den Endständen lässt
sich keine allgemeine Rangfolge der beiden Wege ableiten.

## Gegenproben und Grenzen

| Entwicklungslage | Getrennte Rechnung | Anwendung des Vorschlags auf die aufgezeichneten Wege |
| --- | --- | --- |
| 3/212, neun Enden | Das Grundgeld für r1 führt allein. | Vorauswahl behalten. Erst damit erreicht die Corp das Finanzierungsziel. |
| 3/213, sechs Enden | Zwei Anfänge liegen vor der Vorauswahl. | Corporate War direkt in r1 einbauen. |
| 6/4, sechs Enden | Grundgeld führt mit 14,7 gegenüber 2,2. Seine weiteren Enden reichen bis −6. | Vorauswahl behalten. Der Vorsprung hängt vom Folgezug ab. |
| 7/210, sechs Enden | Alle drei Anfänge erreichen −228. | Die Vorauswahl gehört zur Spitze und bleibt bestehen. |

**6/4 wurde zusätzlich gespielt.** Die getrennte Rechnung wählte
einmalig Grundgeld. Der hohe Wert setzte anschließend einen anderen
Einbau voraus. Der Bot wählte frei *Artificial Security Directors*, die
ursprünglich direkt angebotene Agenda. Diese Fortsetzung war mit 2,2 bewertet.
Die Corp verlor ursprünglich 2 zu 9 und im Gegenlauf 4 zu 7. Die
Vorsichtsregel kann also auch interessante Abweichungen verhindern.
Ihr Nutzen muss separat gemessen werden.

**Übertragbarkeit.** Bei 7/263 erreichte die Corp fünf Credits für eine
Wertung. Bei 264 setzte sie fünf für eine Operation ein und hatte
anschließend neun. Ein Wechsel und die Bruttokosten allein würden hier
einen falschen Geldverlust nahelegen. Ob die Frist weiterhin reicht,
muss getrennt geprüft werden. Auch bei einer ICE-Reserve zählen das
konkrete Fort, die weiterhin nötige Aktivierung und der Zeitpunkt.
Die frühere Finanzierung der F&E-Verteidigung in 3/137 und die freie
Ortswahl in 3/138 eignen sich als Prüfpaar. Eine alte Reserve ohne
aktuelle Bestätigung darf keinen anderen Zug sperren.

**Grenze des Befunds.** Die vier Fenster stammen aus drei gezielt
gewählten Entwicklungsstarts. Der zusätzliche Vergleich der beiden
HQ-Agenden in 3/213 belegt die Möglichkeit einer anderen Wahl. Die
Vorsichtsregel ist nach Sichtung der Fälle entstanden. Sie ist noch
kein unabhängig geprüfter Stärkegewinn.

## Umsetzung und Prüfung

- Zuerst den [gemeinsamen Vergleich](../../../packages/ai/src/simulation/corp-plan-competition.ts#L496)
  im privaten Simulator um die getrennte Rechnung ergänzen. Die
  [vorhandene Bewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts#L422)
  wiederverwenden. Zielbindungen bleiben beim Planer. Die Bewertung
  erhält ausschließlich zulässige Fakten. Keine Kartenabfrage nach Namen,
  keine neuen Gewichte, kein zusätzliches Deckmerkmal aus First Blood.
- Erst nur aufzeichnen. Befehle, Planbindungen und Replays gegen H
  abgleichen. Dann die getrennte Rechnung allein und mit der zusätzlichen
  Wechselprüfung getrennt erproben. Bei jeder Abweichung die erwartete
  und tatsächliche Fortsetzung sowie den ersten Grund für den Wechsel
  ausweisen. Kosten der zusätzlichen Auswertung messen. Den Vorschlag
  an weiteren, vorher festgelegten Stellungen mit anderen Agenden,
  günstiger Umwidmung, Verteidigung, knappen Klicks und unbekannter
  Zahlung prüfen. Die Niederlage beim Aufschub in 3/228 und der
  sofortige Sieg trotz Guthabenverlust in 3/261 des Direkteinbaus
  schützen vor einer starren Mindestreserve.
- Für 3/213 genügen der aktuelle finanzierte Einbau und die vorhandenen
  Wege. Die [bestehende Kampagne](../../../packages/ai/src/plans/corp-opponent-campaign-continuity.ts#L40)
  erst erweitern, wenn über einen Gegnerzug nachweisbar Information
  verloren geht. Dafür dieselbe zulässige Folgestellung mit gespeichertem
  Ziel und mit Neuberechnung vergleichen. Oldboy Bot bleibt Kontrollgruppe.

### Nachweis

Die privaten Belege liegen unter
`docs/Berichte/Projekt-Meister/Gegenwege/planwechsel-1/vergleich.json`.
Verwendet wurden die [Ortsprobe](meister-gegenwege.md#ortsprobe-3138)
mit unveränderter Abzweigung bei 138 sowie die Starts 6 und 7 aus
`vorprobe-2`. Die Zusatzrechnung las die abgeschlossenen Zugenden samt
`completedSiblings` und den zugehörigen Runner-Fenstern aus. Für jede
belegte HQ-Kopie wurden `heldAgendaFacts` und `priceHeldAgenda` mit
`future_clicks` angewandt. Der höchste Einzelbeitrag ging in
`compareLinearEndings` mit `forecastScoreWindows` ein. Entwicklungsfaktor
0,5 und Fortbewertung blieben erhalten. Nur 6/4 hatte eine messbare
Ausgangslage für Differenzen. Die übrigen Werte gelten für die jeweiligen
Zugenden und sind nicht zwischen Stellungen vergleichbar.

Die Kontrollläufe bestätigten 229 Befehle des Ortsgegenlaufs bis
`fnv1a:6e8eb6d9`, den Start 6 mit 154 Befehlen bis `fnv1a:131dd10b`
und Start 7 mit 286 Befehlen bis `fnv1a:b6d9a1eb`. In 6/4 stimmten
vor der einmaligen Wahl Anfangszustand, bisherige Befehle, Eingabe
und Angebotsbindungen überein. Das Replay des Gegenlaufs bestätigte
208 Befehle bis `fnv1a:7a3c3d86`. Die Anwendung der vorgeschlagenen
Wechselregel auf die 27 Enden erfolgte nachträglich.
