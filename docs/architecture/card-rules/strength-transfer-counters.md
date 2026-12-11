# Übertragene Stärkemarker

Puzzle-, Acid- und Leech-Marker sind getrennte, dauerhafte Stärkemarker auf
ICE und Icebreakern. Sie sind keine Virusmarker. Die CardSpec deklariert
den jeweiligen Typ und den negativen Stärkeparameter; die gemeinsamen
Engine-Ableitungen wenden ihn auch ohne eine aktive Ursprungskarte an.
Anders als Verschleiß bringt dieser Vertrag keine Stärkeuntergrenze mit.

## Regel und Zustandsfolge

`transfer_strength_counter_after_pass` bindet eine öffentliche Fähigkeit
an erfolgreiches Passieren ihres ICE. `removeAmount`, `transferAmount`
und `alternatives.credits` sind unabhängige Parameter. Mengen sind positive
sichere Ganzzahlen, der Creditpreis ist nichtnegativ und darf null sein.
Engine und Hintcompiler verwenden denselben Cards-Formvalidator.

Die Engine merkt tatsächlich ausgeführte Icebreaker-Nutzung pro Begegnung.
Pumpen zählt ebenfalls; ein erfolgreicher Bruch ist keine Zusatzbedingung.
Bloße Installation und theoretische Eignung erzeugen kein Ziel.
Begegnungsbeginn setzt die Nutzungsliste zurück; Zonenwechsel entfernen
verlassene Ziele.

Nach dem Passieren wird zuerst die Run-Position aktualisiert und dann bis
zu `removeAmount` von der Quelle entfernt. Ohne geeigneten verwendeten
Icebreaker endet die Folge ohne Zahlungswahl. Andernfalls wählt die Korp
einen noch installierten, öffentlichen Icebreaker aus der gebundenen
Nutzungsliste. Der Runner nimmt die Marker an, zahlt den deklarierten Preis
über den normalen Run-Zahlungsowner oder gibt seine nächste Aktion auf.
Letzteres verwendet die bestehende Aktionsschuld, keine sofortige
Clickzahlung innerhalb des Runs.

Ein echter Rez lädt über den normalen Lifecycle zusätzliche Marker; er
setzt den Bestand nicht zurück. Ein temporäres HQ-Encounter ist kein Rez.
Nach vollständigen Effekten prüft der Zustandsowner aktive Quellen ohne
Marker und trasht sie über den unverhinderbaren Zonenübergang.
Eine bereits ausgelöste Folge behält Quelle und Ziele in ihrem Receipt
auch nach diesem Selbsttrash. Breakermarker bleiben bestehen.
Erzwungenes Runende nach der Begegnung wartet auf die ausgelöste Folge.

## Owner und Aufrufpfade

| Vertrag              | Owner                                                  | Betroffene Aufrufe                                                          |
| -------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Parameterform        | Cards: `assertStrengthCounterTransferRule`             | Engine-Regelleser, Planning-Hintcompiler                                    |
| Markerladen          | Effektinterpreter, `addCardCounter`                    | echter Rez, deklarierte öffentliche Rez-Projektion                          |
| Stärke               | `installed-ice-counter-semantics`, `effective-values`  | native Kosten/Ziele, PlayerViews, Run-Quotes, gehostete Programme           |
| Tatsächliche Nutzung | `runner-breaker-action-execution`                      | bezahltes Pumpen und Brechen, neue Begegnung, Zonenwechsel                  |
| Folge und Zahlung    | `strength-counter-transfer`, `run-duration-payment`    | Angebot, aktuelle Ausführung, hypothetische Ausführung, Zahlungsfortsetzung |
| Selbsttrash          | `empty-strength-counter-sources`, Lifecycle-Zonenowner | Aktionsabschluss nach vollständiger Wirkung, temporäre Begegnung            |
| Fachbewertung        | `corp.defend_servers`, `runner.convert_run_window`     | Korpziel, Ressourcenentscheidung, aktuelle native Plan-Köpfe                |
| Darstellung          | gemeinsame Aktionspräsentation und Chronik             | Kartenmenü, Runfenster, nummeriertes Angebot, DE/EN/FR                      |

Die generierten Hints erhalten Typ, Mengen, Stärkeparameter, Alternativpreis,
Aktionsschuld und Leerbedingung unverändert. Gemeinsame KI-Faktenhelfer
prüfen nur Bindungen. Defense bewertet öffentliche Zielbelastung; der
Runner-Runfensterowner bewertet Bankliquidität, auslaufende Runmittel,
Aktionsschuld und den tatsächlich neu quotierten verbleibenden Pfad.
Künftige Einsparungen sind keine garantierten Creditwerte.

## Quote- und Sichtgrenzen

Runner-Angebote simulieren denselben Transfer- und Zahlungsowner auf einer
Kopie. Der gesamte sichtbare Fort-/Rig-Zustand wird neu abgeleitet, einschließlich
relativer ICE-Werte, dynamischer Subroutinen und gehosteter Programme.
Quelle, Fähigkeit, Ziel, Entscheidung, Preis, Run und Version bleiben gebunden.
Verdeckte Korpquellen bleiben verdeckt; unvollständige Sicht begründet keine
numerische Behauptung über den restlichen Pfad. Die gemeinsame Projektion
`buildMatchPlayerOffer` entfernt `runnerRunActionQuote`; auch der öffentliche
Typ `OfferedLegalAction` schließt diese private Gegenrechnung aus.

Der Transfer-Quote gilt ausdrücklich
`after_current_action_costs_and_effects_before_run_continuation`.
`continuation` unterscheidet Bewegung, erzwungenen Jack-out und die verzögerte
Fortsetzung eines erfolgreichen Runs. Die letzten beiden Fälle zertifizieren
keinen weiteren Begegnungspfad und keinen Zustand nach dessen Cleanup.
Offene Zahlungsunterstützung und Run-Ausgabenlimits liefern unvollständige
Quotes ohne erfundene Nachherwerte. Die aktuelle Ressourcenentscheidung
bleibt vom späteren Run-/Access-Fenster getrennt.

Die Installationsvorbereitung verwendet den vorhandenen ganzen
Source-Rez-Branch: vollständige Installations-/Rez-Kosten, native
Counter-Lifecycle-Wirkung und neu abgeleitete Werte aller ICE.
Eine lokale Stärkeberechnung ersetzt keinen Nachweis der übrigen Empfänger.

Die direkte Rez-Brechkostenquote verwendet für Quellen mit Rez-Effekten
dieselbe zugelassene Lifecycle-Projektion. Markerladen läuft in Ausführung
und Projektion über `addSourceCountersForEffect`; reine Markerzugabe
behauptet keinen Creditgewinn. Der gemeinsame Leser
`visible-runner-break-exchange.ts` erhält signierte Stärken und wird auch
von Begegnungsschutz, temporären Begegnungen, Reparatur und Trace-Quotes
verwendet. Unabhängige Aufrufparameter für Untertypen und Subroutinenzahl
bleiben bei Rez-Effekten erhalten. Nicht projizierbare Wirkungen bleiben
ausdrücklich unbekannt.

## Verbindlicher Prüfplan

- Native Wirkung und Replay: echte/erneute Rezzes, signierte Stärke,
  erfolgreiches Passieren, kein Ziel, drei Runner-Alternativen,
  Selbsttrash mit weiterlaufender Folge und dauerhafte Breakermarker.
  Reines Pumpen begründet ein Ziel; die nächste Begegnung verwirft den alten
  Nutzungsbeleg. Bei einem Run mit der letzten Aktion bleibt die Aktionsschuld
  bis zum nächsten nativen Runnerzug bestehen.
- Parameter und Gegenfälle: alle Kombinationen der geprüften Preise 0/3/5
  und Mengen 1/2; manipulierte Bindung, veraltete Version, getrennte
  Countertypen und Verschleißuntergrenze.
- Bezahlte Fortsetzung: verdeckter Bank-Support bei mehreren Preisen,
  ursprüngliche Action-/Quellen-/Zielbindung und anschließende echte Zahlung.
- Vorbereitung: native Installation und Rez durch `chooseAiAction`,
  ganze Source-Rez-Branches einschließlich relativer Empfänger.
  Direkte Rez-Brechkosten gegen den tatsächlichen ersten und erneuten Rez
  prüfen, einschließlich negativer Stärke und unabhängiger Untertypen-/
  Subroutinenparameter.
- Fachbewertung: native Korpzielwahl; Annahme trotz ausreichender Bankmittel
  und Zahlung aus auslaufenden Runmitteln; jeweils erfolgreiche Anwendung.
- Präsentation: echte öffentliche Ereignisse und nummerierte Angebote
  aus beiden Sichten in DE/EN/FR, einschließlich freiem Preis und anderer Menge.

Führende Regressionen liegen in
`tests/chrysalid-matrix/chinese-finger-puzzle/fixture.ts`,
den Engine-Mechaniktests `chinese-finger-puzzle.test.ts` und
`strength-counter-transfer-parameters.test.ts`,
`visible-post-install-source-rez-branches.test.ts`,
`installed-ice-counter-semantics.test.ts`,
dem KI-Test `chinese-finger-puzzle.native.test.ts` und dem Webtest
`chinese-finger-puzzle-chronicle.test.ts`. Die gemeinsame Fixture führt
Chinese Finger Puzzle, Acid Wall und Leech als Parameterfälle; Engine-, KI- und
Chroniktests wenden dieselben Nachweise auf alle drei Karten mit ihrem jeweils
passenden Breaker, ihrer gedruckten Stärke und getrennten Markersorte an.
Es gibt keinen zweiten kartenspezifischen Resolver.

Die Vormerkung des Aktionsverzichts hält ihre öffentliche Quelle in
`runnerTurnFlags.futureActionDebtSources` bis zur tatsächlichen Erfüllung.
`consumeRunnerFutureActionDebt` ist weiterhin der einzige Verbrauchsowner;
Runende und Runner-Zugbeginn reichen ihren normalen Effektcollector weiter.
Erst der wirkliche Verbrauch veröffentlicht `lose_actions` mit Quelle und
Menge, auch nach Quellenverlust. Frühere Aktionsschulden bleiben vorrangig;
mehrere Vormerkungen derselben Quelle haben getrennte Ergebniskennungen.
Der Prüfplan umfasst beide Erfüllungszeitpunkte nativ mit Replay und
DE/EN/FR-Chronik aus beiden Sichten sowie verzögerte Mehrfachbelege am Owner.
