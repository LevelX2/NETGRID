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

## Agenda vorsorglich sichern, Wertung später finanzieren

`corp.score_agenda` kann eine konkrete Agenda aus HQ in ein bereits vorhandenes,
nachweislich sichereres Remote installieren, bevor die spätere Wertung vollständig
finanziert ist. Der Produzent veröffentlicht dafür den typisierten positiven
Nachweis `safekeeping`; fehlendes Geld oder ein unbekannter späterer Scoreweg
allein erzeugen diesen Zweck nicht.

### Zulassung und Budget

Der gewöhnliche Scoreweg behält seinen bisherigen Finanzierungs- und
Schutzvertrag. Für den zusätzlichen Sicherungszweck gelten folgende Bedingungen:

- Die aktuelle native Installationsquote und ihr nächstes Runnerfenster sind
  vollständig und an Action, Agenda, tatsächliches Fort und StateVersion gebunden.
- Das Ziel ist ein vorhandenes legales Remote; im Root liegen höchstens Upgrades.
  Fortneubau und Assetersetzung werden durch diesen Zweck nicht freigegeben.
- Defense vergleicht den HQ-Verbleib mit dem nativen Einbau im selben nächsten
  Runnerfenster. `maximumAccessiblePoints` und `conditionalPointExposure` dürfen
  nicht steigen, und es darf kein neuer terminaler Zugriff entstehen. Mindestens
  eine Größe muss sinken oder ein bisher möglicher terminaler Zugriff entfallen.
  Gleiche Sicherheit allein rechtfertigt den zusätzlichen Installationsklick nicht.
- Installationspreis, tatsächlich ausgewählte Schutz-/Rezmittel, Pflichtzahlungen
  und andere aktuelle Schutzreserven müssen gemeinsam tragfähig sein. Auslaufende
  Credits werden im nativen Runnerfenster entfernt. Spätere Advances und
  wertungsbedingte Creditböden gehören nicht zu diesem Sicherungsbudget.
- Eine vollständige `scoreContinuationQuote` ist für diesen aktuellen Zweck
  keine Voraussetzung. Fehlende aktuelle Pflichtquotes scheitern weiterhin
  strukturiert; unvollständige Schutzfakten erzeugen keine Sicherungszulassung.

`compareCorpAgendaInstallWindow(..., "safekeeping")` reserviert ausdrücklich
keine späteren Scorecredits. `corpFundedScoreProtectionNeed` verwendet denselben
expliziten Zweck für seine Reserve. Das ist ein eigener fachlicher Vertrag,
kein Ersatzbudget für einen gescheiterten Scoreabschluss.

Weitere HQ-/Remote-Agenden, die veränderte HQ-Zusammensetzung und die gemeinsamen
Credits und Aktionen mehrerer Runs bleiben in der Gesamtbewertung enthalten.
Nichtnull Restrisiko bleibt ausgewiesen. Der unabhängige Schutzbedarf mit dem
Ziel null wird dadurch nicht als erfüllt umbenannt.

### Zugvergleich und Priorität

Die Familie `safekeeping` tritt im vorhandenen TurnPlanner gegen HQ-Verbleib,
Credits und konkrete ICEvorbereitung an. Sie trägt keinen Agendapunkt- oder
Advancement-Ertrag. Ihr Vorteil stammt aus der aktuellen Expositionssenkung;
Kosten, Restrisiko und Quellenbindung bleiben im bestehenden Bewertungsweg.
Sie erhält weder `same_turn_closeout` noch `ownsCurrentTurnScoreBudget` oder
einen angeblichen Abschluss nach einer Runnerantwort.

Gewöhnliche Sicherung ist P4. Entfernt der aktuelle Vergleich eine zuvor mögliche
terminale HQ-Zugriffsexposition, liefert er stattdessen den bestehenden konkreten
P2-Überlebensbeleg. Ein aktueller P1-Sieg und andere höhere Pflichten behalten
ihre Priorität. Ein spekulativer Central-Ziehbedarf wird nicht weiter als
unabhängiger Überlebensbedarf behandelt, wenn die exakt zugelassene Sicherung
seine gesamte Agendaexposition entfernt. Andere gefährdete Agenden bleiben
berücksichtigt.

### Halten, schützen und später werten

Nach der tatsächlichen Installation führt dieselbe Agenda-/Fortkampagne den
Zweck weiter. Ihre Herkunft markiert `agendaSafekeeping`; Reaktionsfenster oder
ein gewöhnlicher Fortsetzungsdeskriptor während des Runnerzugs dürfen diese
Identität nicht vorzeitig in eine finanzierte Wertung umdeuten. Alte Zulassungen,
Budgets oder Action-IDs werden dabei nicht behalten.

Im nächsten eigenen Hauptfenster werden aktueller Schutz und das native
Runnerfenster neu quotiert. Ohne tragfähige Scorefinanzierung veröffentlicht
der Parent `hold_safekept_agenda`. Das gilt auch bei null Credits, wenn die
Engine überhaupt keinen Advance anbietet. Ein legaler, aber derzeit nicht
finanzierter Advance erhält eine ausdrückliche nichtproduktive Disposition.
Die Haltephase besitzt keinen ausführbaren Advance-Head.

Defense erhält einen aktuellen, vom späteren Scorebudget getrennten
Schutzbedarf. Die aktuell ausgewählten Rezcredits und übrigen Schutzmittel
werden über die vorhandene Liquiditätsverpflichtung in der Restzugsuche
gebunden. Freiwillige P4-/P5-/P6-Ausgaben dürfen diese Mittel nicht verbrauchen;
der Schutz einer spielentscheidenden Agenda gilt auch gegenüber gewöhnlichen
P3-Konversionen. P1-/P2-Arbeit und P3-Arbeit gegenüber nichtterminaler Sicherung
bleiben reguläre Präemptionen. Reale Rezzahlungen
werden vom bestehenden Defense-Owner ausgeführt. Bereits gerezztes ICE benötigt
bei der nächsten Quote keine zweite Rezreserve.

Ist die spätere Scorequote vollständig, erzeugt Economy ein **weiches,
mehrzügiges** Finanzierungsziel: neu gequoteter Scorebetrag, gegebenenfalls
wertungsbedingter Creditboden sowie aktuelle Schutzmittel. Ein unbekannter
späterer Scorebetrag erzeugt kein erfundenes Fundingziel. Die aktuelle
Schutzreserve bleibt davon unabhängig erhalten.

Der Root besitzt jeweils einen konkreten Provider, eine gültige Waiting Condition
oder einen Replan-Beleg. Sichere Agenden ohne aktuellen Fundingbedarf können bis
zum nächsten Corp-Fenster auf Gegnerergebnisse warten. Ein nicht mehr tragfähiger
Schutz verlangt eine neue Planung. Neue öffentliche Breaker und tatsächliche
Zahlungen gehen in diese Bewertung ein. Verlust, Wertung oder Entfernung der
Agenda beenden beziehungsweise ändern die Kampagne regulär.

Erst eine neu zugelassene, tatsächlich finanzierte Scorelinie aktiviert wieder
den gewöhnlichen Advance-/Scoreweg unter derselben Parentidentität. Ein
vollständig finanzierter Abschluss im aktuellen Zug darf seine sonst erst im
Runnerfenster benötigten Mittel nutzen. Ein bloß erfüllter lokaler Schutzbeleg
bei noch fehlenden Advancecredits genügt nicht für den Zweckwechsel.
Ein vollständig finanzierter mehrzügiger Scoreweg darf ebenfalls übernehmen;
eine weiterhin unvollständige Ein-Zug-Fortsetzung sperrt ihn nicht. Dafür muss
der aktuelle normale Schutzbedarf die konkrete Advanceaction und sämtliche
verbleibenden Advances vollständig im Budget führen.
Bei einer zuvor zu kurzen Planung bestätigt die native aktuelle Advancequote
zusätzlich den wirklichen Nachherzustand mit vollständig erhaltenem Restbudget
und finanziertem Schutz über das nächste Runnerfenster. Der Zeitpunkt der
Wertung darf dabei weiterhin ungebunden sein. Eine echte aktuelle Abschlussfrist
wird nicht überschrieben; ein vollständiger Abschluss wird nicht behauptet.

### Implementierung und Nachweise

| Owner/Anschluss | Quelle |
| --- | --- |
| Scorezulassung und Haltephase | `corp/score/agenda-safekeeping.ts`, `score-discovery.ts`, `score-agenda-window-comparison.ts` |
| Aktueller Schutz und Preise | `corp/defense/agenda-install-risk-projection.ts`, `corp/score/score-protection-needs.ts` |
| Aktuelle Liquiditätsreserve | `corp/defense/agenda-safekeeping-reserve.ts`, bestehende Restzugsuche im Corp-TurnPlanner |
| Späteres Funding und Kandidaten | `corp/score/corp-score-funding.ts`, `score-plan-module.ts` |
| Zuglinien und Diagnose | `corp/score/corp-agenda-turn-planning.ts`, `agenda-line-window-facts.ts`, `AiTurnPlanningDebug` einschließlich Sanitizer |
| Kampagnenidentität | `corp-opponent-campaign-continuity.ts`, `ResidentCorpCampaign.origin` |

Die nativen Regressionen in
[agenda-safekeeping.native.test.ts](../../../packages/ai/src/corp/score/agenda-safekeeping.native.test.ts)
prüfen insbesondere:

- Zwei Credits finanzieren den echten Rezpreis zwei, während drei Advances noch
  ungedeckt sind: Die KI installiert die Agenda, behauptet keinen Scoreabschluss
  und führt beim anschließenden Run ihren echten Defense-Rez aus. Das Replay
  erreicht denselben StateHash.
- Nach diesem Rez und einem neuen Corp-Zug mit null Credits bleibt derselbe
  Parent erhalten und baut seine spätere Finanzierung auf.
- Ohne Angriff hält die KI die Agenda, finanziert ihre weitere Route und führt
  anschließend echte Advances bis zur Wertung unter derselben Identität aus.
- Ein Credit genügt nicht für einen notwendigen Rezpreis zwei. Ein gleich sicheres
  HQ und ein bereits erreichender öffentlicher Breaker erzeugen keinen
  Sicherungsbonus.
- Ein unbekannter späterer Scorehorizont verhindert die aktuelle Sicherung nicht;
  aktuelle Schutzcredits bleiben gebunden, ohne einen Scorebetrag zu erfinden.
  Agenden mit vier beziehungsweise fünf nötigen Advances verlassen bei sechs
  beziehungsweise sieben Credits (Advances plus zwei Rezcredits) die Haltephase
  über ihre echte Advanceaction,
  obwohl die Ein-Zug-Fortsetzung weiterhin unvollständig ist.
- Eine weitere HQ-Agenda behält ihre Restexposition. Der Wegfall terminaler
  HQ-Exposition erzeugt einen echten P2-Beleg. Ein nachträglich installierter
  Decoder invalidiert den früheren sicheren Schutzbefund.

Diese Prüfungen sind native Funktions- und Regressionsnachweise. Eine veränderte
Selbstspiel-Siegquote oder eine Vorhersage des gegnerischen Angriffsziels wird
daraus nicht abgeleitet.
