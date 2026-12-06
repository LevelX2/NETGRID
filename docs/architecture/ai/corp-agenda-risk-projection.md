# Bedingte Corp-Agenda-Installation

Die Engine-Funktion quoteCorpAgendaInstallRisk erzeugt für eine aktuelle
Agenda-Installationsaction eine gebundene Nachherprojektion. Sie führt genau
diese Aktion über applyAction auf dessen isolierter Zustandskopie aus.
Bezahlung, Root-Austausch, Installationswirkungen und Fortbindungen teilen
damit die normale Ausführung. Der aktuelle Spielzustand bleibt unverändert.

Die Eingabekomposition buildAiDecisionInput ruft die Quote außerhalb der
LegalAction-Erzeugung auf. Dadurch entsteht keine rekursive Action-Erzeugung.
Bei einer bekannten ungewerteten Agenda ergänzt sie aktuelle Corp-Main-Actions
um corpActionRiskProjectionJson und Agenda-Installationsangebote um
corpAgendaInstallRiskProjectionJson. Action-ID und Legalität bleiben die
des tatsächlichen Engine-Angebots; die Quote autorisiert keine neue Aktion.

Die Eingabekomposition verwendet einen synchronen Engine-Faktenframe. Native
LegalActions und PlayerViews werden innerhalb dieses einen Aufrufs nur bei
identischem vollständigem Zustand, derselben Seite und denselben
Projektionsoptionen wiederverwendet. Zurückgegebene Daten sind getrennte
Kopien; eine Änderung auch ohne neue StateVersion erzeugt neue Fakten.
Hostwechsel invalidieren den Frame, und nach dem Aufruf bleibt kein Cache
für die nächste Entscheidung bestehen. applyAction behält seine erneute
Prüfung gegen die aktuellen nativen Angebote.

Eine lokale Vergleichsmessung mit 29 Angeboten und sieben Forts ergab rund
6,0 Sekunden ohne beziehungsweise 1,7 Sekunden mit dieser Wiederverwendung.
Der vollständige KI-Input war bytegleich, beide Spielzustände unverändert.
Das ist eine begrenzte Laufzeitmessung, keine Spielstärkemessung.
Die native Regression in
[engine-fact-frame.test.ts](../../../packages/engine/src/game/engine-fact-frame.test.ts)
prüft aktuelle Zahlungsfähigkeit, Kopienisolation, Seitentrennung,
Projektionsoptionen, Freigabe und Invalidierung.

Der Vertrag corp-agenda-install-risk-v1 bindet ursprüngliche StateVersion,
Action-ID, Agenda und Ziel. Bei vollständiger Projektion enthält er die reale
Remote-ID und die Corp-PlayerView des nativen Folgezustands ohne LegalActions
und PublicEvents. runnerWindow quotiert zusätzlich das native Zugende bis zum
Beginn des nächsten Runnerzugs. Auslaufende Mittel, Pflichtzahlungen und
bekannte Zugbeginnwirkungen stehen damit in ihrem wirklichen Ressourcenframe.
Offene Ablage oder neue Informationen verhindern diese vollständige Quote.
Ein neues Remote ist damit nur eine gebundene Annahme bis
zum tatsächlichen Installationsereignis, keine künftig ausführbare Action-ID.

Die Quelle enthält das nach der Installation verbleibende HQ, aktuelle
Zugriffsquotes, alle neu abgeleiteten Fort- und Rezkosten sowie verbleibende
Aktionen und Mittel. Weitere Zugriffe teilen das dort ausgewiesene eine
Runnerbudget; aus dem Snapshot folgt keine Unabhängigkeit mehrerer Angriffe
oder Wahrscheinlichkeit einer gegnerischen Zielwahl. Zugriff, tatsächlicher
Steal und spätere eigene Wertung bleiben unterschiedliche Aussagen.

Zufallsverbrauch, geänderte verdeckte Stapel oder Hände, neu gelernte
Kartenidentitäten und offene
Auflösungen schließen die vollständige Projektion ausdrücklich aus. Der
Vertrag meldet die Informations- beziehungsweise Auflösungsgrenze. Er
veröffentlicht keine hypothetisch gezogenen Karten und keine Ersatzwerte.

Der AI-DTO führt den projizierten Zustand durch dieselbe explizite
PlayerView-Filterung wie den aktuellen Zustand. Zusätzliche Datenfelder aus
einer gegnerischen Hand werden entfernt. Der Defense-seitige Leser
readCorpAgendaInstallRiskProjection prüft Herkunft, Quelle, Ziel und beide
StateVersion-Bindungen; fehlende oder falsche Pflichtdaten erzeugen
engine_quote_contract_failed mit konkreter Removal Condition.

Die Projektion ist ein Faktenvertrag für die vorhandenen Score-/Defense-
Owner und den bestehenden TurnPlanner. Sie ist kein eigener Plan, besitzt
keinen Executor und wählt weder Server noch Aktionen.

## Schutz vor und nach dem Agendaeinbau

Der Defense-Bedarf behält seine aktuelle baseline samt unveränderter Reserve
für ausführbare ICE-/Funding-Provider. agendaInstallProtection trägt getrennt
die Bewertung des nativen Zustands nach der Agenda-Installation. Dort bereits
bezahlte Installationskosten werden nicht ein zweites Mal reserviert;
verbleibende Entwicklungen und Zentralreserven werden aus diesem Zustand
neu bestimmt. Score und seine Expositionswertung konsumieren diesen
bedingten Nachweis, während Defense-Aufbau weiterhin zum aktuellen Zustand passt.

Die Schutzbewertung verwendet den nativen Runnerfenster-Zustand und dessen
tatsächliches Runner-Aktionsbudget. Bereits erneuerte Creditpools werden als
aktuell gelesen. Die verfügbare aktuelle Corp-Aktionsreserve bleibt getrennt
an den beobachteten Installationsschritt gebunden.

Öffentliche Heap-Vorbereitung bindet ihr eigenes Zeitfenster ausdrücklich als
next_runner_turn oder runner_turn_start. Ein bereits nativ erreichter
Runnerzugbeginn erlaubt die gequotete Rückholung und Installation, ohne
Creditpools nochmals in den Zukunftshorizont zu versetzen. Ein nicht zum
Ressourcenframe passender Vorbereitungsnachweis bleibt unbekannt.

Die Schutzquote zertifiziert Zugriffsschutz mit Zielwahrscheinlichkeit null.
Dieser Nachweis hängt nicht von einer ICE-Mindestzahl ab. Nichtnull Restrisiko
ist eine eigene fachliche Abwägung gegenüber dem Verbleib in HQ und wird nicht
als erfüllter Schutz umbenannt. Die frühere pauschale Zwei-ICE-Sperre nahe der
Runner-Siegschwelle erzeugt keine Installationszulassung mehr.

Native Regression: packages/ai/src/corp/score/agenda-risk-facts.native.test.ts.
Installations- und Finanzierungsgegenfälle:
packages/ai/src/corp/score/single-ice-score-admission.native.test.ts.
Übergreifende Zuständigkeiten führt der [Corp-Planvertrag](corp-plan-contracts.md).

## Kampagnenidentität bei neu angelegten Remotes

Ein produktiver oder gestagter Defense-Install für einen konkreten Scoreparent
bindet die tatsächlich entstandene Remote-ID über den vorhandenen Install-
Nachweis zurück. Der Scoreparent behält seine Projektidentität; seine
aktuelle Serverbindung und Quotes werden neu abgeleitet. Ein Projektname mit
new_remote wird deshalb nicht als aktueller physischer Zielserver interpretiert.

Während die Agenda noch in HQ liegt und nach ihrem Einbau wird dieselbe
typisierte Bindung weitergeführt. Über gegnerische Response-Aktionen hinweg
liest Score die exakte Agenda-/Fort-Identität aus den vorhandenen residenten
Kampagnen. Ein konfliktbehafteter Identitätsbestand scheitert strukturiert.
Die frühere Zulassung wird dabei nicht übernommen: aktuelle Finanzierung,
Schutzquote, Frist und LegalAction werden erneut bewertet.

Die Agendaquelle stammt aus dem typisierten Scorezustand. Ein fehlender
Quellbezug wird nicht aus einem dedupeKey herausgelesen. Die bestehenden
Owner und der vorhandene TurnPlanner bleiben die einzigen Entscheider.
Native Regression: packages/ai/src/corp/score/agenda-remote-preparation.native.test.ts.

## Vergleich mit HQ-Verbleib und Vorbereitung

Defense liefert mit assessCorpAgendaWindowRisk eine begrenzte Expositions-
bewertung für alle bekannten Agendaquellen. Je Einkommensvorbereitung teilen
weitere Runs ein einziges liquides Guthaben und das verbleibende Aktionsbudget.
HQ, R&D und installierte Agenden begrenzen den erreichbaren Punktumfang.
Die ausgewiesene bedingte Punktexposition ist eine Zugriffsobergrenze innerhalb
dieses Modells; sie ist weder Steal- noch Verlust- oder Scorewahrscheinlichkeit.
Zufällige Breaks, endliche Pools und öffentliche Heap-Vorbereitung werden für
die Mehrfachangriffsgrenze konservativ gelockert. Diese Grenze zertifiziert
keinen durch solche Mittel erkauften zusätzlichen Schutz. Verdeckte Hand und
spätere Züge werden nicht simuliert. Übersteigt die gemeinsame Rez- plus
Scoreverpflichtung das echte Fensterbudget, bleibt die Bewertung unbekannt.

Score lässt einen finanzierten kurzen Versuch mit Nichtnull Zugriff auch dann
in den bestehenden Vergleich, wenn er die bekannte Exposition gegenüber HQ
nicht erhöht. Ein vorher sicheres HQ wird dafür nicht als kostenlos gefährdet
behandelt. Zeit und Punkterückstand erzeugen keinen Mutbonus. Der Schutzbedarf
behält sein Ziel null; die Risikozulassung benennt ihn nicht als erfüllt um.

Verlagert eine aktuell zugelassene finanzierte Siegagenda die gesamte
Exposition einer Zentrale in ihr gebundenes Scorefenster, ohne das Gesamtrisiko
zu erhöhen, erzeugt ein spekulativer ICE-Ziehschritt für die geleerte Zentrale
keine unabhängige Überlebenspflicht mehr. Defense prüft diese exakte
Nachherbindung vor der Veröffentlichung des Ziehbedarfs. Andere exponierte
Agenden und konkrete Schutzmöglichkeiten behalten ihre eigenen Ansprüche.

ResourceGap.requirement=optional kennzeichnet eine Verbesserung neben einem
bereits ausführbaren Parent. Die vorhandene Schedulerbindung lässt beide
Heads zu und erhält Parent, Need und Provider. Pflichtschutz blockiert weiter.
Defense-Aufbau darf eine solche optionale Verbesserung nicht nachträglich in
eine Pflichtfinanzierung verwandeln.

Für ICE- oder Creditvorbereitung quotiert die Engine die gebundene nachfolgende
Agenda-Installation ebenfalls nativ. Zukunftsactions werden nicht angeboten.
Ist der Einbau in diesem Zug erreichbar und das nächste Scorefenster gebunden,
trägt die Linie dessen vollständige Exposition und Ressourcen. Andernfalls
bleibt die Agenda während der Vorbereitung in HQ und behält ihre Gefahr.
Weitere kombinierte Suffixe ohne native Nachherquote bleiben ausdrücklich
unbekannt. Eine zusätzliche generische Entwicklung wird nicht erfunden.

Der Agenda-Zielwert steht einmal im Score-Claim. Alternativen derselben Agenda
und die Exposition desselben Runnerfensters besitzen exklusive Claims. Ein
isolierter Executor-Stepwert wird nicht erneut als Agendaertrag addiert.
currentObservationQuote bindet diese Bewertung an den aktuellen beobachteten
Zustand: Nach dem aktuellen Head wird über die bestehende Projektionsgrenze
neu beobachtet und rematerialisiert; derselbe Nachherbeweis ist kein weiterer
Wertbeitrag in einer aus alten Heads zusammengesetzten Restzuglinie.

scoreWindow trennt den sofortigen Abschluss vom Versuch nach einer
Runnerantwort. Die bestehende Pflicht für einen aktuellen unmittelbaren Score
und das Engine-gebundene Opening-Commitment bleiben erhalten. Ein späterer
Scoreversuch unterdrückt damit keine besser bewertete Vorbereitung allein
durch eine vorherige Modul-Actionpräferenz.

ownsCurrentTurnScoreBudget bindet davon unabhängig ein durch Score frisch
geprüftes, bereits finanziertes Budget des aktuellen Zugs. Ein solcher
Zwei-Zug-Score darf seine fälligen Advances und seine Mittel nicht durch
gewöhnlichen fremden Aufbau verlieren. Das gilt auch nach Erfüllung der
Advancepflicht für die noch reservierten Credits. Die tatsächliche Wertung
bleibt als nach der Runnerantwort liegend gekennzeichnet. Höhere aktuelle
Überlebenspflichten dürfen weiter vorgehen. Die
[native Deadlineprüfung](../../../packages/ai/src/corp/score/score-first-advance-timing.native.test.ts)
führt beide Corpzüge autonom bis zur echten Wertung und prüft Replay und Diagnose.

Native Vergleichsfälle: packages/ai/src/corp/score/agenda-risk-turn-lines.native.test.ts.
Der Trace enthält dieselben Fenster-, Budget- und Expositionsfakten wie die
Linienwahl. Der Risikowert ist eine Utilitybewertung; unbekannte Modelle tragen
eine ausdrücklich konservative Bewertungsgrenze und keine erfundene Quote.

## Native Abnahme und Modellgrenzen

Die folgenden Tests verwenden aktuelle Engine-Fakten aus deklarierten
Anfangszuständen. Alle geprüften Fortsetzungen reichen frisch angebotene
LegalActions an applyAction ein. Sie sind Funktionsregressionen, keine neuen
Selbstspielpartien und kein gemessener Gewinn an Spielstärke.

| Fall | Aktueller Nachweis |
| --- | --- |
| Ein wirksames ICE, kein erreichbarer Breaker, Rez und Wertung finanziert | [Ein-ICE-Zulassung](../../../packages/ai/src/corp/score/single-ice-score-admission.native.test.ts): Installation, tatsächlicher Run, Defense-Rez und Wertung mit demselben Scoreparent. |
| Passender öffentlicher Breaker | Derselbe Test installiert den Breaker nativ; die frische Quote zertifiziert keinen sicheren Schutz. |
| Zwei vollständig überwindbare ICE | Derselbe Test prüft beide Schichtzahlen gegen den echten Breaker. |
| Ein-ICE-Remote bei offener HQ-Agenda | [Zuglinien](../../../packages/ai/src/corp/score/agenda-risk-turn-lines.native.test.ts): die geschützte Installation verdrängt zusätzlichen Central-Ausbau. |
| Geschütztes HQ, erreichbarer Remote | Zuglinien: sichere HQ-Lage und angebotene Schutzvorbereitung schlagen die riskantere Verlagerung. |
| Agenda und ICE in HQ, noch kein Remote | [Remote-Aufbau](../../../packages/ai/src/corp/score/agenda-remote-preparation.native.test.ts): Defense legt ICE, bindet die echte Remote-ID und führt denselben Parent bis zur Wertung. |
| Nur vor HQ installiertes ICE ohne Verschiebeaktion | [Grenzfälle](../../../packages/ai/src/corp/score/agenda-risk-boundaries.native.test.ts): keine erfundene Installationsquelle; das vorhandene ICE bleibt vor HQ. |
| Weitere HQ-Agenden und Multiaccess | [Öffentliche Vorbereitung](../../../packages/ai/src/corp/score/agenda-risk-public-preparation.native.test.ts): natives HQ Interface, tatsächliche verbleibende Agenda und Punktgrenzen vor/nach Einbau; [Fakten](../../../packages/ai/src/corp/score/agenda-risk-facts.native.test.ts) prüfen Handgröße und Quellenbindung. |
| Öffentliche Heap-Antwort und endliche Pools | Öffentliche Vorbereitung: Junkyard BBS holt Dwarf tatsächlich zurück und installiert ihn für die gequoteten zwei Aktionen/sieben Credits. [Schutzbewertung](../../../packages/ai/src/runtime/corp-score-protection-assessment.test.ts) prüft passende, unpassende und über ICE hinweg verbrauchte Pools. |
| Einbau bezahlbar, Rez plus Advances nicht | Ein-ICE-Zulassung und [letzter Installationsklick](../../../packages/ai/src/corp/score/protected-last-click-matchpoint-install.test.ts) erhalten den vollständigen Gap. Grenzfälle prüfen zusätzlich die native Staatsauftrag-Creditlöschung am Zugende. |
| Terminal gefährliche Installation bei sicherer Alternative | Zuglinien: beim sicheren HQ wird der erreichbare Remote verworfen; zusätzliche wirksame ICE-Vorbereitung bleibt neben dem direkten Versuch vergleichbar und gewinnt. |
| Kombinierter Zugriff auf mehrere Agenden | Zuglinien teilen Guthaben und Vorbereitungsklicks; [Mehrfort-Exposition](../../../packages/ai/src/corp/score/score-flood-multi-remote-exposure.real-engine.test.ts) führt den kombinierten Diebstahlsieg nativ aus. |
| Bekannte terminale Exposition bleibt auf allen aktuellen Wegen | Zuglinien: bei sechs Runner- und sechs Corp-Punkten bleibt der finanzierte Scoreversuch zugelassen und wird statt des spekulativen Ziehens für die geleerte HQ-Quelle gewählt. Dies beweist keine vollständige gegnerische Gewinnstrategie. |
| Verzögerung erhält HQ-Gefahr | Zuglinien quotieren die wirkliche Creditvorbereitung; Grenzfälle zeigen, dass am letzten Klick keine nachfolgende Agenda-Installation erfunden wird. |
| Runnerreaktion, Mittel- oder Zieländerung | Ein-ICE-Zulassung und Remote-Aufbau verwenden frische Rig-/Rez-/Scorefakten über den Runnerzug. [Kontinuität](../../../packages/ai/src/plans/corp-score-defense-continuity.test.ts) prüft geänderte und entfallene Bindungen. |
| Fehlende, alte oder falsch gebundene Pflichtquote | Fakten: strukturierte engine_quote_contract_failed-Diagnose, keine Ersatzquote oder Ersatzaction. Letzter Installationsklick prüft zusätzlich unvollständige, alte und zu kurze Scorehorizonte. |
| Andere verdeckte Runnerhand bei gleicher Corp-Information | Grenzfälle: identischer vollständiger KI-Input, identische Entscheidung und Diagnose; beide ursprünglichen StateHashes bleiben unverändert. |
| Sofortiger Sieg und geschützter letzter Installationsklick | [Terminaler Fortschritt](../../../packages/ai/src/corp/score/protected-terminal-progress.native.test.ts) wahrt die aktuelle Siegpriorität. Letzter Installationsklick prüft 0/2/4/6 Corp-Punkte, tatsächlichen Abschluss, Parent, Route und deterministisches Replay; Punkt-Rezkosten sind ein Gegenfall. |
| Historisches Match 0c6031cf6b8baaba, D86 | Validierter API-Export und präzise Quellenlücke, siehe unten. Kein erzwungener Agendaeinbau. |

Die Mehrfachangriffsrechnung liefert eine konservative Zugriffsobergrenze.
Stealkosten, Schadensfolgen, verborgene Handkarten, frei wählbare zukünftige
Suchketten und spätere eigene Scores werden daraus nicht als garantierte
Verlust- oder Gewinnfolge abgeleitet. Bereits gesondert zertifizierte
Steal-/Terminal- und Mehrzugverträge behalten ihre Aufgabe. Gelockerte
Pool-/Vorbereitungskosten können den Zugriff überschätzen; der Trace weist
diese Unsicherheit aus. Das begründet weder zusätzlichen Schutz noch eine
Behauptung, alle tatsächlichen Gegenspielzüge seien vollständig simuliert.

Frühere synthetische Laufzeittests, die Nachherschutz aus den Quotes des
Ausgangszustands oder ein erfülltes Ziel von 1/4 ableiteten, sind durch die
obigen nativen Zulassungs-, Aufbau-, Vergleichs- und Kostenfälle ersetzt.
Die unveränderten strukturellen Unitmodelle deklarieren fehlende native
Nachherzustände ausdrücklich als unvollständig. Kartenvarianten prüfen
zusätzlich, dass daraus kein zertifizierter Schutz entsteht. Sofortige
Konversionen werden mit echter Überstundenprämie bis zum Sieg ausgeführt;
der gebundene Wirtschaftspfad führt Auszahlung, Rez und nutzbares Einkommen
nativ aus. Ein späterer Score ist keine sofortige Abschlussverpflichtung.

Der Abnahmeschnitt vom 06.12.2026 umfasst zunächst 628 unterschiedliche
KI-Prüfungen und drei Engine-Regressionsprüfungen. Nach der Budgetkorrektur
sind zusätzlich 19 Deadline- und Routenprüfungen, 39 angrenzende Risikofälle
und 82 abschließende Prüfungen auf dem tatsächlichen Main-Arbeitsstand grün.
Shared-, Engine- und AI-Typechecks sowie die betroffenen Strukturgrenzen
sind geprüft. Daraus folgt keine Freigabe des vollständigen KI-Gesamtstands:
Der breite Kontrolllauf vor der letzten Budgetkorrektur endete mit 9.263
bestandenen und 1.364 fehlgeschlagenen Fällen. Vier ausgewählte Fehler
reproduzieren sich unverändert auf dem Main-Kontrollstand; die eigene
Budgetregression ist nativ behoben. Weitere breite Fehler bleiben unklassifiziert.
Ältere gespeicherte Testinputs
erfüllen teilweise bereits die aktuellen Zustandsverträge nicht oder besitzen
keine nativen Nachherfakten. Diese Quellenlücken werden nicht durch produktive
Altformatleser, kopierte Ausgangsquotes oder Ersatzaktionen geschlossen.

### Historischer Kontrollpunkt D86

Der über die read-only Maintenance-API exportierte
[D86-Prüfstand](../../../data/scenarios/ai-decision-checkpoints/cp-human-0c60-corp-d86.json)
ist an StateVersion 204 und StateHash fnv1a:ec06ac1d gebunden. Alle neun
Exportvalidierungen sind erfüllt, einschließlich Ausschluss der menschlichen
Privathand. Die Corp hatte zwei Credits und drei Aktionen; ein finanzierter
besserer Einbau ist damit noch nicht bewiesen.

Die API liefert für diese historische Entscheidung den damaligen ActorInput
und Runtime-Checkpoint, aber keinen nativen GameState und keine
corpAgendaInstallRiskProjection nach dem neuen Vertrag. Deshalb bleibt die
Auswertung dieser historischen Aktion mit der neuen Risikoplanung offen.
Die Grenzfallsuite bestätigt die fehlende Pflichtquote ausdrücklich. Es gibt
keine SQLite-Ersatzlektüre, nachträglich erfundene Projektion oder Änderung
historischer Matchdaten. Die aktuellen nativen Leitfälle belegen den neuen
allgemeinen Entscheidungsweg unabhängig davon.

## Vorschlag: Agenda vorsorglich sichern, Wertung später finanzieren

Status: **untersuchter Vorschlag, noch nicht implementiert**, Auftrag vom
06.12.2026. Dieser Abschnitt ändert den heutigen Zulassungsvertrag nicht.
Der zusätzliche aktuelle Zweck ist die sicherere Unterbringung einer
konkreten Agenda, obwohl ihre spätere Wertung noch nicht vollständig
finanziert oder zeitlich gebunden ist. Zuständig bleibt `corp.score_agenda`.

### Befund und native Untersuchung

Die bestehende native Einbau-/Runnerfensterquote liefert die benötigte
Nachhergrundlage bereits. Die wesentliche Lücke liegt in der Zweck- und
Budgetbindung der KI:

- `compareCorpAgendaInstallWindow` verlangt eine vollständige aktuelle
  `scoreContinuationQuote` und reserviert deren Scorebetrag vor der
  Nachherbewertung.
- `corpScoreReserveForCandidate` und `assessCorpAgendaInstallProtection`
  halten verbleibende Advances und gegebenenfalls Mittel nach der Wertung
  neben den aktuellen Schutzmitteln zurück.
- Die zusätzliche risikobasierte Installationszulassung in
  `score-project-signals.ts` verlangt einen kurzen zertifizierten Scorehorizont
  und erhaltene Score-/Aktionsreserven.
- `corpScoreFundingMilestone`, `scoreResourceGaps`, aktuelle Kandidaten und
  Zuglinien tragen diese Bindung weiter. Ein einzelnes gelockertes
  Installations-Gate genügt deshalb nicht.
- Der konsumierte Scope `exact_install_only` ist keine belegte allgemeine
  Quelle dieses Sicherungszwecks. Fehlende Scorefakten sind kein Ersatzbeleg.

Zwei temporäre Untersuchungstests mit dem vorhandenen `agendaRiskFixture`
prüften sieben deklarierte Guthabenvarianten und drei echte Run-/Rezfolgen.
Das sind native Funktionsproben, keine Selbstspielpartien. Die abschließende
Vergleichsprobe installierte Remote-ICE nativ, erreichte den nächsten
regulären Corp-Zug und installierte weiteres ICE vor R&D. Alle folgenden
Quotes wurden frisch erzeugt. Agendagegenstand 406 benötigt drei Advances;
das bereits vorhandene ICE 473 kostet in diesem Zustand zwei Rezcredits.

| Corp-Credits | Aktueller Schutz ohne spätere Advances finanziert | Schutz plus drei Advances finanziert | Zugriffsexposition bei HQ-Verbleib / beim reinen Sicherungseinbau |
| --- | --- | --- | --- |
| 1 | nein | nein | 2 / 2 Punkte |
| 2 | ja, Rez 2 | nein, Gesamtlücke 3 | 2 / 0 Punkte |
| 3 | ja, Rez 2 | nein, Gesamtlücke 2 | 2 / 0 Punkte |
| 4 | ja, Rez 2 | nein, Gesamtlücke 1 | 2 / 0 Punkte |
| 5 | ja, Rez 2 | ja | 2 / 0 Punkte |

Die Sicherungsspalte untersucht dieselbe native Nachherquote ohne eine
behauptete spätere Scoreverpflichtung. Sie ist kein produktiver Budget-
Override. Die heutige Scorevergleichsfunktion meldet beim Zwei-Credit-Fall
`agenda_install:invalid_window_budget`, weil sie schon drei Scorecredits
zurückhalten will. Das ist innerhalb ihres heutigen Zwecks konsistent.
Andere ausgewählte Defense- oder Economy-Heads sind damit nicht pauschal
als falsch bewiesen. Nach nativ ausgeführtem Agendaeinbau wählt die bestehende
Defense-KI in den Zwei-/Drei-/Vier-Credit-Proben bereits den echten
`rez_ice`-Head. Ein neuer Rez-Chooser ist hier nicht begründet.

### Empfohlener Entscheidungsvertrag

1. **Expliziter Sicherungszweck im vorhandenen Scoreprojekt.** Finanzierte
   Scorekonversion und aktuelle Agendasicherung typisiert unterscheiden.
   Agenda, Fort und Kampagnenidentität bleiben dieselben. Die vorhandene
   Phase `install_agenda` kann den Einbau ausführen; eine eigene fachliche
   Haltephase kennzeichnet danach die noch nicht zugesagte Wertung.
   Der Produzent liefert den Zweck ausdrücklich; weder Evidence-Strings noch
   das Fehlen einer Finanzierung dürfen ihn nachträglich erzeugen.
2. **Nur aktuell fällige Mittel hart binden.** Einbaukosten, angenommene
   Rez-/Schutzmittel und bekannte Pflichtzahlungen beziehungsweise andere
   Schutzverpflichtungen gemeinsam finanzieren. Auslaufende Credits werden
   im echten Runnerfenster nicht mehr gerechnet. Spätere Advances und
   wertungsbedingte Creditböden bleiben ein getrenntes, gegebenenfalls noch
   unbekanntes oder ungedecktes Scoreziel. Sie sperren weder den zulässigen
   Sicherungs-Head noch seine nötigen Rezzes. Fehlende Pflichtpreise bleiben
   Fehler; ein unbekannter späterer Wertungsweg bleibt unbekannt.
3. **Strikte bekannte Gesamtverbesserung verlangen.** Defense vergleicht
   HQ-Verbleib und nativen Einbau für dasselbe nächste Runnerfenster mit den
   jeweils tatsächlich fälligen Reserven. Gesamtpunktzugriff und bedingte
   Punktexposition dürfen nicht steigen; mindestens eine Größe muss sinken
   oder eine bisher mögliche terminale Zugriffsexposition muss entfallen.
   Ein neuer terminaler Zugriff sperrt die Route. Weitere Agenden, gemeinsame
   Runnerbudgets und die veränderte HQ-Zusammensetzung bleiben enthalten.
   Gleiche Exposition allein rechtfertigt keinen zusätzlichen Sicherungsklick.
   Nichtnull Restrisiko bleibt ausgewiesen und erfüllt keinen unverändert
   auf null gerichteten Score-Schutzbedarf.
4. **Eine kurze aktuelle Sicherungsroute anbieten.** Der erste Schnitt nutzt
   ein bestehendes legales Remoteziel und dessen tatsächlich finanzierbaren
   Schutz. Fehlender Scorehorizont allein sperrt diese Route nicht; unbekannte
   Nachherschutzwirkung oder fehlende Pflichtbelege weiterhin schon.
   Root-/Assetersetzung benötigt ihre vollständigen Verlust- und Folgekosten
   und wird nicht ungeprüft Teil des ersten Leitfalls. Vorsorglicher
   Fortneubau bleibt beim bestehenden Remote-/Defense-Aufbau.
5. **Im bestehenden TurnPlanner vergleichen.** Eine gebundene Sicherungslinie
   neben HQ-Verbleib, Credit- und ICEvorbereitung bewerten. Ihr Nutzen entsteht
   aus aktueller Expositionssenkung und realen Kosten. Sie erhält weder
   Agendapunkte noch Advancement- oder garantierten späteren Scoreertrag.
   Exklusive Agenda-/Fensterclaims verhindern doppelte Zurechnung. Die
   vorhandene Risikodimension verwenden, keinen lokalen Mutbonus hinzufügen.
   Eine bessere aktuell finanzierbare HQ-Härtung muss ebenfalls vergleichbar
   bleiben; Sicherung ist keine automatische Aktionspräferenz.
6. **Priorität aus dem realen Bedarf ableiten.** Gewöhnliche Sicherung beginnt
   im P4-Vergleich. Sie ist weder P1-Konversion noch finanzierter aktueller
   Scoreabschluss. Eine konkrete bestehende Überlebenspflicht darf nur mit
   einem dazu passenden aktuellen Sicherungsbeleg gedeckt werden.
   Spekulative HQ-Schutz-/Ziehbedarfe dürfen nach dem tatsächlichen Wegzug
   ihrer letzten gefährdeten Agenda nicht blind fortbestehen. Andere Agenden
   und wirkende Schutzmöglichkeiten bleiben relevant.
7. **Nach dem Einbau bewusst halten und revalidieren.** Defense erhält den
   gebundenen Schutzauftrag. Andere freiwillige Ausgaben und Advances dürfen
   seine nötigen Reserven nicht verbrauchen, wenn die angenommene Sicherung
   dadurch entfiele. Economy darf ein konkret neu geprüftes späteres Scoreziel
   als weiches mehrzügiges Funding verfolgen. Daraus entsteht kein aktueller
   Sicherungsblocker und keine erfundene harte Wertungsfrist. Neue Breaker,
   tatsächliche Rezzahlungen, Zielverlust und jedes eigene Zugbeginnfenster
   verlangen frische Bewertung. Erst eine neu nachgewiesene Scorelinie
   aktiviert die vorhandenen Scorebudget-/Advancepflichten.

Der Sicherungsmeilenstein ist erst nach Einbau und beobachtetem Nachherzustand
erfüllt. Die bestehende Agendakampagne darf bis zur Wertung weiterbestehen,
besitzt aber keinen dauerhaften exklusiven Executor. Halten benötigt die
vorhandene typisierte Waiting-/Replan-Bindung mit erneuter Prüfung am nächsten
eigenen Zug. Ein aktiver blockierter Root ohne Head, Provider oder gültige
Waiting Condition bleibt unzulässig. Wird die Agenda gestohlen, gewertet oder
entfernt, endet beziehungsweise ändert sich die gebundene Kampagne regulär.

### Umsetzungsschnitt innerhalb der bestehenden KI

| Anschluss | Vorgesehene Änderung |
| --- | --- |
| Engine-Fakten und `agenda-install-risk-projection.ts` | Native Einbau-/Runnerfensterquote wiederverwenden. Fehlende neutrale Pflichtfakten am Engine-Produzenten ergänzen; keine lokale Regelkopie oder neue LegalAction. |
| `corp-score-contracts.ts`, `score-project-signals.ts`, `score-discovery.ts` | Sicherungszweck und eigener Budget-/Fensternachweis typisieren; ursprüngliche Scorezulassung erhalten. Nach Einbau dieselbe Agenda-/Fortidentität mit Haltezweck entdecken. |
| `score-agenda-window-comparison.ts` und Defense-Risikobewertung | Vergleichszweck und tatsächlich fällige Reserven ausdrücklich übergeben. Vollständige Scorefinanzierung nur beim Scorezweck verlangen. Fehlende Daten nicht durch leere Reserven ersetzen. |
| Defense-Bedarfe und Reserveconsumer | Aktuell angenommene Sicherung und ausgewählte Rezmittel erhalten. Ein unerfülltes höheres Schutzziel darf die bereits zulässige Sicherung nicht wieder als zwingenden Score-Fundingbedarf sperren. |
| `score-plan-module.ts`, `corp-score-funding.ts` | Kandidaten- und ResourceGap-Bindung nach Zweck führen. Späterer Scorebedarf ist kein aktueller Einbau-/Rezblocker. Bestehende harte Scorefristen unverändert erhalten. |
| `corp-agenda-turn-planning.ts`, `agenda-line-window-facts.ts`, Corp-TurnPlanner | Sicherungslinie mit aktuellem Expositionsdelta und beobachtungsgebundenem Head ergänzen; weder `same_turn_closeout` noch `ownsCurrentTurnScoreBudget` oder einen angeblichen Abschluss nach Runnerantwort setzen. Claims und Diagnose um den echten Zweck ergänzen. |
| Kampagnenkontinuität und bestehende Diagnose | Zweck, Agenda, tatsächlichen Server und Reserven über Einbau, Runnerantwort und neuen Corp-Zug erhalten; Wechsel zur Wertung ausdrücklich revalidieren. |

Neue Feld- und Phasenbezeichnungen sind in die bestehenden Typverträge
einzupassen; dieser Vorschlag behauptet keine bereits vorhandene API.
Ein Kernelumbau oder zusätzlicher übergeordneter Strategieplan ist nicht
begründet.

### Abnahmefälle für eine spätere Implementierung

| Fall | Erforderliches Ergebnis |
| --- | --- |
| 2 Credits, Rez 2, drei ungedeckte Advances, offenes HQ | Sicherung erreicht den echten TurnPlanner-Vergleich; bei schlechteren konkurrierenden Routen wird die aktuelle Agenda installiert, ohne einen Scoreabschluss zu behaupten. |
| Einbau bezahlbar, Rez kostet 2, nur 1 Credit verfügbar | Kein finanzierter Sicherungsbeleg; bloßes Entfernen der Advancereserve gibt die Route nicht frei. |
| Passender öffentlicher Breaker oder erreichbare öffentliche Vorbereitung | Frische Quote senkt oder beseitigt den Sicherungsnutzen; unbekannte Antworten bleiben unbekannt. |
| Gleich sicherer oder besser geschützter HQ-Verbleib beziehungsweise wirkende HQ-Härtung | Kein künstlicher Sicherungsbonus; beide tatsächlich möglichen Wege bleiben vergleichbar. |
| Weitere HQ-/Remote-Agenden und mehrere Runs | Restexposition und gemeinsames Runnerbudget bleiben erhalten. |
| Verbleibendes Restrisiko | Nur strikte belegte Gesamtverbesserung zulassen, Restrisiko erhalten und keinen erfüllten Nullschutz behaupten. |
| Rezzahlung nach Sicherungseinbau | Tatsächlich angebotenen Defense-Rez nativ ausführen; Quelle, Parent und Mittel bleiben gebunden. Auch Verzicht bei verändertem Nutzen prüfen. |
| Nächster eigener Zug, noch keine Scorefinanzierung | Halten/Funding oder bessere Fachroute zulassen; kein Advance verbraucht nötige Sicherungs-Rezmittel. |
| Später vollständige Scorefinanzierung | Unter derselben Kampagne frisch in den gewöhnlichen Scoreweg wechseln und bis zur echten Wertung ausführen. |
| Aktueller Sieg oder akute andere Überlebenspflicht | Vorhandene Prioritätsverträge erhalten; die Haltephase beansprucht keinen dauerhaften exklusiven Zug. |
| Auslaufende Credits, Pflichtzahlung, Rootersetzung oder Verlust einer Quelle | Reale native Nachherkosten verwenden; weggefallene Sicherung trägt keine alte Zulassung weiter. |
| Runnerantwort, Zielverlust oder fehlende/veraltete Pflichtquote | Revalidierung, Replan oder strukturierte Diagnose; keine Ersatzroute und kein Hidden-Info-Leak. |

Die Nachweise sollen im regulären AI-Paketpfad liegen und konkurrierende
Geld-, ICE- und Drawrouten tatsächlich angeboten lassen. Installation allein
genügt nicht: ein vollständiger Sicherungs-/Run-/Rezzyklus und der nächste
eigene Zug vor und nach Finanzierung gehören zur Abnahme. Plan, Step,
LegalAction, Choices, Kampagnenbindung, tatsächliche Kosten, StateHash und
Replay sind zu prüfen. Nach Umsetzung ersetzt der erreichte Vertrag diesen
Vorschlagsabschnitt; es entsteht keine historische Planarchivkopie.
