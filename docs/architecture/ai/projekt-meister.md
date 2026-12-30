# Projekt Meister – Oldboy Bot und Maestro Bot

**Maestro soll besser entscheiden, wofür die Corporation ihre knappen
Klicks und Credits einsetzt.** Was kann sie noch rechtzeitig werten,
welchen Verlust muss sie verhindern und welcher andere Siegweg bleibt offen?

## Arbeitsstand

Oldboy Bot bleibt Standard, Maestro Bot H ist wählbar. Im Mittelpunkt
stehen zwei Fragen. Welche spielbaren Alternativen erreichen den Vergleich?
Wie gut stimmen ihre erwarteten Folgen mit dem tatsächlichen Spiel überein?
[Proper Engine](../engine/proper-engine.md) behandelt die Optimierung der
Regelengine als eigenes Vorhaben.

**Stand 30.12.2026.** In `main` sind die Korrekturen der zehn Planmodule,
die Erweiterungen bis S/T und die [Werkstattkorrektur](#eine-offene-entscheidung-des-runners)
enthalten. H kann in geprüften Stellungen früher ein Wertungsfort bauen,
mehrere Agenden getrennt vergleichen und vom Vorschlag der Module abweichen.
Ein allgemeiner Spielstärkevorteil bleibt offen. Die bisherigen Serien
zum Vergleich von Oldboy und H liegen vor diesen Änderungen.

Im Arbeitsstand für [strategisches Stellungswissen](#strategisches-stellungswissen)
teilen beide Bots die korrigierte Schutzrechnung. H vergleicht zusätzlich
den verdeckten Einbau unabhängig von der späteren Aktivierung und kann
bei einem wirtschaftlichen Gleichstand den Aufwand für den Runner
berücksichtigen. Die allgemeinen Gewichte sind unverändert.

**Als Nächstes** die Zuordnung der Entscheidung 24 und die damaligen
[Agendawege](#nächste-gegenproben) prüfen. Die Angebotsbreite und die
Wahl unter messbaren Angeboten bleiben getrennte Fragen.

[Frühere Ergebnisse](#was-bisher-erreicht-wurde) ·
[Maestro H](#fortsetzung-mit-maestro) ·
[Kontrollstellungen](#kontrollstellungen) ·
[Offene Entscheidungen](#offene-entscheidungen-und-prüfkriterien) ·
[Unterlagen und Nachweise](#unterlagen-und-nachweise)

## Ziel und Grenzen

| Zuständigkeit | Was für Meister gilt |
| --- | --- |
| Engine | Liefert legale Aktionen, Preise und Regeln. Sie prüft jede eingereichte Aktion erneut. Für die Wahl zählt die damals zulässige Sicht der Corp. Die vollständige Partie steht nur der nachträglichen privaten Analyse zur Verfügung. |
| Gemeinsame Planung | Die Planmodule ermitteln ausführbare Wege, Orte, Kosten, Fristen und Risiken. Der Zugplaner wahrt Pflichten, laufende Vorhaben und gebundene Mittel. Sachfehler an der Quelle beheben und mit beiden Bots prüfen. |
| Oldboy Bot | Seine [Vorauswahl](corp-plan-decisions.md) dient als Vergleich. Korrigierte gemeinsame Fakten und Angebote können seine Züge ändern. Seine eigenen Regeln für Vorrang und Auswahl bleiben erhalten. |
| Maestro Bot H | [Vergleicht zusätzlich die Folgen freier Angebote](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten). Das beste bewertete Zugende vertritt den jeweiligen ersten Schritt. Auch bei gleichem Anfang können Ziel, Empfänger und benötigtes Geld verschieden sein. |

Beide Bots arbeiten regelbasiert. „KI“ bleibt im Projekt neuronalen Netzen
vorbehalten. Die [Variantenwahl](controller-contract.md#corporation-ki)
und die [Einstellungen von H](../../../packages/ai/src/runtime/maestro.ts)
bestimmen, was im Spiel aktiv ist. Die Paketbuchstaben A bis T bezeichnen
Arbeitsschritte. Sie sind keine wählbaren Bot-Versionen.

### Wie weit die Planung reicht

Die [Deckstrategie](../../../packages/ai/src/strategic-intent-state.ts)
gibt die Richtung vor. [Kartenrollen und Kombinationen](corp-strategy-analysis.md#vom-deck-bis-zur-aktion)
helfen bei der Suche nach einem passenden Vorhaben. Ein fester Bonus
für eine einzelne Karte würde auch dann wirken, wenn die nötige Zeit
oder das Geld fehlt.

Einzelne [Kampagnen](turn-campaign-planner.md#4-fortsetzungswert-mehrzügiger-kampagnen)
überdauern den Runner-Zug. Die [unabhängige Suche](../../../packages/ai/src/plans/corp-position-search.ts)
von H hat für alle Anfänge zusammen höchstens `max(24, 4 × Vergleichsplätze)`
Projektionen. In den übrigen Suchmodi sind es höchstens 24. Je Weg sind
bis zu vier Schritte möglich. Für installierte Agenden
schätzt die [Wertungsvorschau](../../../packages/ai/src/simulation/corp-score-windows.ts)
auch Termine in den nächsten beiden eigenen Zügen. Ob der Runner den
erwarteten Weg nimmt und ob die Corp den vorgesehenen Schutz bezahlt,
bleibt bis zum tatsächlichen Spiel offen.

## Was bisher erreicht wurde

In [80 Geldentscheidungen aus 24 früheren Partien](corp-learning-plan.md#1-die-verlorenen-wahlmöglichkeiten-lokalisieren)
erreichte beim ersten Klick jeweils nur ein Angebot den strategischen
Vergleich. Eine zweite Untersuchung auf `f7e29fad28` verfolgte in acht
C3-Entwicklungsstarts die Agenda vom legalen Einbau bis zum Vollzug.
In 171 von 348 Corp-Hauptentscheidungen war mindestens ein Einbau legal.

| Wie weit kam der beste verfügbare Einbau je Entscheidung? | Anzahl |
| --- | ---: |
| Alle Einbauten vor der Strategiewahl ausgeschieden | 155 |
| Im Portfolio, dann vor der Optionsliste ausgeschieden | 1 |
| Als Option erfasst, ohne abschließenden Wertvergleich und ohne Einbau | 5 |
| Im Wertvergleich unterlegen | 0 |
| Eingebaut | 10 |

Jede Entscheidung zählt einmal. Von den 155 frühen Ausschlüssen entfielen
102 auf geforderten Schutz, 21 auf den letzten Klick und 17 auf unbekannten
Schutz. Nicht jeder Ausschluss kostet eine Gelegenheit. In C3 7/4 hatte
HQ-Schutz Vorrang, in 7/5 folgte dieselbe Agenda im selben Fort.
Für eine Lockerung des Schutzvorrangs (D2) fehlt ein weiterer Fall, in
dem ein nachweislich geschützter Einbau tatsächlich entfällt.

Die **separate Kontrolle 38/121** gehört zu keinem der acht Starts.
Dort gewann Grundgeld mit −6 gegen den Einbau mit −14,5. Der erzwungene
Einbau brachte die Wertung einen Corp-Zug früher. Beide Wege gewannen
9 zu 0. Der [Entscheidungsbericht](corp-decision-diagnostics.md#mehrere-partien-auswerten)
verfolgt auch, ob ein zunächst abgewiesener Befehl über einen anderen
Plan doch zur Ausführung gelangt.

### Modulprüfung und Reviewauftrag

Die [Modulprüfung](../../runbooks/corp-plan-module-review.md) führte zu Korrekturen und
gemeinsamen Berechnungen für HQ-Schutz und Finanzierung. Eine gemeinsame
Auskunft braucht dieselbe Sicht, Frist und Kostenbasis. Die Abwägung
bleibt beim zuständigen Plan.

### Befund der 80 Starts

In B2 gewann die Corp auf 79 vollständigen Paaren 22-mal mit Oldboy und
21-mal mit H. Fünfmal wechselte der Sieger. Start 63 entfiel für beide
Bots, weil Oldboy die Grenze von 600 Befehlen erreichte.

### B2.1 nach der Modulprüfung

[80 neue Entwicklungsstarts](../../../scripts/meister-b21/README.md)
deckten 32 Paarungen mit fester Runner-Fassung ab. Nach Korrekturen an
der Vorschau und der Zielzuordnung wurden zwei Starts nachgeholt.

| Messung | Paare | Corp-Siege Oldboy / H | Gleiche Befehlsfolgen |
| --- | ---: | ---: | ---: |
| B2.1 auf `68e9fc74c6e` | 78 | 21 / 24 | 48 |
| 029 und 053 auf `a5c17788789` | 2 | 1 / 0 | 0 |
| Separater Einbauversuch auf `01abd578b55` | 32 weitere | 9 / 8 | 22 |

B2.1 ergab zusammen 22 zu 24 Siege mit sechs Siegerwechseln. Seit B2
änderten sich Starts und Spielcode beider Seiten. Die zusätzliche
Versuchsregel zum Einbauzeitpunkt änderte gegenüber H keinen Befehl und
blieb aus. Alle 96 Replays dieser Serie stimmten. Die Finanzierungsänderung
folgte erst danach.

### Finanzierung nach der Korrektur

Seit `c3da276756d` berücksichtigt der [Schutzvergleich](corp-plan-contracts.md#schutzreserve-bei-einem-planwechsel)
bezahlte Subroutinen, günstigere wirksame Abwehr und tatsächlich freie
Geldklicks. 051/308 bezeichnet Start 051, Befehlsindex 308.

| Stellung | Wahl beider Bots an der ursprünglichen Stelle | Warum |
| --- | --- | --- |
| 051/308 | Grundgeld, danach 14 Credits | Der andere Einbau hätte nur elf für den HQ-Schutz zu 13 Credits gelassen. |
| 072/185 | Elena Laskova entsorgen, sechs Credits behalten | Riddler genügt mit zwei Credits zur Aktivierung und zwei für die Subroutine. |
| 013/99 | Priority Requisition entwickeln | Eine aktive Crystal Wall reicht bereits aus. |

Sechs Einzelentscheidungen und sechs frei gespielte Partien bestätigten
ihr Replay. Kein Sieger wechselte. Nur 051 erreichte die Prüfstelle mit
identischer Vorgeschichte. Bei 072 und 013 wichen die freien Partien früher ab.

### Was die Gegenproben zeigen

#### Ortsprobe 3/138

Mit derselben *Wall of Ice* vor dem bestehenden Fort verlor H 6 zu 7,
vor einem neuen Fort 3 zu 8. Die untersuchte Kopie blieb beide Male
inaktiv. Eine zweite stoppte im Gegenlauf einen Run.

#### Finanzierung und Planwechsel in 3/213

Im Gegenlauf führte der Weg über ICE zur Wertung von *Corporate War* mit
elf Credits. Die Corp verlor ihr gesamtes Guthaben. Bei sofortigem Einbau
der Agenda blieben nach der Wertung 24 Credits und ein Klick, mit Grundgeld
zuerst 25 Credits und kein Klick. Ein Aufschub bei 3/228 verlor sofort
die Partie.

Bei 3/212 hatte die Corp die nötigen 15 Credits für *Corporate War*
in r1. Bei 3/213 konnte H die beiden Agenden damals nicht gemeinsam
vergleichen. Er baute *Filter* vor r2 ein, um *Corporate Downsizing* zu
schützen. Beim nächsten Klick legte er stattdessen *Corporate War*
hinter dieses ICE. Damit fehlte später ein Credit für die Auszahlung.

Die Nachrechnung trennte die Ansprüche beider Agenden. Direkteinbau und
Grundgeld erreichten denselben Höchstwert. Nur der Direkteinbau hielt
die Auszahlung in beiden geprüften Fortsetzungen offen. Eine daraus
abgeleitete Wechselregel hätte bei vier untersuchten Entscheidungen
mit 27 möglichen Zugenden nur 3/213 geändert. Das ist eine nachträgliche
Auswertung. Für die heutige Planung bleibt die Frage, ob die Corp ein
finanziertes Ziel tatsächlich nutzt oder die Mittel sinnvoll umwidmet.
Ein starrer Mindestbestand würde auch eine sofort siegbringende Wertung
verhindern.

## Fortsetzung mit Maestro

### Was die Neubewertung geändert hat

In zehn der 32 weiteren Paare unterschieden sich die Befehle. Beim ersten
Unterschied nahm H achtmal Grundgeld, Oldboy einmal. Die Gegenproben auf
`833e43510d` sprechen gegen eine pauschale Abwertung des Geldklicks.

| Gegenprobe | Tatsächlich beobachtete Folge |
| --- | --- |
| Fenster 15/159 und 15/160 | H nahm zweimal Geld und verlor 0 zu 9. Wurde nur bei 159 oder nur bei 160 die Entwicklung vorgegeben, wertete H *Data Fort Remapping* im Folgezug und gewann 7 zu 5. Beide Eingriffe haben denselben Ursprung. |
| Fenster 25/79 | Bei derselben Wahl zwischen Entwicklung und Geld verloren beide Bots 2 zu 7. |
| B2.1 004/22 | Im Gegenlauf gewann die Corp nach dem Geldklick durch Flatline. Sie lehnte zwei bezahlbare Aktivierungen ab. Das Geld bezahlte nach einem Diebstahl die Operationen. Die Schutzannahme der Vorschau erklärte den Sieg nicht. |
| B2.1 045/39 | Geld gewann 8 zu 0, sofortiger Einbau verlor 4 zu 10. Beide Wege werteten später dieselbe andere Agenda. |

Für jede Wahl sind Vorhersage, tatsächlicher Einsatz der veranschlagten
Mittel und Ergebnis getrennt zu prüfen.

### Wer entscheidet über einen freien Klick?

**Maestro H vergleicht bei einem freien Klick die legalen Aktionen der
Engine.** Oldboy wählt aus den Plänen nach Vorrang, Präferenz und Wert.
Für H ist diese Vorauswahl eine Empfehlung. Eine normale P3-Verteidigung
darf zum Beispiel weder eine Kampagne noch den freiwilligen Nachzug aus
dem Vergleich entfernen. Auch ein geplanter nächster Klick wird nach
der nächsten Beobachtung neu geprüft. Bindende Folgen, fällige Zahlungen,
gesicherte Endspiele und akute Verlustgefahr behalten ihren Schutz.

Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
nutzt die Fachmodule für Vorschläge, Kosten, Risiken und Zweckbindungen.
Fehlt ein Vorschlag, bindet [Maestros Ausführer](../../../packages/ai/src/plans/maestro-action-module.ts)
den Befehl für genau diesen Spielstand. Er vergibt keinen eigenen Bonus.
Kopien und Ziele bleiben unterscheidbar. Stimmen mehrere Pläne für
denselben ausführbaren Befehl, erhält er dadurch kein zusätzliches Gewicht.

**Bei der Diagnose drei Fragen unterscheiden.** Was war legal? Was lässt
sich mit dem Wissen der Corporation vorhersagen? Welche Zugenden sind
miteinander vergleichbar? Im privaten Entscheidungsprotokoll stehen die
legalen Aktionen und die Fachurteile unter `independentActions`. Die
`actionReviews` der strategischen Wahl ordnen diesen Aktionen ihre
Vergleichsplätze, belegten Wirkungen und Grenzen zu. Auch das Zugende wird
mit den verfallenden Klicks und dem Handlimit geprüft. Die Corporation
darf einen produktiven Zug nicht über einen vorzeitigen Abschluss umgehen.

Der [Vergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
verwendet je Anfang das beste gemessene Zugende. Die unbekannte nächste
Karte, ein ungeklärter Verlust beim Austausch einer Einrichtung und ein
fehlender Nachweis der Wertungsfrist erhalten keinen erfundenen Preis.
Eine offene Alternative soll messbare Geschwister nicht blockieren. Bleibt
die Referenz selbst offen, ist ein Wechsel durch Punktvergleich unbelegt.

**Gegenprobe mit zwei Kampagnen.** Der [native Test](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts)
beginnt mit fünf Credits, drei Klicks und sechs Handkarten. Vor der Korrektur
ließ die P3-Finanzierung von F&E nur die Effizienzexperten durch. Nun sind
beide Kampagnen, vier ICE-Ziele, drei Orte für Stadtnetz Jerusalem,
Datenmaurer, Effizienzexperten, Geld und Ziehen im Vergleich. Das Zugende
würde alle drei Klicks aufgeben und eine Karte über dem Handlimit lassen.
Wichtig ist die Reihenfolge der Folgezüge. Effizienzexperten und der
Einbau vor F&E können die Plätze tauschen. Mit einem letzten Geldklick
ergeben beide neun Credits und dasselbe Brett. Eine Vorschau, die bei
gleichem Rang zuerst HQ belegt und F&E verwirft, unterschätzt die
Einnahme und auch die Kampagnen.

Mit sechs Credits für den Rez von „Fels ist stark“ bleiben bei dieser
Folge drei Credits übrig. Nach verdecktem Einbau der Braindance-Kampagne,
Effizienzexperten und demselben ICE bleiben zwei, nach Einbau, Rez und
einer Auszahlung der BBS-Flüsterkampagne sowie demselben ICE einer.
Die [Liquiditätsbewertung](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
zählt höchstens zwei freie Credits. Darum liegen die ersten beiden
Wege hier gleichauf. Ob die verdeckte Kampagne mit ihrem späteren Ertrag
oder der zusätzliche freie Credit wertvoller ist, bleibt eine Frage
für die Bewertung. Ein Gleichstand in diesem Fall belegt keine gleiche
Spielstärke.

**Datenmaurer am dritten Klick.** Nach Effizienzexperten und „Fels ist
stark“ vor F&E wählt H bei erneuter Prüfung die Datenmaurer für ein neues
Fort. Der frühere Ausblick sah einen Geldklick vor. Der verdeckte Einbau
lässt acht Credits, null Klicks und drei Handkarten. Er erreicht wie
Geld und die beiden Kampagnen −3 Punkte. Die bisherige Empfehlung
bleibt bei Gleichstand bestehen. Der gesondert ausgeführte Rez kostet
einen weiteren Credit. Der Einbau allein verdient keinen Rabatt für
spätere ICE-Kosten.

**Beispiel Kartenziehen.** Die Handplanung kann aus dem bekannten
Restbestand abschätzen, ob Ziehen und eine bezahlbare Einnahme mehr
bringen als zwei Geldklicks. In einer Kontrollstellung mit sechs
bezahlbaren Kopien beträgt der bedingte Erwartungswert 22/7 Credits.
Oldboy nimmt Geld. H zieht bei zwei verschiedenen obersten Karten
mit derselben sichtbaren Ausgangslage. Erst danach unterscheiden sich
die Folgeentscheidungen. Die gezogene Operation bringt vier Credits,
im anderen Fall nimmt H einen Credit. Nach jedem ausgeführten Schritt
prüfen die Module die Angebote und Kosten erneut.

### Was sich seit der Modulprüfung geändert hat

Die Übernahmen `1fbed6f033` und `f45db2cca7` enthalten A bis T
(letzter Teilstand `8e513008a0`). Die Buchstaben ordnen die Nachweise zu.

**Meister D-v3 ist seit dem 30.12.2026 lokal abgenommen.** Für den Stand
`37d95e8c6e` sind die sechs ursprünglichen Korp-Entscheidungen 3–5 und
9–11 jeweils mit ihrem vorherigen Plangedächtnis zugeordnet. In 3 und 9
beginnt H mit dem Schutz eines neuen Forts, in 11 legt H die Agenda
statt des Geldklicks hinein. In 4, 5 und 10 bleibt die erste Wahl erhalten.
Die beiden unabhängig geprüften Züge beginnen im jeweiligen Originalzustand.
Die archivierte und die neu erzeugte Eingabe führten über 18 Schritte zu
denselben Aktionen, Zufallszählern und Zustandsprüfsummen. Der private
Nachweis liegt unter `docs/Berichte/Projekt-Meister/Abnahme-D-v3/`.
Die [Testpflege](../better-tests/better-tests.md) darf die zugehörigen
Teilbereiche bearbeiten.

| Entscheidung | Umgesetzte Regel und wichtigste Grenze |
| --- | --- |
| Freies Geld, Ziehen und Kampagnen (A bis C) | H kann Grundgeld, einen [eigenständig begründeten Nachzug](../../../packages/ai/src/corp/hand-management/independent-draw.ts) und weitere Einbauten prüfen. Es zählen eigener Restbestand, Platz in HQ und öffentlich erkennbarer Zugriff. Erst das Ziehen zeigt die Karte. Beide Bots können eine Kampagne verdeckt installieren und die [Aktivierung gesondert beurteilen](corp-plan-contracts.md#aufbaupfad-für-bedingtes-zugbeginn-einkommen). |
| HQ entlasten oder ein Fort verstärken (D, E, S) | H prüft [Neubau und Ausbau](corp-plan-contracts.md#frühes-wertungsfort-und-freie-geldklicks) auch im Mittelspiel. Erst der nachgewiesene Transfer der richtigen Agenda hinter genau dieses ICE kann den Schutz der einzigen Agenda in HQ ersetzen. Bleibt eine zweite Agenda zurück, ist HQ dadurch nicht leer. |
| Einbauen, entwickeln oder halten (F bis L, T) | H prüft [jede Kopie und ihren Ort](corp-plan-contracts.md#einbau-am-letzten-klick) einschließlich letztem Klick, zweitem Fort und Halten in HQ. Der fehlende Klick nach dem Einbau sperrt die Agenda nicht pauschal. Für fünf Marker und drei freie Klicks im Folgezug müssten zwei Marker noch heute liegen. Für eine spätere Wertung braucht es einen eigenen Zeit-, Finanzierungs- und Schutznachweis. |
| Zwei Ziele oder der letzte Marker (M, O, P) | Bei [gleicher Frist](corp-plan-contracts.md#entwicklung-zweier-installierter-agenden) kann eine geschützte zweite Agenda mit der gefährdeten konkurrieren. Nur ein belegter Wertungsweg liefert den Fortschrittswert. Gemeinsame Kosten zählen einmal. Sich ausschließende Wertungen bleiben getrennt. Der letzte Marker muss die Wertung finanzierbar lassen. Ein kostenloser Rez zählt für den Schutz nur mit geeignetem, erreichbarem ICE. |
| Einnahme, verdeckte Suche oder anderer Einbau (N, Q, R) | Nach freier Einnahme prüft H am erreichten Stand neu. Gebundenes Geld bleibt beim Auftrag. Eine unbekannte Kartensuche oder ein unbelegter späterer Rez lässt die anderen messbaren Angebote bestehen. Bei einer bereits aktiven Region zählen die tatsächlichen Kosten und Folgen. |

### Kontrollstellungen

**Fünf Geldentscheidungen.** In der ursprünglichen Partie mit *Ivory
Bastion* gegen *R&D Express* folgten fünf Geldklicks. A vergrößerte
die Auswahl. Die fünf Geldklicks blieben zunächst bestehen. B-v3 änderte die
gemeinsame Beurteilung der Kampagne. C-v2 bestätigte an denselben
historischen Stellen die folgende erste Wahl mit dem Plangedächtnis
unmittelbar **vor** jeder Entscheidung.

| Entscheidung | Credits / Klicks | Legal / bei H im Vergleich | Erste Wahl |
| --- | --- | --- | --- |
| 12 und 13 | 9 / 2 und 10 / 1 | je 7 / 4 | Einen Credit nehmen |
| 16, 17 und 18 | 11 / 3, 12 / 2 und 13 / 1 | je 11 / 8 | Braindance-Kampagne verdeckt einbauen |

Die fünf [synthetischen Kontrollen A bis E](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts)
bestätigen auf `aa0d36b9c1` diese Angebotszahlen für H und dieselbe
erste Wahl beider Bots. Die Varianten starten unabhängig voneinander.
Nach einem Einbau bei 16 entsteht eine neue Stellung. Die alten
Entscheidungen 17 und 18 gehören zum Verlauf mit Geldklicks.

Bei der Braindance-Kampagne zählt neben der späteren Auszahlung, was
der Runner für die Entsorgung aufwenden müsste. Ein verdeckter Einbau
kostet noch keine Rez-Credits. Bei der Investmentgesellschaft braucht
es einen belegten Weg für Einzahlungen und Rückfluss. Kartenwissen
liefert solche Eigenschaften. Ob die verfügbare Zeit, das Geld und der
Schutz reichen, entscheidet sich am Brett. Das [späte Aktivierungsfenster](../../../apps/server/src/meister-late-campaign.native.test.ts)
ist für schnellen, getakteten und manuellen Ablauf geprüft. Ein vorzeitiges
Zugende kann die Gelegenheit zum Rez nehmen.

**Zwei Fortstellungen.** Die folgenden Züge stammen aus freier Auswahl
mit fortgeführter Planung in den synthetischen Kontrollen. Die Endstände
bezeichnen das Guthaben nach dem dritten Klick.

| Ausgangslage | Oldboy | Maestro H |
| --- | --- | --- |
| Eröffnung mit fünf Credits | Feuerwall vor HQ, Forderungseinzug, Fels ist stark vor F&E. Neun Credits. | Feuerwall vor ein neues Fort, Forderungseinzug, Priorisierte Anforderung hinter den Feuerwall. Neun Credits. |
| Drei Credits, Zentralen bereits mit ICE | Effizienzexperten, Datenwall vor ein neues Fort, Priorisierte Anforderung hinein. Sechs Credits. | Datenwall vor ein neues Fort, Effizienzexperten, Priorisierte Anforderung hinein. Sechs Credits. |

Auch die vorgegebene Reihenfolge *Feuerwall → Agenda → Forderungseinzug*
ist legal. Bei freier Wahl nutzt H den mittleren Klick für die Einnahme.

**Tesserakt-Fortbau.** Die früheren 1.700 Punkte entstanden durch
zweimaliges Anrechnen desselben Rangs von 850. Die reguläre Zugplanung
und der zusätzliche Vergleich von H haben verschiedene Maßstäbe. Aus
diesem Rang folgt kein Geldwert für H. Im kontrollierten Run hinter dem
Datenwall kostet die Aktivierung des Ausbaus die Corp zwei weitere
Credits. Die [Kontrolle](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts)
`D_tesseract_native` misst die folgenden Werte in Credits.

| Brecher | Run ohne / mit Ausbau | Laut Schutzrechnung verbleiben dem Runner ohne / mit Ausbau |
| --- | ---: | ---: |
| Zwerg | 1 / 2 | 7 / 6 |
| Korrosion | 0 / 0 | 8 / 8 |

Die [Schutzrechnung](../../../packages/ai/src/runtime/corp-score-protection-assessment.ts)
prüft für `end_the_run_unless_runner_pays` das Brechen zusammen mit den
übrigen nötigen Routinen und die Zahlung bei ungebrochener Routine.
Jeder Weg verbraucht seine Mittel einmal. Die Kontrolle gleicht für
beide Brecher fünf Startcredits plus drei Geldklicks mit der Ausführung
ab. Danach reicht die Zeit nur für einen Run.

In der separaten Gegenprobe mit zwei Klicks konkurrieren der belegte
HQ-Weg und ein modellierter F&E-Weg für einen Credit. Bei zwei Credits
erreicht Zwerg höchstens eines der beiden Ziele, Korrosion beide. Bei
drei Credits erreichen beide Brecher beide Ziele. Mit nur einem Klick
bleibt es bei einem Ziel.

Beim aktiven Ausbau und einem neuen Datenwall vor HQ erfüllt der für
einen Credit finanzierte ICE-Rez gegen Zwerg mit einem Credit das
Schutzziel. Gegen Zwerg mit zwei Credits sinkt das Restgeld, der Zugriff
bleibt möglich. Gegen Korrosion mit einem Credit verbessert sich der
Schutz nicht. Im tatsächlichen Run rezzen beide Bots in den ersten
beiden Fällen und verzichten im dritten. Die Kontrolle unterscheidet
den Wert des angebotenen Einbauwegs von einer freien Einbauentscheidung.

### Eine offene Entscheidung des Runners

Im Decklabor erreichten Oldboy und Runner 0.9 in Serie 43 das Limit von
2.000 Aktionen. Ab Aktion 393 blieb es beim 2 zu 5. Ein öffentliches
Ersatzteil in der *Werkstatt unter Gleis vier* ließ die Vorschau der
Corp an der späteren Wahl des Runners enden. In getrennten Stellungen
mit drei, zwei und einem Klick verlor H dadurch beide geschützten
Agendaangebote und nahm jeweils einen Credit. Eine fertige Agenda
werteten beide Bots weiterhin.

Seit `2bc4dafeaf` darf die Corp bei [zwei öffentlichen Antworten](planning-architecture.md#22-corp-owner)
die gemeinsam belegte Schutzwirkung nutzen. Die Runner-Wahl bleibt
offen. Ändert der Einbau der Hardware den Schutz oder fehlen Belege,
bleibt dieser unbekannt. Die [Werkstattprüfungen](../../../packages/ai/src/corp/score/agenda-workshop-window.native.test.ts)
bestätigen beide Einbauten im Vergleich von H und eine tatsächliche
Installation hinter dem Datenwall bei beiden Bots für alle drei Klickstände.

Derselbe Stand korrigierte die Runner-Planung nach *Kavitation* und
den Vergleich bezahlbarer Angriffe auf HQ und F&E. Im Nachspiel
gewann der Runner nach 856 Aktionen mit 7 zu 5 gegen Oldboy. Die offene
Werkstattwahl trat dabei nicht auf. Das Nachspiel belegt weder die Wirkung
dieser einzelnen Korrektur noch einen Vorteil von H.

## Offene Entscheidungen und Prüfkriterien

### Strategisches Stellungswissen

Die Quellenprüfung vom 30.12.2026 unterscheidet für jede Entscheidung
vier Fragen. Was sieht die handelnde Seite? Welcher Weg ist mit den
verfügbaren Mitteln bis zur Frist möglich? Welche Folgen hängen vom
Gegner oder einer späteren Zahlung ab? Welche Alternative ist unter
diesen Bedingungen vorzuziehen? Ein fehlender sichtbarer Brecher ist
kein Beleg für Sicherheit. Ob der Runner einen möglichen Angriff wählt,
bleibt eine eigene Frage für [Enemy](projekt-enemy.md).

1. **Durchbruch und Restmittel (V-07).** Die [Pfadauswahl](../../../packages/ai/src/runtime/corp-score-protection-assessment.ts)
   bevorzugt die Zugriffschance. Ein finanzierter Durchbruch ist kein
   Nachweis für den billigsten Durchbruch. Die [Kontrollen am Datenwall](#kontrollstellungen)
   prüfen die tatsächliche Belastung, weitere Runs, den [ICE-Einbau](../../../packages/ai/src/runtime/corp-funded-score-protection.ts)
   und die Rez-Wahl. Für die spätere Verwendung der Restmittel gilt
   der konkrete Weg einschließlich verbrauchter Quellen und Klicks.
2. **Einbau und Aktivierung (W-12).** Der [Zugplaner](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
   führt eine vertretene Aktion nur einmal. Das [allgemeine Angebot](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
   ergänzt fehlende Aktionen. In der Eröffnung stammt der Einbau der
   Datenmaurer zunächst aus dem allgemeinen Angebot und am letzten
   Klick aus der Verteidigung. Deshalb isoliert der Test die Herkunft
   im Preisvergleich. Er verwendet für dieselbe Karte am selben Ziel
   bei beiden Anbietern ausschließlich die native Folge des letzten
   Klicks. Im Livevergleich gibt es keine zwei Stimmen für diesen Einbau.
   Ohne Nachweis des Einbaus bleibt die offene Aktivierung eine Grenze.

**Braindance-Kampagne.** Die [Wirtschaftsplanung](../../../packages/ai/src/corp/economy/deferred-start-campaign.ts)
trennt die Kosten des Einbaus vom späteren Rez. Bei einem entgangenen
Geldklick kostet ein Trash vor dem Rez die Corp netto einen Credit,
unmittelbar nach dem Rez sieben. Bleibt die aktivierte Kampagne liegen,
ergeben drei Auszahlungen zu je zwei netto −1, vier Auszahlungen +1.
Die Kontrolle erzwingt den Rez und verfolgt die tatsächlichen Gutschriften.
Weder ein Zugriff noch das Liegenlassen verspricht eine Zahlung des Runners.

| Runner-Credits | Mindestaufwand für Zugriff und Trash im offenen Fort | Wahl von H bei zwölf Corp-Credits und einem Klick |
| ---: | --- | --- |
| 2 | Mit den sichtbaren Geldklicks nicht bezahlbar | Verdeckter Einbau |
| 4 | Drei Geldklicks und ein Run | Verdeckter Einbau |
| 5 | Zwei Geldklicks und ein Run | Verdeckter Einbau, Oldboy nimmt Geld |
| 12 | Ein Run | Geld |

Die Tabelle gilt für vier verfügbare Runner-Klicks und einen Credit je
Geldklick. Die [Gleichstandsentscheidung](../../../packages/ai/src/simulation/corp-plan-ranking.ts)
darf bei einem kostenfreien Einbau den zusätzlichen Klickaufwand für
eine mögliche Entsorgung berücksichtigen, wenn der spätere Rez finanziert
ist. Das ist eine Heuristik. Ob der Runner den Aufwand auf sich nimmt
und die Kampagne viermal auszahlt, bleibt offen.

In der Eröffnung mit fünf Corp-Credits führt die zusätzliche Möglichkeit
zu keinem Wechsel. Braindance und Effizienzexperten erreichen je +2.
Nach der Abwehrreserve für „Fels ist stark“ bleiben bei der Kampagne
zwei Credits, vier fehlen zum Rez. Die Gegenprobe mit einem tatsächlichen
Run auf F&E bestätigt den Verbrauch der sechs Credits. Auch die
Effizienzexperten sind keine freie Restgeldaktion für den wirtschaftlichen
Gleichstand.

### Nächste Gegenproben

| Reihenfolge | Vergleich und Gegenfall | Woran die Entscheidung hängt |
| --- | --- | --- |
| 1. Bestehende Agendawege prüfen | In der Partie mit Feuerwall und Priorisierter Anforderung zuerst die Zuordnung von Entscheidung 24 und das damalige Plangedächtnis sichern. Halten, Einbau, Verstärkung und weitere Agenda nach Karte und Fort trennen. Kontrollfall mit einem tatsächlich bezahlbaren Durchbruch. | Fehlt noch ein finanzierter Weg, bleibt die Auskunft offen oder verliert ein gemessener Weg? Die synthetische Fortprobe ersetzt den Nachweis für die Originalstellung nicht. |
| 2. Verwendung des Geldes verfolgen | Bei 15/160 und 004/22 erwartete Abwehr gegen tatsächliche Rez-Wahl und Ausgaben prüfen. Bei 004 trennen, ob ein Diebstahl ausbleibt, eine Gegenaktion ermöglicht oder sofort das Spiel beendet. | Nur eine noch mögliche Gegenaktion darf als zweiter Siegweg gelten. Schutz und Gegenaktion dürfen dieselben Credits nicht zugleich ausgeben. |
| 3. Fortsetzung über den Runner-Zug prüfen | Für ein bekanntes Wertungsziel die Absicht vor dem Run und die neue Lage danach vergleichen. Bei 047/269–270 den Folgeklick, bei 069/39 das Risiko und bei 077/156 den erfolgreichen Entwicklungsweg kontrollieren. | Ging das Ziel verloren, machte eine neue Information den Wechsel sinnvoll oder endete die Vorschau zu früh? Nur der erste Fall spricht für zusätzliches Gedächtnis, der letzte für eine gezielt tiefere Suche. |

### Wann lohnt sich eine größere Serie?

1. **Einzelstellung.** Den ersten Unterschied an derselben Sicht, Version,
   Vorgeschichte und Bindung belegen. Pro Gegenprobe nur die fragliche
   Wahl ändern. Danach beide Seiten frei spielen lassen, soweit der
   Versuch das vorsieht. Ein abweichender früherer Zug trennt die neue
   Partie vom historischen Entscheidungsfall. Bei Sichtverletzung,
   illegalem Befehl, Replay- oder StateHash-Abweichung die Auswertung stoppen.
2. **Bewertung.** Nur an gemeinsam messbaren Angeboten prüfen, ob der
   falsche Weg gewinnt. Einen gemeinsamen Sachfehler für beide Bots
   korrigieren. Für eine allgemeine Gewichtsänderung zunächst denselben
   Mechanismus an mehreren unabhängigen Ursprüngen aus verschiedenen
   Deckfamilien zeigen. Bleibt die Wahl unverändert, den technischen
   Befund abschließen und die Reichweite der Variante hinterfragen.
3. **Spielstärke.** Geändertes H gegen bisheriges H und Oldboy auf
   frischen, gepaarten Starts mit derselben Runner-Fassung und denselben
   gemeinsamen Modulen vergleichen. Das trennt den Beitrag von H von
   Verbesserungen der gemeinsamen Planung. Deckfamilien, Mindestgewinn,
   Stichprobe, Suchbudget und zulässige Mehrzeit vorab festlegen. Bekannte
   Fälle dienen der Entwicklung. Die [Lernstudie](corp-learning-plan.md#5-spielstärke-unabhängig-prüfen)
   hat eigene Voraussetzungen.

Im unabhängigen Review die stärkste Gegenerklärung prüfen. Eine Variante
kann auch begründet verworfen werden. Zusätzliche Siege und Niederlagen,
Rückschritte je Familie, Endgründe, Abbrüche und Laufzeit einschließlich
des 95. Perzentils getrennt ausweisen. Ein einzelner Siegerwechsel genügt
nicht. Bei *Remote Lab
Deflection* und *Hidden Node Control* (je 0 von 10 für beide Bots in B2.1)
bleiben Deckpassung und gemeinsame Aufbaufehler mögliche Erklärungen.

## Zusammenarbeit mit First Blood

[First Blood](../deck-library/projekt-first-blood-phase-2.md#zuständigkeit-für-die-mehrzügige-planung)
beschreibt die eigene Liste, Siegwege, Partner, Ersatz und Engpässe.
Die Bots verantworten aktuelle Verfügbarkeit, Fristen, Finanzierung und
Wahl. Das frühere FB-13 gehört zur Corp-Planung und zu Meister, FB-12
zur Runner-Planung.

### Vapor Ops als Referenzfall für die Vorschau

Bei der [Prüfung des Deckwissens](../deck-library/first-blood-fb-14-deckwissen.md)
übertrugen beide Bots Marker auf *Corporate War*. H sah nur eine Option
ohne Bewertung (`priority`). Die Vorschau konnte Entwickeln berechnen,
für Auszahlung und Übertragung meldete sie `outside_forecast`.
Der [Aufbau des Vorrats](../../../packages/ai/src/corp/score/corp-counter-bank-score-plan.ts)
bindet Quelle, Fort und Zielmenge. Die [Wertungskampagne](../../../packages/ai/src/plans/corp-opponent-campaign-continuity.ts)
verlangt eine konkrete Agenda. Ob der Zweck beim Übergang verloren geht,
ist am aktuellen Stand zu prüfen.

### Prüfaufträge zu First Blood

- Herkunft und Nutzer jeder Berechnung nennen. Listenvorrat, rechtzeitige
  Verfügbarkeit und Kosten trennen. Gleiche Wirkung nur einmal anrechnen.
- Bei zwei und drei Klicks Legalität, Zulassung, Vorschau, Vergleich und
  Vollzug je Markernutzung verfolgen. Erst bei zwei bewerteten Nutzungen
  desselben Vorrats lässt sich die Wirkung zusätzlichen Deckwissens messen.
- Ziel und Reserve über den Runner-Zug verfolgen. Die Wirkung auf Prognose
  und tatsächliche Wahl getrennt auf unbekannten Deckfamilien prüfen.

## Alternativen und spätere Arbeiten

**D1a, früherer Agendaeinbau.** Die ursprünglichen elf Kontrollen auf
`f7e29fad28` und beide Versuchsreihen auf `38e3c6c963` stimmten in allen
1.881 Befehlen überein. Bei 38/120 wählten beide Seiten des Vergleichs
dasselbe ICE. Die zusätzliche Agenda in r1 unterlag mit −17,5 Punkten.
Der oben beschriebene [Fall 38/121](#was-bisher-erreicht-wurde) gehört
zu diesem gemeinsamen Verlauf.

Die [spätere Gegenprobe](../../../packages/ai/src/simulation/corp-earlier-agenda.native.test.ts)
auf `bd400d054f` zeigt einen anderen Effekt. Bis einschließlich 38/119
stimmten die Befehle überein. Bei 38/120 erhöhte ein neuer Weg über
Grundgeld, ICE und Agenda den besten Wert des Geldklicks von −9 auf +4.
Durch den Gleichstand blieb es bei der ICE-Vorauswahl. Ohne die Variante wechselte H
zum anderen ICE. Die zusätzliche Agenda selbst unterlag. Ab der ersten
Abweichung sind gleich nummerierte Entscheidungen getrennt auszuwerten.
Der Befund zu 38/131 in dieser Probe gilt nur für den Variantenverlauf.

**C3, geplanter Nachzug.** Auf `644be6a61c` endeten 79 von 80 Starts
regulär. H änderte 59-mal die Vorauswahl. Bei 19 der 24 Wechsel von einer
Operation zu Grundgeld sprach allein die niedrigere geschätzte
Punktexposition für Geld. Diese Fälle verteilten sich auf neun Starts,
davon fünf mit *Remote Lab Deflection*. Die Variante `plannedHqDraw`
ließ unter engen Bedingungen die Operation stehen. Bei 18/4 folgte der
erwartete Nachzug und die Corp gewann statt zu verlieren. Bei 79/4 nahm
die Corp danach Grundgeld, schützte HQ schlechter und verlor statt zu
gewinnen. Es blieb bei 27 Corp-Siegen. In acht weiteren Paaren griff die
Variante nie ein. Beide Versuchsschalter bleiben im Spiel aus.

**Für künftige Vergleiche** auch einen ausgebliebenen Wechsel erfassen.
Bei gleichem Anfang die erreichbaren Zugenden vergleichen. Nach jedem
Schritt prüfen, ob der erwartete Nachzug, die eingeplante Aktivierung
oder die Wertung tatsächlich folgte und wofür die Corp das reservierte
Geld verwendete. Eine verbesserte Prognose und ein besseres Spielergebnis
sind getrennte Befunde.

### Gegner und Runner

- [Enemy](projekt-enemy.md) könnte aus beobachteten Handlungen und
  ausgelassenen Gelegenheiten gegnerische Absichten abschätzen.
  Die Planung der eigenen Ziele ist davon unabhängig. Verdecktes
  Gegnerwissen bleibt ausgeschlossen.
- Verfahren für Ziele, Finanzierungsprüfung und Gegenproben sind auf den
  Runner übertragbar. Seine Prioritäten und Merkmale brauchen eine eigene
  Bewertung aus Runner-Sicht.

### Phase E · Lernen

**Kann man den Sieger vorhersagen?** E5 bis E7 auf `644be6a61c`
umfassten 200 Starts mit Oldboy und 52.123 Aktionen. Ein Start erreichte
das Limit, 64 gewann die Corp und 135 der Runner. Die Replays aller
200 Starts stimmten. In der Schlussgruppe mit fremden Deckfamilien
zählten 230 freie erste Hauptentscheidungen aus 37 Partien.

| Prognose für die Corp | Brier-Fehler in der Schlussgruppe, kleiner ist besser |
| --- | ---: |
| Punkte, Credits und Zugnummer | 0,1448 |
| Erweiterte lineare Regression | 0,1651 |
| Entscheidungsbäume | 0,1638 |
| Lineare Regression mit dem Anteil von ICE mit gedrucktem Run-Ende | 0,1688 |

Früh im Spiel trennte selbst das einfache Modell die späteren Sieger
schlecht (AUC 0,5651). Das zusätzliche Listenmerkmal aus First Blood
verbesserte den Fehler in der Validierung um 0,0027. Das blieb unter
der vorab geforderten Verbesserung von 0,005. In der Schlussgruppe stieg
der Fehler um 0,0037. Das gepaarte 95-%-Intervall für den Vorteil
(−0,0085 bis +0,0008) schließt null ein. Bei nur drei fremden Corp-Listen
bleibt der Nutzen offen. Mehr Seeds derselben Listen liefern keine
zusätzlichen Ausprägungen des Merkmals.

**Welche Handlung hilft der Corp?** Dafür braucht es Gegenwege aus
derselben Entscheidung. Zehn von zwölf angesetzten Paaren waren gültig,
aus nur vier Ursprüngen. Die Vorauswahl brachte je einen zusätzlichen
Sieg und eine Niederlage. Nur der zusätzliche Sieg lag in Reichweite
der untersuchten Änderung von höchstens ±12 pro Angebot. Die
[verworfene Variante in Start 5](#frühere-versuche-nachprüfen) zeigt,
warum die gesamte bisherige Sichtfolge beider Seiten übereinstimmen muss.
Die Zahl der Stellungen oder Varianten sagt allein wenig darüber aus,
wie viele unabhängige Entscheidungen sich durch eine neue Bewertung
überhaupt ändern könnten.

Die [Trainingsgrenzen](corp-learning-plan.md#4-linear-trainieren-und-empfehlungen-ohne-eingriff-prüfen)
von mindestens 40 informativen Ursprüngen, je zehn Gewinnen und Verlusten
sowie zwei Familien je Seite sind verfehlt. Varianten derselben Partie
zusammenhalten, Deckfamilien beider Seiten trennen und die Schlussgruppe
erst nach der Modellwahl auswerten.
Ein neuronales Netz kommt bei wiederkehrenden Fehlern einer linearen
Bewertung derselben Angebote infrage. Fehlende Handlungswege müssen
zuvor den Vergleich erreichen.

## Unterlagen und Nachweise

Diese Seite führt die Entscheidungen des Projekts Meister. Bei jeder
Änderung den geprüften Stand, die erste abweichende Wahl, den Gegenfall
und die verbleibende Grenze aktualisieren. Eine Lieferung gilt nach
lokaler Prüfung als Ergebnis. Neue Vergleichsserien getrennt von älteren
Messungen ausweisen.

| Unterlage | Zweck und Aufbewahrung |
| --- | --- |
| [Modulprüfung](../../runbooks/corp-plan-module-review.md) | Wiederverwendbare Prüffragen, Zuständigkeiten und Gegenfälle aller zehn Module. Bei Änderungen der Modulgrenzen anpassen. |
| [Corp-Planvertrag](corp-plan-contracts.md), [Zugplanung](turn-campaign-planner.md) und [Diagnose](corp-decision-diagnostics.md) | Maßgebliche Regeln für Angebot, Bindung, Neuplanung und Entscheidungsbericht. |
| [Strategiefälle](corp-strategy-analysis.md) und [lineare Bewertung](corp-linear-evaluation.md) | Die Planverträge und die Diagnose verwenden die Vergleichsfälle, Ausschlussregeln und Formeln. |
| [Lernverfahren](corp-learning-plan.md) und [Modellversuche](learned-evaluation.md) | Messkriterien und Referenzversuche für die G2- und Trainingsanleitungen. |
| [B2.1 und Einbauzeitpunkt](../../../scripts/meister-b21/README.md) | Der Fensterversuch nutzt die [Simulationseinstellungen](../../../scripts/meister-c3/development.mts) und den [Eingriff in die freie Wahl](../../../scripts/meister-gegenwege/instrument.mts). Die lokalen Gegenproben verwenden zusätzlich den [Paarvergleich](../../../scripts/meister-gegenwege/paired.mts). |

**Private Vergleichsdaten** im Hauptcheckout unter `docs/Berichte/Projekt-Meister/`
dienen der Nachprüfung. Nach Abschluss der jeweiligen Gegenprobe den
Bedarf gemäß [Aufbewahrungsregeln](../../decisions/documentation-retention.md#berichte)
neu bewerten. Serienberichte und zentrale Evidence-Registry gesondert schützen.

- `B2.1-68e9fc74c6e/Nachweise.zip` mit `Nachweise.sha256` sichert die
  ursprünglichen Berichtspfade, Paarungen und Entscheidungen einschließlich
  der Fenster-Serie. `Historisch-Planwechsel.json` enthält die getrennte
  Nachrechnung zu 3/213.
- `Finanzierung-02da4c9b933/Nachpruefung.md` ordnet die sechs Einzelwahlen
  und sechs freien Partien den Abnahmedateien zu. Zur Wiederholung die
  Eingaben unter dem dort angegebenen relativen B2.1-Pfad bereitstellen.
- `Gegenwege/` enthält die Ausgangswahl und die kontrollierten Verläufe
  für 3/138 und 3/213. Für die Wiederholung gilt der Git-Stand
  `d3b53cd945` mit `scripts/meister-gegenwege/site.mts` und `war.mts`.
  Die Versuche setzen die damaligen Angebote und Bewertungsregeln voraus.
  Die genauen Aufrufe und die Nachrechnung stehen in diesem Stand unter
  `docs/architecture/ai/meister-gegenwege.md` und `meister-planwechsel.md`.
- `Konzeptreview-833e43510d1/Gegenproben.md` und `Einzelproben.json`
  unterscheiden die Eingriffe in 15 und 004. `Auswertung.md` ordnet die
  Gegenfälle 047, 069 und 077 zu. Für die erneute Prüfung die gebundenen
  Daten verwenden. Ältere Worktree-Links bezeichnen den damaligen Messort.

### Aktuelle Stellungsprüfungen

Die gezielten Prüfungen zum Stellungswissen stehen in
[`meister-money-clicks.native.test.ts`](../../../packages/ai/src/simulation/meister-money-clicks.native.test.ts)
und [`corp-score-protection-assessment.test.ts`](../../../packages/ai/src/runtime/corp-score-protection-assessment.test.ts).
Sie prüfen die gebundene Bezahlung, die Vergleichswerte und den gewählten
Befehl. Die nativen Kontrollen prüfen zusätzlich Replay und StateHash.
Die früheren Serien beantworten die Spielstärkefrage für diesen Stand
nicht.

Auf dem Dokumentationsstand `aa0d36b9c1` bestanden am 29.12.2026
**177 Tests** in den beiden unten genannten Dateien. Die Prüfungen
umfassen freie Botentscheidungen und gezielt hergestellte Fortsetzungen.
Sie messen keine Siegquote. Der folgende Aufruf wählt nur diese Fälle aus.

```powershell
corepack pnpm --filter @netgrid/ai exec vitest run src/simulation/meister-money-clicks.native.test.ts src/corp/score/agenda-workshop-window.native.test.ts --maxWorkers=1 --testTimeout=30000
```

Für die private Auswertung kann `MEISTER_AUDIT` auf eine neue absolute
JSONL-Datei im lokalen Berichtsordner zeigen. Die Meister-Prüfung hängt
die Auswahlprotokolle an. Die Werkstattprüfung vergleicht die Angebote
und den Vollzug direkt im Test.
Für die Laborserie 43 liegen Ausgangsdiagnose und Abnahme im
Hauptcheckout unter `docs/Berichte/Decklabor/` in
`Einzelanalysen/2026-12-29-P2-15/Befund.md` und
`Betreuung/2026-12-29/Lokal-1041/Bericht.md`.

### Frühere Versuche nachprüfen

Die [nächsten Gegenproben](#nächste-gegenproben) verwenden die aktuellen
Stellungsprüfungen, die jeweilige Originalpartie und die gesonderten
B2.1-Nachweise. Gleiche Startnummern in C3 und B2.1 bezeichnen
unterschiedliche Partien. Die Tests für den [Agendaeinbau](../../../packages/ai/src/simulation/corp-earlier-agenda.native.test.ts)
und den [geplanten Nachzug](../../../packages/ai/src/simulation/corp-planned-hq-draw.native.test.ts)
erzeugen ihre Eingaben selbst. Die Versuchsberichte stehen im Git-Stand
`833e43510d`, die damaligen Auswertungswerkzeuge zuletzt in `8e7ea028ae`.
Die privaten Rohreihen sind daraus nicht wiederherstellbar.

**Eine bereits gesehene Karte in F&E.** Eine andere Reihenfolge verdeckter
Karten ist für einen Entscheidungsvergleich nur zulässig, wenn bis zur
Wahl beide Seiten dieselben Beobachtungen und dieselben Zufallsbelege
haben. Auch ein Zugriff ohne Zonenwechsel, eine Vorschau oder eine
sichtbare Auswahloption kann eine Karte verraten. Die Prüfung umfasst
jeden Schritt, auch wenn am Ende wieder dasselbe Brett zu sehen ist.

Im fünften Start der Vorprobe blieb die beim fünften Zugriff gezeigte
Karte in F&E. Der damalige Versuch wählte die tauschbaren Karten allein
nach der Zone aus. Auf `f2472f3455` ließ sich der erste Unterschied vor
Befehl 163 bestätigen. Nur der Runner sah Karte 432 anstelle von 521.
Damit war die Variante für die Entscheidung bei 180 ausgeschlossen.
Auf `8e7ea028ae` wich bereits der Zustands-Hash bei der Pflichtziehung
an Index 2 ab. Den historischen Verlauf kann man nach der Bereinigung
der privaten Rohdaten nicht mehr abspielen.

Der [F&E-Regressionstest](../../../packages/ai/src/simulation/meister-rd-history.native.test.ts)
erzeugt seine Stellungen selbst und spielt kurze Folgen legaler Aktionen
mit der aktuellen Engine. Er prüft vier Fälle.

- Beim Tausch von 521 und 432 unterscheiden sich die Sichten erstmals
  beim Zugriff und nur für den Runner.
- Lässt der Runner 521 oder 520 liegen, sieht das Brett anschließend
  gleich aus. Seine KI erhält weiterhin die jeweilige Kartenkennung im
  Ereignisverlauf. Die Corp erhält sie in beiden Fällen nicht.
- Ein Tausch zweier ungesehener Karten unterhalb der gezeigten Karte
  lässt beide Sichtfolgen und die nächste Runner-Eingabe unverändert.
- Auch ohne Run zeigt eine private Inspektion die Karte in der Auswahl
  und danach in der Vorschau. Ein Tausch darunter bleibt unbemerkt.

Jede Folge muss aus ihrer eigenen Ausgangsstellung denselben Endhash
erreichen wie ihr Replay. Zwischen verschiedenen verdeckten Reihenfolgen
dürfen die Zustands-Hashes abweichen. Die Fälle prüfen die Vergleichbarkeit
von Stellungen. Sie sagen nichts über die Güte einer freien Botwahl aus.

```powershell
corepack pnpm --filter @netgrid/ai exec vitest run src/simulation/meister-rd-history.native.test.ts --maxWorkers=1 --testTimeout=30000
```
