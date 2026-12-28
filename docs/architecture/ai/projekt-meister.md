# Projekt Meister – Bessere Entscheidungen für die Corp-Bots

Stand 28.12.2026 · Führender Projektplan · Messbasis B2.1 `2c2dd927e92`

## Arbeitsstand

**Die zehn gemeinsamen Corp-Planmodule sind geprüft und überarbeitet.**
Der [Prüfauftrag](meister-modulpruefung.md) bleibt für Folgeänderungen gültig.
Die letzte Übernahme war `41aa364aa10`. Ausgewertet ist die
[Messung B2.1](#b21-nach-der-modulprüfung) mit festem Runner.
Oldboy Bot bleibt Standard, Maestro Bot H die Vergleichsvariante.
Die Modulkorrekturen wirken auf beide. Ihre Einzelproben belegen keine
Verbesserung der allgemeinen Spielstärke.

**Bezeichnungen.** Die beiden regelbasierten Spieler heißen **Oldboy Bot**
und **Maestro Bot**. H bezeichnet die untersuchte Variante des Maestro
Bots. In Messreihen stehen dafür auch die Kurzformen Oldboy und H. Im
Projekt Meister ist die Bezeichnung KI für neuronale Netze vorgesehen.
Technische Kennungen und die eingereichten Vorlagen behalten ihre Namen.

**[Ortsprobe 3/138](#ortsprobe-3138).** Der Maestro
Bot verlor mit dem bisherigen Einbauort 6 zu 7, mit dem neuen Ort
3 zu 8. Nur die erste Wahl wurde geändert. Die untersuchte *Wall of Ice*
blieb beide Male inaktiv. Eine zweite Kopie stoppte im Gegenlauf einen
Run.

**[Finanzierung von Corporate War](#finanzierung-und-planwechsel-in-3213).**
Bei 213 waren zwei Wege zur Auszahlung bereits im Angebot. Der Einbau
in r1 und zusätzliches Grundgeld führten nach der Wertung zu 24 bzw.
25 Credits. Die ursprüngliche Wahl ließ die Corp mit null Credits
zurück. Warten bei 228 führte zum sofortigen Verlust der Partie.

**[Planwechsel bei finanzierten Vorhaben](#finanzierung-und-planwechsel-in-3213).**
Die Prüfung von 27 Zugenden in vier Entscheidungen ist abgeschlossen.
Die getrennte Rechnung für mehrere Agenden lässt bei 213 zwei Wege
gleichauf vorn liegen. Die vorgeschlagene Wechselregel würde dort
den Direkteinbau wählen und in den drei weiteren Entscheidungen die
Vorauswahl erhalten. Die generische Umsetzung für mehrere Agenden
bleibt offen. Die [gemeinsame Finanzierungsprüfung](meister-einbauzeitpunkt.md#finanzierung-nach-der-korrektur)
berücksichtigt inzwischen bezahlte Begegnungen, günstiger verfügbare
Abwehr und freie Geldklicks. Das ändert die verfügbaren Wege beider
Bots. Ihre strategischen Gewichte bleiben unverändert.

**Entscheidung nach [Schritt 10](#10--gemeinsame-entscheidung).**
Oldboy Bot bleibt die Voreinstellung. Maestro Bot behält in Variante H seine bisherige Wahl.
Der [frühere Agendaeinbau](meister-agendaangebote.md#84--früherer-einbau-in-der-privaten-h-variante-d1a)
erreichte zweimal zusätzlich den Vergleich. In beiden Fällen unterlag er.
Der [Vergleich von Handlungen](meister-gegenwege.md) funktioniert für
freie Wechsel. In zehn gültigen Paaren aus vier Ursprüngen brachte das
Beibehalten der Vorauswahl einen zusätzlichen Sieg und eine zusätzliche
Niederlage. Die Daten reichen weder für eine Änderung der Spielweise noch
für das Training eines Bewerters. Die anschließende Ortsprobe prüfte
zwei gleich bewertete Einbauorte für dasselbe ICE.

**Zwischenentscheidung nach B2.** Oldboy bleibt die Voreinstellung,
Maestro H die Versuchsvariante. Der [Versuch zum Geldzug](meister-geldzuege.md)
prüft, ob der geschätzte Schutz von HQ bis zum ersten Runner-Fenster
erhalten bleibt. Die [Stellungsprognose](meister-stellungsprognose.md)
misst separat, wie gut sich Sieger vor freien Entscheidungen vorhersagen
lassen. Beide Versuche verwenden eigene Entwicklungsstarts auf dem
Spielstand `644be6a61c`.

**Geldzüge, Schritte 1 bis 4.** Die untersuchte Variante bleibt
ausgeschaltet. In neun neuen Fällen brachte die Operation sechsmal
mehr freie Credits, jeweils bei höherer geschätzter Gefahr. Bei zwei
tatsächlichen Eingriffen der Variante wechselte der Sieger je einmal
zugunsten der Corp und des Runners. Es folgt keine große
Bestätigungsserie für diese Änderung.

**Stellungsprognose, Schritte 5 bis 7.** Nach 200 Entwicklungsstarts
endet die Messung. Vor freien ersten Wahlen auf fremden Deckfamilien
hatte das einfache Modell aus Punkten, Credits und Zugnummer den
kleinsten Fehler. Früh im Spiel war seine Trennschärfe gering.
Der von First Blood ermittelte Anteil an ICE mit einem gedruckten
`end_the_run`-Unterprogramm brachte der vollständigen linearen
Prognose auf denselben Fällen keinen belastbaren Zusatznutzen.
Kein Modell greift in die Auswahl ein. Das Ziel besserer
Spielentscheidungen bleibt offen.

**Abnahme.** Alle sieben Schritte wurden einzeln unabhängig geprüft.
Die Gegenproben und die Grenzen der Aussagen sind im
[Geldvergleich](meister-geldzuege.md) und in der
[Stellungsprognose](meister-stellungsprognose.md) dokumentiert.
Die vollständigen privaten Belege liegen im Versuchsworktree unter
`docs/Berichte/Projekt-Meister/C3/` und
`docs/Berichte/Projekt-Meister/Prognose/e5-01/`. Eine gelernte
Bewertung konkreter Handlungsfolgen und ein Spielstärkenachweis
sind weiterhin offen.

Die [Zusammenarbeit mit First Blood](#zusammenarbeit-mit-first-blood)
betrifft die Herkunft des Deckwissens, die Vorschau und die Planung über
den Gegnerzug hinweg. Die beiden Versuche kommen mit den vorhandenen
Auskunftsfunktionen aus.

Die beiden Fachreviews vom 27.12.2026 prüfen Spielstärke sowie Architektur
und Abschluss. Ihre Gegenproben und der Abgleich mit Claude liegen lokal
unter `docs/Berichte/Meister-und-First-Blood/Strategiereview-a83c3969fd/`
in `A-Spielstaerke.md`, `B-Architektur-und-Abschluss.md`,
`Gegenproben.md`, `Auswertung.md` und `Claude-Abgleich.md`.

**A0 ist abgeschlossen und mit Lion auf `main` geprüft.**
Der [Entscheidungsbericht](corp-decision-diagnostics.md)
erklärt die Handplanung, Oldboys Auswahl und den Vergleich von Maestro H.
Auf dem gemeinsamen Stand `66f5dd797d` wurden zwei feste Starts mit beiden
Verfahren jeweils mit und ohne Aufzeichnung geprüft. Alle acht Replays
bestätigten den jeweiligen Verlauf. Die Aufzeichnung änderte keine
Entscheidung. Ein Spielstärkegewinn ist noch nicht belegt.

**A2 und A3 sind auf `b501428abc` gemeinsam geprüft.** Auf denselben
Entwicklungsstarts blieben in acht Ausführungen mit Replay alle 830
verglichenen Befehle und 196 Corp-Hauptentscheidungen unverändert.
Das gilt auch gegenüber der Kontrolle vor Phase 2. Die [private Diagnose](corp-decision-diagnostics.md)
trennt die ursprüngliche Prüfung, eine spätere Zulassung über einen
anderen Weg, den ausgewählten Auftrag und den bestätigten Einbau.

**A4 und A5 sind auf `1e5c612e46` gemeinsam geprüft.** Der [private
Bericht](corp-decision-diagnostics.md) erklärt frühe Ausschlüsse von
Geldquellen, den Auftrag für einen Fortausbau und den Grund eines
Vorrangs. Der Vergleich mit `738611b02a` nach der Übernahme von Lion 2
umfasst zwei feste Starts mit Oldboy und Maestro H, jeweils mit und ohne
Aufzeichnung. Alle acht Replays bestätigen die Verläufe. Die 830
verglichenen Befehle und die Planbindungen der 196 Hauptentscheidungen
stimmen mit dem Ausgangsstand überein.

Die [Pflichtzahlung am Zugende](#paket-2--gemeinsame-berechnungen-und-ausführung)
verwendet ausschließlich frei verfügbare Credits. In gezielten
Gegenfällen ändern die Korrekturen am Bedarf und am Schutz der Zahlung
Züge beider Verfahren. Auswahlregeln und Gewichte bleiben erhalten.

**B1 ist auf den zwei Entwicklungsstarts mit Lion 3 geprüft.** Der
[Serienbericht](corp-decision-diagnostics.md#mehrere-partien-auswerten)
trennt die sechs Fragen nach Verfahren. Von 20 ausgeführten P3 ohne Frist
verdrängte keiner nachweislich einen ausführbaren Agendaeinbau.
Die [Einzelheiten zu B1](#befund-auf-den-entwicklungsstarts) begründen
noch keine Änderung der Gewichte.

**[B2](#befund-der-80-starts) ist ausgewertet.** Nach der Korrektur der
drei Diagnosefehler sind 79 von 80 Paaren vollständig. Bei Start 63
erreicht Oldboy die Grenze von 600 Befehlen. Die Ergebnisse begründen
keine Änderung der Gewichte. Gemischte Zahlungen bleiben bei A8.

Die [Risikorechnung](corp-agenda-risk-projection.md) lässt eine noch
ausstehende Abwurfwahl offen. Der Bericht unterscheidet einen Abbruch
vor dem Vergleich, eine offene Seite des Vergleichs und ein bekanntes
Urteil. Die Zahl der untersuchten Wege ist kein Maß für die Zahl
verpasster Gelegenheiten.

| Reihenfolge | Ergebnis | Stand |
| --- | --- | --- |
| [Paket 1 · A0, A2 bis A5](#paket-1--entscheidungen-sichtbar-machen) | Gründe für fehlende und verworfene Angebote lassen sich bis zur ausgeführten Aktion verfolgen. | A0 und A2 bis A5 abgeschlossen |
| [Paket 1 · B1 und B2](#phase-b--ursachen-messen) | Bericht über sechs Fragen und Vergleich von Oldboy und Maestro H auf denselben Starts. | B1 und B2 ausgewertet, 79 von 80 Paaren vollständig |
| [C3 · Geldzüge](#geldzug-und-schutz-von-hq) | Rechtzeitige Wertung und bezahlbaren Schutz am selben Zeitpunkt vergleichen. | [Geldversuch abgeschlossen](meister-geldzuege.md), keine Übernahme |
| [E · Stellungsprognose](#stellungsprognose-ohne-eingriff) | Zusätzlichen Prognosewert vor freien Entscheidungen auf fremden Deckfamilien messen. | [200 Starts ausgewertet](meister-stellungsprognose.md), keine Aktivierung |
| [Schritte 8 bis 10](#schritte-8-bis-10--vom-angebot-zur-besseren-wahl) | Agendaeinbau und Schutz bis zum Befehl verfolgen. Freie Entscheidungen in gepaarten Partien prüfen. | Abgeschlossen. D1a bleibt aus, P3 bleibt bestehen. [Kein Training](meister-gegenwege.md#95--entscheidung-zum-linearen-bewerter) |
| [Paket 2](#paket-2--gemeinsame-berechnungen-und-ausführung) und [weitere Schritte C und D](#phasen-c-und-d--maestro-schrittweise-ändern) | Gemeinsame Rechnungen, fehlende Angebote oder fehlerhaften Vollzug am konkreten Fall prüfen. | Nach Bedarf, D6 zuletzt |
| [E · Planwahl](#gelernte-bewertung-von-angeboten) und [Spielstärkenachweis](#spielstärkenvergleich-und-entscheidung) | Für jede tragfähige Änderung einen eigenen Vergleich gegen die bisherige Fassung führen. | Haupttraining und Einsatz bleiben offen |

Diese Arbeitsfassung führt Reihenfolge, Zuständigkeiten und Abnahmekriterien.
Die [eingereichten Vorlagen](#eingereichte-vorlagen) dokumentieren die
Ausgangslage. Bei Abweichungen gilt die Arbeitsfassung.

## B2.1 nach der Modulprüfung

**Messung und Gegenproben (2–6).** Das alte B2-Manifest mit den nötigen
Startbindungen war nicht auffindbar. [Messverfahren](../../../scripts/meister-b21/README.md)
und privater Pilot auf `68e9fc74c6e` liefen mit der Spiellogik von
`2c2dd927e92`. Die 80 neuen Entwicklungsstarts bilden 32 Deckpaarungen
ab. 78 Paare bestätigten beide Kontrollläufe und Replays. Getrennt bleiben
die abgebrochene Vorschau 029/53 (H) und die mehrdeutige Zuordnung im
Bericht 053/326 (Oldboy). Keine Befehlsgrenze in den 158 gültigen Spielen.

| 78 Paare | Siege | Corp-Punkte | Gestohlen | Hauptentscheidungen | Median / p95 in ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Oldboy Bot | 21 | 248 | 472 | 4497 | 30,8 / 119,1 |
| Maestro Bot H | 24 | 241 | 464 | 4439 | 40,6 / 471,2 |

48 Befehlsfolgen sind identisch. Bei fünf Siegerwechseln gewann H viermal
und Oldboy einmal. B2 hatte auf 79 Paaren 22 bzw. 21 Siege. Andere Starts,
geänderte gemeinsame Module und ein anderer Runnerstand verhindern eine
ursächliche Zuschreibung. Auch die Zeiten unter Parallelbetrieb sind
beschreibend. Die sechs B1-Fragen einschließlich offener Fälle stehen je
Deck in `Endstand-Vergleich.json`. Auffälligkeiten sind Prüfhinweise.

**Vier unabhängig nachgeprüfte Gegenwege.** Ab der ersten abweichenden
Wahl von H wurde nur dort die zuvor angebotene Oldboy-Aktion gebunden.
Die Folge blieb für beide Seiten frei. In 005/4 (P3) brachte dasselbe
ICE vor F&E 8 zu 2, vor HQ 4 zu 9. In 006/4 gewannen beide Wege (7 zu 4,
9 zu 6), in 007/144 verloren beide (0 zu 7, 1 zu 8). In 045/39 gewann
der Geldweg 8 zu 0 gegenüber 4 zu 10 beim Direkteinbau. Er erreichte
erst neun von zehn angeforderten Credits. Beide Wege werteten später
dieselbe andere Agenda. Das Ergebnis belegt weder einen generellen
Vorteil des Sparens noch einen Zwang zur Fortsetzung. Alle acht Replays,
Ausgangsbindungen und die unmittelbaren Folgestellungen sind bestätigt.

**Korrekturen und Nachläufe (7).** Auf `a5c17788789` bestätigt die
[Vorschau](corp-plan-contracts.md#bindung-von-schutz-und-wertungsziel)
bei zusätzlichem ICE die schon installierte Agenda im selben Fort.
Die 53 Befehle vor dem Abbruch von H blieben gleich. Eine Fortwahl
beim Werten bindet jetzt das Effektziel der aktuellen LegalAction.
In 053/326 trennt der Oldboy Bot alle sieben angebotenen Ziele und
wählt F&E statt Archives. Seine Auswahlregeln blieben gleich. Die beiden
zuvor erfolgreichen Vergleichspartien blieben befehlsgleich. Beide Bots
beendeten 029 und 053 mit Kontrolllauf und Replay.

Damit liegen für alle 80 Starts gültige Paare vor. Als beschreibende
Summe aus 78 und zwei Paaren ergeben sich 22 Siege für Oldboy und
24 für H, 259 und 244 Corp-Punkte, 487 und 481 gestohlene Punkte.
Bei sechs Siegerwechseln gewann H viermal. Die beiden Versionen werden
getrennt ausgewertet. Für ein belastbares Urteil zur Spielstärke
reichen die Daten nicht.

**[Planwechsel und Einbauzeitpunkt](meister-einbauzeitpunkt.md) (8–9).**
In 051/308 bewahren beide Bots jetzt die wirksame HQ-Reserve. In
072/185 bleibt die zeitkritische Entsorgung möglich, weil vier Credits
für eine andere Abwehr genügen. In 013/99 reicht das aktive ICE.
Sechs feste Entscheidungen und sechs freie Partien bestätigten ihr
Replay. Zwei Partienpaare weichen schon vor der Prüfstelle ab.
Der isolierte Maestro-Versuch zum Einbauzeitpunkt reproduzierte
beide kontrollierten Wege von 045/39.

**Frische Entwicklungsprobe (10).** Alle 96 Partien auf
`01abd578b55` bestätigten ihr Replay. In 32 Dreiervergleichen gewann
Oldboy neunmal, H und der Versuch jeweils achtmal. Der Versuch änderte
keine Wahl und bleibt ausgeschaltet. Nächste Prüfstellen sind
[15/159 sowie die beiden schwächsten Corp-Listen](meister-einbauzeitpunkt.md#frische-entwicklungsprobe).
Es gibt keinen Beleg für eine allgemein stärkere Spielweise.

Die zehn Aufgaben sind abgeschlossen. Die früheren
Schritte 8 bis 10 und [B2](#befund-der-80-starts) bleiben als Befunde
ihrer jeweiligen Messstände erhalten.

| Nr. | Aufgabe und Prüfkriterium |
| --- | --- |
| 1 | Modulstand und Verantwortlichkeiten gegen Git prüfen. Erledigt auf `2c2dd927e92`. |
| 2 | Originalplan, beide Seeds, Deckstände und Einzelprotokolle suchen. Bei fehlender Bindung 80 neue Entwicklungsstarts nach dem B2-Schema vorab festlegen. |
| 3 | Beide Bots am gesonderten Pilotstart von Eingabe bis Serienleser prüfen. Bei Abweichung die Ursache vor der Serie klären. |
| 4 | Alle 80 Starts paarweise mit demselben Runner ausführen. Kontrollen, Replays, unvollständige Versuche und feste Grenzen gemäß [Messplan](#b2--oldboy-und-maestro-h-vergleichen) dokumentieren. |
| 5 | Fragen aus B1, Siege, Punktbilanz, Entscheidungszeiten, Angebotsverlust, Wechsel und technische Lücken je Deck auswerten. Nur identische Starts direkt paaren. |
| 6 | Auffällige Entscheidungen unabhängig prüfen lassen. Nur den strittigen Schritt vorgeben, danach beide Seiten frei spielen lassen. Ursachen und Reichweite getrennt nennen. |
| 7 | Die wichtigsten belegten gemeinsamen Fehler beim zuständigen Modul korrigieren. Gegenfall, beide Bots und erste abweichende Folge prüfen. |
| 8 | Bei Planwechseln erreichbare Vorhaben vor und nach dem Schritt mit denselben verfügbaren Mitteln vergleichen. 3/213 und konkurrierende Agenden als Gegenfälle erhalten. |
| 9 | Einen aus den Befunden abgeleiteten, abschaltbaren Maestro-Versuch mit unverändertem H vergleichen. Keine Änderung der Oldboy-Auswahl. |
| 10 | Auf vorab gebundenen frischen Starts den Kandidaten gegen H und Oldboy auf gemeinsamem Stand prüfen. Reichweite, Gegenbelege und Entscheidung dokumentieren. |

| Gemeinsames Modul | Integrierter Nachweis |
| --- | --- |
| `corp.economy` | `eb111a23ad0` · Ertrag nach Pfändung und Geldalternativen |
| `corp.score_agenda` | `4f08bcecc04` · Finanzierung und Reihenfolgen |
| `corp.defend_servers` | `8833a827899` · ICE-Alternativen und Reserven |
| `corp.establish_scoring_remote` | `5734e3e1c7f` · Bindung von Fort und Agenda |
| `corp.hand_and_agenda_management` | `af6aa1db76a` · Siegwege und Handalternativen |
| `corp.ambush_and_bluff` | `35124030019` · Ort, Wirkung und Finanzierung |
| `corp.punish_campaign` | `732b1db157e` · Finanzierung und Prävention |
| `corp.execute_punish_sequence` | `9ec6cd3a8c7` · Ausführbarkeit und Zuordnung |
| `corp.respond_to_virus_pressure` | `d856a95d7ad` · Pflichtziehung und Wertungsweg |
| `corp.complete_turn` | `41aa364aa10` · Zahlungsfrist, Sieg und Endguthaben |

Lokale Rohdaten und Abnahmen liegen unter
`docs/Berichte/Projekt-Meister/B2.1/`. Bindende Fakten liefert die Engine.
First Blood beschreibt die eigenen Deckrollen. Bei jeder Gegenprobe die
tatsächlich verfügbaren Rollen und die damalige Sicht ausweisen. Bei
unbelegtem Nutzen bleibt der Versuch inaktiv. Eine breitere
[Stärkeentscheidung](#spielstärkenvergleich-und-entscheidung) hat eigene
Nachweisanforderungen. Kein Training oder Wechsel der Voreinstellung in dieser Serie.

## Schritte 8 bis 10 · Vom Angebot zur besseren Wahl

Ausgangspunkt ist `7f853c4afb` mit Main `24ad8fdd2f` und dem
[abgeschlossenen Geldversuch](meister-geldzuege.md). Eine zusätzliche
Geldregel brachte in 79 beendeten Partien einen Sieg und eine Niederlage
mehr. Die [Stellungsprognose](meister-stellungsprognose.md) liefert vor
dem ersten Klick dieselben Eingaben für alle Angebote. Ihre gute
Trennschärfe in späten Zügen lässt die Rangfolge der Handlungen offen.

**Ziel.** An derselben freien Wahl unterscheiden, ob ein finanzierbarer
Weg fehlt, ob die Bewertung ihn verkennt oder ob beim Vollzug etwas
anderes geschieht. Zuerst vergleichen wir Wertung und Zentralenschutz.
In B2 war bei Maestro H in 437 von 473 P3-Kollisionen der Einbau bereits
vor der Wahl ausgeschieden. Dazu gehören auch begründete Ausschlüsse.
Ein legaler Einbaubefehl
allein ist kein vollständiger Plan.

**Ablauf.** Die Arbeitsrichtungen 8 und 9 laufen parallel. Innerhalb
jeder Richtung baut jedes Paket auf dem abgenommenen Vorgänger auf.
Pro Paket den Stand, Quellen, Gegenprobe, Ergebnis und offene Grenzen
festhalten, unabhängig am Diff prüfen und separat committen. Dabei
gelten der [Modulreview](#modulprüfung-und-reviewauftrag), die
[Prüfaufträge zu First Blood](#prüfaufträge-zu-first-blood) und die
[Testregeln](../../runbooks/testing.md). Änderungen an produktiven
Planmodulen, private Varianten und Messungen getrennt halten.
Bei jeder Abnahme auch die andere Richtung gegenprüfen. Welchen
ausführbaren Weg liefert 8 für 9? Welche Annahme über Angebot, Bindung
oder Vollzug bestätigt oder widerlegt 9 für 8? Jeweils Gegenfall und
noch fehlende Grundlage nennen. Der gemeinsame Fall ist zunächst
38/121 aus der frischen C3-Serie.
Die ursprünglichen A- und B-Nummern bleiben erhalten. Die folgenden
Nummern bezeichnen nur diese Etappe.

### 8 · Angebot und Architektur

| Paket | Auftrag | Unabhängige Prüfung und Abschluss |
| --- | --- | --- |
| 8.1 · Ersten Ausschluss finden | Die erste wirksame Sperre eines Agendaeinbaus vom legalen Angebot über Planung, Priorität und Vergleich bis zum Befehl lokalisieren. Bekannte Entwicklungsfälle und eine Verteilung über mehrere Listen verwenden. | Nach derselben Agenda, Ziel, Eingabe, Zweck und Route abgleichen. Wer kann nach früher Ablehnung doch einbauen? Mehrere Orte und Gründe je Wahl nicht als mehrere verpasste Siege zählen. Einen tatsächlich ausgeführten und einen gesperrten Weg zeigen. |
| 8.2 · Zuständigkeiten | An den betroffenen Planmodulen prüfen, wo eine Regel, eine Pflicht, eine fehlende Vorschau oder eine strategische Vorauswahl wirkt. | Am konkreten Zweig zeigen, ob die Entscheidung vor Maestro gerechtfertigt ist. Mit geänderter Frist, Finanzierung oder Gefahr gegenprüfen. Ein gemeinsamer Sachfehler erhält eine eigene Korrektur. |
| 8.3 · Gemeinsame Informationen | Doppelte Abfragen mit gleicher Sicht, Bindung und gleichem Zeitpunkt bündeln. Wo die Fragen abweichen, die Trennung anhand von Aufrufern begründen. | Zeigen, welche Berechnung entfällt. Belege vor und nach einer Auslagerung für Oldboy und H einschließlich Befehlen, Bindungen und Replay vergleichen. Keine zusätzliche Deckanalyse oder Kartenliste. |
| 8.4 · Agendaangebot | [D1a](#d--auswahl-nach-dem-befund-aus-b2) an belegten Ausschlüssen einzeln schaltbar erproben. Ort, Kosten, Fortsetzung, zulässige Neuplanung und Schutz erhalten. | Kontrollieren, dass die zusätzliche Route den Vergleich erreicht. Entgangene bisherige Alternativen, unbekannte Folgen und spätere Vetos mitführen. C4 nur soweit für vergleichbare Enden nötig. D1b bleibt aus. |
| 8.5 · Zentralenschutz | Gewöhnlichen Schutz und zwingende Abwehr unterscheiden. D2 nur am nachgewiesenen Engpass und mit belegter Schutzwirkung aus C2 einzeln untersuchen. Bei beiden Befunden zusätzlich D1a und D2 zusammen prüfen. | Gegenprobe mit unmittelbar drohendem Verlust. Eine bloße P3-Kollision genügt nicht. Bei fehlender Verdrängung Ursache belegen und die Priorität erhalten. |

### 9 · Handlungen vergleichen und Lernfähigkeit prüfen

| Paket | Auftrag | Unabhängige Prüfung und Abschluss |
| --- | --- | --- |
| 9.1 · Gegenwege erzeugen | Vor Kenntnis des Ergebnisses je Ursprung eine freie Wahl mit zwei verschiedenen ausführbaren Befehlen binden. Bestehende Simulator- und G2-Funktionen prüfen und wiederverwenden. | Gleiche Vorgeschichte, damalige Corp-Sicht und legale Angebote nachweisen. Nur die erste Wahl variieren, anschließend beide Seiten frei spielen lassen. Keine eigene Regelkopie. |
| 9.2 · Vergleichbarkeit | Für beide Wege dieselben zulässigen verdeckten Ausgangslagen verwenden. Bekannte Positionen, frühere Beobachtungen, Zufall und Deckbestand wahren. | Veränderte Sicht, versetzte Handlung und ungültige Zuordnung gezielt verwerfen. Kontrolle ohne Eingriff, Replay und Endhash je Lauf. Identische Wiederholung liefert keinen zusätzlichen unabhängigen Fall. |
| 9.3 · Wirkung messen | Mit einer begrenzten Vorprobe auf unterschiedlichen Listen beginnen. Pro geeigneter Stellung bis zu 20 gepaarte Fortsetzungen nach [Versuchsplan](#gelernte-bewertung-von-angeboten). | Vorab Umfang, Kosten und Stopps festhalten. Zusätzliche Siege und Niederlagen, Wertung, Diebstahl, Abwehr, Zeit und Ausfälle je Ursprung zählen. Ungeeignete Fälle ausweisen. |
| 9.4 · Lernsignal beurteilen | Prüfen, wie häufig fachlich verschiedene, bewertbare Wege tatsächlich unterschiedliche Folgen haben. Gleiche Erstbefehle, übergroße Wertabstände und offene Folgen trennen. | Lässt sich mit den damals bekannten Merkmalen zwischen den Angeboten unterscheiden? Beide Richtungen, Aufwand und Familienabdeckung mit den [Pilotgrenzen](corp-learning-plan.md#3-einen-neuen-pilotversuch-vorbereiten) abgleichen. Kleinstichproben erlauben keine Trainingsfreigabe. |
| 9.5 · Linearen Bewerter entscheiden | Nur bei tragfähigem Befund einen linearen Bewerter ohne Eingriff an identischen Angeboten erproben. Sonst den fehlenden Nachweis und die kleinste sinnvolle Gegenprobe festhalten. | Ursprünge und verwandte Listen zusammenhalten. Gegen H prüfen, welche Rangfolge sich vor dem Klick ändert. Keine Aktivierung. Bäume oder ein Netz brauchen wiederkehrende Schwächen der einfacheren Bewertung. |

Für 9.5 gelten die [Trainingsgrenzen](corp-learning-plan.md#4-linear-trainieren-und-empfehlungen-ohne-eingriff-prüfen).
Unter 40 informativen Ursprüngen, zehn Gewinnen, zehn Verlusten oder
zwei Familien je Seite bleibt es bei der Diagnose. Mehrere
Fortsetzungen derselben Wahl zählen als ein Ursprung.

### 10 · Gemeinsame Entscheidung

An mindestens einem gemeinsamen Fall Angebot, Bewertung und Ausführung
zusammenführen. Sind beide Varianten tragfähig, bisheriges und erweitertes
Angebot jeweils mit bisheriger und neuer Bewertung vergleichen. Fehlende
Vergleichsmöglichkeiten als offen ausweisen. Ein ausgeschiedener Weg
erhält keinen künstlichen Wert. Ein geplanter Schritt ist keine Zahlung.

**Vor einer Bestätigungsserie** müssen ein reproduzierbarer Nutzen auf
mindestens zwei Corp-Listen, intakte vorsichtige Fälle und genügend
beeinflussbare Niederlagen für einen relevanten Effekt vorliegen.
Die unabhängige Schlussprüfung fordert den stärksten Gegenfall, prüft
Ausfälle und fragt, ob eine einzelne Paarung das Urteil trägt.
Bei positiver Vorprüfung Startzahl, Effektmaß, Unsicherheit und
Zeitbudget gemäß [Spielstärkenvergleich](#spielstärkenvergleich-und-entscheidung)
vorab festlegen. Neuer Kandidat, bisheriges H und Oldboy spielen auf
denselben frischen Starts gegen denselben Runner. Ein offener oder
negativer Befund beendet die betreffende Hypothese ohne Großserie.
Die künftige Planwahl und der Nutzen des Lernens erhalten getrennte Urteile.

Alle Versuche bleiben im Meister-Worktree. Lokale Rohdaten liegen unter
`docs/Berichte/Projekt-Meister/`. Die unabhängigen Lerntests und FB-06
bleiben unberührt. Keine Änderung der Oldboy-Auswahl, keine pauschale
Änderung von P3 oder Suchbudget, kein Haupttraining, keine automatische
Übernahme in den Spielbetrieb. Bei fehlendem Beleg die unabhängige
Arbeit fortsetzen und die betroffene Aussage eingrenzen.

#### Ergebnis und Gegenprobe am selben Agendaeinbau

Der [gemeinsame Nachweis](../../../scripts/meister-angebot/anchor.mts)
verknüpft [Angebot](meister-agendaangebote.md) und
[Gegenwege](meister-gegenwege.md) über den bestätigten H-Verlauf.
Die Schritte gehören zu einer einzigen Entwicklungsstellung. In den
drei zulässigen Lagen von 9.2 variiert nur der Runner-Stapel.

| C3-Start 38 | Was steht zur Wahl? | Was wird ausgeführt? |
| --- | --- | --- |
| 120 | D1a ergänzt den Agendaeinbau in r1 für −17,5. Grundgeld und ICE stehen bei −9. | H und D1a bauen dasselbe ICE in r1 ein. |
| 121 | Der Einbau derselben Agenda in r1 steht jetzt auch bei H zur Wahl. In beiden Varianten erhält er −14,5, Grundgeld −6. | H holt Geld. Nur im Gegenlauf bleibt die Corp bei der Vorauswahl und baut die Agenda ein. |
| 122 | Beide Seiten planen ab der ersten Abweichung wieder frei. | Nach Grundgeld baut H ICE vor einem neuen Fort ein. Nach dem Einbau erhält dieselbe Agenda einen Fortschrittsmarker. |

Der legale Einbaubefehl in 120 und 121 ist gleich. Die Eingaben und
Planbindungen haben sich zwischen den Klicks geändert. Der direkte
Vergleich bei 121 ist deshalb keine Messung des früheren Angebots.
Für 121 stimmen Eingabe, Reihenfolge, Bindungen und Einzelpreise
zwischen beiden Untersuchungen überein. Mit beiden Erstbefehlen gewinnt
die Corp zweimal 9 zu 0 und einmal 8 zu 1. Das belegt den Vollzug und
eine unterschiedliche Folge bei gleichem Sieger. Es sind drei Paare zu
einer Wahl. Sie zählen getrennt von der frischen Vorprobe.

```powershell
node --import tsx scripts/meister-angebot/anchor.mts
```

**Planwahl.** In den elf Kontrollverläufen änderte D1a keinen der
1.881 Befehle. Im stärksten Gegenfall 7/4 waren Geld und Fortschritt nach dem
Einbau der Agenda rechnerisch günstiger als der HQ-Schutz. Die reine Reihenfolge beider
Einbauten ist gleich bewertet. Für einen Nutzen der Öffnung auf zwei
Corp-Listen fehlen konkrete Belege. P3 und die Risikogrenzen bleiben
bestehen. D2 und die Kombination mit D1a bleiben als Spielvarianten
ungeprüft. Es gibt keinen Kandidaten für die Bestätigungsserie.

**Lernen.** In der [frischen Vorprobe](meister-gegenwege.md#93--begrenzte-vorprobe)
brachte die Operation statt Grundgeld in einer Lage von Start 2 einen
Sieg. In einer Lage von Start 4 verlor die Corp mit der Operation.
Mit dem ICE-Einbau gewann H später durch *Punitive Counterstrike*.
Lässt man Start 2 weg, bleibt eine Niederlage mehr. Ohne Start 4
bleibt ein Sieg mehr. Die zweite Entscheidung liegt zudem
mit 31,1 Einheiten außerhalb des untersuchten Korrekturbereichs.
Bei Start 5 fiel eine Umordnung wegen der früheren Runner-Sicht aus.
Die nächste blieb ungespielt. Ein neuer Bewerter fehlt, daher bleiben
auch die zwei Vergleiche mit neuer Bewertung offen.

**[Anschlussprobe 3/138](#ortsprobe-3138) abgeschlossen.**
Der private Aufzeichner kann jetzt eine andere gleich bewertete
Ortsbindung erproben. Grundgeld bleibt im Vergleich. Bei gleichem
Angebot kann die anschließende freie Planung unterschiedliche
Aktivierungskosten auslösen. In einem Verlauf brachte *Corporate War*
die Auszahlung von zwölf Credits, im anderen fehlte ein Credit für
die Auszahlung und die Corp verlor das gesamte Guthaben. Ein Paar
rechtfertigt keine allgemeine Ortspräferenz.

**Prüfauftrag für einen Versuch zum [Planwechsel](#finanzierung-und-planwechsel-in-3213).**
Die getrennte Rechnung je Agenda und die zusätzliche Wechselprüfung
einzeln beurteilen. Prüfen, ob mehrere Wege dieselben Klicks, denselben
Schutz oder dieselbe Auszahlung mehrfach beanspruchen. Ist ein Wechsel
schon nach dem ersten Schritt vorteilhaft oder setzt er eine ungebundene
Fortsetzung voraus? Bei 6/4 die tatsächlich ausgeführte Folge mit der
bepreisten vergleichen. Bei 7/264 den Nettoertrag und die verbleibende
Zeit getrennt prüfen. Dringende Sicherung, sofortiger Sieg und berechtigte
Umwidmung bleiben möglich. Der Reviewer prüft außerdem, welche guten
Wechsel das vorsichtige Verfahren verpasst.

**First Blood.** Die [Übergabe aus FB-14](../deck-library/first-blood-fb-14-deckwissen.md)
bestätigt die Zuständigkeit. Listenwissen liefert weder den tatsächlichen
Rez-Zeitpunkt noch die Entscheidung zwischen zwei Orten. Bei Vapor Ops
bleibt der [Vergleich von Auszahlung und Transfer](#vapor-ops-als-referenzfall-für-die-vorschau)
offen. Vor einer zusätzlichen Listenbewertung muss der Planer beide
Verwendungen derselben Marker zulassen und bewerten.

**Prüfstand.** Die Arbeitsrichtungen 8 und 9 wurden bis `36bc25b41a`
paketweise unabhängig geprüft. Der Abgleich `cab82c2a92` enthält den
lokalen Main `084e41d72d` mit der Übergabe aus First Blood Phase 2.
Auf diesem Stand bestätigten sich die sechs Entwicklungspaare aus 9.2
und die zehn gültigen Paare der Vorprobe beim erneuten Replay. Die
gemeinsame Agendaentscheidung gehört bereits zu den sechs Paaren.
Die Vergleiche der elf D1a-Protokolle, der kurze H-Verlauf für 7/4
und 25 gezielte Prüfungen zu Agendaangebot, Markerbank und
Runner-Handlimit bestanden. Die unabhängige Schlussprüfung bestätigte
die Abgrenzung von Angebot, Vollzug und Spielstärke. Sie prüfte auch
die sechs Vergleiche der gemeinsamen Guthabenrechnung für Oldboy und H
mit 850 unveränderten Befehlen je Stand.
Die Versuchsstände und die zugehörigen Prüfungen stehen in den
[Fällen zum Agendaangebot](meister-agendaangebote.md) und den
[gepaarten Vergleichen](meister-gegenwege.md). Die privaten Belege
liegen unter `docs/Berichte/Projekt-Meister/Angebot/` und
`docs/Berichte/Projekt-Meister/Gegenwege/`.

## Ziel und Grenzen

**Hypothese.** Die Corp spielt in manchen Stellungen zu defensiv, weil
ein finanzierbarer Agendaeinbau schon vor dem Vergleich mit dem Schutz
von HQ oder F&E wegfällt. Bei [80 historischen Geldzügen aus 24 Partien](corp-learning-plan.md#1-die-verlorenen-wahlmöglichkeiten-lokalisieren)
erreichte am ersten Klick jeweils nur ein Angebot die Strategiewahl.
Wie oft eine Alternative heute besser wäre, ist offen.

- **Angebotsmodule** beschreiben Ziel, Ort, Kosten, Frist, Risiko und
  Fortsetzung. Ein Weg darf entfallen, wenn er unmöglich ist, eine Pflicht
  verletzt oder [nachweislich unterlegen](corp-linear-evaluation.md#wann-darf-ein-weg-entfallen)
  ist. Bei begrenzter Suche verschiedene Zwecke berücksichtigen und ungeprüfte
  Wege ausweisen.
- **Hilfsmodule** berechnen die Folgen. Die [Fachverantwortung](../../../packages/ai/AGENTS.md#entscheidungsautorität-und-ownership)
  bleibt bei den Planmodulen. Die Engine liefert die legalen Aktionen und
  prüft sie vor der Ausführung erneut.
- **Maestro** vergleicht freie Angebote im bestehenden Zugplaner mit dem
  Wissen der Corp zum Entscheidungszeitpunkt. Pflichten und gültige Zusagen
  bleiben bindend. Über eine Fortsetzung entscheidet Maestro erst bei
  [zulässiger Neuplanung](turn-campaign-planner.md#8-revalidierung-und-neuplanung).
- **Oldboy** bleibt [Voreinstellung und Vergleichsgröße](controller-contract.md#corporation-ki).
  Seine Entscheidungslogik bleibt unverändert. [Korrekturen gemeinsamer
  Planmodule](#fehler-in-gemeinsamen-planmodulen) dürfen seine Spielzüge ändern.

## Zusammenarbeit mit First Blood

**Gemeinsame Informationsfunktionen.** Für Kartenrollen, Kombinationen,
mögliche Partner, Ersatz und Siegwege zuerst die [Deckanalyse von First Blood](../deck-library/first-blood-fb-03.md#was-aus-der-liste-hervorgeht)
mit den [bisherigen Berechnungen und ihren Nutzern](../deck-library/first-blood-fb-01.md#wer-die-bisherigen-berechnungen-verwendet)
abgleichen. Bei gleicher fachlicher Frage dieselbe Auskunft nutzen.
Ob ein Ersatz in der eigenen Liste vorkommt, kann die Deckanalyse klären.
Ob die Corp ihn vor der Wertungsfrist erreichen und bezahlen kann, prüft
das zuständige Planmodul in der aktuellen Stellung. Eine offene Rolle
bleibt unbekannt. Dieselbe Wirkung aus Kartenhinweis, Profil und Rolle
darf nur einmal in die Bewertung eingehen.

**Neue Berechnungen.** Vor jeder Ergänzung die Quelle und den Plan benennen,
der die Information tatsächlich nutzt. Fehlt eine Eigenschaft der eigenen
Liste, ihre Ableitung nach [FB-09](../deck-library/projekt-first-blood-phase-2.md#fb-09--fehlendes-deckwissen-bestimmen)
mit First Blood abstimmen. Ist das Wissen vorhanden und fehlt trotzdem
eine Wahl, die erste Lücke vom Angebot über die Vorschau bis zur
Ausführung belegen. Ein Beispiel
ist [Vapor Ops](#vapor-ops-als-referenzfall-für-die-vorschau).

**Zuständigkeit.** [First Blood, Phase 2](../deck-library/projekt-first-blood-phase-2.md)
liefert belegte Informationen aus der eigenen Liste. FB-10 und FB-11
prüfen ihre Nutzbarkeit für den jeweiligen Bot. Bei der Korp untersuchen
die bestehenden Planmodule und Meister die Zulassung und Finanzierung
von Angeboten, Vorschau, Bewertung und freie Wahl. Der Runner-Bot
verantwortet diese Fragen für ihre Seite. Stellungsprognose und Training
der Korp gehören zu Meister.

**Mehrzügige Planung.** Die [bisherigen Fragen aus FB-12 und FB-13](../deck-library/projekt-first-blood-phase-2.md#zuständigkeit-für-die-mehrzügige-planung)
liegen bei der jeweiligen [Zug- und Kampagnenplanung](turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen).
Die Zuordnung startet kein weiteres Arbeitspaket.
Vor einer Erweiterung gemeinsam klären, welches Planmodul Ziel, Restbedarf
und Reserve verantwortet. Bei gleichem Deckwissen eine freie Wahl vor
und nach dem Gegnerzug verfolgen. Dieselbe Folgestellung mit gespeichertem
Ziel und mit Neuberechnung aus zulässiger Sicht und Historie vergleichen.
Bei erhöhtem Schutzbedarf auch die freiwillige Umwidmung der Reserve prüfen.
Genügt die Neuberechnung, entfällt zusätzlicher Speicher. Andernfalls
das Zwischenziel ausschließlich in der bestehenden Kampagnenplanung führen.

## Modulprüfung und Reviewauftrag

Für die [Einzelprüfungen der neun weiteren Corp-Module](meister-modulpruefung.md)
zuerst Wertung und Verteidigung an derselben Stellung untersuchen. Für
jedes Modul getrennt festhalten, welche Wege die Bots erreichen, welche
Aktion die Engine ausführt und welche Berechnungen mehrere Module teilen
könnten. Die folgenden Fragen gelten auch für die spätere Prüfung der
Korrekturen am Diff.

**Wertung und Übergabe an die Verteidigung.** Die [Gegenproben beider Bots](../../../packages/ai/src/corp/score/score-credit-order.native.test.ts)
decken die [Finanzierung einer jetzt kostenlosen Wertung](../../../packages/ai/src/corp/score/score-conditional-credit-funding.ts)
und die [Reihenfolge zweier Wertungen](turn-campaign-planner.md#reihenfolge-zweier-kostenloser-wertungen)
ab. Beide Vergleiche setzen eine bereits wertbare Agenda voraus. In
[3/213](#finanzierung-und-planwechsel-in-3213) steht erst der Einbau an.
Für die Prüfung von `corp.defend_servers` die gespeicherten Vorhaben aus
212 erhalten und den zusätzlichen Schutz von *Filter* je Einbauort mit
dem Verlust der erreichbaren Auszahlung abgleichen. Auch den Ersatz von
*City Surveillance*, die verbleibende Hand und die Runner-Antwort erfassen.

**Abgleich mit dem Wirtschaftsmodul.** Der Prüfbericht im separaten
Worktree `corp-economy-pruefung` (Dokumentationsstand `0404158d796`,
Prüfbasis `83934ebca4e`) betrifft insbesondere A8 und die freie Wahl.
Die Korrektur bleibt bei diesem Auftrag. Für die spätere Abnahme durch
Meister sind drei Fragen entscheidend.

- Erreichen Grundgeld und Helix R-4 mit dem richtigen Nettozufluss
  und demselben Operationszweck die Auswahl? Ohne Pfändung ergeben sich
  bei sonst gleicher Folge neun oder elf Credits. Mit Pfändung die
  Ausführbarkeit der Operation und die verbleibende Hand getrennt prüfen.
- Bleiben zwei einzeln zulässige ICE-Verkäufe auch bei vertauschter
  Angebotsreihenfolge sichtbar? Nach einem Verkauf den Schutz neu prüfen.
  Bei identischem Geldklick Empfänger, wirksame Priorität und tatsächlich
  erreichten Teilbetrag bis zum Folgeauftrag verfolgen.
- Welcher Unterschied bleibt beim Maestro Bot nach der gemeinsamen
  Korrektur übrig? Die [Liquiditätsbewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts#L80)
  und die [Wahl bei Gleichstand](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
  getrennt vom Angebot prüfen. Den Helix-Fall und den
  [Planwechsel bei Corporate War](#finanzierung-und-planwechsel-in-3213) danach erneut
  einordnen. Mehr frei verfügbare Credits belegen nur dann einen eindeutig
  besseren Weg, wenn alle anderen relevanten Folgen gleich sind.

**A0.0.** Zuerst die Handplanung, Wertung und Verteidigung entlang einer
konkreten Agendaentscheidung verfolgen. Wer ermittelt den Schutz von HQ
und F&E, wer entscheidet über Suche oder Warten und wer führt aus?
Die [ICE-Zählung der Handplanung](../../../packages/ai/src/corp/hand-management/hand-disposition-score.ts#L166)
mit den Schutzwerten der Verteidigung vergleichen. Zwei unterschiedlich
genaue Schätzungen können verschiedenen Zwecken dienen. Vor einer
Zusammenführung Eingaben, Zeithorizont und fachliche Bedeutung prüfen.

Für jedes später berührte Corp-Modul dieselbe Prüfung fortführen. Ein
unabhängiger Reviewer prüft je Paket die folgenden Fragen am Diff und die
anwendbaren [Prüfaufträge zu First Blood](#prüfaufträge-zu-first-blood).

1. Wer berechnet denselben Sachverhalt bereits? Stimmen Sicht, Zeitpunkt,
   Ressourcen und Bindung überein?
2. Welcher Sonderfall lässt sich durch [sichtbare Fähigkeiten](target-architecture.md#generische-fachlogik-statt-kartenlisten),
   Kosten oder Wirkungen erklären? Was erfordert tatsächlich eigene Fachlogik?
3. Liefert das Modul ein Angebot, wahrt es eine Pflicht oder nimmt es
   eine freie strategische Abwägung von Maestro vorweg?
4. Welcher konkrete Zweig oder Doppelaufruf entfällt bei gemeinsamer
   Berechnung? Wenn beide bleiben, welche unterschiedlichen Fragen beantworten sie?
5. Braucht eine weitere Karte mit derselben Fähigkeit neuen Strategiecode?
   Bei geänderter Fähigkeitserkennung eine gleichwirkende Variante und
   eine abweichende Wirkung oder fehlende Voraussetzung gegenprüfen.

Je Befund die geprüfte Fassung, Zuständigkeit, Fundstelle, Gegenprobe
und Entscheidung festhalten. Wirkungsgleiche Vereinfachungen mit
Vorher-Nachher-Vergleich separat umsetzen. Sachfehler
[an der Quelle korrigieren](#fehler-in-gemeinsamen-planmodulen).
Neue strategische Gewichtungen erst in C oder D prüfen. Maßstab sind
weniger unabhängig gepflegte Entscheidungen und belegte Wiederverwendung.
Es gibt keine Zielzahl für entfernte Zeilen und keinen zweiten Bewerter
allein für die Diagnose.

**Runner.** Die Prüffragen gelten später auch für dessen Planmodule.
[Maestro H](../../../packages/ai/src/runtime/maestro.ts#L28) entscheidet
derzeit nur im freien Corp-Fenster. Gemeinsame Schnittstellen für Fakten,
Vorschau und Bindung offenhalten. Runner-Angebote, Pflichten und Bewertungen
vor einer eigenen Maestro-Variante gesondert untersuchen.

### Ortsprobe 3/138

Für den letzten Klick stehen bei 14 Credits drei gleich bewertete Wege
offen. Der Einbau derselben *Wall of Ice* kostet vor dem bestehenden
Fort r1 einen Credit, vor dem neuen Fort r2 keinen. Grundgeld führt zu 15 Credits.
Beide ICE-Kopien sind bereits in HQ. Bei der Gegenprobe den Einbauort
der ersten Kopie, den späteren Einsatz der zweiten und die tatsächlich
bezahlten Aktivierungen auseinanderhalten. Die Einzelheiten stehen im
Meister-Worktree unter `docs/architecture/ai/meister-gegenwege.md`,
Abschnitt „Ortsprobe 3/138“ auf Stand `d3b53cd9452`.

### Finanzierung und Planwechsel in 3/213

Bei 15 Credits konkurrieren der Einbau von *Corporate War* in r1,
Grundgeld und *Filter* vor r2. Der Direkteinbau und Grundgeld liegen
in der nachträglichen Rechnung gleichauf. Nur beim Direkteinbau bleibt
die Auszahlung in beiden geprüften Fortsetzungen erreichbar. In den gespielten
Gegenproben blieben nach der Wertung beim Direkteinbau 24 Credits und
ein Klick, beim Geldweg 25 Credits und kein Klick. Die Gegenrechnung
und der vorgeschlagene Versuch stehen im Meister-Worktree unter
`docs/architecture/ai/meister-planwechsel.md` auf Stand `d3b53cd9452`.

**Kontrolle des Angriffs auf r2.** Bei 15 Credits kostet *Filter* vor
*Wall of Ice* einen Credit für den Einbau. Im aufgezeichneten Angriff
beendete der Runner die Begegnung ohne Brechen. Die Aktivierung von
*Filter* war kostenlos, der Corp blieben 14 Credits. In der kontrollierten
Gegenprobe konnte der Runner die Subroutine mit *Krash* für zwei seiner
fünf Credits brechen. Setzte er den Run fort und aktivierte die Corp dann
*Wall of Ice* für 13 Credits, blieb ihr ein Credit. Ohne *Filter* kostete
dieselbe Aktivierung ebenfalls 13 Credits. Der Einbau kann also eine teure
Aktivierung ersparen. Wie viel Schutz er bietet, hängt von der Antwort des
Runners ab. Die Prüfung der Verteidigung muss getrennt klären, wie sich das
alternative Ziel r1 gegen denselben Runner behauptet.

### Prüfaufträge zu First Blood

Bei jeder neuen Berechnung die Herkunft prüfen. Die weiteren Fragen
gelten, sobald das Paket den jeweiligen Bereich berührt.

| Bereich | Was der unabhängige Reviewer belegen soll |
| --- | --- |
| Herkunft jeder neuen Berechnung | Liefert First Blood die Information bereits oder sollte die Deckanalyse sie künftig liefern? Quelle und nutzenden Plan benennen. Prüfen, ob ein Hinweis und eine Rolle dieselbe Wirkung doppelt werten. |
| Gemeinsame Informationsfunktionen | Welche Auskunft nutzen die Module gemeinsam? Bleiben Listenbestand und aktuelle Nutzbarkeit getrennt, etwa wenn ein Ersatz zu spät erreichbar ist? |
| [Vapor Ops](#vapor-ops-als-referenzfall-für-die-vorschau) | Welche Verwendungen lässt der Planer zu, welche kann die Vorschau berechnen und welche hat Maestro tatsächlich verglichen? Den ersten Ausschluss und die ausgeführte Verwendung getrennt belegen. |
| [Stellungsprognose](#stellungsprognose-ohne-eingriff) | Was ändert allein das zusätzliche Deckwissen auf denselben Stellungen fremder Deckfamilien? Merkmale, Datentrennung und Fehlerunterschied vor freien Entscheidungen prüfen. |
| [Mehrzügige Planung](turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen) | Geht bei Neuberechnung ein Ziel verloren? Fortsetzung und Freigabe der Reserve über den Gegnerzug prüfen. Wer verwaltet das Ziel nach der Wiederaufnahme? |

### Informationsfunktionen aus den Planmodulen lösen

Der erste Lauf hat [Angriffswege und gemeinsame Mittel](../../../packages/ai/src/corp/defense/agenda-access-budget.ts)
und [erreichbare Bestände](../../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter.ts#L154)
gebündelt. Bei den [Merkmalen des Ziehbefehls](../../../packages/ai/src/runtime/corp-draw-action-facts.ts)
entfielen doppelte Prüfungen. Die [Entscheidung über den Suchbedarf](../../../packages/ai/src/corp/score/score-start-draw-need.ts)
verwendet den ermittelten Bestand. Sie bleibt fachlich bei der Wertung.

In Phase 2 sind die [Standortangaben der Wertung](../../../packages/ai/src/corp/score/score-site-facts.ts),
die [Bindung der eingebauten Agenda](../../../packages/ai/src/corp/defense/agenda-install-risk-projection.ts),
die [sichtbaren Agenden in HQ](../../../packages/ai/src/runtime/visible-agenda-facts.ts)
und die [Einbauangaben für ICE](../../../packages/ai/src/corp/defense/ice-install-facts.ts)
gebündelt. So verwenden die Prüfungen derselben ICE-Position eine
gemeinsame Auskunft über Rez-Kosten und mögliche Wirkungen. Die
Verteidigung legt weiterhin fest, welche Wege sie anbietet und wie
dringlich sie sind. Die frühe Zentrumsprüfung und die Prüfung nach
der Abstimmung mit der Wertung bleiben getrennt.

Die [angebotenen Einbauorte](../../../packages/ai/src/runtime/visible-agenda-facts.ts)
werden für alle Forts derselben Entscheidung einmal ermittelt. Die Abfrage
braucht nur die bekannte eigene Agenda und den legalen Einbaubefehl.
Die Wertung benötigt zusätzlich die Kartendefinition. Auch bei gleicher
Zustandsversion erhalten unterschiedliche Projektionen eigene Ergebnisse.

Beim wirtschaftlichen Aufbau liefern [Einbaupreis und Ort](../../../packages/ai/src/corp/economy/economy-installation-facts.ts)
und [Auszahlungsbedingungen](../../../packages/ai/src/corp/economy/campaign-income-facts.ts)
die Angaben für die Ertragsprüfung. Die Verteidigung benennt den ersten
[ungedeckten Schutzanspruch](../../../packages/ai/src/corp/defense/corp-defense-domain-signals.ts#L710).
[Grundgeld nach Pfändung](../../../packages/ai/src/runtime/corp-basic-credit-facts.ts),
[gespeicherte Marken](../../../packages/ai/src/runtime/corp-restricted-credit-reserve.ts)
und [auf Karten liegende Credits](../../../packages/ai/src/actions/corp-ice-rez-pools.ts)
beantworten drei unterschiedliche Fragen. Der letzte Leser dient bisher
der Bindung von Unterprogrammen im Run. Seine Nutzung für eine künftige
Aktivierung erfordert die unter A8 beschriebene Zahlungsbindung.

Bei weiteren Änderungen je berührter Funktion prüfen, ob sie eine Frage nach einem
sichtbaren Sachverhalt beantwortet oder bereits zwischen Angeboten wählt.
Geeignete Abfragen dort herauslösen, wo sich dieselben Eingaben, Kosten,
Orte oder Wirkungsvoraussetzungen sonst mehrfach finden. Die Funktion
liefert die ermittelten Fakten samt Wissensgrenze. Das Planmodul behält
Zulassung, Gewichtung, Vorrang und Entscheidung. Die private Diagnose
verwendet die Ergebnisse desselben Aufrufs.

Eine Auslagerung getrennt von einer fachlichen Änderung prüfen. Für jeden
Fall einen nutzenden Aufrufer, entfallene Wiederholungen und die Grenze
zu abweichenden Fällen benennen. Vor und nach dem Umbau dieselben
Stellungen mit beiden Verfahren vergleichen. Bleibt ein Vergleich offen,
darf die Auslagerung ihn nicht durch eine Schätzung schließen. Weitere
Vereinfachungen gehören zu A1, die gemeinsame Risikorechnung zu A6,
Schutz zu A7, Finanzierung zu A8 und Ausführung zu A9.

### Abgrenzung zu Project Lion

[Lions Spielervertrag](../engine/player-contract.md) gilt für Simulation und
Spielbetrieb. Meister verwendet die für die handelnde Seite zulässige Sicht,
Angebote und bestätigte Antworten. Interne Fortsetzungsnummern, Stapeltiefe,
gegnerische Kopienkennungen, Seed und vollständiger Zustand gehören
außerhalb der Entscheidung. Die private Simulation darf Replay und
Zustandshashes prüfen. Eine Vorschau endet bei unbekannter Information,
Zufall oder offener Reaktion.

Der [Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts#L749)
und die [spielbare Variante](../../../packages/ai/src/runtime/maestro.ts#L103)
binden die Vorschau über `bindPlanForecast`. Bei Regelabfragen und
Ausführung zählt die handelnde Seite. Bei einer Reaktion kann sie von der
aktiven Seite abweichen. Replay und Hash innerhalb derselben
Fassung prüfen. Ändert eine Engine-Korrektur eine Folge, betroffene
Messungen erneuern. Der [Ausführungsstapel](../engine/execution-stack.md)
bleibt Sache der Engine.

**Sichtgrenze beim Spielstärkenachweis.** Die
[Korp-Vorschau](../engine/hidden-information-architecture.md#korp-vorschau-vor-einer-verdeckten-reaktion)
endet vor einer möglichen privaten Reaktion. Bei gleicher Korp-Sicht
dürfen weder die Vorschau zu Trojan Horse noch der Ablehnungsgrund bei
Scorched Earth verraten, ob beim Runner 190 oder 198 verdeckt liegt.
Die [Engine-Prüfung](../../../packages/engine/src/game/view/corp-forecast-twins.test.ts)
vergleicht auch Zugende, Maestro und die echte Runner-Wahl. Der
[Bot-Test](../../../packages/ai/src/runtime/ai-decision-input-hidden-state.native.test.ts)
vergleicht die vollständigen Eingaben samt Planungsfingerabdruck.
Für Lern- und Bestätigungsnachweise nur Daten verwenden, die diese Grenze
einhalten. Keine B2-Runnerliste enthielt eine der beiden Karten. Der
Befund erklärt die fünf Siegerwechsel daher nicht.

## Paket 1 · Entscheidungen sichtbar machen

### A0 · Handplanung und Beobachtung beider Varianten

Die private [Entscheidungsdiagnose](corp-decision-diagnostics.md) nutzt den
[vorhandenen Meldeweg](../../../packages/ai/src/plans/corp-decision-observation.ts#L235).
Die [Gegenprobe](../../../packages/ai/src/simulation/corp-agenda-search-counterfactual.native.test.ts)
zeigt, wann eine derzeit nicht wertbare Agenda in HQ die Suche nach einer
anderen verhindert. Im Vergleich bleibt der Zustand gleich. Nur die
Sperre wegen der Agenda in HQ entfällt versuchsweise.

Für jede Ablehnung eine der fünf Kategorien **unmöglich**, **Pflicht
verletzt**, **unbekannt**, **nicht empfohlen** oder **nicht gewählt**
angeben. Modul, Entscheidungsstufe, Zweck, konkreten Grund und verfügbare
Information getrennt erfassen. Bleibt ein Angebot trotz unbekannter Folge
im Vergleich und verliert dort, lautet die Kategorie „nicht gewählt“.
Die offene Folge bleibt sichtbar. Keine Diagnose fließt in die Wahl ein.

**Technische Umsetzung.** Im [Simulator](../../../packages/ai/src/simulation/ai-game-simulator.ts#L329)
aktiviert `corpDecisionDetails` die private Aufzeichnung unabhängig von
der Wahl des Verfahrens. Der [Recorder](../../../packages/ai/src/simulation/corp-strategy-recorder.ts#L407)
erfasst die tatsächliche Entscheidung. Die Beobachtung löst keine zweite
Bewertung aus.

**Abnahme.** Der [Bericht](../../../scripts/corp-decision-report.mts#L409)
verwendet `--standard` für Oldboy und `--maestro` für H. Die
[gemeinsame H-Konfiguration](../../../packages/ai/src/runtime/maestro.ts#L18)
umfasst Zentralenschutz, frühen Fortbau, Entwicklungsfaktor 0,5,
HQ-Halten, umkämpften Einbau und die Wertungsvorschau `scoreHorizon`.
Auch die ICE-Zielwahl bei zwei Klicks prüfen. Je Variante auf identischen
Starts mit und ohne Aufzeichnung Befehle, Planbindungen, Replay und
Zustandshashes vergleichen. Sie müssen innerhalb der Variante übereinstimmen.
Dieser Nachweis gilt für alle Schritte in A jeweils auf demselben Codestand.

Bei H vollständige und teilweise Bewertung, einen echten Wechsel trotz
unbewerteter Option, Gleichstand und offene Referenz getrennt prüfen.
Auch die ICE-Zielwahl bei zwei Klicks ohne strategischen Vergleich erklären.
Die gewählte Variante bleibt in beiden Berichtsläufen gleich.

### A2 bis A5 · Weitere Entscheidungen erfassen

| Schritt | Aufgabe | Abnahme |
| --- | --- | --- |
| A2 · Wertung | Für jede betrachtete Agenda und jeden Ort Legalität, Finanzierbarkeit, Empfehlung und tatsächliche Auswahl auseinanderhalten. | Ein unmöglicher Einbau, ein möglicher abgelehnter Einbau und begründetes Warten sind unterscheidbar. Beide Schutzprüfungen für Warten und Einbau sind sichtbar. |
| A3 · Verteidigung | Weitere Schutzwege mit dem bevorzugten Weg und dem Grund der Auswahl erfassen. | Ein nicht gewählter Weg bleibt von einer fehlenden oder unbezahlbaren Verteidigung unterscheidbar. Die bisherige Zulassung zur Suche bleibt gleich. |
| A4 · Wirtschaft und Fort | Für verworfene Geldquellen Ertrag, Reserve und fehlende Credits erfassen. Bei Forts verworfene Orte und unterlassenen Ausbau erklären. | Der Bericht trennt fehlendes Geld, Risiko, fehlenden Ort und einen verdrängten Ausbauschritt. |
| A5 · Vorrang | Für P1 bis P3 den konkreten Anlass beim [Fachmodul](../../../packages/ai/src/corp/score/corp-score-priority.ts#L18) erfassen. | Sieg, drohende Niederlage, auslaufende Frist und gewöhnliche Dringlichkeit sind getrennt zählbar. Aus der [Klasse abgeleitete Standardgründe](../../../packages/ai/src/plans/corp-core-module-support.ts#L89) allein belegen keine Frist. Fehlende Belege gesondert ausweisen. |

Für A2/A3 den Eintrittsserver vom Zugriffsziel unterscheiden. Am Archiv
mit Zugriff auf HQ und am Mehrfachzugriff auf HQ die sichtbare Fähigkeit
jeweils gegen einen gewöhnlichen Run mit und ohne Programm prüfen.
Gemeinsame Bestände und einmalige Mittel über mehrere Runs nur einmal zählen.
Die reale Ausführung belegt den möglichen Verlauf, keine Eintrittswahrscheinlichkeit.

Für die gezielte Prüfung die [Beobachtung der Referenzwahl](../../../packages/ai/src/simulation/corp-strategy-choice-routes.native.test.ts#L264),
die [ausgelagerte Diagnoseprüfung](../../../packages/ai/src/simulation/corp-strategy-choice-review-followup.native.test.ts#L22)
und den [Vergleich mit Maestro](../../../packages/ai/src/simulation/corp-early-fort.native.test.ts#L571)
heranziehen. Weitere Fälle nach dem betroffenen Modul und den
[Testregeln](../../runbooks/testing.md#prüftiefe-wählen) auswählen.

#### Phase 2 · Abnahme von A2 und A3

Auf dem Prüfstand `60358295c2` kann dieselbe Einbauaktion zu zwei
Vorschlägen gehören. Das erste Urteil gilt für den geprüften Weg. Das
Projekt kann über einen anderen Weg bestehen bleiben. Für [B1](#b1--entscheidungsbericht-über-mehrere-partien)
schon beim Erfassen zwischen dem ursprünglichen Vorschlag, einer
späteren Zulassung, der wirksamen Wahl und dem Vollzug unterscheiden.

Die festen Entwicklungsstarts heißen hier **Fast** (Universal Fast Advance
gegen Bit Denial Lock) und **Ivory** (Ivory Bastion gegen R&D Express).
Aktionsindizes beginnen bei null. Stellungen anhand der Eingabe vergleichen.
Ab der ersten abweichenden Entscheidung reicht ein gleicher Index nicht aus.

| Schritt | Aufgabe und Gegenproben |
| --- | --- |
| A2.1 · Herkunft und Vollzug | Je Entscheidung Karte, Ort, Aktionskennung, Zweck und lokalen Ursprung bis zum tatsächlich gebundenen Kandidaten verfolgen. Beim Zusammenführen die weiterführende Route nennen. Fast 28–31 zeigt bei beiden Verfahren zwei Ursprünge für Corporate Downsizing in r1. Nur der Abschluss über Management Shake-Up wird gespielt. Ein Einbau, keine belegte P3-Verdrängung. |
| A2.2 · Risikovergleich zuordnen | Den vorhandenen Beleg für Quelle, Ort, Version, Prüfzweck und Ursprung bis zum privaten Bericht erhalten. In Fast 5 bei beiden Verfahren vertauschte Aktionen, eine fremde legale Asset-Installation und eine alte Version erkennen. Die unveränderte Beobachtung zählt zwei Einbauten als Alternativen und drei identifizierte Punkte. Eine fehlende Bindung darf keinen gültigen Vergleich ergeben. |
| A2.3 · Vorsorgliche Sicherung | In Ivory H 236 die drei bereits berechneten Sicherungsvergleiche zur Wertungsreserve null und die zwei Zulassungen sichtbar machen. Die normale Wertungsfortsetzung bleibt offen. Superior Net Barriers wird in r1 eingebaut. Schutzreserve und spätere Wertung getrennt führen. Mit wirksamem Breaker bleibt der Vergleich bekannt (`comparable_contested_window`), ein Sicherungsangebot entfällt. |
| A3.1 · Verteidigung | Fehlende Angaben, fehlende Wirkung, zu wenig Geld, unterlegenen Schutz und vorbereitenden Einbau unterscheiden. Bei Ivory 170 (Oldboy) und 78 (H) kann der reguläre Schutz die bereits mit null bewertete Zugriffschance nicht weiter senken. Der gesonderte vorbereitende HQ-Einbau kostet zwei Credits. Für den Rez fehlen danach drei Credits. Andere Orte mit gleichem Einwand prüfen. Rez und erfolgreicher Stopp brauchen eigene Ereignisse. In Ivory 3 bei beiden Varianten die HQ-Empfehlung für Data Wall 2.0 vom tatsächlich ausgelosten Ziel F&E unterscheiden. |
| A3.2 · Gemeinsame Abnahme | Beide Starts mit Oldboy und H je mit und ohne Aufzeichnung auf derselben Fassung ausführen. Eingaben, Befehle, Plan, Schritt, Weg, Kosten, Folgeauftrag, Replay und Hash je Variante abgleichen. Daneben die fachlichen Aussagen aller benannten Fälle im fertigen Bericht prüfen. |

**Zusätzliche Kontrollen für A2.** Bei Fast 3 bleiben die Folgen der
beiden Einbauten bekannt. Beim sofortigen Zugende ist ein Abwurf Pflicht,
die Karte bleibt unbestimmt. Das Warten hat den Grund `pending_resolution`.
Den wirklichen Einbau von Snowbank vor HQ getrennt ausweisen. Für einen
unmöglichen Einbau eine nachweislich fehlende Voraussetzung belegen.

Bei Fast 3 bindet die [Projektion](../../../packages/ai/src/corp/defense/agenda-install-risk-projection.ts#L113)
das angebotene Ziel `new_remote` an das neu entstehende Fort `r1`. Beide
Orte getrennt mitführen. Als negative Fälle jeweils nur einen der beiden
Orte, den Vorschlagsursprung oder den Zweck ändern. Ein Vergleich für
Entwicklung und einer zur Sicherung können dieselbe Aktion mit
verschiedenen Reserven untersuchen.

Bei Fast 5 bietet nur H die zunächst zurückgestellte Corporate Downsizing
zusätzlich an. Der Vergleich bleibt wegen `other_effect` offen. Die
Handplanung baut bei beiden Varianten Vapor Ops für das Wertungsprojekt
ein. Die Vorschau allein belegt keine wirksame Bewertung. Als Gegenfall
wechselt H bei Fast 59 von Accounts Receivable zum Grundgeld. Beide
Schritte der gewählten Folge sind bestätigt.

Bei Ivory H 236 ergeben sich für Warten, Superior Net Barriers, Tycho
Extension und Corporate Coup Obergrenzen von 7, 6, 5 und 7 Punkten bei
bedingter Exposition von 3,6, 3,0, 4,0 und 3,5. Bei Tycho Extension steigt
die bedingte Exposition trotz niedrigerer Obergrenze. Die Sicherung wird
vor der Schutzprüfung zurückgestellt. Der Runner kann in allen vier
Bewertungen gewinnen. Eine nicht begonnene Prüfung, einen frühen
Abbruch, eine bekannte Rechnung ohne Mitschnitt und eine unbekannte
Folge auseinanderhalten. Die Diagnose darf keine Rechnung nachholen.

#### A4 · Investition und Fortausbau

Beim Einbau der Geldquelle zunächst das tatsächliche Angebot an Quelle,
Ort und Version binden. Fehlender Preis, unvollständiges Angebot und
unbezahlbarer Rez sind unterschiedliche Befunde. Späterer Ertrag kann
den Aufbau nicht bezahlen. Bei der Ertragsprüfung bezahlte Einrichtung,
Klickkosten, bedingte Einnahmen und den Zeithorizont getrennt erhalten.
Den Grund der Ablehnung beim ursprünglichen Aufruf festhalten. Die
Diagnose darf die Wirtschaft für eine verworfene Aktion nicht neu planen.

Die gemeinsame Berechnung der erreichbaren Verteidigungsreserve zieht
eine noch fällige Pfändung ab. Auf dem Weg bereits getilgte Beträge
bleiben getilgt. Mit acht Credits und zwei gewöhnlichen Geldaktionen
müssen bei null, einem oder zwei Credits Pfändung zehn, neun und acht
erreichbar sein. Bei einer vorbereiteten Marke für Mobile Barricade
die Erreichbarkeit mit zwei und drei Klicks sowie die echte Aktivierung
im folgenden Run prüfen. Lassen ausschließlich weitere Auszahlungen
und der Zugabschluss den Betrag verfallen, muss die Engine dies bis zum
Zugwechsel belegen. Bei Wahl, Reaktion oder anderer Verwendung bleibt
die Folge offen.

Beim Fortausbau die aktuelle Platzierungsmöglichkeit, die spätere
Eignung eines Ortes, den bereits gebundenen Wertungsplatz und den
tatsächlich ausgewählten Ausbau auseinanderhalten. Die bestehende
Zulassung und der Rhythmus des Ausbaus bleiben erhalten.

**Geprüft.** Die [private Auswertung](../../../packages/ai/src/simulation/corp-economy-routes.ts)
bindet die ursprüngliche Auskunft an Quelle, Ort und Zustandsversion.
In Ivory 5 blieben Oldboy beim vorgesehenen Aufbau zwei Credits. Die
Zentralenreserve ist gedeckt, der erwartete Ertrag nach Kosten ist
negativ. Bei H fehlen dagegen zwei Credits für die Reserve. Eine spätere
Ertragsrechnung ist dort nicht belegt. Bei Fast 59 trennt der Bericht
drei eigenständige Einnahmen und den ausgeführten Auftrag. Die Ausführung zählt nur für den gewählten Plan, selbst wenn ein
anderer Plan denselben Befehl vorgeschlagen hat.

Die [Fortwahl](../../../scripts/lib/corp-remote-report.mts) erklärt bei
Ivory H 236 sieben Kombinationen aus Ort und Anspruch. Am gewählten
Ort r1 kommen drei Projekte infrage. Die Bindung gilt für genau eines.
Bei H 52 bleibt die Hilfe für r1 als Folgeschritt möglich. Bei H 77
geht die Wertung P4 dem konkreten Schutzweg P6 vor. Die Zuordnung setzt
verschiedene Befehle und die belegte Teilnahme am Vergleich voraus.

Die [Prüfung der Geldquellen](../../../packages/ai/src/simulation/corp-economy-routes.ts#L228)
erfasst den ersten Ausschluss vor einem eigenständigen Angebot. Wenn
die Wirtschaft mehrere Varianten derselben Nachfrage bündelt, bleibt
das von einer verlorenen Auswahl unterscheidbar. Bei bedingten
Einnahmen sind Auslöser und frühester Eingang maßgeblich. Eine freiwillige
Reserve und eine fällige Zahlung ergeben unterschiedliche Fehlbeträge.
Fehlt eine erforderliche Auskunft, bleibt die Rechnung offen.

Die [Übergabe an die Verteidigung](../../../packages/ai/src/simulation/corp-ice-routes.ts#L129)
erklärt den Bezug zum Fort. Bei Fast 59 gibt es keinen legalen ICE-Einbau.
Bei Ivory H 50 ist der Neubau keinem Wertungsfort zugeordnet. Bei 51
beauftragt die Wertung den Einbau von Data Wall. Erst bei 52 ist der
Ausbau von r1 als eigener Folgeschritt belegt. Bei Oldboy 56 und 79
bleibt der konkrete Weg zum Fort ungeklärt, obwohl die allgemeine
Verteidigung einmal die offene Aktivierung und einmal die gefährdete
HQ-Reserve meldet. Bei B1 erst dann eine Verdrängung zählen, wenn ein
konkreter, ausführbarer Auftrag unterlegen ist.

#### A5 · Fachlicher Grund für den Vorrang

Die [Auswertung](corp-decision-diagnostics.md#welcher-grund-den-vorrang-erklärt)
erfasst pro Weg den ersten maßgeblichen Grund. Ein Geldauftrag kann
einen Sieg ermöglichen oder eine Niederlage verhindern. Eine unmittelbar
mögliche Wertung kann zugleich die letzte Gelegenheit sein. Die
[Gegenproben](../../../packages/ai/src/simulation/corp-priority-explanation.native.test.ts)
trennen diese Fälle, auch wenn sie dieselbe Klasse haben. Bei fehlender
eindeutiger Zuordnung bleibt der Beleg offen.

Bei Ivory H 52 gehört der Geldklick zur Wertung. Das Risiko in HQ
begründet P3, ohne dass eine auslaufende Frist belegt ist. Dagegen
unterbricht der finanzierte Schutz der zweiten Zentrale eine laufende
Geldaktion, wenn ihr Aufschub den letzten nötigen Klick kosten würde.
Die [Gegenprobe](../../../packages/ai/src/simulation/corp-strategy-recorder.test.ts)
trennt acht Credits und einen Klick von sieben Credits oder einem
zweiten Klick. Ob die Ablösung eine bessere Wahl verhindert, ist eine
eigene Frage für B1.

Im Vergleich auf `1e5c612e46` liegen 56 Angebote in 50 Entscheidungen
vor. 28 direkt ausgeführte P2-Angebote betreffen eine Verlustgefahr.
Alle 20 direkt ausgeführten P3-Angebote zeigen gewöhnliche Dringlichkeit.
Diese zwei Starts enthalten weder ein P1-Angebot noch eine belegte
P3-Frist. Die gezielten Stellungen prüfen deshalb zusätzlich die
seltenen Fälle. Die 20 Ausführungen sind keine 20 nachgewiesenen
Verdrängungen.

## Phase B · Ursachen messen

### B1 · Entscheidungsbericht über mehrere Partien

Nach A0 und A2 bis A5 je Variante die Zahl betroffener Entscheidungen,
die passenden Gelegenheiten, die gefährdeten Agendapunkte und ungeklärte
Fälle ausweisen. Für jeden Weg ersten Einwand, erneute Zulassung und
endgültigen Ausschluss oder Vollzug trennen. Zehn Orte für dieselbe Agenda können zehn Detailzeilen ergeben.
Pro Frage zählt die Entscheidung nur einmal. Die Punkte derselben Agenda
innerhalb der Entscheidung ebenfalls nur einmal zählen. Die Fragen können
sich überschneiden.

| Frage | Was der Bericht nachweisen muss |
| --- | --- |
| 1. Wann lehnt die Wertung einen möglichen Einbau ab? | Ausführbare Einbauten und Ablehnungsgründe, getrennt von ungedeckten Kosten oder unklaren Folgen. |
| 2. Wann verdrängt ein P3 ohne Frist den Einbau? | Beide Wege waren im selben Zustand ausführbar. Eine getrennte Nachrechnung ohne den strittigen Vorrang wechselt zur Agenda. |
| 3. Wann entfällt eine Einnahme nur wegen Risiko oder Reserve? | Verfügbarer Nettoertrag, Höhe der Lücke und Unterschied zwischen freiwilliger Reserve und fälliger Zahlung. |
| 4. Welche Punkte stehen auf dem Spiel? | Betroffene Agenden, maximal erreichbare Punkte, bedingte Punkterwartung und möglicher Runner-Sieg je Situation. |
| 5. Wann verhindert eine unpassende Agenda in HQ die Suche? | Die vorhandene Agenda ist im betrachteten Zeitraum nicht wertbar. Ein möglicher Suchweg unterbleibt aus diesem Grund. |
| 6. Wann fehlt ein Fort wegen verdrängten Ausbaus? | Einen früher verfügbaren, finanzierbaren Ausbauschritt und den Grund seiner Verdrängung belegen. Ein später fehlendes Fort allein genügt nicht. |

**Gegenprobe für Frage 2.** Hat die Wertung den ausführbaren Einbau
bereits vor dem Vergleich abgelehnt, zählt er unter Frage 1. Ein gleichzeitig gewählter
P3-Schutz belegt dann keine Verdrängung. Bleibt die Nachrechnung offen,
den Fall als ungeklärt ausweisen. Nachrechnungen ändern den gespielten
Verlauf nicht. Bei [gleichem Geldklick für verschiedene Zwecke](corp-plan-decisions.md#gemeinsames-angebot-vor-der-bindung)
auch den Empfänger und den tatsächlich ausgeführten Folgeschritt verfolgen.

Bei Frage 2 den Vorrang vor der ersten betroffenen Zulassung isolieren.
Für Frage 5 im identischen Zustand allein die HQ-Sperre rechnerisch lösen.
Ziehhistorie, installierte Agenden, Finanzierung, Pflichtreserve und
verdeckte Reihenfolge dabei konstant halten. HQ allein, installierte Agenda
allein, beide und fehlendes Geld als getrennte Ausgangsfälle prüfen.

#### Befund auf den Entwicklungsstarts

Auf `da8498cd3e` liefen beide Starts mit Oldboy und Maestro H, jeweils
mit und ohne Aufzeichnung. Alle acht Replays bestätigen die Verläufe.
Gegenüber dem gemeinsamen Stand `4d7e4d0c6f` stimmen alle 830 Befehle
und 196 Corp-Hauptentscheidungen einschließlich der Bindungen überein.

| Merkmal in Entscheidungen | Oldboy | Maestro H |
| --- | ---: | ---: |
| Corp-Hauptentscheidungen | 125 | 71 |
| Legaler Agendaeinbau mit mindestens einem Einwand | 85 | 45 |
| Davon Einwand mit bekanntem Risikovergleich und zeitlich begrenzter Folge ohne ausgewiesene Lücke | 5 | 5 |
| Nach erstem Einwand über einen Weg zum selben Einbau zugelassen | 1 | 3 |
| Tatsächlich nach Einwand eingebaut | 1 | 2 |
| P3 ohne Frist bei legalem, nicht ausgeführtem Einbau | 7 | 7 |
| HQ-Sperre der Suche | 55 | 28 |
| Davon nach Aufheben des Vetos zum Ziehen zugelassen | 0 | 0 |

Die fünf belegten Einwände je Verfahren liegen im zweiten Start bei
den Aktionen 4, 5, 28, 59 und 60. Über diese Entscheidungen sind je
Verfahren zwölf gefährdete Agendapunkte identifiziert. Die Punkte
einer Karte können in mehreren Stellungen erneut gefährdet sein.
Bei Aktion 28 führt jeweils Vorschlag 3 den zunächst mit Vorschlag 1
beanstandeten Einbau aus. Bei Aktion 3 ist nur die Einbauseite
bekannt. Das Risiko beim Warten bleibt offen.

In allen 14 P3-Fällen der Tabelle entfielen die Einbauten vor der Wahl.
Für das isolierte Entfernen des P3-Vorrangs blieb kein vergleichbares
Paar. Nach dem Aufheben der HQ-Sperre fehlte 39-mal ein finanziertes
Fort bei zwei Klicks und 43-mal ein finanzierter Such- oder
Übertragungsweg. Ein Angebot scheiterte am Handlimit. Die positiven
gezielten Gegenproben bleiben von diesen Häufigkeiten getrennt.

Die zwei Starts zeigen keine positive Einnahme, die nachweislich
nur wegen Risiko oder Reserve entfiel. Bei Oldboy bleibt in Aktion 201
des ersten Starts die Finanzierung am Standort offen. Für ein später
fehlendes Fort ist kein verdrängter, finanzierbarer Ausbau mit belegter Schutzwirkung belegt.
In Aktion 77 desselben Starts hat der zurückgestellte P6-Auftrag von
Maestro H eine Finanzierungslücke von zwei Credits. Die offenen
Schutzwege bleiben Bestandteil des Berichts.

### B2 · Oldboy und Maestro H vergleichen

**Messplan.** 80 frische Starts aus den acht Corp- und vier Runnerlisten
des [Entwicklungspools](../../../scripts/corp-paired-decks.mts).
Pro Corp zehn Starts, pro Runner zwanzig. Jede der 32 Paarungen kommt
zwei- oder dreimal vor. Jede Variante beginnt bei der Hälfte der Starts
jeder Deckliste den Vergleich. Die Spielreihenfolge innerhalb der
Partien richtet sich weiter nach den Regeln.

Beide Varianten spielen frei mit denselben Decks, Seeds, Regeln und
derselben Runner-Fassung auf festem Commit. Die [Aufzeichnung](corp-decision-diagnostics.md#mehrere-partien-auswerten)
prüft jede Partie zusätzlich gegen einen Kontrolllauf ohne Detaildaten.
Die Kontrollläufe zählen nicht als weitere Partien. Deckversionen,
Prüfsummen, beide Seeds und Startreihenfolge stehen vor Beginn im
lokalen Manifest. Die Aktionsgrenze beträgt 600. Nach 30 Minuten pro
Variante einschließlich Kontrolllauf gilt der Versuch als ausgefallen.
Abbrüche, technische Fehler und unbestätigte Replays separat ausweisen.
Nur vollständige Paare vergleichen, keine Ersatzstarts.

**Auswertung.** Die sechs Fragen je Variante und Deckfamilie beantworten.
Vollständige Paare, Ausfälle, Siegerwechsel in beide Richtungen, eigene
und gestohlene Punkte sowie Entscheidungszeit ausweisen. Nach der
[ersten Abweichung](corp-decision-diagnostics.md#konkurrierende-pläne-im-simulator)
bezeichnen gleiche Aktionsnummern möglicherweise verschiedene Stellungen.
Gezielt ausgewählte Gegenproben und die Fälle des [Lernpiloten](corp-learning-plan.md#3-einen-neuen-pilotversuch-vorbereiten)
getrennt von den Häufigkeiten freier Partien halten.

**Entscheidung nach B2.** Häufigkeit je Gelegenheit, gefährdete Punkte
und mögliche spielentscheidende Folgen gemeinsam betrachten. Den
aussichtsreichsten Fall mit einer Gegenprobe prüfen. Dafür nur die
strittige Wahl vorgeben und beide Seiten anschließend frei spielen lassen.
Das Ergebnis bestimmt, welcher Versuch aus C und D zuerst sinnvoll ist.
Bei fehlendem Beleg zunächst die Bewertungsbeiträge und die übrigen
Module für Virenabwehr, Planung und Ausführung der Bestrafung, Fallen und
Bluff sowie Zugabschluss untersuchen. Strategische Änderungen warten auf diesen Befund.

#### Befund der 80 Starts

Der erste Lauf auf `b72e72d1f7` lieferte 54 vollständige Paare. Nach den
drei Diagnosekorrekturen spielten beide Verfahren alle 26 übrigen Starts
auf `63771839db` erneut. Bei Start 80 deckte die nun vollständige
ICE-Aufzeichnung eine weitere Verwechslung der beiden Einbauorte auf.
Nur dieses Paar wurde auf `868303e8e3` abschließend wiederholt.

**79 Paare sind vollständig.** Pro Start zählt ein Lauf mit beiden
Verfahren, denselben Decks und denselben Seeds. Alle 158 gewerteten
Partien bestätigten beide Replays. Bei Start 63 erreichte Oldboy wie
zuvor nach 600 Befehlen das Limit. Das reguläre Ergebnis von Maestro H
bleibt ebenfalls außerhalb der Wertung. Alle 24 zuvor bestätigten
Oldboy-Einzelergebnisse und der begrenzte Verlauf von Start 63 behielten
dieselben Befehle, Planbindungen und Endzustände. Der damalige Meister-Worktree
enthielt die Abnahme unter
`docs/Berichte/Projekt-Meister/Phase-2/B2-20261226-Nachlauf/Abnahme.md`.
Die lokale Zusammenfassung steht in
`docs/Berichte/Projekt-Meister/Review-51e5d93614.md`. Für eine exakte
Wiederholung werden zusätzlich der ursprüngliche Versuchsplan, die
Startdaten und die Einzelprotokolle benötigt. Sie waren beim Planabgleich
am alten Worktree-Pfad nicht mehr verfügbar.

| Merkmal in den 79 Paaren | Oldboy | Maestro H |
| --- | ---: | ---: |
| Siege der Corp | 22 | 21 |
| Nur mit diesem Verfahren gewonnen | 3 | 2 |
| Corp-Punkte bei Spielende | 229 | 221 |
| Gestohlene Punkte | 489 | 507 |
| Hauptentscheidungen | 4.870 | 4.960 |
| Median je Entscheidung in ms | 33,1 | 48,5 |
| Einwand mit bekanntem Risikovergleich und begrenzter Folge ohne ausgewiesene Lücke | 267 von 2.537 | 274 von 2.632 |
| P3 ohne Frist bei verbliebenem Agendaeinbau | 34 von 443 | 36 von 473 |
| Möglicher entgangener Nettoertrag | 103 von 3.592 | 123 von 3.670 |
| Erreichbare Agendapunkte | 1.567 von 2.537 | 1.611 von 2.632 |
| Zu langsame Agenda in HQ und ohne Veto zugelassener Suchweg | 2 von 1.582 | 2 von 1.639 |
| Unterlegener finanzierter Ausbau mit späterem Schutzbedarf | 0 von 2.457 | 0 von 2.456 |

**Fünf Siegerwechsel in 79 Paaren.** Nur Oldboy gewann die Starts 9,
14 und 50, nur Maestro H die Starts 58 und 59. In Start 50 nahm H
einen Credit statt der Operation, in Start 59 statt des Agendaeinbaus.
Diese beiden neu erfassten Wechsel gingen in entgegengesetzte Richtungen.
Die 36.105 Befehle und 9.830 Hauptentscheidungen liefern keinen belastbaren
Beleg für einen Spielstärkeunterschied. Die verstrichene Entscheidungszeit
enthält Grundbeobachtung und Vorschau. Parallele Prozesse beeinflussen sie.

Bei 409 von 443 beziehungsweise 437 von 473 Kollisionen mit P3 war der
Einbau bereits ausgeschieden. Unter den übrigen 34 beziehungsweise 36
Fällen stammen jeweils 20 aus der Verteidigung. Eine Verdrängung allein
durch Zentralenschutz bleibt offen. Die 226 möglichen entgangenen
Einnahmen verteilen sich auf 21 Starts. Vor einer Entscheidung über D2
oder D3 bei einer freien Wahl den ersten Ausschluss isolieren.

**Wie oft verändert H die Vorauswahl?** Eine Nachzählung der gespeicherten
H-Berichte der 79 vollständigen B2-Paare ergibt 4.960 Hauptentscheidungen.
3.897 haben einen ausgewiesenen Grund gegen einen freien Vergleich,
29 betreffen die ICE-Vorbereitung ohne Zielvergleich. Von 1.034 übrigen
Vergleichen blieben 573 offen. 410 erhielten eine vollständige und 51 eine
teilweise Bewertung. Unter diesen 461 Fällen gab es 311 Gleichstände,
66 eindeutige Bestätigungen, elf verhinderte Wechsel und 73 tatsächlich
geänderte erste Befehle in 25 Starts. Bei allen 25 stimmte die Vorauswahl
am ersten abweichenden Befehl mit Oldboys Aktion überein. Spätere Wechsel
erfolgen in veränderten Stellungen.

**Gleichstände und freie Credits.** Bei 308 von 311 Gleichständen lag die
Vorauswahl mit vorn. In den Starts 5, 45 und 62 lag sie jeweils einmal
hinter mehreren gleich bewerteten Spitzenangeboten. Die
damalige Gleichstandsregel erlaubte dann keinen Wechsel. Das allein
belegt keinen Fehler. Für mehrere gleichwertige ICE vor derselben
anderen Zentrale gilt die [gesonderte Regel für Ziel und Kartenbindung](corp-plan-contracts.md#verteidigung-der-zentralen-und-früher-fortbau).
Die [Eröffnungsprobe](corp-decision-diagnostics.md#gleichstand-und-wiederverwendung)
trennt dabei die Reihenfolge der Vorschau von der Wahl des Maestro Bots.

Bei 294 Gleichständen waren sämtliche ausgewiesenen Wertbeiträge der
führenden Wege gleich. In 114 davon aus 44 Starts unterschieden sich
ihre prognostizierten freien Credits. Alle führenden Wege dieser 114 Fälle
behielten mindestens zwei. Der [Liquiditätsbeitrag](../../../packages/ai/src/simulation/corp-linear-comparison.ts#L80)
steigt ab zwei Credits Puffer nicht weiter. Bei Start 3, Befehl 20,
lassen die Kampagne und Grundgeld neun beziehungsweise acht freie
Credits bei jeweils −9 Bewertungseinheiten. Vor einer Gewichtungsänderung
prüfen, ob ein zusätzlicher Credit eine konkrete, rechtzeitige Folge
ermöglicht. Einen Fall ohne solchen Nutzen als Gegenprobe heranziehen.

Die Nachzählung zu den beiden Reviews spricht gegen einen pauschalen
Creditbonus. In 59 der 114 Fälle wählte H bereits einen der Wege mit
dem meisten freien Geld. In 51 Fällen gab es eine eindeutig geldreichste
Alternative zur Wahl. 47-mal wäre das der Basiscredit gewesen. Auf dem
letzten Klick hätte er in 14 Fällen eine Entwicklung verdrängt. Die
Gleichstandsregel und den Puffer vorerst beibehalten.

Zur Nachzählung je H-Hauptentscheidung `competition.reason` und `scope`
auswerten. Bei `tie` alle `leaders` über ihren ursprünglichen Index an
`rows[].components` und `options[].after.free` binden. Die Zahlen beziehen
sich auf die drei B2-Messstände. Spätere Änderungen an Risikosummierung
und Verteidigungsvarianten auf `main` sind darin nicht enthalten.

**Einzelversuch zur HQ-Sperre.** Beide Treffer je Verfahren stammen aus
Start 37. In Entscheidung 129 zog die Corp über einen anderen Auftrag.
In Entscheidung 142 entfiel für die Gegenprobe allein die HQ-Sperre
über [die vorhandene Suchfunktion](../../../packages/ai/src/corp/hand-management/agenda-search.ts#L65).
Die 142 früheren Befehle und die Bot-Eingabe stimmten überein. Beide
Verfahren wählten jetzt Ziehen statt eines Credits und spielten danach
frei weiter. Die Corp verlor jeweils mit 0 zu 8 statt mit 3 zu 10 Punkten.
Beide Replays bestätigen dieselben 264 Befehle. Die Sperre änderte diese
Wahl. Ein Vorteil durch D5 ist damit nicht belegt.

**Die drei Diagnosefehler sind behoben.** Die Korrekturen betreffen
die private Aufzeichnung und ihre Prüfung. Die Regeln und die Entscheidungslogik blieben unverändert.

1. In Start 4, Befehl 16, bereitet Maestro H eine ICE-Zielwahl vor.
   Ohne finanzierten Stopp kommt es zu keinem Vergleich. Die
   [Aufzeichnung](../../../packages/ai/src/simulation/corp-strategy-recorder.ts#L570)
   weist die Entscheidung nach Vorrang aus. Bei einem tatsächlichen
   Vergleich prüft der [Serienleser](../../../scripts/lib/corp-decision-series.mts#L22)
   das Ergebnis am ausgeführten Befehl und an der vorgesehenen Folge.
2. In Start 10, Befehle 65 und 79, steht die Agenda in `r1` im Mittelpunkt
   des Wertungsplans. Die Hilfskarte soll an ein neues Fort. Die
   [Planprüfung](../../../packages/ai/src/simulation/corp-plan-comparison-explanation.ts#L136)
   belegt beide Orte getrennt. Das gilt auch für Start 50.
   Bei Start 80, Befehl 118, finanziert eine angebotene Einnahmequelle
   am neuen Fort das Wertungsprojekt in `r2`. Der zugehörige Auftrag
   belegt den Zusammenhang auch bei dieser Art von Unterstützung.
3. In Start 55, Befehl 101, bleibt der Schutzauftrag für F&E erhalten.
   Die [Auftragsprüfung](../../../packages/ai/src/simulation/corp-ice-routes.ts#L108)
   erkennt neben dem Ziehen den zusätzlich vom spezialisierten Plan
   vorgelegten ICE-Einbau. Beide Verfahren wählen Ziehen.

### Geldzug und Schutz von HQ

**Warum hier beginnen?** 67 der 73 Wechsel führten zum Basiscredit.
In 24 Fällen aus neun Starts und vier Corp-Listen versprach eine bereits
angebotene Geldoperation mehr freie Credits. Nur die Bewertung des
bedingten Agendaverlusts sprach in der Rechnung für den Basiscredit.
Eine vollere Hand kann eine Agenda schützen. Baut die Corp danach eine
andere Karte ein, kann dieser Vorteil vor dem nächsten Zugriff entfallen.

**Gegenproben auf `838b2790f0`.** 13 abgeschlossene Simulationen mit
Replay betreffen vier ausgewählte Entwicklungsstarts. In Start 50 setzte
jeweils nur ein Befehl den zusätzlichen Vergleich von H aus. Die
Vorauswahl spielte *Efficiency Experts*. Danach spielten beide Seiten
frei weiter. Die Punkte in der letzten Spalte sind die Endstände.

| Start 50 | Credits / Karten in HQ am Zugende | Geschätzte zugängliche Punkte | Corporate War | Corp zu Runner |
| --- | ---: | ---: | --- | ---: |
| H durchgehend | 3 / 4 | 3,00 | In Zug 9 gestohlen | 4 zu 8 |
| Vorauswahl bei Befehl 29 | 4 / 4 | 3,00 | In Zug 8 gewertet | 8 zu 2 |
| Vorauswahl bei Befehl 30 | 5 / 3 | 3,41 | In Zug 8 gewertet | 7 zu 0 |

Bei 50/29 treffen die Kriterien beider Reviews zusammen. Die Corp wertete
rechtzeitig und behielt bei gleicher geschätzter Gefahr einen Credit mehr.
50/30 gewann trotz höherer Gefahr. In 59/34 drehte umgekehrt ein einzelner
H-Geldklick anstelle des Agendaeinbaus das Ergebnis von Oldboy von 1 zu 7
auf 7 zu 4. In 66/4 blieb der Schutzvorteil des Basiscredits bestehen.
Bei 66 und 76 blieb der Sieger beim Austausch gleich. Ein einzelner
Gewinn rechtfertigt daher keine allgemeine Bevorzugung der Operation.

**Prüfplan für den abgeschlossenen [C3-Geldversuch](meister-geldzuege.md)**

Für die Originalstarts fehlten die Eingabe- und Planbelege. Die neun
neuen Fälle wurden auf 80 frischen Entwicklungsstarts ermittelt.
Die historischen Einzelproben bleiben davon getrennt.

1. Jeweils die erste passende Wahl in den Starts 22, 30, 34, 39, 47, 50,
   66, 70 und 76 prüfen. Für 50, 66 und 76 sind Einzelproben beschrieben.
   Auf dem gewählten Stand zunächst Vorgeschichte, Sicht, Angebote und
   Bindungen abgleichen. Nicht reproduzierbare Fälle historisch ausweisen.
   Bei fehlenden Originaldaten das Muster auf frischen Entwicklungsstarts
   suchen und diese getrennt auswerten.
2. Aus damaliger Corp-Sicht feststellen, ob der geschätzte Schutz bis zum
   ersten Runner-Fenster bestehen bleibt. Bereits geplante Handbewegungen,
   freie Klicks, fällige Zahlungen, finanzierbare Abwehr und Wertungsfrist
   einbeziehen. Den späteren Einbau und die Identität einer Ziehkarte
   ausschließlich zur nachträglichen Kontrolle verwenden.
3. Eine einzige abschaltbare Änderung in H prüfen. Am ersten Runner-Fenster
   den Geldvorteil, den erwarteten Verlust, die Obergrenze und eine mögliche
   Niederlage neu bestimmen. Bis zum Ende des nächsten Corp-Zugs tatsächliche
   Wertung und Abwehr prüfen. Sieger gesondert berichten. Bei 59 und 66
   muss die begründete vorsichtige Wahl erhalten bleiben.
4. Nur bei wiederholbarem Nutzen auf mindestens zwei Corp-Listen, intakten
   Gegenfällen und ausreichender Häufigkeit einen unabhängigen Vergleich
   vorbereiten. Erklärt die Änderung nur Start 50 oder reichen selbst alle
   betroffenen Niederlagen kaum für den Zielvorsprung, endet der Versuch
   ohne Übernahme. Die Etappe ist mit dokumentierter Entscheidung beendet.
   Das Spielstärkeziel bleibt bei negativem oder offenem Ergebnis unerreicht.

Review B schätzte für die ersten Gegenproben zwei bis vier Personentage.
Ein Teil davon ist erledigt. Für eine allgemeine Variante einschließlich
gezielter Prüfungen und Auswertung veranschlagte es bei positivem Befund
weitere sechs bis zwölf Personentage. Beschaffung fehlender Ausgangsdaten,
Prognoseversuch und Rechenzeit der Schlussserie sind separat zu planen.

## Paket 2 · Gemeinsame Berechnungen und Ausführung

Für den Geldvergleich aus A6 und A7 nur die benötigten gemeinsamen
Rechnungen und aus A9 den Nachweis der tatsächlichen Verwendung heranziehen.
A1, gemischte Zahlungen aus A8 und weitere Umbauten der Ausführung nur bei
belegtem Bedarf verfolgen. Für jeden Schritt gilt die
[Abnahme aus A0](#a0--handplanung-und-beobachtung-beider-varianten).
Belegte Modulfehler getrennt korrigieren. Eine neue Gewichtung von Nutzen
und Risiko als eigenen Versuch für Maestro in C untersuchen.

| Schritt | Aufgabe und Abnahme |
| --- | --- |
| A1 · Vereinfachung | Die Phase `select_agenda`, den Schutzzielvergleich und doppelte Aufrufe in `buildCorpDefenseNeeds` und `corpDefensePlacementDispositions` prüfen. Nur nachweislich wirkungslosen oder doppelten Code entfernen. |
| A6 · Agendarisiko | Für Warten und Einbau dieselbe Risikorechnung bereitstellen. Maximal erreichbare Punkte, bedingte Punkterwartung, möglicher Runner-Sieg und Wissensgrenzen bleiben getrennt verfügbar. |
| A7 · Schutz | Schutzrechnung gemeinsam nutzbar machen. Die Verteidigung behält Schutzbewertung, ICE-Zuteilung, Installation und Aktivierung. |
| A8 · Finanzierung | Geldaufträge typisiert an Zweck, Empfänger und Zahlungsweg binden. Bei identischem ersten Klick muss der richtige Folgeauftrag erhalten bleiben. |
| A9 · Ausführung | Kartenauswahlen und Reaktionen je Modul ordnen. Gespeicherte Credits und Markerbanken können gemeinsame Rechenhilfen nutzen. Die Ausführung vervollständigt ausschließlich die gebundene Auswahl. |

**Bereits geprüft und für A8 und A9 weiterzuführen.** Die ausgewiesenen
Credits enthalten bereits ausgezahlte, nur zum Einbau und zur Aktivierung
verwendbare Beträge. Die verfallen am Zugende. Die auf einer aktiven
Quelle verbleibenden Marken können dagegen beim nächsten Run noch nutzbar
sein. Die [Verteidigungssuche](../../../packages/ai/src/runtime/corp-economy/corp-defensive-draw.ts)
trennt die beiden Anteile bei der Prüfung eines bereits installierten ICE.
Sie berücksichtigt auch die [fällige Zahlung](../../../packages/ai/src/plans/corp-credit-obligation.ts).
Mit zwei freien Credits, einer fälligen Zahlung und zwei späteren
Auszahlungen zu je drei bleiben sieben für eine Aktivierung. Eine weitere
Zahlungsquelle belegt keinen eindeutigen Weg aus den gespeicherten Marken.

- A8 muss nach jeder Auszahlung prüfen, ob der Verbraucher jetzt
  eindeutig gebunden werden kann. Mit acht und neun Credits bietet
  Sumo 2008 unterschiedliche Anzahlen von Varianten. Eine zusätzliche
  Zahlweise kann auch bei festem ICE-Preis auftreten.
- Die [Engine-Auskunft](../../../packages/engine/src/game/view/corp-restricted-credit-route-quote.ts)
  über die Zahlung aus freien und ausgezahlten Mitteln kann eine dritte
  Quelle nicht ausdrücken. Bei verfügbarem Guthaben auf einer weiteren
  Karte meldet sie `consumer_invocation_not_exact`. Das gilt auch bei
  verpflichtender Beteiligung einer Agenda. Zwei freie Credits, drei
  auf Altem Serverrack und eine Auszahlung für Sumo müssen ohne Abbruch
  zur Entscheidung führen. Eine echte Zahlungswahl bleibt Aufgabe der
  Engine. Für die spätere Planung einer gemischten Zahlung muss A8 die
  weiteren Quellen und Varianten ausdrücklich binden.
- A9 muss die gewählte Variante bis zur tatsächlichen Zahlung verfolgen.
  Eine mögliche Aktivierung belegt weder ihre Auswahl noch einen
  gestoppten Run. Die fällige Zahlung am Zugende mit ausschließlich
  zweckgebundenen Mitteln ist ein eigener Regelfall der Engine.
  [Die Abrechnung](../../../packages/engine/src/game/engine-runtime-internal/turn-end-runtime-resolvers.ts#L620)
  prüft den [freien Betrag](../../../packages/engine/src/game/payment/corp-general-credit-availability.ts).
  Einbau- und Rez-Guthaben zählt zum angezeigten Gesamtbetrag und
  steht für diese Verpflichtung nicht zur Verfügung. Reicht das freie
  Guthaben nicht aus, gewinnt der Runner ohne Teilzahlung. Die [Tests
  zur Pflichtzahlung](../../../packages/engine/src/index-tests/proteus/corp-asset-upgrade-utility.test.ts)
  vergleichen Vorschau, Zahlung, Rest, Sieger und Replay.

Die [gemeinsame Auskunft über freies Guthaben](../../../packages/ai/src/plans/corp-credit-obligation.ts)
dient der Bedarfsermittlung, der Finanzierung und der Prüfung des
Auftrags. Die [Restzugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts)
schützt den fälligen freien Betrag auch nach einem Einbau oder einer
Aktivierung. Verbrauchte Zweckmittel stehen im nächsten Schritt nicht
erneut zur Verfügung. Mit einem freien und drei zweckgebundenen Credits
bei einem fälligen Credit holen beide Verfahren vor einer kostenpflichtigen
Entwicklung Geld. Mit zwei freien Credits bleiben Entwicklung und
Wertung möglich. Für A8 die spätere Aktivierung neu vorbereiteter Marken
und die Wahl zwischen mehreren Zahlungswegen gesondert nachweisen.

## Phasen C und D · Maestro schrittweise ändern

### C · Zuerst die nötige Bewertung prüfen

Der [erste C3-Versuch](meister-geldzuege.md) ist abgeschlossen.
Offene Folgen bleiben bei anderen Planvergleichen zu prüfen.
Auch eine gelernte Prognose muss vergleichbare Zeiträume
und Unsicherheit ausweisen. Die Werte aus C1, C2 und C4 bei Bedarf als
erklärbare Merkmale prüfen. Weitere von Hand gesetzte Gewichte zurückstellen.
Verändert ein Baustein selbst eine Wahl, erhält er einen eigenen
[Spielstärkenvergleich](#spielstärkenvergleich-und-entscheidung).

| Schritt | Voraussetzung | Abnahme |
| --- | --- | --- |
| C1 · Einnahmen | Belegte Erträge und Kosten | Künftige Nettoerträge installierter Karten, verbleibende Zeit und Zerstörungsrisiko berücksichtigen. |
| C2 · ICE-Wirkung | A6 und A7 | Verhinderten Agendaverlust mit bezahlbarem ICE und sichtbaren Runner-Mitteln abschätzen. Ein passender Brecher oder ein fehlender Credit muss das Ergebnis ändern können. |
| C3 · Offene Folgen | Bei entscheidender Unsicherheit vor der betroffenen Öffnung | Nur [vergleichbare Zeiträume](corp-linear-evaluation.md#wie-offene-folgen-vergleichbar-werden) gegenüberstellen. Unsicherheit ausweisen. Fehlt eine gemeinsame Grundlage, bleibt der Vergleich offen. |
| C4 · Gemeinsame Skala | A6 | Beiträge in Agendapunkten vergleichbar machen. Risiko nur einmal anrechnen. Die getrennten Risikowerte aus A6 und zwingende Schutzfälle bleiben sichtbar. |
| C5 · Handplanung | A7 | Die Handplanung von Maestro nutzt dieselbe Schutzrechnung wie die Verteidigung. Mit gleichem ICE-Bestand und unterschiedlicher Schutzwirkung gegenprüfen. |

**Kontrollen für C2 und C4.** Eine [Zugriffsobergrenze](corp-agenda-risk-projection.md#native-abnahme-und-modellgrenzen)
belegt keine sichere Niederlage. Droht bei sechs Punkten auf beiden Seiten
auf jedem Weg ein Diebstahlsieg, muss ein finanzierter eigener Wertungsversuch
im Vergleich bleiben. Bei einem zweiten Run auf F&E berücksichtigen, ob der
Runner [dieselben oder neue Karten sieht](corp-decision-diagnostics.md#forschung-und-entwicklung-gegen-einen-sieg-im-folgezug).

Die **83 % und 42 %** aus der Vorlage sind vereinfachte Rechenbeispiele.
Ein zusätzlicher Agendapunkt bringt in der [Projektbewertung](../../../packages/ai/src/corp/score/score-plan-module.ts#L151)
20 Einheiten, in der [Zuglinie](../../../packages/ai/src/corp/score/corp-agenda-turn-planning.ts#L568)
10. Bei [24 Einheiten je bedingt erwartetem Verlustpunkt](../../../packages/ai/src/corp/score/score-route-risk.ts#L10)
ergeben sich ohne Rundung `20 / 24 ≈ 83 %` und `10 / 24 ≈ 42 %`, sofern
nur ein zusätzlicher Punkt gefährdet ist und alle übrigen Beiträge gleich
bleiben. Die erste Rechnung betrachtet die Änderung gegenüber dem Warten,
die zweite das Risiko am Ende. Die Quotienten dienen der Prüfung der
Gewichtung und geben keine allgemeinen Zugriffsschwellen vor.

#### Vapor Ops als Referenzfall für die Vorschau

[FB-09](../deck-library/first-blood-fb-09.md#korp) belegt die vorhandenen
Partner, Quellen und den Handbestand. Oldboy und Maestro lesen das
Playbook. Maestro erhält außerdem die möglichen Kombinationen. Bei nur
einer zugelassenen Option blieb die Prüfung der konkurrierenden Nutzung
aus. Diese Listeninformationen wiederverwenden. Die [Gegenprobe mit zwei eigenen Listen](../deck-library/first-blood-fb-14-deckwissen.md#eigene-listen-und-gegenproben)
bestätigt den Unterschied zwischen Reservekopie und aktuellem Vorrat.
Die offene Frage betrifft die Zulassung der Auszahlung und die Bewertung
beider Angebote.

Bei Änderungen an Maestros Vorschau den [gemeinsamen Fall mit First Blood](../deck-library/first-blood-phase-2-review.md#korp)
mit zwei und drei Klicks prüfen. Im Befund von FB-07 (`f719253225`)
übertrugen Oldboy und Maestro beide Marker auf *Corporate War*. Maestros
Vergleich meldete `priority` mit einer Option ohne Wert. In der separaten
Vorschau war Entwickeln bekannt, Auszahlung und Transfer lieferten
`outside_forecast`.

Je Verwendung das legale Angebot, die Zulassung, die direkte Vorschau und
den tatsächlichen Vergleich bis zur ausgeführten Aktion unterscheiden.
Die verbrauchten Marker und verbleibenden Mittel nachweisen. Eine
Kontextabfrage oder ein ausgeführter Transfer belegt keinen Wertvergleich.
Für einen Vergleich der freien Wahl mit und ohne ein
[zusätzliches Deckmerkmal](../deck-library/projekt-first-blood-phase-2.md#fb-11--zusätzliches-deckwissen-bei-der-korp)
muss Maestro mindestens zwei Verwendungen
derselben Marker tatsächlich bewertet haben. Diesen Nachweis führt
Meister und gibt ihn an FB-14 weiter. Die fachliche Prüfung der
Listeninformation kann vorher erfolgen. Bis zum Vergleich bleibt
ihr Nutzen für die Wahl offen. Vorrang und Zahlungsbedarf bei der
Referenzprüfung unverändert lassen.

### D · Auswahl nach dem Befund aus B2

**Den ersten wirksamen Ausschluss finden.** 461 bewertete Fälle entsprechen
12,2 % der 3.783 Fenster ohne reine Zugabschlüsse und 44,6 % der 1.034
tatsächlichen Vergleiche. Berechtigte Bindungen bleiben bestehen.
Eine feste Zielquote entfällt. Nur 20 der 573 offenen Vergleiche melden ausdrücklich
eine Suchgrenze. In 437 von 473 P3-Kollisionen bei H war der Einbau bereits
vorher ausgeschieden. Vorrang und Suchtiefe daher nur am belegten Engpass
ändern. Ein zusätzlicher Einstieg aus den legalen Aktionen braucht einen
ausführbaren Plan mit Ort, Finanzierung und Fortsetzung.

Jede strategische Öffnung nur für Maestro vorsehen und einzeln abschaltbar machen. Vorher
festhalten, welche Entscheidung sich ändern soll und in welchem Gegenfall
die bisherige Wahl richtig bleibt. Die Reihenfolge folgt der Messung.
**D1a geht D1b voraus. D6 kommt zuletzt.**

| Schritt | Wann und was ändern | Woran die Wirkung erkennbar ist |
| --- | --- | --- |
| D1a · Angebot | Bei vorzeitig verworfenen Einbauten ausführbare Wege versuchsweise anbieten. Für einen Wertvergleich die benötigte gemeinsame Skala aus C4 sichern. Alle späteren Risikogrenzen bleiben gleich. | Der Einbau erreicht den Vergleich. Bericht zeigt, ob er gewinnt oder an welcher späteren Prüfung er scheitert. |
| D1b · Risikogrenze | Nur bei belegter Sperre mit demselben Angebot wie in D1a prüfen, ob ein höheres Maximum als Kosten berücksichtigt werden kann. | Nur die Behandlung von [`higher_maximum`](../../../packages/ai/src/simulation/corp-plan-ranking.ts#L63) ändert sich. Schutz vor siegbringendem Diebstahl, neu eröffneter Sieggefahr und ungedeckter Finanzierung bleibt erhalten. |
| D2 · Zentralenschutz | Bei belegter Verdrängung den gewöhnlichen Schutz von HQ und F&E gegen einen Agendaeinbau abwägen. Die dafür benötigte Schutzwirkung aus C2 belegen. | Ohne echte Frist kann die Wertung gewinnen. Erforderliche Abwehr einer unmittelbar drohenden Niederlage bleibt bindend. |
| D3 · Wirtschaft | Nach C1 bei verlorenen Einnahmewegen die freiwillige Reserve als Kosten bewerten und gefährdete Quellen anbieten. | Unterschiedlich große Lücken beeinflussen den Vergleich. Fällige Zahlungen bleiben gedeckt. |
| D4 · Fort | Bei nachgewiesenem Ausbaubedarf mehrere Orte und weitere Ausbauschritte vergleichen. | Der alternative Ort oder Folgeschritt wird tatsächlich nutzbar. Laufende Zusagen an eine Agenda bleiben erhalten. |
| D5 · Hand | Bei unterlassener Suche eine passendere Agenda auch mit unbrauchbarer Agenda in HQ suchen lassen. Überbestand an die Wertung melden. Bei geänderter Schutzbewertung zuvor C5. | Wertbarkeit und Zweck der Suche sind belegt. Pflichtziehen und Handgrenze bleiben gewahrt. |
| D6 · Verbleibender Vorrang | Nach den relevanten Einzelversuchen anhand von A5 und B1 nur nachgewiesene Rangsperren in Maestro lösen. | P3 bleibt für echte Fristen. Bei gleicher Pflichtlage darf allein P4, P5 oder P6 keine sonst vergleichbare Alternative verdrängen. Ohne verbleibenden Befund entfällt der Eingriff. |

Bei D1a auch verlorene Wechsel erfassen, etwa wenn ein neues Spitzenangebot
später an `different_projects` scheitert und der zweite Platz nicht nachrückt.
In der Panzer-Eröffnung 24 verdrängt eine zugelassene Suche über
`funded_search_first` sechs Finanzierungswege für drei ICE an je zwei
Zentralen, obwohl die Suche anschließend unterliegt. Bei D5 die
Suchzulassung und den Aufschub der Verteidigung getrennt prüfen.
Tatsächliche Agendazahl und entfallene Schutzaufträge erfassen.

**Zusammenwirken von D1 und D2.** Bei beiden Befunden zunächst die
Einzeleffekte festhalten. Dann denselben Fall mit zusätzlichem Einbauangebot
und gelockertem gewöhnlichem Zentralenschutz prüfen. Die Risikogrenze dabei
konstant halten. So lässt sich erkennen, ob erst beide Änderungen zusammen
eine Wahl ermöglichen. Die [spätere Risikoprüfung](../../../packages/ai/src/simulation/corp-plan-ranking.ts#L208)
aus D1b erhält ihren eigenen Vergleich.

**Vor D6** für jeden betroffenen Weg die Stelle des Ausschlusses belegen.
Die [Zugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts#L1373)
ordnet nach Pflichten und Rang vor dem Zahlenwert. Im [freien Vergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
konkurrieren P4 bis P6 bei gleicher Pflichtlage bereits heute. Für P3 gibt
es begrenzte Ausnahmen. Echte Pflichten einschließlich P0 bis P2, gültige
Bindungen, unbekannte Folgen und ausgeschöpftes Suchbudget getrennt
ausweisen. Die [Restzugsuche](../../../packages/ai/src/plans/turn-remainder-search.ts#L178)
mit 128 Knoten, 32 Zweigen und acht Linien je Partition getrennt von der
[H-Vorschau](../../../packages/ai/src/plans/corp-position-search.ts#L173)
mit 24 Projektionen, drei Fortsetzungen und vier Schritten je Weg prüfen.
Die [gemeinsamen Prioritätsregeln](planning-architecture.md#111-lexikografische-prioritätsklassen)
für Oldboy und Runner bleiben unverändert.

### Spielstärkenvergleich und Entscheidung

**Erst nach positiver Vorprüfung.** Die 79 B2-Paare und die gezielten
Gegenproben sind Entwicklungsdaten. Die Reviews schlugen 240 Starts für
eine begrenzte Entscheidung oder 400 für einen breiteren Familienvergleich
vor. Claude weist zu Recht auf die geringe Nachweischance kleiner Effekte
hin. Den Umfang an der tatsächlichen Wechselrate zwischen Kandidat und
bisherigem H sowie der angestrebten Aussage ausrichten.

| Rechenbeispiel bei einem wahren Plus von 3 Prozentpunkten | Positiver Unterschied nachweisbar | Zusätzlich mindestens 3 Punkte beobachtet |
| --- | ---: | ---: |
| 240 Starts, Wechselrate 5/79 | 36,8 % | 36,1 % |
| 550 Starts, Wechselrate 5/79 | 76,7 % | 49,6 % |
| 1.300 Starts, Wechselrate 15 % | 78,1 % | 51,4 % |

Die Rechnung verwendet unabhängige Paare und den exakten zweiseitigen
Vorzeichentest bei 5 % Fehlerniveau. Die Wechselrate 5/79 stammt aus
H gegen Oldboy. Die künftige Rate ist offen. Die letzte Spalte verlangt
zusätzlich einen beobachteten Mindestgewinn. Familienabhängigkeiten und
weitere Abnahmekriterien sind in beiden Spalten unberücksichtigt.
Die Zahlen dienen der Planung. 240 Starts können eine kleine Verbesserung
leicht übersehen. 1.300 Starts mit drei Fassungen ergeben allein für die
Schlussprüfung 3.900 Partien.

1. **Vorab festlegen.** Die bisherige Maestro-Fassung als Referenz sichern.
   Deckfamilien beider Seiten, Paarungen, Startzahl, Mindestgewinn,
   Unsicherheitsmaß, Zeitbudget und allenfalls eine geplante Verlängerung
   mit zugehöriger Entscheidungsregel festlegen. Ähnliche Listen gemeinsam
   behandeln. Möglichst viele von der Entwicklung getrennte Familien
   beider Seiten einbeziehen. Die unabhängigen Prüfsätze für Lernen
   und FB-06 schützen.
2. **Frei spielen.** Die neue und die bisherige Maestro-Fassung sowie
   Oldboy von Beginn an frei auf denselben frischen Starts gegen dieselbe
   Runner-Fassung spielen lassen. Alle drei Partien je Start zusammen
   auswerten. Reihenfolge der Varianten wechseln. Ausfälle ohne Ersatz
   und unvollständige Dreier separat erklären. Replay und StateHash gemäß
   den jeweiligen Prüfverträgen erhalten. Detaildiagnosen gezielt zuschalten.
3. **Wirkung beurteilen.** Maßgeblich ist die Änderung der Corp-Siegquote
   gegenüber dem bisherigen Maestro. Zusätzliche Siege und Niederlagen
   getrennt zählen, den Vergleich zu Oldboy ebenfalls ausweisen. Nach
   Deckfamilien auf Rückschritte prüfen. Eigene und gestohlene Punkte sowie
   Entscheidungszeit helfen bei der Erklärung. Grenzen der Aussage nach
   Weglassen einzelner Familien und nach Runner-Siegweg ausweisen. In B2
   lagen selbst bei 54 identischen Befehlsfolgen die 95. Perzentile der
   Entscheidungszeiten bei 163 ms für Oldboy und 651 ms für H. Unter
   gleicher Last erneut messen. Als Vorschlag höchstens 10 % Mehrzeit
   am 95. Perzentil gegenüber bisherigem H einplanen.
4. **Entscheiden.** Einen Vorteil nach dem vorab festgelegten Maßstab auf
   frischen Starts bestätigen. Bei Nachteil die Änderung zurückstellen
   und die Ursache prüfen. Bei unklarem Ergebnis nur nach dem vorab
   festgelegten Verfahren erweitern, andernfalls bleibt der bisherige
   Stand bestehen. Ungeklärte Ausfälle und kritische Rückschritte bei
   Sicht, Legalität, Fristen, Bindungen oder Replay schließen die Übernahme
   aus. Ein Wechsel der Voreinstellung braucht eine eigene Entscheidung
   auf Grundlage des Vergleichs mit Oldboy.

**Warum der Gegner zählt.** In der [gemeinsamen Auswertung mit First Blood](../deck-library/projekt-first-blood.md#schlechte-publicity-im-decklabor)
gewann die Corp 42,3 % von 17.499 Bot-Partien. Ohne die sechs Runner-Listen
mit besonders vielen Faked Hit lag der Anteil bei 37,8 %. Schon die
Zusammensetzung der Stichprobe verschiebt den Wert um 4,5 Prozentpunkte.
Deshalb die Vergleiche paaren und die zusätzliche Prüfung gegen einen
verbesserten Runner-Bot gesondert berichten.

Bei 80 vollständigen Paaren entspricht ein zusätzlicher Sieg 1,25
Prozentpunkten. Ein einzelner Siegerwechsel genügt für eine Übernahme
nicht. Die drei Prozentpunkte aus dem [Lernnachweis](corp-learning-plan.md#5-spielstärke-unabhängig-prüfen)
gelten für das gelernte Modell gegen die deterministische Referenz.
Der unabhängige Lerntestsatz bleibt von Diagnose, Entwicklung und
Bestätigung der Maestro-Schritte getrennt.

## Phase E · Lernen

### Stellungsprognose ohne Eingriff

**[Schritt 3a](learned-evaluation.md#3a-optionale-stellungsbewertung) ist
für diesen Versuch ausgewertet.** Wie gut lässt sich vor der Entscheidung
aus Corp-Sicht vorhersagen, welche Seite bei bisheriger Spielweise gewinnt?
Die [Messung an 200 Starts](meister-stellungsprognose.md) beantwortet
das unabhängig vom Geldvergleich. In der Schlussgruppe lieferten 37
von 40 Partien insgesamt 230 freie erste Wahlen. Der Brier-Fehler
betrug 0,1448 für die Grundwerte, 0,1651 für die vollständige lineare
Prognose und 0,1638 für die Bäume. Der isolierte Zusatz aus First Blood
erhöhte den Fehler der linearen Prognose auf 0,1688. Die Unsicherheit
umfasst auch einen kleinen Vorteil. Die Schlussgruppe enthält nur
drei Corp-Familien. Weitere Merkmale von First Blood bleiben ungeprüft.

Claude berichtet für Entscheidungsbäume auf unbekannten Listen beider
Seiten eine Trennschärfe (AUC) von 0,78 bis 0,81, früh im Spiel rund 0,65.
Die genauen Aufteilungen und der Auswertungscode fehlten im Review.
Unsere eigene Gegenrechnung zählt die Differenz der [Züge mit Agendaerfolg](../../../packages/ai/src/deck-performance.ts#L173)
für Corp und Runner. Ohne Training erreicht sie nach acht Einzelzügen
0,622 bei 16.328 noch laufenden Partien und nach 28 Einzelzügen 0,780 bei
10.719 Partien. Diese Stichproben sind mit Claudes Gesamtwert nicht direkt
vergleichbar. Maßgeblich ist der Zusatznutzen **vor einer strittigen Wahl**.

1. **Erfassen.** Im Simulator mit [`corpPositionCapture`](learned-evaluation.md#1a-ein-beispiel-eindeutig-definieren)
   zunächst die erste reguläre Corp-Hauptentscheidung je Zug ohne offene
   Auswahl verwenden. Der [Beobachter](../../../packages/ai/src/simulation/corp-position-recorder.ts#L132)
   überspringt weitere Entscheidungen desselben Zugs. Ergänzende Messungen
   vor späteren freien Wahlen gesondert kennzeichnen. Sieger erst nach
   Abschluss zuordnen. Historische Zugsummen separat auswerten.
2. **Trennen.** Alle Zeitpunkte, Wiederholungen und Verzweigungen eines
   Ursprungs zusammenhalten. Deckfamilien beider Seiten zurückhalten.
   Training, Modellwahl und letzte Prüfung trennen. Keine Listenkennungen,
   Seeds, für die Corp verborgenen Informationen oder späteren Aktionen
   als Merkmale.
3. **Vergleichen.** Als mögliche Prüfpunkte 200, 500 und 1.000 frische
   Entwicklungspartien vorsehen. Auf identischen Stellungen die Prognose
   aus Punkten, Credits und Zugnummer mit einem linearen Modell über alle
   [Stellungsmerkmale](../../../packages/ai/src/simulation/corp-position-features.ts#L71),
   Entscheidungsbäumen und optional einem kleinen Netz vergleichen. Die
   heutige Formel nur auf vergleichbaren Stellungen und nach Kalibrierung
   auf Trainingsdaten als Gewinnwahrscheinlichkeit heranziehen.
4. **Zusatznutzen von First Blood messen.** Zwei Varianten desselben
   Modelltyps auf identischen Trainingsdaten anlernen und auf denselben
   zurückgehaltenen Stellungen prüfen. Nur eine Variante erhält ein
   zusätzliches Merkmal, etwa ob die gebundene eigene Liste Ersatz für
   eine Markerquelle enthält. Decks, übrige Merkmale, Trainingsbudget und
   Gewichtung bleiben gleich. Auf unbekannten Deckfamilien vor freien
   Entscheidungen den Unterschied in Brier-Score, Kalibrierung und AUC
   ausweisen. Fehlt ein belastbares Zusatzmerkmal, bleibt dieser Vergleich
   offen. Die Grundprognose kann separat abgeschlossen werden.
5. **Entscheiden.** Prognosefehler (Brier-Score), Kalibrierung und AUC
   nach Spielphase und Familie ausweisen. Jede Partie gleich gewichten.
   Vorab den erforderlichen Zusatznutzen bestimmen. Ohne stabilen Vorteil
   auf fremden Familien vor relevanten Entscheidungen endet der Versuch.
   Bei Gleichstand das einfachere Modell wählen. Zusätzliche Daten nur
   bei erkennbarem Erkenntnisgewinn einplanen.

### Gelernte Bewertung von Angeboten

Eine gute Siegerprognose lässt die bessere Handlung offen. Vor einer
Wahl ist der Stellungsvektor für alle Angebote derselbe. Erst vergleichbare
Folgestellungen oder eine eigene Schätzung je Handlung unterscheiden
beispielsweise Ziehen und Grundgeld. C3 bleibt dafür maßgeblich.

- **Angebot und Bewertung trennen.** Dieselbe Stellung mit bisherigem und
  erweitertem Angebot jeweils mit bisheriger und neuer Bewertung prüfen.
  Diese vier Kombinationen zeigen, ob ein Weg fehlt, falsch bewertet wird
  oder erst beide Änderungen gemeinsam helfen. D1a und D2 einzeln schalten.
  Die tatsächliche Ausführung und Mittelbindung gesondert kontrollieren.
- **Gegenproben paaren.** Nur eine freie Entscheidung variieren, danach
  beide Seiten frei spielen lassen. Für jeden Weg dieselben zulässigen
  verdeckten Ausgangslagen verwenden. Bekannte Karten, bisherige Ereignisse,
  Corp-Sicht und legale Angebote müssen zusammenpassen. Vorher belegen,
  dass sich solche Varianten regelgerecht erzeugen und wiederholen lassen.
  20 Paare je Stellung sind eine Vorprobe. Ein Nettosieg verschiebt die
  Differenz bereits um fünf Prozentpunkte. Unklare Fälle offenlassen.
  100 bis 200 Stellungen mit je zwei Wegen und 20 Paaren erfordern bereits
  4.000 bis 8.000 Teilpartien. Vor einer Ausweitung den Aufwand messen.
- **Training getrennt entscheiden.** Die Sammlung von G2-Paaren bleibt
  zurückgestellt. Bei DOT-001 standen 75 gültigen Ursprüngen 91 Gegenwege
  und sieben Ursprünge mit Siegerwechsel gegenüber. Erst bei ausreichenden
  ausführbaren Alternativen und vergleichbaren Folgen den
  [neuen Pilotversuch](corp-learning-plan.md#3-einen-neuen-pilotversuch-vorbereiten)
  prüfen. Für die gelernte Planwahl gilt weiter der lineare Einstieg.
  Ein [Netz zur Planwahl](corp-learning-plan.md#6-netz-und-runner-nach-dem-corp-vergleich)
  braucht wiederkehrende, belegte Fehler des linearen Modells.

Der Zugplaner wahrt Pflichten, wählt den Weg und bindet die Ausführung.
Die Engine prüft jede reale Aktion.

**Austauschbare Bewertung.** Der [vorhandene Bewerter](../../../packages/ai/src/plans/corp-strategy-choice.ts#L153)
erhält die Stellung aus Corp-Sicht und die angebotenen Wege. Er liefert
für jeden Eintrag einen Wert. [Maestro H](../../../packages/ai/src/plans/corp-strategy-choice.ts#L695)
kann auch bei nur teilweise bewerteten Angeboten wechseln. Beim Vergleich
verschiedener Modelle müssen dieselben Angebote, Informationen, Fristen und
Suchgrenzen gelten. Für eine unbekannte Ziehkarte bleibt erkennbar, welche
Folgen offen sind. Ein fehlender Wert darf nicht als null in die Rangfolge
eingehen. Zuerst die Bewertungen auf denselben aufgezeichneten Entscheidungen
vergleichen, danach den Nutzen in frei gespielten Partien prüfen.

## Fehler in gemeinsamen Planmodulen

Ein nachgewiesener Fehler in einem Planmodul darf an seiner Quelle für
Oldboy und Maestro korrigiert werden. Dass Oldboy mit den korrigierten
Angeboten oder Fakten anders handelt, erfordert keine erneute Freigabe.
Seine Regeln für Vorrang, Abwägung und Auswahl bleiben bestehen.

Beispiel für die Grenze ist ein über das Archiv möglicher Zugriff auf HQ.
Übersieht die Risikorechnung diesen aus Corp-Sicht sichtbaren Weg und
meldet fälschlich null erreichbare Punkte, ist das ein Sachfehler.
Wie viel Risiko die Corp im Gegenzug für eine frühere Wertung akzeptiert,
ist eine strategische Entscheidung. Diese Abwägung wird nur in Maestro erprobt.

1. Fehler mit einer legalen Folge und einem unterscheidenden Gegenfall
   belegen. Die damalige Sicht der Corp bestimmt, was sie erkennen konnte.
2. Korrektur separat von Beobachtung, Umordnung und Strategieänderungen
   prüfen und committen. Für beide Varianten die erste abweichende Wahl
   bis zur korrigierten Eingabe und zur tatsächlichen Folge zurückverfolgen.
3. Beide Varianten auf demselben korrigierten Modulstand vergleichen.
   Betroffene Messungen erneuern und frühere Ergebnisse ihrem Stand zuordnen.
   Den Gewinn durch die gemeinsame Korrektur getrennt vom zusätzlichen
   Nutzen der Maestro-Bewertung ausweisen.

## Offene Entscheidungen

- **Verlorene Agendaangebote.** Den ersten belegten Ausschluss und
  die Folgen einer zusätzlichen zulässigen Wahl zusammen bewerten.
- **Mehrwert von Deckwissen.** Die nachträgliche Auswertung mit FB-03
  ergab Phasenhinweise für zwei der acht Corp-Listen aus B2 und keine
  der vier Runner-Listen. Der Bot nutzte diese Hinweise nicht. Alle fünf
  Siegerwechsel lagen außerhalb dieser beiden Corp-Listen. Bei C7 und C8
  verloren beide Verfahren alle 19 vollständigen Paare. In 15 blieben
  beide ohne Punkt. Deckstärke, Paarung und gemeinsamer Planungsfehler
  bleiben mögliche Erklärungen. Den Prognosegewinn aus Phase E und die
  Wirkung auf die Planwahl getrennt beurteilen. Für die [Wahl mit und
  ohne Zusatzwissen](../deck-library/projekt-first-blood-phase-2.md#vergleich-für-zusätzliches-deckwissen)
  bei gleichem Planverfahren nur ein Merkmal über Partner oder Ersatz
  variieren. Bei Vapor Ops gilt die [Voraussetzung für den Entscheidungsvergleich](#vapor-ops-als-referenzfall-für-die-vorschau).
- Beim [Decklabor](../../../scripts/deck-lab/capture-worker.mjs#L11) ist die
  Aufzeichnung ausgeführter Aktionen belegt. Ob sich dort auch verworfene
  Angebote erfassen lassen, separat klären. Der Simulator trägt die Messung.
- **Vor der Schlussmessung** die erreichte Wechselrate und die Kosten der
  Variante erheben. Davon hängen Zahl der Starts, Familien und Zeitbudget ab.

Für die Umsetzung gelten die [KI-Paketregeln](../../../packages/ai/AGENTS.md)
und die [lokalen Projektregeln](../../../AGENTS.md#git-und-lokale-artefakte).
Die Planung erteilt keine Freigabe zur Integration.

## Eingereichte Vorlagen

Die beiden Quellen vom 25.12.2026 stehen hier im Wortlaut mit angepassten
Überschriftenebenen. Die vier genannten Einzelprüfungen und zwei Entwürfe
liegen im geprüften Checkout nicht vor. Die folgenden Originaltexte dienen
als Quellen für Befunde, technische Fundstellen und Testhinweise.

<details>
<summary>Strategie, Probleme und ursprüngliche Entscheidungstabelle</summary>

## Corp-KI verbessern: Probleme, Strategie und Schritte

Stand: 25.12.2026

### Kurzfassung

**Die Corp-KI spielt zu defensiv, weil riskante Möglichkeiten wegfallen, bevor sie verglichen werden.** Die Wertung lehnt sie ab, die Verteidigung bekommt Vorrang, und Maestro sieht nur noch den Rest.

**Richtung:** Die Angebotsmodule sollen Möglichkeiten mit Kosten und Risiko liefern. Maestro soll sie anhand der Stellung nach dem Zug vergleichen. An dieser Stelle kann später ein neuronales Netz entscheiden.

**Strategie:** erst sichtbar machen, was die KI auslässt. Dann messen, dann die Bewertung ergänzen, dann Maestro schrittweise öffnen. Oldboy bleibt unverändert als Vergleich.

**Nächster Schritt:** ein gemeinsames Format für Ablehnungsgründe (A0). Es ändert nichts am Spiel und ist die Grundlage der Messung.

Die Befunde stammen aus dem Lesen des Codes von fünf Corp-Modulen. Wie oft sie im Spiel vorkommen und wie viel Spielstärke sie kosten, ist noch nicht gemessen.

### Die Probleme

Die ersten drei Probleme erklären die defensive Spielweise vermutlich am stärksten. Sie wirken zusammen: Nur eines davon zu lösen, reicht nicht.

| Nr. | Problem | Was dadurch passiert | Wo |
| --- | --- | --- | --- |
| 1 | „Geht nicht“ und „will ich nicht“ sind vermischt | Ein bezahlbarer, aber riskanter Agendaeinbau verschwindet genauso wie ein unmöglicher | Wertung |
| 2 | Fester Vorrang ersetzt die Abwägung | Nützlicher Schutz für HQ oder F&E bekommt oft P3 und schlägt einen normalen Agendaeinbau mit P4, egal wie viele Punkte auf dem Spiel stehen | Verteidigung, P-Klassen |
| 3 | Maestro entscheidet zu spät | Es vergleicht meist nur, was in P4 bis P6 übrig ist. Riskantere Einbauten sperrt es zum Teil selbst | Maestro |
| 4 | Dieselbe Sache wird mehrfach verschieden bewertet | Ein zusätzlicher Agendapunkt lohnt sich nach einer Formel bis etwa 83 % Zugriffsrisiko, nach einer anderen bis etwa 42 % | Wertung, Verteidigung, Hand |
| 5 | Beim Geld gelten Verbote statt Preise | Ein fehlender Credit an der Schutzreserve verbietet einen Einbau genauso wie fünf. Laufende Einnahmen zählen meist nur hinter nachweislich dichtem Schutz | Wirtschaft |
| 6 | Fort und Nachschub kommen zu kurz | Der Fortausbau steht immer auf P6, mit einem Ziel und höchstens einer Aktion je Zug. Gezielt gesucht wird eine Agenda nur, wenn keine in HQ oder einem Außenfort liegt | Fort, Hand |
| 7 | Die Stellungsbewertung ist unvollständig | Künftige Einnahmen fehlen, ICE zählt stark nach Anzahl, und bei unbekannten Folgen entfällt der Vergleich nach Stellung | Maestro |
| 8 | Module tun zu viel | Die Verteidigung hat über 40.000 Zeilen. Planung, Rechnung und einzelne Kartenauswahlen sind vermischt, die Module hängen im Kreis voneinander ab | vor allem Verteidigung |
| 9 | Wir wissen nicht, was am meisten kostet | Ohne Zahlen wäre jede Lockerung geraten | alle |

### Die Richtung

Module sollen anbieten, nicht vorentscheiden. Entschieden wird an einer Stelle, mit einer Bewertung.

**Zielbild (im Original als Bild), Ablauf von oben nach unten:**

1. Angebotsmodule: Was geht, was kostet es, welche Frist, welches Risiko? Bedenken reisen mit, statt das Angebot zu streichen.
2. Pflichten sortieren vorab: Regelzwang, Sieg, drohende Niederlage, fällige Zahlung.
3. Maestro, die Metaebene: vergleicht die Stellung nach dem Zug auf einer Skala. Hier kann später ein neuronales Netz sitzen.
4. Ausführung: Kartenauswahlen und Reaktionen zum gewählten Plan.

Hilfsmodule (Schutz, Risiko, Geldwege, Ertrag) liefern Zahlen an die Angebotsmodule und an Maestro.

Hilfsmodule · Schutz, Risiko, · Geldwege, Ertrag\
Angebotsmodule · Was geht, was kostet es, welche Frist, welches Risiko? · Bedenken reisen mit, statt das Angebot zu streichen\
Pflichten sortieren vorab · Regelzwang, Sieg, drohende Niederlage, fällige Zahlung\
Maestro, die Metaebene · Vergleicht die Stellung nach dem Zug auf einer Skala · Hier kann später ein neuronales Netz sitzen\
Ausführung · Kartenauswahlen und Reaktionen zum gewählten Plan

#### Drei Rollen, drei Begriffe

- **Angebotsmodule** schlagen Vorgehensweisen vor, auch über mehrere Züge. Sie kennen das Ziel und den Fortschritt eines Vorhabens. Dazu gehören Wertung, Verteidigung, Wirtschaft, Fort und Hand.
- **Hilfsmodule** beantworten eine Rechenfrage zu einem Vorschlag, etwa zum Zugriffsrisiko. Sie schlagen nichts vor und entscheiden nichts. Was ausgelagert wird, wird Hilfsmodul.
- **Maestro** ist die Metaebene und entscheidet, auch darüber, ob ein laufendes Vorhaben weitergeht.

Im Code heißen die Angebotsmodule weiterhin Planmodule. Umbenannt wird nichts.

#### Was ein Angebotsmodul weglassen darf

1. was unmöglich ist
2. was eine Pflicht verletzt
3. was eindeutig schlechter ist als ein anderes eigenes Angebot, etwa gleiche Wirkung zu höheren Kosten

„Zu riskant“ ist kein Ausschlussgrund, sondern eine Angabe zum Angebot. Weil Maestro nur begrenzt viele Schritte vorausprüfen kann, liefert ein Modul bei zu vielen Möglichkeiten möglichst verschiedene statt nur seine Favoriten.

#### Was aus den P-Klassen wird

**P-Klassen gelten nur noch für Pflichten.** P0 bis P2 bleiben fest, wenn wirklich Regelzwang, Sieg oder drohende Niederlage dahintersteht. P3 gilt nur für echte Fristen. P4 bis P6 entfallen in Maestro als Rangfolge.

#### Was sich in den Modulen ändert

| Modul | Behält | Muss sich ändern | Gibt ab |
| --- | --- | --- | --- |
| Wertung | Agendaprojekte, Fristen, Abschluss | Riskante Einbauten mit Bedenken anbieten statt streichen | Risikorechnung, Kartenauswahlen, Markerbank |
| Verteidigung | ICE-Zuteilung, Aktivierung | Mehrere Schutzwege anbieten und den verhinderten Punktverlust nennen | Schutzrechnung, Kartenreaktionen |
| Wirtschaft | Geldwege, Einnahmequellen | Angreifbare Einnahmen mit Risiko anbieten, Reserve als Preis behandeln | Kartenauswahlen, gespeicherte Credits |
| Fort | Ort, Zustand, Ausbaubedarf | Mehrere Orte und Ausbauschritte zum Vergleich stellen | nichts, ist Vorbild für die Aufgabenteilung |
| Hand | Handgrenze, Pflichtziehen, Ziehwege | Agendasuche erweitern, zu viele Agenden in HQ melden | eigene Schutzformel, Kartenauswahlen |
| Maestro | gemeinsamer Vergleich | Mehr Angebote erhalten, Bewertung vervollständigen | nichts |

### Die Strategie

Wir ändern das Spielverhalten erst, wenn Zahlen zeigen, wo es sich lohnt.

**Fünf Phasen (im Original als Bild):**

1. A: Sichtbar machen und ordnen. Tor: Die KI spielt exakt gleich.
2. B: Messen. Tor: Die Hauptursache steht fest.
3. C: Bewertung ergänzen.
4. D: Maestro öffnen, immer nur eine Änderung, dann vergleichen.
5. E: Lernen, erst linear, dann neuronales Netz.

A und B stehen jetzt schon fest und haben keinen Einfluss auf das Spiel. C bis E richten sich nach B. Dabei ändert sich nur Maestro, Oldboy bleibt gleich.

A Sichtbar machen und ordnen · Ablehnungsgründe melden, Rechnungen auslagern\
Tor: KI spielt exakt gleich\
B Messen · Zählen, was warum ausgelassen wird\
Tor: Hauptursache steht fest\
C Bewertung ergänzen · Einnahmen, ICE-Wirkung, Unbekanntes, eine Skala\
D Maestro öffnen · Immer nur eine Änderung, dann vergleichen\
E Lernen · Erst linear, dann neuronales Netz\
Steht jetzt schon fest · Kein Einfluss auf das Spiel\
Richtet sich nach B · Nur Maestro ändert sich, · Oldboy bleibt gleich

Dafür gelten sechs Grundsätze:

1. **Oldboy bleibt unverändert.** Er ist die Vergleichsgröße. Verhalten ändert sich nur in Maestro.
2. **Erst die Bewertung, dann das Angebot.** Was Maestro nicht bewerten kann, würde es auch bei freier Wahl falsch einschätzen.
3. **Immer nur eine Änderung.** Sonst ist nicht erkennbar, was geholfen oder geschadet hat.
4. **Verluste sind erlaubt.** Es zählt, ob die Corp öfter gewinnt, nicht ob sie weniger Agenden verliert.
5. **Wertung und Verteidigung zusammen denken.** Wird nur die Wertung mutiger, überholt der Vorrang der Verteidigung sie weiterhin.
6. **Nicht an Gewichten drehen, um Mut zu erzeugen.** Das würde nur verdecken, dass Möglichkeiten fehlen.

### Schritte, die jetzt feststehen

Diese Schritte sind unabhängig vom Messergebnis sinnvoll. Sie ändern das Spielverhalten nicht. Die Reihenfolge ist die der Tabelle, die Kürzel stimmen mit dem Aktionsplan im Projekt überein.

#### Paket 1: Sichtbar machen und messen

| Nr. | Schritt | Fertig, wenn |
| --- | --- | --- |
| A0 | Gemeinsames Format für Ablehnungsgründe. Der vorhandene Meldeweg im Simulator wird erweitert, zuerst bei der Handplanung | jede gemeldete Ablehnung eine von fünf Arten hat: unmöglich, Pflicht verletzt, unbekannt, nicht empfohlen, nicht gewählt |
| A2 | Wertung: alle Gründe melden, die einen Agendaeinbau verhindern | mögliche, aber nicht empfohlene Einbauten zählbar sind |
| A3 | Verteidigung: zweitbeste Schutzwege als „nicht gewählt“ melden | verworfene Wege mit bevorzugtem Weg sichtbar sind |
| A4 | Wirtschaft und Fort: Grund, Ertrag und fehlende Credits melden | jede verworfene Einnahmequelle und jeder verworfene Ort einen Grund hat |
| A5 | Bei P1 bis P3 festhalten, worauf der Vorrang beruht | P3 ohne echte Frist zählbar ist |
| B1 | Den Entscheidungsbericht um eine Zusammenfassung über viele Partien ergänzen | die sechs Messfragen im nächsten Abschnitt als Zahlen herauskommen |
| B2 | Messlauf mit Oldboy und Maestro auf denselben Startstellungen | beide Ergebnisse vorliegen |

#### Paket 2: Ordnen

Paket 2 bereitet die neue Bewertung vor. Es kann während der Messung beginnen, soll aber einzeln eingebracht werden, weil es viele Dateien berührt und sonst mit ChatGPTs Arbeit kollidiert.

| Nr. | Schritt | Wozu |
| --- | --- | --- |
| A1 | Toten und doppelten Code entfernen | kleiner Einstieg, jederzeit möglich |
| A6 | Agendarisiko in ein Hilfsmodul ziehen, die bestehenden Regeln lesen vorerst nur dieselbe Zahl | Grundlage für eine gemeinsame Skala |
| A7 | Schutzrechnung aus der Verteidigung lösen | alle Module nutzen dieselbe Rechnung, weniger Kreisabhängigkeiten |
| A8 | Geldaufträge einheitlich binden, eine Prüfung statt vier | weniger Fehlerquellen |
| A9 | Kartenauswahlen in eigene Ordner ziehen, Modul für Modul | Planlogik wird lesbar, nicht dringend |

#### Arbeitsweise je Schritt

1. Eigener Branch `claude/<name>`, kein Pull Request. ChatGPT übernimmt ihn direkt.
2. Die direkt betroffenen Tests laufen vorher. Weitere nötige Tests werden bei der Übergabe genannt.
3. Abnahme: Oldboy und Maestro wählen bei gleichen Startwerten dieselben Befehle wie vorher.

### Messen und entscheiden

Die Messung bestimmt, welche Änderung zuerst kommt. Sechs Fragen muss sie beantworten:

1. Wie oft war ein Agendaeinbau möglich, aber nicht empfohlen, und warum?
2. Wie oft hat ein P3 ohne echte Frist einen Agendaeinbau verdrängt?
3. Wie oft fiel eine Einnahmequelle nur wegen Risiko oder Reserve weg?
4. Wie viele Agendapunkte standen dabei jeweils auf dem Spiel?
5. Wie oft lag eine nicht wertbare Agenda in HQ, sodass keine passendere gesucht wurde?
6. Wie oft fehlte ein Fort, weil der Ausbau nie an die Reihe kam?

Reine Häufigkeit genügt nicht. Eine Ursache wiegt umso schwerer, je mehr Agendapunkte an ihr hängen. Vorschlag für den Umfang: 80 frische Startstellungen, wie sie der Lernplan im Repository für seinen Pilotversuch vorsieht.

| Ergebnis | Bedeutung | Zuerst angehen |
| --- | --- | --- |
| Viele Einbauten möglich, aber nicht empfohlen | Die Wertung ist zu vorsichtig | C4, dann D1 |
| P3 ohne Frist verdrängt oft Einbauten | Der Vorrang der Verteidigung bremst | C2, dann D2 |
| Beides häufig | Die Ursachen verstärken sich | C2 und C4, dann D1 und D2 nacheinander |
| Einnahmen fallen oft weg | Die Corp hat zu wenig Geld für Risiko | C1, dann D3 |
| Fort fehlt oft | Es gibt zu selten einen Platz zum Werten | D4 |
| Nicht wertbare Agenda blockiert die Suche | Die Hand passt nicht zum Fort | D5 |
| Viele Ablehnungen sind „unbekannt“ | Der KI fehlen Berechnungen | C3, vor jeder Öffnung |
| Nichts davon kommt oft vor | Unsere Vermutung stimmt nicht | nichts öffnen, zuerst die Beiträge der Bewertung und die fünf ungeprüften Module ansehen |

### Vorgehen nach der Messung

Ab hier ist nicht die Reihenfolge fest, sondern der Ablauf. Jede Änderung durchläuft dieselbe Schleife.

1. **Ursache wählen.** Die wichtigste offene Ursache aus der Messung.
2. **Erwartung aufschreiben.** Was soll öfter passieren, was darf schlechter werden?
3. **Bewertung prüfen.** Kann Maestro den Nutzen und das Risiko schon beziffern? Wenn nicht, zuerst den passenden C-Baustein.
4. **Eine Änderung einbauen**, einzeln abschaltbar und nur in Maestro.
5. **Vergleichen** mit dem vorherigen Maestro und mit Oldboy, auf denselben Startstellungen.
6. **Entscheiden.** Mehr Siege: behalten. Unklar: mehr Startstellungen. Weniger Siege: zurücknehmen und die Ursache klären.
7. **Bestätigen** mit frischen Startstellungen, dann neu messen. Die Rangfolge der Ursachen kann sich verschoben haben.

Beobachtet werden Siege, eigene Punkte und gestohlene Punkte. Entscheidend sind die Siege.

#### Bausteine für die Bewertung

| Nr. | Baustein | Braucht vorher |
| --- | --- | --- |
| C1 | Künftige Einnahmen installierter Karten, abgewertet um das Risiko der Zerstörung | nichts |
| C2 | ICE nach verhindertem Agendaverlust statt nach Anzahl | A6, A7 |
| C3 | Unbekannte Folgen mit Unsicherheit bewerten statt den Vergleich abzubrechen | nichts |
| C4 | Eine gemeinsame Skala in Agendapunkten | A6 |
| C5 | Handplanung nutzt die gemeinsame Schutzrechnung | A7 |

#### Bausteine für die Öffnung

| Nr. | Baustein | Bleibt gesperrt |
| --- | --- | --- |
| D1 | Mögliche, nicht empfohlene Agendaeinbauten anbieten. Höheres Risiko kostet, statt zu verbieten | Diebstahl, der dem Runner den Sieg bringt |
| D2 | Gewöhnlicher Schutz von HQ und F&E tritt frei gegen die Wertung an | Schutz vor drohender Niederlage |
| D3 | Schutzreserve als Preis, angreifbare Einnahmequellen anbieten | fällige Pflichtzahlungen |
| D4 | Mehrere Fortplätze und Ausbauschritte frei vergleichen | laufende Zusagen an eine Agenda |
| D5 | Agendasuche auch bei nicht wertbarer Agenda, zu viele Agenden in HQ als Bedarf melden | Pflichtziehen und Handgrenze |
| D6 | P3 auf echte Fristen begrenzen, P4 bis P6 als Rangfolge abschalten | P0 bis P2 |

D6 kommt immer zuletzt, weil dann alles an der Bewertung hängt.

#### Danach: Lernen

Das Lernen beginnt, wenn Maestro alle wichtigen Möglichkeiten sieht und ihre Folgen auf einer Skala vergleicht. Zuerst werden die Gewichte der linearen Bewertung gelernt. Ein neuronales Netz folgt nur, wenn die lineare Bewertung nachweislich wiederkehrende Fehler macht. Es ersetzt die Bewertung, nicht die Pflichten und nicht die Angebote.

### Offene Punkte und Belege

Vor der Messung zu klären:

- [ ] Lässt sich die Beobachtung auch im Decklabor einschalten? Der vorhandene Bericht arbeitet mit künstlichen Startstellungen.
- [ ] Ab welchem Vorsprung bei den Siegen behalten wir eine Änderung? Für den späteren Lernnachweis nennt der Lernplan mindestens 3 Prozentpunkte. Für einzelne Maestro-Schritte fehlt eine Grenze.
- [ ] Welche Decks sollen im Messlauf vertreten sein?

Noch nicht einzeln geprüft sind Virenabwehr, Bestrafung planen, Bestrafung ausführen, Fallen und Bluff sowie der Zugabschluss. Sie folgen, wenn sie an Maestro angeschlossen werden.

Die Einzelbefunde mit Fundstellen liegen im Projekt „Netgrid“:

- Prüfungen: `pruefung-corp-score-agenda.md`, `pruefung-corp-defend-servers.md`, `pruefung-corp-economy.md`, `pruefung-corp-fort-und-hand.md`
- Umsetzung: `entwurf-ablehnungsgruende.md`, `entwurf-score-agenda-schritt-1.md`, `aktionsplan-corp-ki.md`

Im Repository: [Lernplan](https://github.com/LevelX2/netgrid/blob/main/docs/architecture/ai/corp-learning-plan.md), [Entscheidungsdiagnose](https://github.com/LevelX2/netgrid/blob/main/docs/architecture/ai/corp-decision-diagnostics.md), [Planvertrag](https://github.com/LevelX2/netgrid/blob/main/docs/architecture/ai/planning-architecture.md). Codestand der Prüfung: `386df49` vom 25.12.2026.

</details>

<details>
<summary>Technischer Aktionsplan mit Fundstellen und Testhinweisen</summary>

## Aktionsplan Corp-KI

**Führendes Dokument seit 25.12.2026:** [Corp-KI verbessern: Probleme, Strategie und Schritte](https://claude.ai/artifact/GKL1heuzmAXjRR5nV6wZGT). Dort stehen Reihenfolge, Entscheidungsregeln nach der Messung und der Ablauf danach. Diese Datei enthält ergänzend die technischen Fundstellen und Testlisten. Die Kürzel A0 bis D6 sind gleich. Bei Widerspruch gilt das Dokument.

Stand 25.12.2026. Grundlage sind die Codeprüfungen von `corp.score_agenda`, `corp.defend_servers`, `corp.economy`, `corp.establish_scoring_remote` und `corp.hand_and_agenda_management`. Nichts davon ist umgesetzt. Wie stark einzelne Punkte die Spielstärke beeinflussen, ist nicht gemessen.

### Zielbild

**Begriffe, vom Nutzer am 25.12.2026 so festgelegt:** Angebotsmodule schlagen vor, Hilfsmodule rechnen, Maestro ist die Metaebene und entscheidet. Im Code bleiben die Namen (Planmodul, Dienst) unverändert.

1. **Angebotsmodule** (im Code Planmodule) liefern Möglichkeiten: was geht, was es kostet, welche Frist läuft, welches Risiko entsteht.
2. **Hilfsmodule** (im Code Dienste) rechnen: Schutz, Geldwege, Risiko, Ertrag. Sie entscheiden nichts.
3. **Pflichten** sortieren vorab aus: Regeln, sofortiger Sieg, Abwehr der sofortigen Niederlage, fällige Zahlungen.
4. **Maestro** vergleicht den Rest anhand der Stellung nach dem Zug. Hier kann später ein neuronales Netz sitzen.

Ein Angebotsmodul darf nur weglassen, was unmöglich ist, was eine Pflicht verletzt oder was eindeutig schlechter ist als ein anderes eigenes Angebot. „Zu riskant“ ist kein Ausschlussgrund.

### Entscheidungen zur Struktur

#### Planmodul oder Hilfsmodul?

Fast alles Ausgelagerte wird Dienst. Neue Planmodule sind nicht nötig. Das passt zum bestehenden Planvertrag (`planning-architecture.md`, Abschnitte 20.2 und 23): Ein Planmodul braucht ein eigenes längerfristiges Ziel mit Anfang und Ende. Ein Dienst liefert Wege und Bewertungen, wählt aber nichts aus.

| Was | Form | Heute in |
| --- | --- | --- |
| Schutzrechnung | Dienst | Defense |
| Agendarisiko (Zugriffschance mal Punkte) | Dienst | Defense und Score |
| Geldwege und Ertrag | Dienst | Economy, `plans/funding-route.ts` |
| Bindung von Geldaufträgen | gemeinsamer Vertrag | Economy |
| Kartenauswahlen und Reaktionen | Ausführungsschicht, fachlich weiter dem jeweiligen Modul zugeordnet | Score, Defense, Economy, Hand |
| Markerbank und gespeicherte Credits | Dienst | Score und Economy |

#### P-Klassen oder Stellungsbewertung?

Beides, aber mit klarer Grenze.

- **Bleibt fest:** P0 bis P2, sofern wirklich Regelzwang, Sieg oder drohende Niederlage dahintersteht.
- **P3 wird aufgeteilt:** Echte Fristen bleiben als Merkmal erhalten. Gewöhnliche Dringlichkeit geht in die Bewertung.
- **P4 bis P6 entfallen in Maestro als Rangfolge.** Sie sagen, von welcher Art eine Aktion ist, nicht, wie gut sie ist.

Gründe aus dem Code:

- Die Reihenfolge ist starr: Ein niedrigerer Rang kann einen höheren durch keinen Wert überstimmen (`compareTurnLinePriorities`).
- Die Prüfung der Klassen ist weitgehend formal. Die Hilfsfunktion `assessment` in `corp-core-module-support.ts` stellt P1 und P2 den verlangten Nachweis automatisch mit aus.
- Eine Stellungsbewertung gibt es schon (`plans/corp-position-value.ts`): Punkte, Fristen, Verteidigung, Risiko, Geld. Maestro nutzt sie, aber erst nach der Einteilung in Klassen.

**Sie trägt die ganze Entscheidung noch nicht.** Vor der Öffnung fehlen:

- künftige Einnahmen installierter Karten
- ICE nach Wirkung statt vor allem nach Anzahl
- ein Umgang mit unbekannten Folgen, etwa beim Kartenziehen. Heute wird dann gar nicht nach Stellung unterschieden.

### Phase A: Ordnung schaffen, Spielverhalten unverändert

Abnahme für jede Aufgabe: gleiche Befehle und Endzustände bei gleichen Startwerten, für Oldboy und Maestro.

| Nr. | Aufgabe | Nutzen |
| --- | --- | --- |
| A0 | Gemeinsames Format für Ablehnungsgründe: vorhandenes `CorpOwnerObservation` erweitern, zuerst bei Hand und Fort. Entwurf: `claude/entwurf-ablehnungsgruende.md` | eine Sprache für alle Module, kein neues System |
| A1 | Toten und doppelten Code entfernen: Phase `select_agenda`, wirkungsloser Schutzzielvergleich, doppelte Aufrufe in `buildCorpDefenseNeeds`, `corpDefensePlacementDispositions` | kleiner, risikoarmer Einstieg |
| A2 | Wertung: „nicht ausführbar“ und „nicht empfohlen“ in der Beobachtung trennen. Zuordnung: `claude/entwurf-score-agenda-schritt-1.md` | Grundlage für alles Weitere |
| A3 | Verteidigung: zweitbeste Wege als „nicht gewählt“ beobachten. Der bestehende Status bleibt, weil er Aktionen vor der Suche aussortiert | ausgelassene Schutzwege werden sichtbar |
| A4 | Wirtschaft: Ablehnungsgrund und Ertrag bei jeder verworfenen Einnahmequelle beobachten | dasselbe für Geld |
| A5 | Zur P-Klasse den Grund beobachten: Regelzwang, echte Frist, drohende Niederlage oder nur Dringlichkeit | zeigt, welche P3 keine Frist sind |
| A6 | Agendarisiko als ein Dienst, den alle Module aufrufen | eine Zahl statt mehrerer Regeln |
| A7 | Schutzrechnung aus Defense herauslösen | löst die Kreisabhängigkeiten |
| A8 | Geldaufträge über ein typisiertes Feld binden, eine Prüfung statt vier | weniger Code, weniger Fehlerquellen |
| A9 | Kartenauswahlen und Reaktionen in eigene Ordner ziehen, Modul für Modul | Planlogik wird lesbar |

A0 und A2 bis A5 ergänzen nur Angaben im Simulator. A6 bis A9 verschieben Code. Die zweite Gruppe einzeln und nacheinander einbringen, weil sie viele Dateien berührt und sonst mit ChatGPTs laufender Arbeit kollidiert.

### Phase B: Messen

Braucht A0 und A2 bis A5. Der vorhandene Entscheidungsbericht (`scripts/corp-decision-report.mts`) erfasst Oldboy mit `--standard` und den Planvergleich mit `--plan-competition`. Er arbeitet mit synthetischen Startstellungen, nicht mit beliebigen gespeicherten Partien. Ob sich die Beobachtung auch im Decklabor einschalten lässt, ist noch zu prüfen. Zählen:

1. Wie oft war ein Agendaeinbau möglich, aber nicht empfohlen, und warum?
2. Wie oft hat ein P3 ohne echte Frist einen Agendaeinbau verdrängt?
3. Wie oft fiel eine Einnahmequelle nur wegen Risiko oder Reserve weg?
4. Wie viele Agendapunkte standen dabei jeweils auf dem Spiel?
5. Wie oft hatte die Corp eine Agenda in HQ, die sie nicht werten konnte, und suchte deshalb keine andere?
6. Wie oft fehlte ein Fort, weil der Ausbau als P6 nie an die Reihe kam?

**Danach entscheiden.** Die häufigste Ursache kommt in Phase D zuerst.

### Phase C: Stellungsbewertung vervollständigen (nur Maestro)

| Nr. | Aufgabe |
| --- | --- |
| C1 | Künftige Einnahmen installierter Karten bewerten, abgewertet um das Risiko der Zerstörung |
| C2 | ICE nach verhindertem Agendaverlust bewerten statt vor allem nach Anzahl |
| C3 | Unbekannte Folgen mit ausgewiesener Unsicherheit bewerten statt den Vergleich abzubrechen |
| C4 | Eine gemeinsame Skala, ausgedrückt in Agendapunkten. Module liefern Messwerte, keine eigenen Punktzahlen |
| C5 | Handplanung: eigene Schutzformel nach ICE-Zahl durch die gemeinsame Schutzrechnung ersetzen. Nur für Maestro, weil sich Auswahlen ändern können |

### Phase D: Maestro öffnen, immer nur eine Änderung

| Nr. | Aufgabe | Bleibt gesperrt |
| --- | --- | --- |
| D1 | Mögliche, nicht empfohlene Agendaeinbauten anbieten. `higher_maximum` vom Verbot zum Preis machen | Diebstahl, der dem Runner den Sieg bringt |
| D2 | Gewöhnlichen Schutz von HQ und F&E frei gegen Wertung antreten lassen | Schutz vor drohender Niederlage |
| D3 | Schutzreserve vom Verbot zum Preis machen, angreifbare Einnahmequellen anbieten | fällige Pflichtzahlungen |
| D4 | Fort: Orte und zusätzliche Ausbauschritte frei vergleichen statt fest P6, ein Ziel und eine Aktion je Zug | laufende Zusagen an eine Agenda |
| D5 | Hand: Agendasuche auch dann anbieten, wenn die vorhandene Agenda nicht wertbar ist. Zu viele Agenden in HQ als Bedarf an die Wertung melden | Pflichtziehen und Handgrenze |
| D6 | P3 auf echte Fristen begrenzen, P4 bis P6 als Rangfolge abschalten | P0 bis P2 |

Die Messung aus Phase B kann die Reihenfolge ändern. D6 bleibt der letzte Schritt.

D1 und D2 gehören fachlich zusammen: Ohne D2 überholt die Verteidigung die neuen Angebote weiterhin. Trotzdem einzeln einschalten, damit die Wirkung zuordenbar bleibt.

Prüfung nach jedem Schritt mit neuen Startstellungen gegen Oldboy und gegen das vorherige Maestro. Zu beachten sind Siege, eigene Punkte und gestohlene Punkte. Mehr verlorene Agenden sind in Ordnung, solange die Corp häufiger gewinnt.

### Phase E: Lernen

Erst wenn C und D stehen. Das Netz ersetzt die Bewertung, nicht die Pflichten und nicht die Angebote. Der vorhandene Lernplan (`docs/architecture/ai/corp-learning-plan.md`) gilt weiter: zuerst linear, dann Netz.

### Nicht tun

- Oldboy umbauen. Er bleibt die Vergleichsgröße.
- Einzelne Gewichte erhöhen, damit die KI mutiger wirkt. Das verdeckt die fehlenden Angebote.
- Die P-Klassen in einem Zug entfernen. Sie stehen im Corp-Teil an über 300 Stellen.
- Neue Planmodule für Hilfsrechnungen anlegen.

### Empfohlenes erstes Paket

A0, dann A2, A3, A4 und A5, danach Phase B. Das ändert kein Spielverhalten und liefert die Zahlen für alle weiteren Entscheidungen. A1 kann jederzeit nebenbei laufen.

Betroffene Tests im ersten Paket: `packages/ai/src/simulation/corp-strategy-choice.native.test.ts` und `corp-position-recorder.test.ts` für die Beobachtung, dazu `corp/score/` (Liste im Entwurf zu Schritt 1), `corp/defense/`, `corp/hand-management/`, `corp/economy/economy-asset-payback.test.ts`, `campaign-fort-window.native.test.ts`, `current-funding-route.native.test.ts` sowie für Maestro `simulation/corp-early-fort.native.test.ts` und `corp-ice-destination.native.test.ts`.

### Offen

Fünf Corp-Module sind nicht einzeln geprüft: Virenabwehr, Bestrafung planen, Bestrafung ausführen, Fallen und Bluff, Zugabschluss. Sie greifen eher in besonderen Lagen und können folgen, wenn sie an Maestro angeschlossen werden. Phase C und D werden erst nach der Messung im Detail geplant.

</details>
