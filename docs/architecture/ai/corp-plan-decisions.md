# Welche Entscheidungen die Corp-Planmodule vorwegnehmen

Stand 16.12.2026 · Gemeinsame Planwahl im privaten Corp-Simulator

Die [Architekturprüfung vom 19.12.2026](corp-linear-evaluation.md) ordnet
die verbliebene Vorauswahl auf `main` ein und beschreibt den Vorschlag
für die gemeinsame Bewertung. Für G2 setzt der lineare Zusatz bei einer
offenen Vorschau im Vergleich aus. Andere Lernversuche auf dieser Seite
haben eigene Regeln für unvollständige Wege.

Der [Zugplaner](turn-campaign-planner.md#gemeinsame-planwahl-der-corporation-im-simulator)
führt die vor einer Bindung verfügbaren Vorhaben zusammen. Die
[Umsetzungsstrategie](learned-evaluation.md#fünf-große-entwicklungsschritte)
beschreibt die fünf Entwicklungsschritte. Die Einzelanalysen ab
[Umfang und Maßstab](#umfang-und-maßstab) dokumentieren die Ausgangslage
vom 13.12.2026 auf `8504546be`. Der aktuelle Vertrag folgt hier.

## Gemeinsames Angebot vor der Bindung

Die zehn [Aufgaben](../../../packages/ai/src/plans/corp-strategic-offers.ts)
verwenden dieselbe Trennung von Hauptziel und Ausführung. Ein Beispiel
ist ein Geldklick. Die Wirtschaft kann damit eine konkrete Wertung
finanzieren, die Verteidigung eines Forts vorbereiten oder den
verfügbaren Geldbestand erhöhen. Der ausführende Schritt allein verrät
das Ziel nicht. Ebenso kann der Schutz eines Wertungsforts von der
Verteidigung ausgeführt werden, ohne dass das Fort selbst eine
unmittelbare Aktion anbietet.

| Zuständigkeit | Informationen oder Aufgabe im Vergleich | Was fachlich gebunden bleibt |
| --- | --- | --- |
| Wertung | Punkte, verbleibende Schritte, Finanzierung, Frist, aktuelle Gefahr und Wertungszeitpunkt | Gültigkeit der Agenda, Zahlungsweg und unmittelbare Wertungsfenster |
| Wertungsfort | Ort, Aufbauphase, Bedarf, verfügbare Zeit und Wiederverwendung | Belegbarkeit des Orts und bestätigte Unterstützung |
| Verteidigung | Fort, Druck, Schutz nach Einbau, Rez- und Wertungsreserven soweit belegt | Rechtzeitige Antwort und genaue Ausführung am gewählten Ziel |
| Wirtschaft | Geldbedarf, Begünstigter, Nettozufluss, Restlücke und Kosten | Gedeckte Zahlung und Quellen des Geldes |
| Virusdruck | Zähler, Dringlichkeit und Rettung vor dem Pflichtziehen | Nützlichkeit und aktuelle Bereinigungskosten |
| Bestrafung | Kampagne, erreichbare Wirkungen, Verlässlichkeit, belegtes Spielende und Kosten je Folge | Zulässigkeit der Route und der Reaktion |
| Ausführung der Bestrafung | Aktuelle Befehle für denselben Bedarf | Nach der Wahl ausschließlich die gewählte Quelle und Folge |
| Fallen und Bluff | Ort, Phase, geplante Entwicklung und Wissen des Runners über die Falle | Gültigkeit des Ziels und Reaktionen während des Zugriffs |
| Hand und Agenden | Handgröße, Agenden, Limit und Zweck der Handaktion | Konkrete Auswahlen, Abwurf und Auflösung |
| Zugabschluss | Abschluss des Zugs | Abschlussprüfung und ausstehende Pflichten |

Die Fachmodule liefern ihre vorhandenen ausführbaren Beiträge. Der
gemeinsame Vergleich kann eine Präferenz für einen bestimmten Einstieg
überstimmen und auch einen Einstieg wählen, dessen beste zulässige Linie
die letzte Auswahl der regulären Suche nicht überstanden hat. Die
Herkunftsmessung trennt vorhandene und bereite Instanzen, aktuelle Wege,
erzeugte und gebündelte Einstiege sowie die Zuordnung zum ausführenden
Modul. Noch vor der Erzeugung eines Angebots verworfene Wege, etwa
andere Kampagnenrouten oder Standorte einer Falle, bleiben außerhalb
der Auswahl. Eine hohe Zahl legaler Kartenaktionen ist daher keine
Messung strategischer Alternativen.

### Was die Bewertung sieht

Die [Eingabe](../../../packages/ai/src/plans/corp-strategy-choice.ts)
`corp-strategy-options-v2` umfasst die Sieggrenze, eigene automatische Deckvorbereitung,
verfügbare Werkzeuge auf der Hand, geprüfte Vorgaben, gegebenenfalls
die validierte externe Hypothese, aktuelle Absicht und Reserve sowie
die Corp-Sicht auf die Stellung. Druck auf HQ, F&E und Außenforts,
beobachtete Runs, Installationen und sichtbare Eisbrecher stammen aus
der bisherigen Beobachtung des Runners. Weder sein Deck noch verdeckte
Handkarten werden gelesen. Externe Hinweise erteilen keine Spielaufträge.

Je Option sieht die Bewertung Aufgabe, Ausführung, Zielart, Investition,
belegte Kosten, Folgeschritte, verbleibende Mittel, Nutzenbeiträge
und die Grenze der Vorschau. Fehlende optionale Risiko- oder
Finanzierungsdaten bleiben unbekannt. Die Reihenfolge folgt den
Angebotsmerkmalen. Die Kennungen der Aktionen, Karten, Pläne und die
bisherige Wahl bleiben im lokalen Nachweis. Die Bewertung erhält eine
unveränderliche Kopie und liefert genau einen endlichen Wert je Option.
Standardmäßig bleibt bei Gleichstand die bisherige Wahl erhalten.

### Stellung nach einer Folge bewerten

Im [Stellungsvergleich](corp-plan-contracts.md#stellungsvergleich-nach-dem-ersten-schritt)
ermittelt die [Bewertung](../../../packages/ai/src/plans/corp-position-value.ts)
für die Ausgangsstellung und die erreichte Stellung dieselben Beiträge.
Die Differenz bewertet Punkte, Agendaentwicklung, ICE, gefährdete
Agenden in HQ, Druck auf einzelne Ziele, finanzierbare Verteidigung,
verbleibende Klicks und freie Credits. Der Preis des gemeinsamen
Rez-Bedarfs mindert den verfügbaren Betrag einmal. Ein Credit,
der bereits in eine Operation geflossen ist, steht nur über deren
tatsächlichen Rückfluss erneut zur Verfügung.

Die beiden Seiten können unterschiedlich nah am Sieg sein. Bei höchstens
zwei fehlenden Punkten der Corp wiegt die nächste Wertungsmöglichkeit
stärker. Bei höchstens zwei fehlenden Runner-Punkten steigen die Kosten
eines möglichen Zugriffs und ungeschützter Agenden in HQ. Der Druck
auf HQ, F&E oder Außenforte beeinflusst die Bewertung belegter
Zugangsmöglichkeiten. Die Verteidigung betrachtet sichtbare Programme,
Vorbereitung und Wiederholungsangriffe unter einem gemeinsamen
Runner-Budget. Mögliche Zugriffe sind Obergrenzen. Verdeckte Handkarten,
Deckreihenfolge und tatsächliche Zielwahl bleiben unbekannt.

Die automatische Deckvorbereitung liefert den Schwerpunkt für schnelles
Werten. Vollständig auf der Hand verfügbare Werkzeuggruppen für
beschleunigte Wertung, Zentralschutz und Finanzierung verändern die
Gewichte. Die aktuelle Credit-Reserve stammt aus dem laufenden Auftrag.
Die Rechnung sortiert Wege eines Einstiegs nach ihrem Stellungswert.
Beim Vergleich der Einstiege teilt sie zusätzlich den bisherigen
Fähigkeitsbeitrag durch drei und rundet ihn auf ganze Punkte.
Bei unvergleichbaren Enden enthält sich die deterministische Regel
für die ganze Entscheidung. Bei gleicher Bewertung gilt im Grundversuch
die bisherige Wahl. Das gelernte Vergleichsmodell kann auch bei offenen Wegen
entscheiden und erhält eigene Merkmale für die Grenzen des Wissens.

Über den aktuellen Zug hinaus schätzt die KI für jede bereits
installierte Agenda getrennt, ob die regulären Entwicklungen und
erforderlichen Geldklicks in das flexible Aktionsbudget des nächsten
oder der beiden nächsten Corp-Züge passen. Dafür setzt sie den
aktuellen sichtbaren Bedarf und die verbleibenden freien Credits an.
Die Rechnung garantiert keine Wertung. Ein künftiger Kartenzug,
Einkommen aus neu gezogenen Karten, Sonderaktionen oder eine
bestimmte Runner-Reaktion sind nicht vorweggenommen.

### Gleiche Stellungswerte im Versuch

`resolveTies: true` setzt [erneut geprüfte Folgeangebote](corp-plan-contracts.md#angeforderte-installation-erneut-prüfen)
voraus. Die [Entscheidung bei Gleichstand](../../../packages/ai/src/plans/corp-position-tie.ts)
vergleicht nur Wege mit demselben höchsten Stellungswert. Für die
Neuwahl müssen alle Zugenden vollständig berechnet sein und ein
gemessenes Runner-Fenster besitzen. Es gelten der Reihe nach

1. größerer Punkteabstand zugunsten der Corp,
2. geringere Gefahr eines gegnerischen Siegs, geringerer maximaler
   Zugriff und geringere Gesamtexposition,
3. eine erreichbare Wertung im nächsten Zug,
4. geringere Unterdeckung der Reserve und geringerer Handüberschuss,
5. bei zwei finanzierten Verteidigungsangeboten mit belegtem Schutz
   derselben Zentrale die geringere Zugriffsquote, anschließend der
   kleinere Gesamtbetrag für Installation und Rez.

Geld über der Reserve gibt keinen weiteren Vorteil. Bei vollständigem
Gleichstand bleibt die bisherige Reihenfolge erhalten. Eine gebundene
Fortsetzung kann bei identischem Hauptwert gegenüber einem nach diesen
Kriterien besseren Zugende weichen. Dafür steht im Nachweis
`safer_tie`. Für unterschiedliche Hauptwerte gilt weiterhin die
gesonderte Regel zum [Festhalten am Plan](corp-plan-contracts.md#folgeauftrag-nach-der-tatsächlichen-wahl).
Die Regel bewertet die vorgelegten Wege und erweitert die Suche nicht.

### Wert einer Auszahlung und zusätzlicher Zentralschutz

Im [Versuch mit aktivierten Einnahmen](corp-plan-contracts.md#aktivierte-einnahmen-im-zugvergleich)
gilt für die Auswahl der Folge und den Vergleich der Einstiege dieselbe
[Stellungsrechnung](../../../packages/ai/src/plans/corp-position-value.ts).
Eine Auszahlung nach Installation oder Rez wird anhand des tatsächlichen
Guthabens unmittelbar davor und danach bewertet. Erst spätere Ausgaben
können von ihr abhängen. Hat der Weg bereits mit einem Geldklick oder
einer Operation begonnen, bleibt dieser erste Zufluss für den Nachweis
einer Folgezahlung maßgeblich.

Bei überschüssiger Liquidität vergleicht der Versuch eine direkt
beginnende Auszahlung oder die zusammenhängende Vorbereitung und
Auszahlung mit gewöhnlichen Geldklicks. Jeder nach Abzug der
Vorbereitungskosten und der eingesetzten Klicks verbleibende zusätzliche
Credit bringt einen Punkt, höchstens drei. Ein Verkauf erhält diesen
Vorteil nie. Nach der Aktivierung zählt auch eine erst am Zugende
messbare Unterdeckung der Reserve. Das gilt selbst bei geringerem
freiem Guthaben als vor der Entnahme. Der Verlust eines gerezzten ICE
kostet bereits sechs Punkte
für die beiden Bestandsänderungen. Dazu kommen mögliche Änderungen von
Zugriff, Rez-Bedarf, Decknutzen und Wertungsfenster. Eine bloße
Verkaufsvorbereitung erhält den bisherigen positiven Fähigkeitsbeitrag
nicht mehr. Erst ein berechneter Verkauf mit gedecktem Zweck und
nachgewiesenem Zahlungs-, Schutz- oder Reservebedarf hebt den Abschlag
für die Vorbereitung auf.

Für die ersten drei Corp-Züge verwendet `earlyDefense` die gemessenen
Zugriffswahrscheinlichkeiten auf dort gefährdete Agenden. Die größere
der beiden Wahrscheinlichkeiten plus die halbe Summe ergibt das
Vergleichsmaß. Die Verringerung geht mit dem Faktor sechs gerundet in den
Verteidigungswert ein. Bei unveränderter oder gestiegener
Zugriffswahrscheinlichkeit am Ort entfallen für zusätzliche Schichten
oberhalb der ersten der allgemeine Aufbau- und der Deckbonus.
Der entbehrliche Installationsklick kostet weitere drei Punkte.
Die Messung erfasst weder einen Zugriff ohne dort gefährdete Agenda
noch den Wert einer erst in einem späteren Zug benötigten Schicht.
Die Zahlen sind Versuchsparameter.

### Restzeit, Punktestand und unmittelbare Gefahr

Im Simulator baut `goalPressure` auf der Prüfung der Folgeangebote auf.
Der Vergleich von Pfaden desselben Einstiegs und der Vergleich der
Einstiege verwenden beide `positionDelta`. Für jede bekannte installierte
Agenda zählt der Bedarf an gewöhnlichen Entwicklungen einschließlich
zusätzlicher Geldklicks nach der gemeinsamen Rez-Reserve. Bei leerem
F&E entfällt der nächste Wertungszug. Bei einer übrigen Karte entfällt
der übernächste. Pro Zeitfenster zählt höchstens eine Agenda. Das ist
eine Schätzung unter den heutigen Bedingungen. Weder künftige Karten
noch eine unveränderte Lage nach dem Runner-Zug sind zugesichert.

Ein potenziell siegbringender Zugriff kostet zusätzlich 148 Punkte.
Eine erreichbare eigene Schlusswertung im nächsten oder übernächsten
Zug erhält 52 oder 24 Punkte, bei höchstens zwei verbleibenden Karten
94 oder 48. Bei unmittelbarer Gefahr bleibt ein Viertel davon. Die
Deckknappheit selbst hebt sich beim Vergleich gleicher Restbestände
auf. Entscheidend ist, ob der Weg die Frist einhält. Ein bereits
entschiedenes Spiel behält den regulären Endwert. Diese Gewichte
sind Versuchsparameter.

`scripts/lib/corp-terminal-value.mjs` trainiert offline eine
Wahrscheinlichkeit für einen Corp-Sieg. Ein gemeinsamer Start hat
unabhängig von der Zahl seiner Beispiele das gleiche Gewicht.
`hybrid` darf nur bei durchgehend gemessenen Zugenden mit
bestätigtem Zeithorizont bis zu zwölf Punkte gegenüber dem höchsten
Modellwert im selben Vergleich abziehen. Ein Sieg, eine offene
Projektion oder eine unvollständige Messung sperrt diesen Zusatz
für den gesamten Vergleich. Die Planbindung und ihre Toleranz
bleiben bestehen. Gewichte und Auswertungsfunktion gelangen
ausschließlich über das lokale Versuchsskript in den Simulator.

### Gegenprobe für den Nutzen eines Geldschritts

Die [Creditbewertung](../../../packages/ai/src/plans/corp-position-value.ts)
prüft in der Versuchsvariante `purposeCredits: true` jeden berechneten
Weg für einen Geldklick oder eine gewinnbringende Operation getrennt.
Sie zieht den ersten Nettozufluss aus dem Guthaben vor den folgenden
Zahlungen ab. Spätere Einnahmen und Ausgaben bleiben erhalten. Reicht
der veränderte Betrag erstmals nicht mehr für einen tatsächlich
bezahlten Schritt, wird genau diese Abhängigkeit vermerkt. Sie erhöht
den Wert des Wegs einmalig um drei Punkte. Eine bloß mögliche Zahlung
auf einem anderen Weg begründet diesen Vorteil nicht.

Ein belegter gemeinsamer Rez-Bedarf mindert die verfügbaren freien
Credits bereits in der Stellung. Er erhält keinen weiteren Zahlungsbonus.
Die ausdrückliche Reserve aus dem laufenden Auftrag behält ihr Gewicht.
Ohne Reserve zählt ungebundene Liquidität bis zwei Credits mit je einem
Punkt. Überschuss darüber bringt keinen weiteren Vorteil. Die Rechnung
ist eine begrenzte Gegenprobe entlang derselben Aktionen. Sie sagt nicht
voraus, welche andere Folge der Planer ohne die Einnahme gefunden hätte.

Die [Bindungsprüfung](corp-plan-contracts.md#folgeauftrag-nach-der-tatsächlichen-wahl)
verwendet dieselbe Bewertung auf den frisch angebotenen Schritten.
Der gemessene Vorsprung vergleicht den aktuell besten Weg mit dem
besten neu berechneten Weg des angeforderten nächsten Befehls. Die
alte Bewertung wird nicht als unveränderliche Zusage fortgeschrieben.

### Deterministische Bewertung im Simulator

Die [Regel](../../../packages/ai/src/plans/corp-strategy-evaluation.ts)
`corp-strategy-deterministic-v2` arbeitet auf den unveränderlichen
Alternativen. `evaluateDeterministicCorpStrategy` liefert die Werte.
`explainCorpStrategy` zerlegt dieselbe Rechnung pro Angebot in acht
Grundbeiträge und den Beitrag aus Kartenfähigkeiten. Die Summe ist ein
relativer Vergleichswert innerhalb dieser Entscheidung. Sie ist keine geschätzte Gewinnwahrscheinlichkeit.

| Beitrag | Maßstab |
| --- | --- |
| Fortschritt | Tatsächliche Aufgabe, erreichbare Punkte, Sieggrenze und mögliche weitere Verwendung im Zug |
| Zeit | Verbleibende Entwicklungen, Frist und Spielraum im belegten Wertungsfenster |
| Verteidigung | Gefahr für das Ziel aus der Corp-Sicht, finanzierter Schutz nach dem Rez, gefährdete Agenden in HQ |
| Risiko | Zugangschance, mögliche Niederlage und weiterer Angriff nach dem ersten Stopp |
| Finanzierung | Sicherer Ertrag, offener Betrag und Schließen eines konkreten Bedarfs für Wertung, Abwehr oder Operation |
| Ressourcen | Zusätzliche Lücke zur Reserve, weitere Klicks und abgegebene Agendapunkte |
| Deck | Automatisch erkannte Wege und Handwerkzeuge, geprüfte Präferenzen und optional bestätigte externe Hinweise |
| Entgangene Alternative | Einmaliger Abschlag, falls der erste Klick ein enges Zeitfenster verdrängt und die Vorschau keine entsprechende Folgeaufgabe enthält |

Die [Aufbereitung der Angebote](../../../packages/ai/src/plans/corp-strategic-offers.ts)
unterscheidet den direkten Einbau einer Agenda von der Vorbereitung
durch ein anderes Modul. Nur ein genau zugeordneter, durchfinanzierter
Schutz mit erhaltener Reserve und belegtem Stopp liefert die verbleibenden
Klicks und Credits nach dem ICE-Einbau. Ein weiterer möglicher Run begrenzt
den Schutzbonus. Eine unbekannte Folge bleibt offen. Der Abgleich einer
Folgeaufgabe nach ihrer Rolle ist gröber als eine gesicherte Fortsetzung
desselben konkreten Auftrags. Druck beschreibt das bisher beobachtete
Verhalten des Runners und keine Kenntnis seiner Hand.

Für den [freien Vergleich](learned-evaluation.md#ergebnis-des-zweiten-großen-schritts)
wird `corpStrategyExperiment` mit `mode: "evaluate"` und
`evaluate: evaluateDeterministicCorpStrategy` ohne einzelnen
Aktionsindex zusammen mit dem privaten Empfänger gesetzt. Die
Referenz nutzt `mode: "observe"`. Beide durchlaufen dieselbe Planung.
Die lokale Auswertung trennt neue Aufträge, tatsächlich andere Befehle
und geänderte Sieger.

### Versuch und Nachweis

Die [private Entscheidungsdiagnose](corp-decision-diagnostics.md) verbindet
die fachlichen Ausschlüsse mit der Vorauswahl, den einzelnen Wertbeiträgen,
der Prüfung laufender Aufträge und dem bestätigten Engine-Befehl.

Der [Versuch mit getrennten Geldaufträgen](corp-decision-diagnostics.md#ein-geldklick-für-mehrere-zwecke)
erhält mehrere belegte Empfänger einer Grundgeldaktion. Der Ausführer
bleibt `corp.economy`. Die Regel gilt ausschließlich für diesen
Simulatorversuch. Die bisherige Vergleichsgruppe B bleibt reproduzierbar.

`simulateAiGame` benötigt für `corpStrategyExperiment` den privaten
`corpStrategyCapture`. Mit `mode: "observe"` wird nur erfasst. Mit
`mode: "evaluate"` erhält die Funktion `evaluate` alle freien Vergleiche
oder mit `actionIndex` genau eine vorher bestimmte Entscheidung.
Ein gebundener oder unerreichter Zielindex, ungültige Werte und eine
Abweichung zwischen gewähltem Auftrag und Ausführung brechen den Versuch ab.
Die kleineren Versuche `corpProjectTrial` und `corpOrderTrial` können
nicht gleichzeitig eingreifen. Der reguläre Betrieb aktiviert keine
dieser Varianten.

Das [Protokoll](../../../packages/ai/src/simulation/corp-strategy-recorder.ts)
verknüpft Entscheidungsindex, Zustand, Wahl, Hauptziel, konkreten Bedarf,
Plan, Schritt und tatsächlich angewandte Aktion. Die
[Regressionen](../../../packages/ai/src/simulation/corp-strategy-choice.native.test.ts)
prüfen Beobachter, Gleichstand, tatsächlichen Wechsel, Fortsetzungsprüfung
und ungültige Eingaben. Die [Tests der Suche](../../../packages/ai/src/plans/turn-remainder-search.test.ts)
prüfen auch fachliche Eingaben für seltene Aufgaben, zusätzliche Einstiege
und reine Folgeschritte.

### Reichweite am 15.12.2026

Auf `6aec280e9` erreichten 6.144 Einstiege den Zugplaner. Von
6.280 erzeugten Einstiegen wurden zuvor 133 zusammengefasst und
drei einem anderen zuständigen Modul zugeordnet. Die zehn Rollen
sind in jedem Hauptfenster erfasst. Die letzte Spalte zählt die
freien Vergleiche, in denen das jeweilige Ziel angeboten wurde.
Mehrere Ziele können in derselben Entscheidung vorkommen.

| Hauptaufgabe | Fenster mit bereiter Instanz | Einstiege als Ausführer | Einstiege als Hauptziel | Freie Vergleiche als Ziel |
| --- | ---: | ---: | ---: | ---: |
| Wertung | 969 | 607 | 1.405 | 118 |
| Wertungsfort | 1.455 | 0 | 39 | 19 |
| Verteidigung | 1.027 | 899 | 880 | 43 |
| Wirtschaft | 2.215 | 3.481 | 2.670 | 130 |
| Virusdruck | 0 | 0 | 0 | 0 |
| Bestrafung | 1 | 2 | 2 | 0 |
| Ausführung der Bestrafung | 0 | 0 | 0 | 0 |
| Fallen und Bluff | 0 | 0 | 0 | 0 |
| Hand und Agenden | 178 | 435 | 428 | 36 |
| Zugabschluss | 720 | 720 | 720 | 0 |

Fünf Hauptaufgaben erreichten eine freie Wahl. Die zwei Einstiege der
Bestrafung erreichten keine freie Wahl. Virusdruck, gebundene
Bestrafungsfolge und Fallen traten in diesen Starts nicht als eigene
Angebote auf. Für sie prüfen Modultests die Verarbeitung. Eine Aussage
über ihre Spielstärke lässt sich daraus nicht ableiten.

### Mehrere Angebote derselben Aufgabe am 16.12.2026

Der [Versuch mit mehreren Wegen je Aufgabe](learned-evaluation.md#mehrere-wege-je-aufgabe)
erfasst die zehn aktiven Module über 135 reguläre Referenzpartien.
Bei 1.003 von 1.871 freien Entscheidungen konkurrieren mindestens zwei
Wege derselben Aufgabe. In 385 davon gibt es nur diese eine Aufgabe.
Insgesamt bleiben 4.987 Angebote, davon 1.400 über den ersten Vertreter
je Aufgabe hinaus. Das ist eine Zählung innerhalb der neuen Fenster.
Die frühere Erhebung von `same_task` verwendete andere Starts und
eine engere Auswahl.

| Modul | Bereite Instanzen | Ausführbare Einstiege als Ausführer | Als Ziel | Freie Fenster als Ziel | Davon mit mehreren Wegen | Gewählt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Wertung | 5.437 | 2.583 | 5.271 | 837 | 186 | 763 |
| Wertungsfort | 4.562 | 0 | 143 | 121 | 0 | 77 |
| Verteidigung | 3.161 | 2.938 | 2.538 | 423 | 12 | 175 |
| Wirtschaft | 12.729 | 11.438 | 9.039 | 1.730 | 670 | 582 |
| Virusdruck | 9 | 9 | 9 | 2 | 0 | 2 |
| Bestrafung | 65 | 66 | 69 | 19 | 1 | 19 |
| Gebundene Ausführung | 3 | 3 | 0 | 0 | 0 | 0 |
| Fallen und Bluff | 412 | 394 | 409 | 74 | 3 | 36 |
| Hand und Agenden | 724 | 1.499 | 1.452 | 381 | 225 | 217 |
| Zugabschluss | 2.331 | 2.331 | 2.331 | 0 | 0 | 0 |

Die ersten drei Zahlenspalten umfassen die Planung einschließlich
gebundener Fenster. Ein Auftrag kann mehrere ausführbare Anfänge haben.
Mehrere Ziele können im selben freien Fenster vorkommen. Eine
Wirtschaftsaktion für eine Wertung zählt als Ausführung der Wirtschaft
und als Ziel der Wertung. Die letzte Spalte zählt die bisherige Wahl in
freien Fenstern. Ausführungsfolgen und Zugabschluss sind korrekt von
der freien Zielwahl ausgeschlossen.

**Welche Vorauswahl blieb damals?** Der Vergleich in `scope: "portfolio"`
behebt die Beschränkung auf eine Linie je Aufgabe in der gemeinsamen
Auswahl. Er holt keinen schon zuvor verworfenen Bedarf zurück.

- Wertung, Wirtschaft und Handverwaltung liefern regelmäßig Alternativen.
  Die [Vorbereitung des ICE-Verkaufs](corp-plan-contracts.md#bedingter-ice-verkauf)
  schließt eine konkret belegte Lücke in der Wirtschaft. Sie verlangt eine
  andere Berechnung als wiederkehrendes Einkommen.
- Das Wertungsfort liefert weiterhin höchstens ein eigenes Aufbauziel.
  Der erste Ansatzpunkt für unterschiedliche freie Orte ist
  `buildCorpScoringRemoteProjectSignals`. Die Verteidigung liefert trotz
  423 freien Fenstern mit diesem Ziel nur zwölfmal mehrere Ausführungen.
  Vor der Übergabe an die Suche sind insbesondere die Reihenfolge der
  Schutzaufträge und die Wahl von `selectedBand` zu prüfen.
- Virusdruck, Bestrafung und Fallen kommen als freie Ziele vor. Die
  Fallzahlen reichen nicht aus, um aus seltenen Mehrfachangeboten einen
  bestimmten fehlenden Plan abzuleiten. Bei der Bestrafung liegt die
  freie Wahl in der Kampagne. Die Ausführung bleibt an diese Wahl gebunden.

### ICE und Standort vor der Bindung vergleichen

Im Versuch `corp-folgeplaene-20261216` kann dieselbe Verteidigung
mehrere ihrer belegten Optionen an die Auswahl übergeben. Grundlage
ist die [Auswahl von ICE und Wertungsfort](corp-plan-contracts.md#auswahl-von-ice-und-wertungsfort).
Die bisherige Vorentscheidung über einen einzigen Empfänger bleibt
für jede einzelne Ausführung nötig. Sie steht jetzt je Vorschlag fest.
Die Ermittlung einer freien Alternative darf dabei eine konkurrierende
Geldaktion oder ein anderes frei wählbares Projekt nicht als Sperre
für den neuen Standort behandeln.

Zwei [native Gegenproben](../../../packages/ai/src/simulation/corp-strategy-choice.native.test.ts)
prüfen den Übergang. Bei Ivory Bastion übernimmt die Metaebene für
`r1` eine weitere Ausführung mit identischem Ziel. Bei TRQ 10 kann sie
statt des bisher vorgesehenen `r1` ein neues Fort wählen. Zwei
verschiedene ICE für den Neubau liegen vor. Der Test wählt das zweite
und prüft Aktion, Planinstanz, Kandidat und Standort im Protokoll.
Die [Verkaufsprobe](../../../packages/ai/src/corp/economy/ice-liquidation-real-engine.test.ts)
vergleicht den erwarteten Restschutz mit tatsächlich ausgeführten
Schritten ab der Handkarte.

Im Entwicklungsvergleich wählte der Versuch 22 zusätzliche
Verteidigungswege aus, darunter zehn andere Standorte. Bei diesen
zehn wechselte der Sieger dreimal zugunsten der Corp und nie zulasten
der Corp. Für die übrigen zwölf Wege steht je ein Wechsel in jede
Richtung. Die gezielte Auswahl ist keine Schätzung des Gewinns im
freien Spiel. Auf den getrennten Prüfdecks blieb die bisherige Wahl
vor beiden Bewertern. [Auswertung und Grenzen](learned-evaluation.md#fortwahl-und-finanzierung-im-spiel).

## Umfang und Maßstab

Die [Live-Registrierung](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
verbindet in `currentCorpPlanModules` vier [Kernmodule](../../../packages/ai/src/plans/corp-core-plan-modules.ts),
fünf [taktische Module](../../../packages/ai/src/plans/corp-tactical-plan-modules.ts)
und den Zugabschluss. Die zehn tatsächlich erzeugten IDs bestanden
[die Prüfung gegen die Planerregistrierung](../../../packages/ai/src/plans/corp-turn-planning-coverage.ts).
`corp.opening_and_board_foundation` ist laut [Modulübersicht](README.md)
ein Entwurf. Die [Starthandbewertung](../../../packages/ai/src/deck-opening-hand.ts)
und die [strategische Absicht](../../../packages/ai/src/strategic-intent-state.ts)
wirken außerhalb dieser zehn Module. Eine technische Reaktion oder eine
Regelauswahl bildet ebenfalls kein zusätzliches Strategiemodul.

Untersucht wurden je Modul die Erzeugung der Bedarfe, die angebotenen
Planinstanzen, die Einstufung der Dringlichkeit und die Übergabe an die
Zugplanung. Die Fundstellen nennen die entscheidenden Funktionen. Die
Untersuchung deckt alle registrierten Module ab. Sie ist keine Einzelprüfung
jeder Kartenvariante oder jeder denkbaren Kombination.

| Befund | Konsequenz für die gemeinsame Bewertung |
| --- | --- |
| Ein Weg verletzt eine Spielregel, eine fällige Pflicht oder eine bereits gebundene Ressourcengrenze. | Fachmodul schließt ihn aus und meldet den Grund. Bei einer offenen Quote bleibt der Weg ungeklärt. |
| Zwei Wege erzielen dasselbe Ziel unter denselben Fristen, Risiken und Voraussetzungen. Einer verbraucht in jeder relevanten Hinsicht höchstens gleich viel und lässt alle Folgeoptionen offen. | Fachmodul darf echte Gleichwertigkeit bündeln oder einen nachweislich unterlegenen Weg verwerfen. Ein höherer lokaler Punktwert allein genügt nicht. |
| Wege unterscheiden sich in Ziel, Zeitpunkt, Folgekosten, Risiko, Information oder in künftig verfügbaren Karten und Plätzen. | Vor der ersten Festlegung gemeinsam vergleichen. Auch ein zweiter Weg desselben Moduls kann die bessere Kombination ermöglichen. |
| Ein bereits gewählter Auftrag kann auf mehrere Arten erfüllt werden. | Lokal nur innerhalb des bestätigten Auftrags variieren. Eine gebundene Karte oder Aktion bleibt gebunden. Bei geändertem Bedarf oder verlorener Tragfähigkeit neu planen. |

## Zehn Module im Einzelnen

### 1. Wertung · `corp.score_agenda`

**Heute.** Der [Abgleich der Wertungsprojekte](../../../packages/ai/src/corp/score/score-discovery.ts)
kann in `reconcileCorpScoreProjects` ein neues Fort zugunsten eines
vorbereiteten Orts streichen. Für einen finanzierten Sofortabschluss
prüft er dabei, ob dieselbe Agenda rechtzeitig am vorbereiteten Ort
abschließen kann. Er schützt unter anderem auch freie Plätze vor einer
Installation zum Speichern von Marken. In
[`scoreProjectForCandidate`](../../../packages/ai/src/corp/score/score-project-signals.ts)
kann ein letzter Klick für eine gewöhnliche Eröffnung zu spät sein.
Geschützte Fenster und Fristdruck werden gesondert behandelt.

**Übergabe.** [`scoreModule`](../../../packages/ai/src/corp/score/score-plan-module.ts)
bildet je verbliebenem Projekt einen Vorschlag. Ein offener Pflichtbedarf
kann einen Schutz- oder Geldauftrag erfordern, obwohl die Agenda noch nicht
ausführbar ist. [Priorität](../../../packages/ai/src/corp/score/corp-score-priority.ts)
und `scoreAssessmentValue` gewichten unter anderem Abschluss, drohenden
Diebstahl, Frist, Aufwand und bestehende Bindung.

**Gemeinsam prüfen.** Früher Abschluss gegen geschützte Entwicklung,
Agenda A gegen B und zwei Orte mit verschiedenen Folgekosten. Die Prüfung
von Punkten, Fristen, tatsächlicher Erreichbarkeit und Gewinn bleibt fachlich.

### 2. Wertungsfort · `corp.establish_scoring_remote`

**Heute.** Die [Ermittlung der belegten Plätze](../../../packages/ai/src/corp/scoring-remote/scoring-remote-discovery.ts)
bezieht Wertungs- und Fallenpläne ein. In
[`buildCorpScoringRemoteProjectSignals`](../../../packages/ai/src/corp/scoring-remote/scoring-remote-signals.ts)
entscheiden Deckvorgabe und Bedarf zunächst, ob überhaupt ein Aufbauprojekt
entsteht. Vorrang hat ein weiter gültiger oder neu zugeordneter bisheriger
Ort. Danach folgen ein schon für Wertung beanspruchter Ort, ein
wiederverwendbares Fort und schließlich ein neues Fort. Unter mehreren
Wertungsprojekten bleibt eine passende Bindung an Agenda, Ort und Bedarf
erhalten. Sonst zählen Ausführbarkeit, Schutz, Finanzierung und ein
möglicher Verlust der bisherigen Installation. Gleichrangige Empfänger
bleiben offen. Ohne Agenda in HQ genügt für den Vorbau ein bereits
finanziertes Fort mit gültiger Platzierungsauskunft.

**Übergabe.** Höchstens ein gebundenes Aufbauziel. Das
[Fortmodul](../../../packages/ai/src/corp/scoring-remote/scoring-remote-plan-module.ts)
meldet es mit P6, Zustand, Aktionsbudget und Bedarf. Es liefert selbst
keine ausführbaren Kartenaktionen. Ein fehlender eigener Schritt in der
Suche ist hier erwartbar.

**Gemeinsam prüfen.** Die [Wertung](corp-plan-contracts.md#wertungsorte-für-dieselbe-agenda)
vergleicht den Zeitbedarf und den möglichen Verlust eines Assets. Der
[Schutzauftrag](corp-plan-contracts.md#3-corpestablish_scoring_remote)
muss bei getauschter Reihenfolge und vertauschten Ortskennungen weiterhin
zum richtigen Vorhaben gehören. Auch den Neubau bei unzureichendem Schutz
und den Austausch am einzigen geeigneten Ort prüfen.

### 3. Verteidigung · `corp.defend_servers`

**Heute.** [`allocateCorpCentralDefense`](../../../packages/ai/src/corp/defense/corp-central-defense-allocation.ts)
bestimmt ein vorrangiges Zentralenziel und hält enge Gleichstände und
eine mögliche einmalige Zurückhaltung vor HQ separat fest.
[`buildCorpDefenseProtectionSignals`](../../../packages/ai/src/corp/defense/defense-discovery.ts)
prüft mehrere Wertungsprojekte in der Reihenfolge von
[`compareCorpScoreProtectionProjects`](../../../packages/ai/src/corp/score/score-project-signals.ts).
Die gewöhnliche Auswahl endet beim ersten passenden Auftrag für Einbau,
Vorbereitung oder Ziehen. Terminale Aufträge werden gesondert behandelt.

**Übergabe.** Das [Verteidigungsmodul](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
führt ein gemeinsames Verteidigungsportfolio. Der [Planer](../../../packages/ai/src/plans/corp-protection-allocation.ts)
erhält die ausführbaren Zentralenwege und den angebotenen Schutzauftrag
vor der Bindung. Er prüft die Zentralenzuteilung und entscheidet zwischen
allgemeiner Verteidigung und Wertungsschutz. `selectedDefensePortfolioBand`
setzt das Ergebnis für den einen ausführenden Plan um.
`corpDefensePlanningSignals` gibt bei Wertungsschutz die ausführbaren
Einbauten desselben Auftrags, Orts und Prioritätsrangs weiter. Die erste
Route vertritt den Auftrag beim Vergleich mit der Zentralverteidigung.
Erst die Zugplanung legt fest, welche Karte tatsächlich eingebaut wird.
Auch innerhalb einer gefährdeten Zentrale können mehrere Einbauten zur
Wahl stehen. Der [Vertrag zum Vergleich](corp-plan-contracts.md#schutzvarianten-und-wechsel-des-wertungsprojekts)
beschreibt die Bindung und den Umgang mit knappen Reserven.

**Gemeinsam prüfen.** Welches Fort erhält welches knappe Mittel und welche
Reserve darf dadurch gebunden werden? Auch ein günstigerer, ausreichender
Schutz kann eine Wertung ermöglichen. Die Verteidigung allein berechnet
ICE-Wirkung, Installation und Rez. Nur sie erzeugt die zulässigen Varianten.
Zwingender Schutz und vorgeschriebene Zufallsentscheidungen bleiben geschützt.

### 4. Wirtschaft · `corp.economy`

**Heute.** [`buildCorpEconomySignals`](../../../packages/ai/src/corp/economy/economy-discovery.ts)
trennt Geldbedarf anderer Pläne, Einkommensaufbau, Auszahlungen und
Restklicks. Es vergleicht auch eine aktuelle Auszahlung mit der Suche
nach Schutz durch Ziehen. [`assessCorpEconomyFundingRoute`](../../../packages/ai/src/corp/economy/economy-routes.ts)
ermittelt für den jeweiligen Finanzierungsbedarf die beste gefundene
Route und ihren aktuellen Einstieg. Ein belegter Teilbeitrag ist keine
vollständige Finanzierung.

**Übergabe.** [`economyModule`](../../../packages/ai/src/corp/economy/economy-plan-module.ts)
erzeugt mehrere Vorschläge nach Bedarf. Unterstützung erbt die zugewiesene
Dringlichkeit. Selbstständiges Einkommen erhält eine eigene Bewertung.
Bei laufender, erneut bestätigter Finanzierung kann derselbe Einstieg für
einen gleichrangigen anderen Auftrag entfallen. Vor dieser Bindung können
mehrere Zwecke derselben Geldaktion in der Suche erscheinen.

**Gemeinsam prüfen.** Jetzt Geld für HQ, Wertung oder eine spätere
Einkommensquelle einsetzen. Zielbetrag, Zeitpunkt, Zweckbindung,
verdrängten Bedarf und danach mögliche Aktion vergleichen. Echte
Zahlungen, Schulden und die Ermittlung sicherer Geldwege bleiben lokal.

### 5. Virusdruck · `corp.respond_to_virus_pressure`

**Heute.** Die [Folgenabschätzung](../../../packages/ai/src/corp/virus-pressure/corp-purge-impact.ts)
bewertet unter anderem Aktionsverlust, Klickkosten, gefährdetes ICE,
Zentralendruck und die Pflichtziehfrist. Sie kann eine Bereinigung bei
drohendem Verlust des letzten Wertungsfensters abwerten.
[`buildCorpVirusPressureSignals`](../../../packages/ai/src/corp/virus-pressure/virus-pressure-signals.ts)
stuft schon drei aktive Zähler, wiederkehrenden Aktionsverlust oder die
Behebung eines Pflichtziehdefizits jeweils als kritisch ein.

**Übergabe.** Das [Virusmodul](../../../packages/ai/src/corp/virus-pressure/virus-pressure-plan-module.ts)
gibt je nützlicher Bereinigung einen gebundenen Vorschlag ab. Kritische
Fälle erhalten P2, vorsorgliche P5. Bei einer Aktionsschuld zählt für die
Frist der letzte mögliche Einstieg. Der gesamte Preis bleibt sichtbar.
Ein belegter Rettungsweg kann mehrere bezahlte Aktivierungen derselben
Quelle umfassen. Den fehlenden Betrag beschafft `corp.economy`.
Eine gezielte Entfernung mit neu eröffneter Wertung erhält P1 bei
sofortigem Sieg, sonst bei gedeckter Ziehfrist P3. `corp.score_agenda`
übernimmt die aktuelle Wertung und prüft, ob ein letzter Fortschritt
noch vor der Bereinigung möglich ist. Details stehen im
[Planvertrag](corp-plan-contracts.md#5-corprespond_to_virus_pressure).

**Gemeinsam prüfen.** Eine echte Rettung vor dem Pflichtziehen getrennt
von einer hohen Zählerzahl ausweisen. Bei sonst gleicher Lage den entgangenen
Wertungsklick erfassen. Der Versuch setzt die heutige P2-Einstufung nicht
außer Kraft. Eine Änderung der Schwelle bräuchte einen eigenen Fachnachweis.

### 6. Bestrafung planen · `corp.punish_campaign`

**Heute.** [`punishSignals`](../../../packages/ai/src/corp/punish/punish-signals.ts)
behandelt besondere Tag- und Trace-Fenster separat. Bei geprüften
Aktionsfolgen gruppiert es nach Kampagne. `selectQuotedPunishSignal`
bestimmt anhand von Spielende, Ausführbarkeit, Zeithorizont, Wirkung
und Kosten die führende Route. Bei freier Ausführung bleiben weitere
aktuelle Einstiege derselben Priorität mit eigener Wirkung und eigenen
Kosten im Angebot. Gleiche Anfangsbefehle erhalten einen Vertreter.
Ein belegter P1-Auftrag bleibt an seine konkrete Route gebunden.
Ist bereits eine solche Folge finanzierbar oder ausführbar, entfällt die
zusätzliche Suche nach einer fehlenden Komponente. Eigenständige
Vorbereitungen und das Entfernen von Ressourcen können parallel bestehen.
Für die Zuordnung weiterer Aktionen belegt bereits eine gültige Antwort,
dass eine Anfrage vorlag. Eine unvollständige Auskunft bleibt als solche
erkennbar. Ohne Antwort wird die Existenz einer Anfrage für dieselbe
Eingabe innerhalb der Entscheidung nur einmal bestimmt.

**Übergabe.** [`punishCampaignModule`](../../../packages/ai/src/corp/punish/punish-campaign-plan-module.ts)
hält Ziel und Bedarf. Bei einer gebundenen Folge oder einem Ziehbedarf
liefert der Hauptplan selbst keine ausführbare Aktion. Je nach Lage
fordert er Geld, eine Karte oder die Durchführung an. Die Einstufung
eines belegten Spielendes hat besondere Voraussetzungen.

**Gemeinsam prüfen.** Teurer sofortiger Schaden gegen eine günstigere
Folge mit verbleibender Verteidigung oder gegen Wertung. Bezahlbarkeit,
Schadensgrenzen und mögliche Reaktionen sind fachliche Eingaben.
Mehrere Routen derselben Kampagne vor `selectQuotedPunishSignal` vergleichen.

### 7. Bestrafung ausführen · `corp.execute_punish_sequence`

**Heute.** Der [Ausführungsplan](../../../packages/ai/src/corp/punish/punish-sequence-plan-module.ts)
stellt für einen Ausführungsbedarf alle von der Kampagne freigegebenen
Befehle bereit. Der gemeinsame Vergleich unterscheidet beispielsweise
Creditverlust und Hardwareverlust sowie verschiedene Beträge für X.
Jeder Befehl muss zur aktuellen Version, Seite, Quellinstanz, Definition
und Fähigkeit passen.

**Übergabe.** Nach der Wahl erhalten Hauptplan und Ausführer dieselbe
[gewählte Route](../../../packages/ai/src/corp/punish/punish-selected-route.ts).
Nur deren Gebot darf das nächste Trace-Fenster auflösen. Nach Zahlung,
Schadensprävention oder einer anderen Reaktion prüft die KI die aktuelle
Stellung erneut. Die [Ausführungsregeln](corp-plan-contracts.md#8-corpexecute_punish_sequence)
beschreiben Finanzierung, Zielwahl und Informationsgrenzen.

### 8. Fallen und Bluff · `corp.ambush_and_bluff`

**Heute.** [`buildCorpAmbushPlanSignals`](../../../packages/ai/src/corp/ambush/corp-ambush-plan-signals.ts)
berücksichtigt die aktuelle Absicht. Ohne passende Ausrichtung verbleiben
insbesondere laufende Vorhaben und konkrete Zugriffsfälle.
`visibleGripAmbushSignals` und `scoreDecoySignals` liefern die geeigneten
Orte getrennt. Auch bei einer F&E-Rückmischung bleibt die Wahl des Forts
offen. Eine finanzierbare oder fristgebundene Wertung darf einen Platz
beanspruchen. Ein bloß vorgeschlagener Einbau belegt ihn noch nicht.

**Übergabe.** [Das Planmodul](../../../packages/ai/src/corp/ambush/ambush-plan-module.ts)
bindet Quelle, Ort, Kosten und aktuelle Aktion. Oldboys Zugrestsuche
vergleicht die ausführbaren Anfänge. Maestro H behält auch gleich bewertete
Forts und unterschiedliche Zugriffswirkungen auseinander. Gleiche
Handkopien mit gleicher Folge am selben Ort können eine gemeinsame
Vergleichsoption bilden. Die ausführende Aktion bleibt eindeutig.

Ein möglicher Zugriff hat keinen sicheren Endwert. H kann die übrigen
berechenbaren Wege vergleichen. Ist die Referenz selbst eine Falle, bleibt
sie bei diesem Teilvergleich erhalten. Über das letzte ICE entscheidet
Defense anhand der aktuellen Wirkung und der verfügbaren Credits.
[Der Fachvertrag](corp-plan-contracts.md#9-corpambush_and_bluff) beschreibt
die Grenzen und das erneute Prüfen einer liegen gebliebenen Falle.

### 9. Hand und Agenda-Bestand · `corp.hand_and_agenda_management`

**Heute.** [`agendaSearchSignals`](../../../packages/ai/src/corp/hand-management/agenda-search.ts)
prüft unter anderem Restklicks, Handgröße und Voraussetzungen für die
Suche nach einer wertbaren Agenda. Die [Handentwicklung](../../../packages/ai/src/corp/hand-management/hand-development-signals.ts)
trennt normalen Aufbau, Überfüllung und den Erhalt der Pflichtziehfrist.
[`corpHqOverflowResolutionSignal`](../../../packages/ai/src/corp/hand-management/hand-overflow.ts)
ordnet mögliche Verwendungen von Handkarten und begrenzt ihren Umfang.
Erst eine gewählte Verwendung verbraucht das zugehörige Budget.

**Übergabe.** [`handModule`](../../../packages/ai/src/corp/hand-management/hand-management-plan-module.ts)
kann mehrere Aktionen je Auftrag weitergeben. Bei Überfüllung beeinflusst
die Reihenfolge ihren Wert. Ein Ziehauftrag kann einem konkreten Bedarf
dienen. [`arbitrateCorpHandConversionBeforeDraw`](../../../packages/ai/src/corp/hand-management/hand-draw-arbitration.ts)
prüft vor der Übergabe auch Ziehwege anderer Module und bereits mögliche
Entlastung von HQ. Eine zu langsame HQ-Agenda kann eine bezahlbare Suche
am freien Fort offenlassen. Bei einem möglichen Sieg nach der nächsten
Pflichtziehung darf die Suche die zusätzliche Reserve aufbrauchen.
Die [Regeln zu Bedarf, Zulassung und Auswahl](corp-plan-contracts.md)
unterscheiden Ziehen, Ziehen mit sicherem Einkommen und eigenständiges
Einkommen bis zur Auswahl. Beim Pflichtabwurf zählt auch die verbleibende
Kombination aus Agenda und bezahlbarer Beschleunigung.

**Gemeinsam prüfen.** Ziehen, Geld beschaffen oder mit einer schon
vorhandenen Karte Platz schaffen. Den Wert des verlorenen Werkzeugs und
die Zahl der verbleibenden Aktionen mitführen. Pflichtziehen, Kapazität,
zulässige Abwürfe und laufende Choices bleiben fachlich gebunden.

### 10. Zugabschluss · `corp.complete_turn`

**Heute.** [`admissibleCompletionCandidates`](../../../packages/ai/src/plans/turn-completion-plan-module.ts)
verlangt null eigene Klicks, eine aktuelle reguläre Ende-Aktion und
keine ungeklärte freiwillige Aktion. `createTurnCompletionPlanModule`
bietet nur den Abschluss an.

**Lokal belassen.** Kein zusätzliches strategisches Ziel. Ein ungeklärter
produktiver Weg darf nicht als Erlaubnis zum Beenden gelten. Zugenden
im Nenner der Hauptfenster ausweisen und bei der Zahl freier Wahlen
separat behandeln.

## Vier Stellen zwischen Planangebot und Ausführung

1. **Bedarfe entstehen nacheinander.** [`buildCorpDomain`](../../../packages/ai/src/runtime/plan-first/corp.ts)
   gibt die Zentralenzuteilung an die Wertungsplanung weiter. Wertung
   und Fallen beanspruchen Plätze. Verteidigung und Wirtschaft prüfen
   bereits vorgeprägte Bedarfe. Die nachfolgende Handprüfung kann
   Ziehwege entfernen. Ein späteres Abfragen aller Module allein würde
   diese Abhängigkeiten übersehen.
2. **Identität des Auftrags.** [`prepareCorpTurnPlanner`](../../../packages/ai/src/plans/corp-turn-planner-shadow.ts)
   entfernt bereits ausgeschlossene Aktionen, bildet aus den übrigen
   Wegen Kandidaten und fasst nach Hauptplan, Modul, Meilenstein,
   Aufruf und Aktion zusammen. Für dieselbe Aktion bleibt nach der
   Sortierung ein ausführendes Modul. Innerhalb dieses Moduls können
   mehrere Hauptpläne bestehen. Vor und nach dieser Zusammenfassung
   getrennt prüfen, ob ein eigenständiger Zweck verloren geht.
3. **Gewichtung.** [`compareTurnLinePriorities`](../../../packages/ai/src/plans/turn-remainder-search.ts)
   vergleicht verletzte und erfüllte Pflichten, Prioritätsklasse und
   beim selben Hauptplan dessen interne Präferenz. Erst danach folgen
   in `compareLines` die gewichtete Bewertung und weitere Kriterien.
   Eine freie strategische Präferenz darf künftig genau einmal wirken.
   Vorab prüfen, ob eine lokale Einstufung sie bereits festlegt.
4. **Bindung.** [`resolvePreparedTurnPlannerCutover`](../../../packages/ai/src/plans/corp-turn-planner-cutover.ts)
   kann eine weiterhin gültige Fortsetzung vor einer vollständigen
   Neusuche bestätigen. Auch nach der Suche wird die Bindung geprüft.
   Zusätzlich kann `canRetainLiveHead` in der Vorbereitung unter engen
   Bedingungen den bisherigen Schritt erhalten. [Die Laufzeit](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
   bindet den gewählten Kandidaten an Planinstanz und legale Aktion.
   Suchergebnis, beibehaltenen Auftrag und tatsächlich ausgeführten
   Schritt getrennt messen. Eine Abweichung ist allein kein Vertragsbruch.

## Was in vier technischen Verläufen ankommt

Die vier festen technischen Starts C1–C4 gegen R2 wurden mit der
unveränderten KI wiederholt. Die Erfassung bestätigte alle vier Replays.
Die 480 Aktionen samt Zwischenhashes und vier Endhashes stimmten mit
der jeweiligen Referenz aus 2c überein. Drei Folgen waren bei 126 Aktionen
begrenzt. Die Wiederholungen zählen einmal. Keine neuen Pilotpartien.

Die Tabelle zählt **Fenster je Modul** unter 149 regulären Corp-Entscheidungen.
Ein Angebot ist hier ein Kandidat nach der Zusammenfassung durch den Planer.
„Mehrere Pläne“ bedeutet mindestens zwei verschiedene ausführende
Planinstanzen, „Mehrere Aktionen“ mindestens zwei verschiedene Aktions-IDs
desselben Moduls. In der Spalte Suche beginnt mindestens eine erfasste
Linie mit einem Angebot des Moduls. Ausführung und Hauptziel beziehen
sich auf die tatsächlich gebundene Wahl. Spalten und Modulzeilen
überlappen. Ein Modul kann als Unterstützer auftreten.

| Modul | Angebot | Mehrere Pläne | Mehrere Aktionen | Suche | Ausführung | Hauptziel |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Wertung | 28 | 4 | 5 | 26 | 26 | 44 |
| Wertungsfort | 0 | 0 | 0 | 0 | 0 | 0 |
| Verteidigung | 43 | 0 | 0 | 35 | 25 | 42 |
| Wirtschaft | 111 | 49 | 12 | 80 | 61 | 28 |
| Virusdruck | 0 | 0 | 0 | 0 | 0 | 0 |
| Bestrafung planen | 0 | 0 | 0 | 0 | 0 | 0 |
| Bestrafung ausführen | 0 | 0 | 0 | 0 | 0 | 0 |
| Fallen und Bluff | 0 | 0 | 0 | 0 | 0 | 0 |
| Handmanagement | 16 | 1 | 5 | 4 | 4 | 2 |
| Zugabschluss | 33 | 0 | 0 | 33 | 33 | 33 |

**Einordnung.** In 68 Fenstern gab es Angebote mehrerer ausführender
Module. 30 davon waren durch die hohe Priorität des Gewinners geprägt,
15 waren Fortsetzungen. Die übrigen 23 sind Prüffälle. Auch dort muss
erst eine echte Konkurrenz um dieselbe knappe Ressource gezeigt werden.
Keines der 149 Fenster lieferte das eng definierte frühe ICE-Paar aus
2d.1. Die Nullwerte belegen nur das Ausbleiben im jeweiligen Messschritt.
Insbesondere hat das Wertungsfort definitionsgemäß keine eigenen Aktionen.
Für Virusdruck, beide Bestrafungsmodule und Bluff sind getrennte fachliche
Gegenproben erforderlich. Die vier Starts erlauben keine Hochrechnung.

**Gleicher Klick, verschiedene Ziele.** In vier Fenstern erschienen bei
der Wirtschaft verschiedene übergeordnete Bedarfe für dieselbe Aktion.
Bei C1, Aktionsindex 65 ab null, blieben drei Wirtschaftsinstanzen mit
einer einzigen Aktion. Der Credit konnte der Wertung (P4), der
Verteidigung (P6) oder dem eigenständigen Geldaufbau (P6) dienen.
Die Wertung gewann. Über alle 61 direkt ausgeführten Wirtschaftsschritte
hinweg war 28-mal die Wirtschaft selbst Hauptziel, 22-mal die Verteidigung
und elfmal die Wertung. Eine Auswertung nach Aktionstyp allein würde
diese Zuordnung verlieren.

Die [Folgeprüfung in 2d.4](corp-strategy-analysis.md#ein-geldklick-mit-mehreren-zwecken)
trennt die 53 einfachen Geldklicks von acht Operationen. In C1/65 bezahlt
die Corp nach der Wertungsfinanzierung den Rez der Datenmaurer in r2.
In [C1/53–55](corp-strategy-analysis.md#imperiale-garde-vor-hq-oder-fe)
bleibt F&E das bevorzugte Ziel. Bei drei Klicks sperrt die Verteidigung
den vorbereitenden Einbau vor F&E, weil die Corp eine Agenda installieren
könnte. Der HQ-Bedarf kann noch Geld anfordern. Die Bindung
umfasst nur den Geldklick. Bei zwei Klicks gewinnt der nun zugelassene
Einbau vor F&E in der Suche und in der Ausführung. Seine Bindung ist
ein Nachfolger mit demselben Verteidigungsplan. Der HQ-Bedarf bleibt
unerfüllt. Das für die nächste Phase vorgesehene Handmanagement kommt
nach der Installation nicht mehr zum Zug. Die KI plant neu.

**Suchergebnis und gebundene Folge.** Nur bei C2, Index 4, wich der
tatsächlich gewählte Kandidat vom ersten Kandidaten der ausgewählten
Suchlinie ab. Das ließ sich separat reproduzieren.

| Index | Klicks und Credits vor der Wahl | Auswahl der Suche | Tatsächlicher Schritt |
| --- | --- | --- | --- |
| 3 | 3 und 5 | Verteidigung P3 | Verteidigung installiert eine Karte. |
| 4 | 2 und 5 | Verteidigung P3 | Wirtschaft P4 spielt eine Operation aus der bestehenden Bindung. |
| 5 | 1 und 8 | Verteidigung P3 | Verteidigung installiert eine Karte. |

Die [Gegenprobe zur Planbindung](corp-strategy-analysis.md#planbindung-und-letzter-sicherer-klick)
zeigt, dass der HQ-Schutz bereits in 3 möglich war. F&E blieb in allen
drei Fenstern das Zentralenziel mit Einstufung `material`. Es entstand
kein neuer Notfall. Die gemeinsame Zugplanung hatte die Effizienzexperten
als zweite Phase festgelegt. Tauscht man Operation und HQ-Einbau,
stimmen die Zustandshashes nach der letzten Installation bzw. Operation
und bis zum Ende beider Runs überein.

Die Zuständigkeit für den Wechsel liegt bei der [bestehenden Zugplanung](../../../packages/ai/src/plans/corp-turn-planner-cutover.ts).
In der konstruierten Lage verlor die Corp in 2d.4 ihren letzten
Abwehrklick trotz einer bereits angebotenen und ausgewählten Antwort.
Seit dem ersten Schritt in 2d.5 liefert die Verteidigung für eine
wirksame, finanzierte P2-Installation den Bedarf einschließlich Rez.
Die [Fristprüfung](corp-strategy-analysis.md#fristprüfung-im-zugplaner)
entscheidet vor der Ausführung, ob der gebundene Schritt diese Antwort
verhindert. Die ursprüngliche Reihenfolge in C2 bleibt erhalten.
Im zweiten Schritt von 2d.5 erreichen die finanzierbaren P3-Einbauten
vor [HQ und F&E gemeinsam die Zugplanung](corp-strategy-analysis.md#hq-und-fe-in-der-gemeinsamen-zugplanung).
Die Verteidigung meldet ihre Präferenz für Fort und ICE. Die Zugplanung
entscheidet zwischen den angebotenen Folgen und bindet das Ergebnis.
Der [nächste Ausbau in 2d.5](corp-strategy-analysis.md#geld-für-die-zweite-zentrale-oder-die-wertung)
ordnet in C2/4 dieselbe Operation der Verteidigung zu. Der frühere
Unterschied zwischen P3 und der ausgeführten P4-Bindung ist damit
aufgelöst. Die Suche schützt die zweite Installation gegen einen
überflüssigen letzten Geldklick. In C1/54 gilt der Zielwechsel der
Imperialen Garde als Neuplanung. Die Angaben zum früheren Verhalten
oben beziehen sich auf die Messung vor diesem Ausbau.
Für dieselbe Agenda gelangen die [verfügbaren Wertungsorte](corp-strategy-analysis.md#vergleich-zweier-wertungsforts)
jetzt vor der lokalen Auswahl des Ausbauorts in die Planung. Bei der
Netwatch-Einsatzzentrale entscheidet der geringere Aufwand im Folgezug.
Die [Wiederholung der acht Starts](corp-strategy-analysis.md#erneute-prüfung-der-acht-starts)
belegt die Auswirkung der finanzierten Eröffnung für Superserum.
Für die vier konkurrierenden Agendaaufträge entscheidet jetzt der
[Vergleich der Unterstützungen](../../../packages/ai/src/plans/corp-score-support-comparison.ts)
zwischen sicherer Finanzierung und bloßer Vorbereitung. Ein Helfer
kann sich nur im eigenen Elternplan auf dessen Fortsetzung berufen.

In [Phase 2e](corp-strategy-analysis.md#reihenfolge-bei-zwei-fälligen-aufträgen)
erprobt die gemeinsame Planung vor der Bindung erstmals eine andere
Reihenfolge zweier P3-Aufträge. Die Verteidigung liefert die möglichen
Einbauten und ihre Wirkung. Die Wertungsplanung liefert die Agenda und
ihren Restaufwand. Der Vergleich prüft beide Aufträge zusammen. Die
Versuchsregel erhält nur die vorab bekannten Merkmale und liefert zwei
Werte. Alle konkreten Aktionen durchlaufen den regulären Planer und die
Engine. Der Versuch gilt für einen Index im privaten Simulator.

Beim [Vergleich von Finanzierung und Einbau](corp-strategy-analysis.md#finanzierung-oder-einbau)
liefert Economy den sofortigen, garantierten Nettoertrag und sein Ziel.
Score oder Defense liefern den zugelassenen Einbau. Ein vorbereitender
Einbau bescheinigt keinen wirksamen Schutz. Die gemeinsame Zugplanung
prüft im privaten Versuch vor der Bindung je eine bestehende Linie pro
Zweck. Die fachliche Reihenfolge innerhalb eines Zwecks bleibt erhalten.
Für den Nachweis gehören Auftrag, Elternplan, Bedarf, Schritt, Route und
tatsächlicher Befehl zusammen. Dieselbe Engine-Stellung kann nach
unterschiedlichen Aufträgen zu einem anderen nächsten Schritt führen.

## Priorität für den Umbau

Die folgenden Empfehlungen stammen aus 2d.2. Den heutigen Stand und die
Reichweite nennt der [gemeinsame Vertrag](#gemeinsames-angebot-vor-der-bindung).

1. **Zuerst den gemeinsamen Konflikt sichtbar machen.** Bei Wertung,
   Fortwahl, Verteidigung und Finanzierung vor der ersten Auswahl die
   tragfähigen Varianten samt verworfenen Alternativen und ihrem Grund
   erfassen. Das knappe Gut kann ein Klick, ein Platz, eine ICE-Kopie
   oder eine spätere Rezreserve sein.
2. **Dann Kombination und Bindung prüfen.** Ein günstiger Schutz mit
   anschließender Wertung und ein stärkerer Schutz mit aufgeschobener
   Wertung sind unterschiedliche Vorschläge. An C1/53–54 den Ortswechsel,
   an C2/4 die Fortsetzung und an der veränderten Stellung
   C2/39 die frühe Auswahl zwischen Agenden prüfen. Für jeden Auftrag
   sichtbar machen, welche Ausführungsvarianten noch erlaubt sind.
3. **Weitere Konflikte gezielt ergänzen.** Freiwilliges Ziehen gegen
   Handabbau, Platz für Falle gegen Wertung, Bereinigung gegen Zeitgewinn
   und konkurrierende Bestrafungswege getrennt untersuchen. Für eine
   bereits gebundene Folge und den Zugabschluss genügen Gegenproben, dass
   sie keine neue strategische Wahl eröffnen.

Die lokalen Programme und die getrennten Nachweise stehen in
`data/local/learned-evaluation/phase-2d2-corp-planmodule-20261213/`.
Die vier Startfolgen sind technische Prüfungen der Erfassung. Sie liefern
weder eine Aussage zur Spielstärke noch Trainingszielwerte.
