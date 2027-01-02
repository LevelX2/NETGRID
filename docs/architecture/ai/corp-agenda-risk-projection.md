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
Prüfung gegen die aktuellen nativen Angebote. Dazu entnimmt die Engine
dem Aktionssatz eine getrennte Kopie des gewählten Angebots. Für den
Vergleich des Kartenwissens liest sie aus der Corp-Sicht die bekannten
Kartenidentitäten. In jedem Zweig bestimmt sie nach der Aktion das neue
Kartenwissen und gibt es an die Fortsetzungen weiter. Üblicherweise
verwendet sie dafür die vollständige Corp-Sicht. Beim
[direkten Einbau](#direkter-einbaunachweis-für-maestro) genügt eine
gesonderte Projektion der sichtbaren Identitäten.

Die Identität wird durch einen vollständigen strukturellen Snapshot geprüft.
Primitive Werte und geordnete Schlüssel werden festgehalten; mutable
Quellobjekte und Historieneinträge gelten nicht aufgrund ihrer Referenz als
unverändert. Damit entfällt die wiederholte JSON-Escapierung der gesamten
Historie, während auch Änderungen ohne neue StateVersion erkannt werden.

Den kontrollierten Vorher-/Nachhervergleich einschließlich der Trace-Kosten
führt [Laufzeit und Optimierungsansätze](#laufzeit-und-optimierungsansätze).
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

Nach Installation oder Entwicklung einer Agenda prüft die Engine bei
genau einer Karte Überhang und ausschließlich bekannten Nicht-Agenden
im HQ jede einzelne Abwurfoption. Die private erweiterte Zugvorschau
prüft dies bei null verbleibenden Klicks auch nach anderen Schritten,
etwa Grundgeld oder einem ICE-Einbau. Diese Erweiterung bleibt auf
die Vorschau beschränkt. Für jede Option führt die Engine Zugende und
Abwurf unter den aktuellen Regeln aus. Nur wenn
alle Optionen ohne Zufall oder neues Wissen im gleichen Runnerfenster
enden und sich ausschließlich die abgelegte Karte in HQ und Archiv
unterscheidet, darf eine repräsentative Sicht den Schutz belegen.
`additionalActions: 2` und `equivalentNonAgendaDiscards` binden die
vollständige geprüfte Hand an die Sicht. Der tatsächliche Abwurf bleibt
Sache der Handplanung an der aktuellen Choice. Bei abweichenden Kosten,
Empfängern oder offenen Reaktionen bleibt das Fenster unbekannt.

Für die private Zugvorschau von Maestro gibt es zwei weitere
belegbare Fortsetzungen.

- Bei einer verpflichtenden Markerverteilung führt die Engine die
  gebundene Auswahl nur dann mit aus, wenn die aktuelle Quelle, die
  verursachende Aktion, die Version und genau eine legale Verteilung
  zusammenpassen. Für die Kosten der Operation gilt ihr Angebot.
  Die Auswahl hat einen eigenen Zustandsübergang.
  Bei mehreren Verteilungen bleibt das Fenster offen.
- Bei einer gemischten oder um mehrere Karten übervollen Hand nach dem
  letzten Klick kann die [private Vorschau](../../../packages/ai/src/runtime/maestro-forecast.ts)
  die Handplanung aus der dann gültigen Corp-Sicht aufrufen. Sie
  speichert dabei keine neue Planbindung. Die [Engine](../../../packages/engine/src/game/view/corp-discard-risk-window.ts)
  führt Zugende und die vollständige ausgewählte Gruppe unter den
  aktuellen Regeln aus. `plannedDiscardCount` mit `additionalActions: 2`
  bezeichnet ausschließlich dieses Ergebnis. Es behauptet keine
  Gleichwertigkeit anderer Abwürfe. Der Vergleich benutzt die so
  verbliebenen Karten in HQ und Archiv. Ohne gebundene Auswahl bleibt
  die bisherige Grenze für unterschiedliche Abwurffolgen bestehen.

Die zusätzlichen Ergebnisse gehören allein zur privaten Vorschau.
Der normale Aktionsvertrag nimmt `plannedDiscardCount` nicht an.
Verdeckte Änderungen, neuer Zufall oder weitere offene Entscheidungen
bleiben Grenzen. Die Ausführung muss die dann angebotene Auswahl
erneut treffen.

Der AI-DTO führt den projizierten Zustand durch dieselbe explizite
PlayerView-Filterung wie den aktuellen Zustand. Zusätzliche Datenfelder aus
einer gegnerischen Hand werden entfernt. Der Defense-seitige Leser
readCorpAgendaInstallRiskProjection prüft Herkunft, Quelle, Ziel und beide
StateVersion-Bindungen; fehlende oder falsche Pflichtdaten erzeugen
engine_quote_contract_failed mit konkreter Removal Condition.

Die Projektion ist ein Faktenvertrag für die vorhandenen Score-/Defense-
Owner und den bestehenden TurnPlanner. Sie ist kein eigener Plan, besitzt
keinen Executor und wählt weder Server noch Aktionen.

## Direkter Einbaunachweis für Maestro

Nur bei der [Prüfung einer erreichten Stellung](controller-contract.md#corporation-ki)
fragt die Eingabekomposition von Maestro die Engine über
[quoteCorpAgendaInstallReviews](../../../packages/engine/src/game/view/corp-agenda-install-risk-quote.ts)
ab. Beide Angebotslisten bleiben vollständig. Für echte Entscheidungen,
Oldboy und gespeicherte Eingaben gilt weiterhin der vollständige Vertrag
`corp-agenda-install-risk-v1`.

Der [interne Vertrag](../../../packages/shared/src/corp-agenda-install-risk.ts)
`corp-agenda-install-review-v1` gilt für eine verdeckte Agenda aus HQ,
einen regulären Klick und ein eindeutig bestimmtes bestehendes oder neues
Fort. Unmittelbar nach der nativen Installation enthält `installation`
die Version, die Agenda mit ihrer Wertungsauskunft, die verbliebenen
HQ-Kennungen in Reihenfolge, Klicks und Credits. Die
[Engine](../../../packages/engine/src/game/view/corp-agenda-install-review.ts)
verwendet dieselbe Fortkartenprojektion und prüft das
[Kartenwissen](../engine/hidden-information-architecture.md#interne-projektionen).
Erst ein reguläres Zugende mit genau einem weiteren Schritt erlaubt diese
Antwort. `runnerWindow` enthält die vollständige Corp-Sicht des erreichten
Runner-Zugs. Die Entwicklungsauskunft bleibt an die ursprüngliche Aktion
gebunden.

Austausch, Sonderzahlung, gebundene Mittel, Schulden, Pflichtabwurf und
offene Reaktionen behalten die vollständige Projektion oder die bisherige
Grenze. Auch bei einer öffentlichen Wahl zwischen Behalten und Einbau
bleiben die Quelle und beide Zweige sichtbar. Bei späteren Änderungen
an den Verbrauchern ist vor einer neuen Verwendung des ersten Zeitpunkts
zu prüfen, welche dieser Angaben der jeweilige Fall erfordert.

Die [Eingabeprüfung](../../../packages/ai/src/input-dto/legal-action-payload.ts)
akzeptiert die kurze Auskunft allein aus dem nativen Aufruf und filtert
Fortkarte und Runner-Fenster wie in der vollständigen Sicht. Der
[Leser](../../../packages/ai/src/corp/defense/agenda-install-risk-projection.ts)
prüft Angebot, Profil, Versionen, Quelle, Ziel und verbleibende Hand und
Mittel. Ein fremdes Angebot oder eine fehlende Pflichtangabe löst
`engine_quote_contract_failed` aus. Die [Gegenproben](../../../packages/ai/src/corp/score/agenda-install-review.native.test.ts)
vergleichen auch die Preise für Schutz und Halten in HQ.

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
Die Rechnung berücksichtigt begrenzte Guthaben auf dem sichtbaren Brett.
Bei zufälligen Breaks ohne vollständigen Zahlungsweg und öffentlicher
Heap-Vorbereitung kann sie zu viele Angriffe zulassen. Daraus lässt sich
kein zusätzlicher Schutz ableiten. Die verdeckte Hand und spätere Züge
werden nicht simuliert. Übersteigt die gemeinsame Rez- und Scoreverpflichtung
das tatsächliche Fensterbudget, bleibt die Bewertung unbekannt.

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

### Belastbarkeit eines Wertungsforts

[Defense](../../../packages/ai/src/corp/defense/agenda-cover.ts) prüft
für Maestro an abgeschlossenen Zugfolgen eine zusätzliche Annahme. Der
Runner passiert das erste tatsächlich angetroffene ICE. Dessen Rez bleibt
kostenpflichtig. Die verbleibende Abwehr muss gegen sichtbare Brecher,
gebundene Guthaben und mögliche Geldklicks bestehen. Bei später Wertung
kommt ein Sparzug hinzu. Die Prüfung verändert weder die beobachtete
Zugriffsobergrenze noch die Entscheidungen im laufenden Run.

Im [Stellungsvergleich](../../../packages/ai/src/simulation/corp-linear-comparison.ts)
erhält ein frei erreichbares Projekt keinen Entwicklungsvorschuss.
Bei einer gewöhnlichen Wertung im nächsten Zug hängt der verbleibende
Zeitvorteil davon ab, welchen Anteil seines verfügbaren Geldes der Runner
tatsächlich einsetzen müsste. Wiederkehrende Mittel sind bereits verrechnet.
Der Anteil ist keine Zugriffswahrscheinlichkeit. Der ungesicherte Teil
des neuen Einbauklicks zählt einmal als Risiko. Bei einer zusätzlichen
offenen Agenda gilt das auch, wenn eine andere den Wertungstermin liefert.
Verbrauchte Brecher, verlorene Aktionen und Siegtermine behalten ihre
bisherige Rechnung. Bei zwei oder mehr offenen Runner-Zügen steht
weiterhin der Einbauklick auf dem Spiel. Eine bezahlbare Ausweichverteidigung kann diesen Verlust
mindern, auch wenn sie mit dem Schutz der Zentrale konkurriert. Die
gemeinsame Rechnung weist die Agenda dann weiterhin als erreichbar aus.

Bei zunächst geschlossenem Fort hängt höchstens ein Klick des Projektwerts
von der zusätzlichen Probe ab. Einen Teil sichert eine bezahlbare zweite
Abwehr, wenn der Termin nach den lokalen Rez-Kosten hält. Für den ganzen
Klick müssen auch die übrigen Reserven reichen und unabhängige Stopps
verschiedener ICE-Familien belegt sein. So bleibt das Risiko eines weiteren
passenden Brechers sichtbar. Ein unbekannter Zusatzschutz begründet keinen
Vorteil. Der tatsächliche Angriff und die verdeckte Hand werden nicht
vorhergesagt.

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

Die optionale [Mehrzugprüfung des Simulators](corp-decision-diagnostics.md#finanzierung-und-schutz-bis-zur-wertung)
vergleicht einen sofortigen Angriff mit einem Angriff nach einem Sparzug.
Beide verwenden dieselben sichtbaren ICE-Instanzen und dieselbe gebundene
Aktivierungsreserve. Die zweite Rechnung darf weder fremdes ICE hinzufügen
noch die Reserve erneut verbrauchen. Sie liefert keine neue Regel- oder
Handlungsfreigabe.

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

### Sichtbare Angriffswege vor und nach dem Agendaeinbau

Der [native Vergleich](../../../packages/ai/src/corp/defense/agenda-access-routes.native.test.ts)
spielt aus derselben Ausgangsstellung das Warten und jeden angebotenen
Agendaeinbau am neuen Fort bis zum Runner-Fenster. Er vergleicht die
Prognose mit der dort neu abgefragten Bewertung und führt die
kontrollierten Angriffe nach dem Warten tatsächlich aus. Die Decks
bilden festgelegte technische Stellungen. Die Runner-Befehle sind
vorgegeben. Die Proben messen keine Häufigkeit im freien Spiel.

- Bei `route274` greift das sichtbare Programm über das Archiv auf HQ zu.
  Der gewöhnliche Angriff auf HQ scheitert am dortigen ICE. Ohne Programm
  führt der gewöhnliche Angriff auf das leere Archiv zu keinen Punkten.
- Bei `route701` decken zwei Geldklicks die Erhöhung der Breakerstärke
  und das Brechen der Subroutine. Die Programmaktivierung verbraucht einen
  Klick und versetzt die Quelle in Wartung. Von drei möglichen Zugriffen
  reichen zwei zum Sieg. Der gewöhnliche Angriff erreicht mit und ohne das
  Zusatzprogramm eine Agenda. Die beiden Einbauten aus HQ haben verschiedene
  Quellen und Bindungen.

Beim Vergleich den geschützten Eintritt, den erreichten Kartenbestand,
die gebundene Aktivierung und den tatsächlich ausgeführten Befehl getrennt
prüfen. Ein korrekt projizierter Brettzustand belegt noch keine vollständige
Angriffsbewertung. Die [Wertung](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)
verwendet für Warten und Einbau die gemeinsame
[Risikorechnung der Verteidigung](../../../packages/ai/src/corp/defense/corp-agenda-window-risk.ts).

Die Verteidigung gruppiert Angriffe nach dem physischen Eintritt.
Sie quotiert ICE und Aktivierungskosten je Eintritt und Vorbereitung einmal.
Die [Zugriffsrechnung](../../../packages/ai/src/corp/defense/agenda-access-budget.ts)
verwendet das Ziel des jeweiligen Wegs. Ein Umweg übernimmt am Ziel die
gewöhnliche, von der Engine bestätigte Zugriffstiefe einschließlich
passiver Effekte. Eine direkte aktivierbare Fähigkeit kann einen höheren
Grundwert haben. Sie gehört ausschließlich zu ihrem eigenen Angriff. Die
aktuelle Auflösung eines bereits begonnenen Runs hat weiter Vorrang.

Auch die [gemeinsame Verteidigung](../../../packages/ai/src/corp/defense/defense-plan-module.ts)
vergleicht nur Eintritte, die einzeln beim selben Zugriffsziel
die Siegschwelle erreichen können. Bei zwei Agenden zu je zwei Punkten
in HQ und drei fehlenden Punkten genügt Panorama 2.0. Der Zugriff
über Schredder-Uplink erreicht in dieser Stellung nur eine Agenda.
Fehlt noch ein Punkt, können beide Wege für den Sieg reichen. Eine
Bedrohung durch mehrere Angriffe prüft die Fensterrechnung getrennt.

Eine [öffentliche Startsperre](../../../packages/ai/src/corp/defense/agenda-access-restrictions.native.test.ts)
blockiert den betroffenen Eintritt. Ein noch offener anderer Eintritt
zum selben Bestand bleibt prüfbar. Ein für den Rest des Zuges
gesperrter Eintritt erzeugt keine ICE-Rechnung. Kann ein vorheriger
Angriff eine bestehende Bindung lösen, bleibt die spätere Reichweite
bis zur erneuten Beobachtung offen.

Für mehrere Zugriffe auf denselben Bestand bestimmt die Verteidigung
den Höchstwert aus der gemeinsamen Zahl der Zugriffe und der vorhandenen
Punkteverteilung. Bei drei, zwei und zwei Punkten liefern zwei Zugriffe
höchstens fünf. Der bedingte Wert summiert die anteiligen Einzelwerte
bis zu dieser Grenze. Maximum und bedingter Wert können aus verschiedenen
Angriffen stammen. Pro Ziel gibt `servers` für einen einzelnen Angriff
die höchste Zugangschance und bei Gleichstand die größere bedingte
Ausbeute desselben Weges an. Diese Zeilen dürfen nicht addiert werden.

Die [Budgetproben](../../../packages/ai/src/corp/defense/agenda-access-budget.native.test.ts)
prüfen den letzten Klick, die tatsächlichen Kosten zweier Angriffe auf
dasselbe ICE und zwei Angriffswege auf denselben HQ-Bestand. Ein
öffentliches Programm in Wartung ist nicht sofort aktivierbar. Der
Verbrauch einer verfügbaren Kopie bindet alle ihre Zielvarianten.
Der lokale Platz im sichtbaren Rig genügt zur Zuordnung.

Die [Wartungsproben](../../../packages/ai/src/corp/defense/agenda-access-maintenance.native.test.ts)
unterscheiden zwei Fragen. Die einfache Zentralenauskunft betrachtet die
aktuell einsatzbereiten Quellen. Das Zugfenster berücksichtigt zusätzlich
die normale Reparatur eines reinen Run-Programms. Der erste Einsatz aus
der Wartung und jeder weitere Einsatz derselben Kopie kosten die im
Kartentext hinterlegten Klicks und Credits. Vorbereitende Einnahmen,
Wartung und Durchbruch teilen sich ein Budget. Die Schutzbewertung
erhält den nach der Reparatur verfügbaren Betrag. Gegen Fire Wall kann
damit ein sicherer Durchbruch entfallen und ein Würfelversuch mit
halber Erfolgschance verbleiben. Argus kann höchstens das vorhandene
Geld abziehen. Bei Iris kann eine vorher bezahlbare Gebühr nun den
Zugriff verhindern. Die Höhe der Wartungskosten folgt den unabhängigen
Kartenparametern, auch bei einer Reparatur ohne Klickkosten.

Für eine sichtbare
Ermäßigung, zweckgebundene Bezahlung oder weitere Wirkung der Wartung
braucht die Corp eine neue Auskunft der Engine. Soweit diese Kombination
für einen weiteren Zugriff infrage kommt, bleibt das Fenster offen.
Ein realer Folgezug liest die neu beobachtete Stellung.

Die [zusätzlichen Entscheidungsproben](../../../packages/ai/src/corp/defense/agenda-access-decision.native.test.ts)
ergänzen im eigenen Punktebereich der Corp so viele Exemplare, dass sie
noch acht Punkte erreichen kann. In den ursprünglichen Stellungen
verbleiben der Corp höchstens zwei oder vier Punkte. Dort schließt
`scorelineFeasibility` einen mehrzügigen Einbau bereits unabhängig vom
Risikovergleich aus. Mit erreichbarem Punktsieg gelangen beide Einbauten
bei installiertem Programm über `comparable_contested_window` zur Wahl.
Ohne das Programm ist das Warten günstiger. Eine kontrollierte Fortsetzung
nach dem gewählten Einbau zeigt in beiden Fällen einen möglichen
Runner-Sieg. Vergleichbares Risiko belegt keinen sicheren Schutz.

Für [verbrauchte Quellen](../../../packages/ai/src/corp/defense/agenda-access-consumption.native.test.ts)
bewahrt die Schutzbewertung die bereits berechneten erfolgreichen Wege
der gewählten ICE-Kombination bis zur Auswertung des Fensters auf.
Der beste einzelne Durchbruch reicht hier nicht aus. Ein anderer
Breaker kann für den zweiten Run die nötige Kopie schonen. Eine Quelle,
die am Ende eines Runs verschwindet, steht bis dahin für weitere
Subroutinen zur Verfügung. Beim nächsten Run ist diese Kopie verbraucht.
Das gilt auch für eine freiwillig geopferte Stärkeabsenkung. Die Zuordnung
bleibt lokal auf demselben sichtbaren Brett. Eine erneute Installation
und eine Vorbereitung mit ungesichertem Verbrauch bleiben offen.

Bei Überlastung vergleicht die Schutzbewertung den normalen Durchbruch
mit der Überlastung derselben Kopie. Eine Brechstange gegen zwei
Stopp-Subroutinen kostet in der Probe vier Credits im normalen Einsatz
und drei bei Überlastung. Für zwei Angriffe mit zwei Aktionen braucht
der Runner sieben Credits. Mit einer weiteren Aktion kann auch eine
bezahlte Reparatur zwischen die Angriffe passen. Bei vier
Stopp-Subroutinen sind zweimal sieben Credits und zwei für die
Reparatur günstiger als zehn für einen normalen ersten Einsatz und
sieben für die spätere Überlastung. Auch im letzten möglichen Run
können zwei Mauern nacheinander dieselbe Kopie verlangen. Daher gilt
die alternative Zahlung bereits in der Einzelrechnung.

Jede überlastete Kopie benötigt vor der nächsten Verwendung wieder
Wartung. Für eine reine, anfangs aktive Quelle mit gesichertem Preis
zählen die aufgedruckten Aktionen und Credits. Bei Rabatten, zusätzlichen
Wirkungen oder einer schon vor dem Fenster überlasteten Quelle kann
eine neue Auskunft über das reparierte Rig erforderlich sein. In diesen
Fällen bleibt der mehrfache Zugriff offen. Die Schätzung liefert
dem Gegner keine zukünftigen Aktionen oder privaten Kartenkennungen.

Die [Proben zu begrenzten Guthaben](../../../packages/ai/src/corp/defense/agenda-access-pools.native.test.ts)
beginnen mit drei eingeschränkt nutzbaren Credits. Bereits aktiviertes
ICE kostet den Runner pro Angriff zwei Credits. Für den zweiten
Durchbruch fehlt ein Credit, unabhängig davon, ob die Kosten auf
Aufpumpen und Brechen oder zwei Begegnungen entfallen. Ein zusätzlicher
freier Credit schließt die Lücke. Bei noch inaktivem ICE kann die
bestehende Schutzwahl auf die Aktivierung verzichten. Dann sind
beide Zugriffe ohne Verbrauch des Guthabens möglich.

Die Schutzbewertung bewahrt dafür die Reihenfolge der Zahlungen auf.
Jeder weitere Angriff verwendet die vorhandenen Zahlungsfunktionen mit
den Restbeträgen. Die Suche prüft bei solchen Kosten auch die umgekehrte
Reihenfolge. Für den Run gewährte allgemeine Credits werden beim nächsten
Start erneut angesetzt. Begrenzte Beträge für Breaker bleiben verbraucht.
Erfordert ein Weg eine neue Auskunft über eine Quelle beim Runstart
oder die Verbindung von Verbrauch und verändertem Rig nach Vorbereitung,
bleibt das Fenster offen. Die Bewertung eines einzelnen Runs bleibt
davon unabhängig.

Ein zunächst unbezahlbarer Angriff kann durch einen vorangehenden Run
bezahlbar werden. Mit Ablenkung, Dwarf und zwei aktivierten Mauern wächst
das verfügbare Guthaben von drei auf vier. Deshalb prüft die Rechnung
eine solche Quelle auch vor dem Ausschluss eines Angriffs. Für den
laufenden Runner-Zug zählen alle noch sichtbaren Shell-Counter. Eine
automatische Entfernung zu Zugbeginn ist dort bereits berücksichtigt.
Solange eine einmalige bezahlte Installation über mehrere Runs nicht
gebunden ist, bleibt der kombinierte Wert offen. Das gilt auch dann,
wenn eine andere Quelle den ersten Durchbruch ebenso günstig schafft.
Die Prüfung berücksichtigt deshalb alle sichtbaren Vorbereitungen.

Die [Proben zur Sanduhr](../../../packages/ai/src/corp/defense/agenda-access-actions.native.test.ts)
unterscheiden den Verlust einer noch vorhandenen Aktion vom Brechen
der zugehörigen Subroutine. Bei zwei Aktionen und sechs Credits ist
im Beispiel ein Durchbruch finanzierbar. Der siebte Credit bezahlt
auch das Verhindern des Aktionsverlusts. Eine dritte Aktion reicht
ebenfalls für den zweiten Angriff. Eine bereits verbrauchte letzte
Aktion geht kein zweites Mal verloren. Darum kann die umgekehrte
Reihenfolge zweier Ziele entscheidend sein.

Auch eine [Stärkeerhöhung](../../../packages/ai/src/corp/defense/agenda-access-consumption.native.test.ts)
kann spätere Aktionen kosten. Der Pfad übernimmt `futureClicksLost`
aus derselben Brecherbewertung wie die Zahlung. Für Steter Tropfen
gegen Fire Wall beanspruchen Start und zwei Erhöhungen drei Aktionen.
Erst die vierte erlaubt einen weiteren Angriff. Die Rechnung begrenzt
den Abzug auf das aktuelle Fenster. Besteht eine zusätzliche zweckgebundene
Run-Aktion, kann sie die Schuld begleichen. Ohne verlässlichen Restbestand
bleibt die Bewertung mit `cross_run_restricted_action_payment` offen.

Eine Runsperre kann weitere Angriffe auf alle Ziele ausschließen.
Der Pfad verwendet die sichtbare Dauer der aufgedruckten Wirkung.
Deckt sie das restliche Fenster ab, bleibt der aktuelle Zugriff
möglich. Für den nächsten Angriff muss der Runner die Sperre bereits
bei der Begegnung verhindern. Gegen die Geisterinquisition reicht dem
einfachen Decoder für den letzten Angriff das Brechen der zweiten
Subroutine. Zwei Angriffe brauchen zusammen elf Credits. Nach einer
zugelassenen Sperre kann der Runner immer noch Geld nehmen. Bei einer
kürzeren Sperre bleibt die Freigabe mit `cross_run_lock_release`
offen. Das Verfahren erkennt die Sperre im untersuchten Angriff.
Eine bereits vor dem Fenster bestehende globale Sperre ist ohne
entsprechende Auskunft der Engine weiter eine Modellgrenze.

Die Corp kann einen Angriff unter Umständen nur durch Überlastung
stoppen. Dann kann dieselbe Abwehr im nächsten Run fehlen. Für die
Prüfung reserviert die Rechnung mindestens eine Aktion für den
gescheiterten Angriff. Auf den betroffenen Wegen prüft sie großzügig,
ob freier Durchgang danach das Maximum oder die bedingte Exposition
anheben könnte. Dabei bleiben derselbe Kartenbestand, die Zugriffsziele
und die verfügbare Zeit gebunden. Bei einem möglichen Anstieg bleibt
die Bewertung mit `cross_run_defender_overload` offen. Der Prüfwert
wird keinem ausführbaren Angriff zugeschrieben. Welche Option die Corp
tatsächlich wählt, zeigen die Engine-Aktionen an Sanduhr und Iris.

Die Unsicherheiten des Fensters sind beim Vergleich mitzuführen.
Keinen weiteren Angriff allein aus einem solchen Zahlenwert als
ausführbar ableiten.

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
in der Regel sichereres Remote installieren, bevor die spätere Wertung vollständig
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
  Eine eng begrenzte Ausnahme gilt für den letzten Klick bei vergleichbarer
  Exposition (`comparable_contested_window`). Die native Quote muss den
  Wertungseinbau zurückstellen, jetzt null Advances erlauben und mehr
  Advances verlangen, als im nächsten Corp-Zug flexible Klicks verfügbar
  sind. Das leere bestehende Fort muss ICE haben. Im geprüften Folgefenster
  muss seine Zugriffswahrscheinlichkeit null sein und es darf insgesamt kein
  terminaler Zugriff möglich sein. Die übrigen Schutz- und Budgetprüfungen
  gelten weiter. Nur der Einbau ist damit belegt (`last_click_custody_only`).
  Die spätere Wertung bleibt offen.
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
Advancement-Ertrag. Gewöhnlich sinkt die aktuelle Exposition. Im Sonderfall
des letzten Klicks kann die Corp den Einbau vorziehen, ohne im nächsten
Runnerfenster mehr zu riskieren. Kosten, Restrisiko und Quellenbindung
bleiben im bestehenden Bewertungsweg.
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

Die gemeinsame Defense-Ausgabenzulassung berücksichtigt die aktuelle
Sicherungsreserve bereits vor Discovery und Materialisierung optionaler
Schutzrouten. Das gilt auch bei unbekannter späterer Wertungsfinanzierung und
für Ausgaben an anderen Forts. Die Restzugsuche prüft dieselbe Reserve erneut.
Eine dort verbotene Ausgabe darf nicht zuvor als produktiver Kopf den legalen
Zugabschluss sperren. Zusätzliche freie Credits erhalten die optionale Route;
höherpriorisierte aktuelle Schutzpflichten behalten ihre bestehende Zulassung.

### Implementierung und Nachweise

| Owner/Anschluss | Quelle |
| --- | --- |
| Scorezulassung und Haltephase | `corp/score/agenda-safekeeping.ts`, `score-discovery.ts`, `score-agenda-window-comparison.ts` |
| Aktueller Schutz und Preise | `corp/defense/agenda-install-risk-projection.ts`, `corp/score/score-protection-needs.ts` |
| Aktuelle Liquiditätsreserve | `corp/defense/agenda-safekeeping-reserve.ts`, gemeinsame Defense-Ausgabenzulassung in `defense-discovery-support.ts`, bestehende Restzugsuche im Corp-TurnPlanner |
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
- Ein optionaler Tag-Maut-Rez an einer Zentrale bleibt trotz legaler Bezahlbarkeit
  zurückgestellt, wenn er die Remote-Sicherungsreserve aufbrauchen würde. Bei
  null Klicks erfolgt der native Zugabschluss; zusätzliche freie Credits erlauben
  denselben Defense-Rez mit erhaltener Reserve. Beide Folgen sind replaygeprüft.
- Eine weitere HQ-Agenda behält ihre Restexposition. Der Wegfall terminaler
  HQ-Exposition erzeugt einen echten P2-Beleg. Ein nachträglich installierter
  Decoder invalidiert den früheren sicheren Schutzbefund.

Diese Prüfungen sind native Funktions- und Regressionsnachweise. Eine veränderte
Selbstspiel-Siegquote oder eine Vorhersage des gegnerischen Angriffsziels wird
daraus nicht abgeleitet.

### Defense-Installationsbewertung

Defense vergleicht das vollständige Fort mit den aktuellen Post-Rez-Quotes
und schützt gemeinsam finanzierbare Rez-Pfade. Die nativen Regressionen
prüfen den Installationsvergleich und den günstigsten belegten HQ-Stopp nach
einem Advance. Die Allokationsproben sichern die zugelassenen Routen für
HQ, R&D und Archives bis zur Materialisierung ab.
[Defense-Planvertrag](corp-plan-contracts.md#gebundener-installations--und-rezvergleich)
· [Native Schutzregressionen](../../../packages/ai/src/corp/defense/defense-protection-review.native.test.ts)
· [Allokationsproben](../../../packages/ai/src/corp/defense/defense-allocation-precedence.test.ts)

## Laufzeit und Optimierungsansätze

Messstand: 2026-12-07, Node.js 24.22.3 unter Windows.
Die folgenden Werte stammen aus gespeicherten menschlichen Partien und
isolierten Speicherkopien. Die primäre SQLite-Datei wurde ausschließlich lesend geöffnet.
Die älteren Positionen enthalten noch keine aktuelle Formatbindung;
ausschließlich ihre flüchtigen Messkopien wurden ausdrücklich an Unlimited
und die aktuelle Regelrevision gebunden. Dies ist eine Neuquotierung mit
aktuellem Code, kein historischer Replay- oder Spielstärkevergleich.

### Eingabekomposition und Trace

Im Ausgangsstand besaß `MultiplayerService.runAiStep` bereits den vollständigen
gebundenen `decisionInput`. `aiDecisionTraceFor` rief trotzdem über
`beliefCaptureFor` erneut `buildAiDecisionInput` auf. Dadurch entstanden
sämtliche Agenda-Risikoquotes ein zweites Mal. Sowohl `summary` als auch
`detailed` nahmen diesen Pfad.

Zwei isolierte Aufrufe des vollständigen Serviceschritts an SV 348 mit
In-Memory-Storage dauerten im vorhandenen Modus `detailed` jeweils rund
3,60 Sekunden. Mit `off` waren es 1,73 beziehungsweise 1,84 Sekunden.
Die Kosten außerhalb des ersten Eingabeaufbaus, der Entscheidung und der
Engine-Ausführung betrugen dabei 1,73–1,78 Sekunden gegenüber 40–43 ms.
Die Modusänderung erfolgte ausschließlich in den Messkopien.
SQLite-Schreibkosten und Netzwerk sind damit nicht gemessen.

Die aktuelle Erfolgs-Capture verwendet über `beliefCaptureFromInput` genau
die Eingabe der ausgeführten Entscheidung. Match, Seite und StateVersion
werden vor der Belief-Ableitung geprüft. Sie erzeugt keine zweite native
Aktions- und Risikoquotierung. Der bestehende eigenständige Diagnosepfad für
fehlgeschlagene Versuche bleibt separat. Die Regression
`apps/server/src/ai-trace-input-reuse.native.test.ts` prüft für `summary`
und `detailed` sechs echte Schritte, genau einen Eingabeaufbau je Schritt,
Belief-Signatur, Checkpointbindung und die tatsächliche historische Aktion.
Gegenfälle mit falschem Match, Actor oder StateVersion scheitern vor der
Persistenz; gespeicherter Spielzustand und Traces bleiben unverändert.

### Multiplikatoren innerhalb einer Eingabekomposition

Die folgenden separaten Instrumentierungen des **Ausgangsstands**
`a343eb0f3` betreffen einen Eingabeaufbau an SV 348 mit 17 aktuellen Angeboten,
vier Forts und drei HQ-Agenden:

- Die native Risikoquote führt 68 `applyAction`-Aufrufe aus, einschließlich
  Zugenden und Agenda-Fortsetzungen. `getPlayerView` wird 127-mal und
  `getLegalActions` 132-mal aufgerufen. Die Quote-Payloads enthalten insgesamt
  63 projizierte Views und 18 Agenda-Fortsetzungen.
- `readEngineFactInFrame` prüft die exakte Zustandsidentität durch wiederholte
  vollständige Serialisierung. 387 Zustandsserialisierungen erzeugten zusammen
  rund 227 Millionen JSON-Zeichen und kosteten rund 717 ms. Der Ausgangszustand
  umfasst mit Historie 581.239 Zeichen, ohne Historie 31.509 Zeichen.
  Die Historie bleibt fachlich notwendig; ihre Entfernung ist keine zulässige
  Optimierung. Die Instrumentierung ließ die erzeugte Eingabe unverändert.
- `installedIceCounterStrength` lief 4.168-mal und
  `applyDeclaredIceCounterMinimum` 3.998-mal. Beide durchsuchen jeweils
  `CARD_IMPLEMENTATIONS`, obwohl die deklarativen Countersemantiken innerhalb
  des Prozesses unverändert sind. Aktuelle Markerstände und Stärkebeiträge
  bleiben davon getrennte zustandsabhängige Fakten.
- `buildAiDecisionInputDto` sanitisiert die Aktionsmenge sowohl in der
  PlayerView als auch als Top-Level-Feld. Eingebettete Projektionen werden
  dabei erneut geparst und serialisiert. Die Instrumentierung erfasste
  127 Sanitizeraufrufe für PlayerViews.
- `canonicalLegalActionSemantics` sortiert mittels `compareCanonical`.
  Jeder Vergleich serialisiert beide Kandidaten erneut, einschließlich
  umfangreicher Quote-Payloads. Im CPU-Profil der Entscheidung an SV 348
  entfielen rund 78 ms auf diesen Vergleichspfad.

Zusätzlich zur Trace-Wiederverwendung sind folgende Optimierungen umgesetzt:

1. `engine-fact-snapshot.ts` erfasst den vollständigen Zustand einmal pro
   Faktenrevision und vergleicht danach strukturell. Geordnete Schlüssel,
   Arrays, versteckte Zonen und vollständige Historie gehören dazu. Die
   Invalidierung bei Mutation ohne neue StateVersion, Hostwechseln, anderer
   Seite oder anderen Projektionsoptionen sowie die Kopienisolation bleiben
   erhalten. Auch eine Mutation innerhalb eines Fact-Producers scheitert
   weiterhin sichtbar.
2. `installed-ice-counter-semantics.ts` indiziert Counterbeträge und
   Stärkeböden einmal aus der festen kanonischen Registry. Widersprüchliche
   Beträge scheitern mit `ICE_COUNTER_STRENGTH_CONFLICT`. Pro ICE werden
   ausschließlich aktuelle Counterstände gelesen; die eigentliche Stärke
   bleibt eine aktuelle Engine-Ableitung.
3. `buildAiDecisionInputDto` sanitisiert dieselbe native Aktionsmenge einmal
   und erzeugt für die zweite Oberfläche eine unabhängige Kopie. Damit
   entfallen wiederholtes Parsen, Validieren und Serialisieren derselben
   eingebetteten Risikoquotes. Tatsächlich verschiedene Eingabemengen
   bleiben getrennt geprüft. Das Ausgabeformat und die vollständigen Fakten
   sind unverändert.
4. `canonicalLegalActionSemantics` berechnet den kanonischen Sortierschlüssel
   einmal je Action. Die Sortierung verwendet weiterhin denselben
   `localeCompare`-Vergleich; kanonische Werte und Fingerprints bleiben gleich.

`buildPlayerViewProjection` leitet unter anderem Advance-, Encounter- und
Rez-Fakten aus LegalActions ab. Diese Angebote sind daher auch dann nötig,
wenn eine übergeordnete Risikoquote anschließend die Actionliste verwirft.
Eine weitere Verkleinerung der Projektionen benötigt einen eigenen
vollständigen Faktenvertrag. Die vorliegende Optimierung lässt sämtliche
nativen Angebote, Quoteinhalte und ihre Revalidierung bestehen.

### Kontrollierter Vergleich der Umsetzung

Für die Umsetzung wurde unmittelbar vor dem Patch ein neuer Ausgangsstand
gegen `b419fd47b` vermessen. Der vermessene Kandidat ist `3b11fe4a4`, vor
dem anschließenden Main-Abgleich. Ausgang und Kandidat verwenden dieselben vier
Positionen, dieselbe ausdrücklich gesetzte Formatbindung, vorbereitete
Chronik, frische Match-Runtimes und je einen Aufwärmlauf sowie drei
Messwiederholungen. Die Werte sind Mediane ohne Profiler. Der vollständige
Serviceschritt verwendet In-Memory-Storage, `detailed`-Trace und die
Entscheidung im selben Prozess; Workerübergabe, SQLite und UI-Pacing sind
ausgeschlossen.

| Position | Input vorher → nachher | Entscheidung vorher → nachher | Serviceschritt vorher → nachher |
| --- | ---: | ---: | ---: |
| `match_f7501615770b2533`, SV 348 | 1.850 → 655 ms | 184 → 118 ms | 3.465 → 766 ms |
| `match_f7501615770b2533`, SV 100 | 368 → 188 ms | 44 → 39 ms | 857 → 216 ms |
| `match_4ecd0c4751ab6ff6`, SV 178 | 495 → 249 ms | 98 → 62 ms | 1.107 → 331 ms |
| `match_1bb4e52e316eb3b4`, SV 281 | 19 → 14 ms | 47 → 46 ms | 106 → 71 ms |

Für jede Position und Wiederholung wurden die vollständigen JSON-Ausgaben
mit SHA-256 verglichen: KI-Eingabe, vollständige Entscheidung einschließlich
Debugdaten, EngineResult, vollständiger Trace, öffentliche Ereignisse,
Folgezustand und residentes Planportfolio. Alle Vergleiche sind identisch;
auch die Quellzustände bleiben unverändert. Die Corp-Serviceschritte sind in
diesen Stichproben um rund 70–78 Prozent verkürzt. Dies ist keine Zusage für
alle Positionen und kein Nachweis veränderter Spielstärke.

### Regressionen und bekannte Grenzen der Gates

Am vermessenen Kandidaten bestehen 247 unterschiedliche fokussierte Prüfungen: vollständiger
Engine-Faktenvergleich und Countersemantiken, DTO-Filterung und unabhängige
Kopien, kanonische Actions und Fingerprints, native Karten-/Risikopfade sowie
Trace-, Snapshot- und Quote-Bindungen des Servers. Engine- und Server-Typecheck,
`check:ai`, Engine-Quellstruktur und Test-Discovery bestehen ebenfalls.

Der vollständige Lauf `test:ai:shards` dieses Kandidaten umfasst 10.987 Tests in 1.291 Dateien:
9.803 bestehen, 1.184 scheitern in 351 Dateien. Sämtliche Fehlfälle wurden
anschließend sowohl mit dem Kandidaten als auch mit den unveränderten
Produktionsquellen von `b419fd47b` ausgeführt. Beide Kontrollläufe ergeben
dieselben 1.184 Fehler und dieselbe zusätzlich erfasste bestandene Prüfung.
Auch die vollständigen Fehlerdiagnosen stimmen überein; normalisiert wurden
ausschließlich Quellzeilen und Spalten in Stackframes. Damit wurde keine
zusätzliche Fehlregression beobachtet. Daraus folgt keine neue grüne
Gesamtbaseline nach zwischenzeitlichen Main-Korrekturen.

Der Main-Abgleich erhält die dort weiterentwickelte `startReactionQuote` bei
einmaliger DTO-Aufbereitung. Auf dem kombinierten Stand bestehen 216 gezielte
Prüfungen zu DTO, kanonischen Actions, Kampagnenbindung, Engine-Faktenframe,
Countersemantiken, nativen Server-Traces und der neuen Trace-Reaktion.
AI-, Engine- und Server-Typechecks sowie `check:ai`, Engine-Quellstruktur und
Test-Discovery bestehen. Die zuvor drei Typfehler in
`corp/score/score-campaign-identity.replay.test.ts` sind durch die bereits
vorhandenen Main-Testkorrekturen behoben.

Das Paketgrenzengate meldet weiterhin den unveränderten direkten Engine-Import
in `apps/web/features/cards/card-view-model.ts:4`. Quelle und Grenzvertrag
wurden mit `b419fd47b` abgeglichen; diese bekannte Abweichung gehört nicht
zum Laufzeitpatch.

### Serverantworten und wahrgenommene Zugdauer

Diese Messung beschreibt den Stand vom 7. Dezember 2026. Inzwischen entsteht
die Eingabe ebenfalls im Worker, siehe
[Controllervertrag](controller-contract.md#server-orchestrierung).
Der Server besaß zwei Entscheidungsworker. `runAiStep` baute den Input
jedoch vor der Workerübergabe synchron im Hauptthread auf; auch die
Trace-Capture läuft dort. Zusätzliche Entscheidungsworker beschleunigen
diese beiden Abschnitte nicht. Drei Aufrufe eines bereits gestarteten Workers
an SV 348 dauerten 336, 220 und 226 ms einschließlich Übergabe und Rückgabe.
Der separat gemessene erste Workerstart dauerte 12,9 Sekunden. Dies sind
einmalige Initialisierungskosten eines Workers, keine Kosten jedes KI-Schritts.

Eine native Fortsetzung des Ausgangsstands von SV 348 bis zum nächsten
Runner-Hauptfenster umfasste vier Corp-Schritte und benötigte rund 4,07 Sekunden allein für
Eingaben, Entscheidungen und Ausführung, ohne Trace oder UI-Wartezeit.
`aiPacingDelayMs` wartet im normalen Modus zusätzlich mindestens 650 ms
je Schritt, bei sichtbarer Meldung gegebenenfalls länger; ohne Meldung sind
es im schnellen Modus 120 ms. Diese Produktwartezeit ist getrennt von der
Rechenzeit zu behandeln. Die Debugvorbereitung verwendet eine gecachte
Entscheidung für die spätere Ausführung. Die erfolgreiche Trace-Erfassung
verwendet jetzt deren gebundene Eingabe ohne erneute Eingabekomposition.

Für spätere Optimierungen sind Load, Input, Workerwartezeit/Entscheidung,
Apply, Trace, Save und UI-Pacing getrennt zu messen. Zuerst werden dieselben
gebundenen Positionen ohne Profiler wiederholt; Call-Counts und CPU-Profile
werden separat erhoben. Zeitmessungen beeinflussen keine Entscheidung.
Die bisherigen Stichproben belegen den Corp-Engpass; sie begründen keine
allgemeine Laufzeitzusage für sämtliche Runner- oder Choice-Positionen.

### Weitere Messung mit Entscheidungsworker und SQLite

Für die Messung vom 7. Dezember 2026 dient `bec267774` als Vergleichsstand.
Im CPU-Profil der Corp-Stellung an SV 348 entfielen über vier Eingabeaufbauten
und Entscheidungen rund 600 ms allein auf den rekursiven Faktenvergleich.
Jede hypothetische Fortsetzung trägt dieselben früheren Ereignisse. Im
Corp-Hauptaktionsfenster stellt die Engine dafür einmal pro Entscheidung
eine abgetrennte, tief eingefrorene Kopie bereit. Bei diesen Ereignissen
beweist die Referenz die Gleichheit. Die Reihenfolge, hinzugekommene
Ereignisse und der übrige Zustand werden weiterhin strukturell geprüft.
Der Live-Verlauf bleibt im Besitz des Aufrufers. Im entsprechenden Profil
nach der Änderung entfielen auf den rekursiven Faktenvergleich noch 74 ms.

Die Risikoquote gibt bei einer Fortsetzung die aus der unmittelbaren
Vorgängersicht bekannten Karten intern weiter. Die Informationsgrenze wird
an jedem Übergang neu geprüft. Fort-Expose- und Icebreaker-Counterregeln
werden aus dem festen Katalog einmal aufgelöst. Die tatsächlichen Counter
liest die Engine aus der jeweiligen Stellung. Der Runner erkennt die bisherigen
Schadensbegriffe in Ereignissen und Kartentexten ohne temporäre Wortlisten.
Die Planung verwendet für ihre Sortierung die bereits kanonisierten Angebote.

Die folgenden Mediane verwenden dieselben Stellungen und eine feste
Serverzeit. Der erste Durchlauf je Stellung diente zum Aufwärmen. Der
isolierte KI-Schritt verwendet detaillierte Traces. Der zweite Messpfad
verwendet `advance_ai` mit einem warmen Entscheidungsworker, deaktiviertem
Trace, Spieleruhr, eigener SQLite-Datei und beiden serialisierten
WebSocket-Nachrichten. Die Messung endet an der Socket-Ausgabe. Transport,
Browserdarstellung und Präsentationspause folgen darauf.

| Stellung | KI-Eingabe vorher → nachher | KI-Schritt mit detailliertem Trace vorher → nachher |
|---|---:|---:|
| Corp, SV 348 | 534 → 301 ms | 651 → 402 ms |
| Corp, SV 100 | 163 → 112 ms | 203 → 150 ms |
| Corp, SV 178 | 236 → 186 ms | 314 → 255 ms |
| Runner, SV 281 | 18 → 18 ms | 69 → 67 ms |

Die Tabelle verwendet fünf gemessene Wiederholungen je Stand. SHA-256-Vergleiche
über die vollständige Eingabe, die Entscheidung einschließlich Debugdaten,
das native Aktionsergebnis, den detaillierten Trace, die Ereignisse, den
Zustand mit Historie und das Planportfolio ergaben für jede Stellung Gleichheit.
An SV 348 enthält die KI-Eingabe weiterhin 5,42 MB JSON. Ihr Aufbau
beansprucht mit 301 ms den größten Teil der 402 ms Rechenzeit.
Im separaten CPU-Profil der vier Wiederholungen belegte `structuredClone`
228 ms. Davon entfielen 85 ms auf Corp-Sichten im Faktenframe der
Risikoprojektion und 74 ms auf Kopien für native Aktionsübergänge.
Die Kopien der projizierten Sichten sind damit ein konkreter Ansatzpunkt
für weitere Arbeit. Eine weitere Wiederverwendung muss die Isolation zwischen
den alternativen Fortsetzungen und zwischen beiden Spielerseiten bewahren.

| Normaler KI-Serverschritt mit SQLite | Vorher | Nachher | Änderung |
|---|---:|---:|---:|
| Corp, SV 348 | 751,8 ms | 507,4 ms | −32,5 % |
| Runner, SV 281 | 89,1 ms | 83,2 ms | −6,7 % |

Auch hier wurden fünf Wiederholungen je Stand gemessen. Der Workeraufruf
einschließlich Übergabe und Rückgabe beanspruchte beim Corp-Schritt
111 bzw. 119 ms, beim Runner-Schritt 47 bzw. 45 ms. Die Nachrichten beider
Seiten und der vollständig wieder geladene SQLite-Matchdatensatz waren
je Stellung identisch. Die Kosten einer menschlichen Aktion führt der
[Aktionspersistenzvertrag](../maintenance/action-persistence-contract.md#laufzeit-einer-menschlichen-aktion).

### Wiederverwendung nach der Basisaktion „1 Credit nehmen“

Untersucht am 7. Dezember 2026 auf `7d958ddd0`, Node.js 24.22.3 unter
Windows. Die lokale SQLite-Datenbank lieferte lesend die beiden zuletzt
gespeicherten Mensch-gegen-KI-Partien je KI-Seite. Von 519 protokollierten
KI-Aktionen waren 88 einfache Credit-Aktionen. In 61 Fällen hatte dieselbe
Seite danach noch eine Aktion im Hauptaktionsfenster. Je Partie wurden der
erste, mittlere und letzte dieser Fälle ausgewählt.

| KI-Seite | Zustandsversionen vor dem Credit, erste Partie | Zweite Partie |
|---|---|---|
| Corp | 37, 144, 316 | 64, 100, 120 |
| Runner | 106, 229, 281 | 61, 62, 81 |

Die Engine führte die angebotene Basisaktion auf Speicherkopien mit dem
zugewiesenen eigenen Deck aus. Wie in der vorangehenden Messung erhielten
die Kopien die aktuelle Unlimited-Formatbindung. Alle zwölf nativen
Folgezustände stimmten in den separat gespeicherten Zustandsfeldern mit der
jeweiligen Datenbankaufnahme überein. Credits, verbleibende Klicks,
Zustandsversion und Journal änderten sich. Beim Runner stieg zusätzlich
die laufende Aktionsnummer. Die sichtbare eigene Hand und die Anordnung
aller ICE- und Root-Karten blieben in zwölf von zwölf Fällen identisch.
Die vollständigen Fortansichten enthielten jeweils neue Berechnungen oder
Zustandsbindungen. Bei Corp an SV 64 stieg das Guthaben von null auf einen
Credit und die Zahl legaler Angebote von 19 auf 32.

#### Kartensichten und festes Deckprofil

Der Vergleich verwendete die normale KI-Eingabekomposition samt
seitengebundener Chronik. Ein Versuchsaufbau behielt einzelne native
Kartensichten der vorherigen Stellung. Er prüfte den übrigen Spielzustand und
die Journalfortsetzung, erfasste Zugriffe auf veränderliche Felder und gab
unabhängige Kopien zurück. Erlaubte Aktionen und ihre Folgen wurden weiter
von der Engine ermittelt. Ein zweiter Versuch übernahm die strategische
Einordnung des eigenen Decks nach Prüfung von Spielerseite, vollständigen
Deckdaten und Bindung. Der Vergleich umfasste auch beide Verfahren gemeinsam.
[KI-Eingabe](../../../packages/ai/src/runtime/ai-decision-input.ts) ·
[Brettansicht](../../../packages/engine/src/game/view/player-view-projection.ts) ·
[Deckprofil](../../../packages/ai/src/deck-doctrine-runtime-context.ts)

| Messgröße je Credit-Folgestellung | Corp | Runner |
|---|---:|---:|
| Heutiger vollständiger Eingabeaufbau | 159,8 ms | 7,3 ms |
| Wiederverwendete Aufrufe für Kartensichten | 187 von 187 | 165 von 219 |
| Aktuelle Brettansicht aus bereits vorliegenden legalen Angeboten aufbauen | 0,31 ms | 0,27 ms |
| Dieselbe Brettansicht mit Gültigkeitsprüfung und Wiederverwendung aufbauen | 0,45 ms | 0,50 ms |
| Festes Deckprofil neu ermitteln | 0,76 ms | 0,97 ms |
| Festes Deckprofil prüfen und aus der gespeicherten Fassung kopieren | 0,33 ms | 0,38 ms |

Für den ganzen Eingabeaufbau gab es zwei Aufwärmrunden und zwölf gepaarte
Wiederholungen je Stellung und Variante mit wechselnder Reihenfolge. Die
isolierte Brettansicht wurde nach sechs Aufwärmrunden in 64 Paaren verglichen.
Die Tabelle verwendet zuerst den Median je Stellung und danach den Median
der sechs Stellungen je Seite. Speichern und Prüfen wurden der jeweiligen
Eingabe zugerechnet. Die Zahlen betreffen den Aufbau im Prozess. Die Wahl der
nächsten Aktion, SQLite-Schreibzeit und Browserdarstellung lagen außerhalb der
Zeitmessung.

Im direkten Vergleich des kompletten Folgeaufbaus sparte die Übernahme der
Kartensichten bei Corp im gepaarten Median 1,2 ms. Vier der sechs Stellungen
waren schneller. Beim Runner kostete sie zusätzlich 0,2 ms, dort waren alle
sechs Stellungen langsamer. Schon der isolierte Vergleich zeigt, wie wenig
Zeit die erneute Berechnung der unveränderten Kartensichten beansprucht.
Beim festen Deckprofil sank die Zeit für den betreffenden Arbeitsschritt in
allen zwölf Stellungen.

#### Vorausberechnete Folgeansichten nach einem Credit

Bei Corp entfielen je Stellung 74 bis 89 Prozent des heutigen Eingabeaufbaus
auf die Risikoberechnung für die angebotenen Aktionen. In einem zweiten
Versuch behielt die Engine die Spielansichten aus der vorausberechneten
Credit-Fortsetzung über genau eine Entscheidung. Ein Treffer erforderte
dieselbe Spielerseite, dieselben Projektionsoptionen, dieselben legalen
Angebote und den vollständig gleichen Spielzustand einschließlich Journal.
Zustandsversion und Ereignishash dienten zur Suche möglicher Treffer. Der
Strukturvergleich bestätigte die Gleichheit vor der Ausgabe einer getrennten
Kopie. Der Anschluss an die bisherige Chronik wurde einmal je Entscheidung
geprüft, der gemeinsame Journalanfang für jede betrachtete Fortsetzung.

| Partie und Version vor dem Credit | Wiederverwendete Ansichten im Folgeaufbau | Zusätzliche Zeit für Vor- und Folgeaufbau zusammen |
|---|---:|---:|
| Corp 1, SV 37 | 4 von 34 | 12,9 ms |
| Corp 1, SV 144 | 14 von 36 | 3,5 ms |
| Corp 1, SV 316 | 17 von 30 | 3,5 ms |
| Corp 2, SV 64 | 5 von 49 | −0,1 ms |
| Corp 2, SV 100 | 5 von 62 | 10,1 ms |
| Corp 2, SV 120 | 5 von 53 | 11,4 ms |

Die Zeiten sind die Mediane der zwölf gepaarten Differenzen je Stellung nach
zwei Aufwärmrunden und mit wechselnder Reihenfolge. 50 von 264 benötigten
Ansichten waren exakt wiederverwendbar. Bei SV 316 sparte der Folgeaufbau
allein 4,6 ms. Mit den Kosten der Vorbereitung dauerte das Paar länger.
Über die sechs Stellungen betrug der zusätzliche Aufwand im Median 6,8 ms.
Bei den sechs Runner-Stellungen erzeugte der vorausgehende Eingabeaufbau
jeweils eine Ansicht. Zwischen den Entscheidungen gab es dabei keine exakt
gleiche vollständige Ansicht.

Alle Verfahren lieferten gegenüber dem aktuellen Code identische vollständige
KI-Eingaben, nächste Entscheidungen einschließlich Auswahl und StateHashes
nach ihrer Ausführung. Die Entscheidungsvergleiche begannen jeweils mit
demselben leeren KI-Planungsspeicher. Bei Kontrollaktionen mit Kartenziehen
verwarfen beide Versuchsaufbauten die an den Credit gebundene Wiederverwendung.
Ein abschließender Gegenlauf mit dem unveränderten Quellstand und voller
Deckbindung bestätigte alle zwölf Eingaben, Entscheidungen und Folgehashes.

Für den gemessenen Normalfall lohnt sich ein allgemeiner Umbau der
KI-Eingabe zur Fortschreibung von einem Zug zum nächsten derzeit kaum.
Das feste Deckprofil ist ein kleiner, klar abgrenzbarer Kandidat.
Für die wahrnehmbare Dauer von Corp-Entscheidungen haben die vielen
Risikoprojektionen innerhalb eines Eingabeaufbaus Vorrang. Besonders die
im CPU-Profil ausgewiesenen Kopien der Spielersichten bieten einen Ansatz.

### Risikoprüfung und anschließende Zugwahl nach einem Credit

Am 7. Dezember 2026 wurden dieselben zwölf Credit-Folgestellungen gegen
den Quellstand `7d958ddd0` verglichen. Jede Variante lief in einem eigenen
Node.js-Prozess (24.22.3 unter Windows). Je Stellung gab es zwei
Aufwärmpaare und zwölf Messpaare mit wechselnder Ausführungsreihenfolge.
Die Stellung, das eigene Deck, das KI-Profil und die Chronik vor dem Credit
waren je Paar gleich. Jede Zeitmessung begann mit leerem KI-Planungsspeicher.
Gemessen wurde vom Eintritt in `buildAiDecisionInput` bis zur Rückkehr aus
`chooseAiAction` mit den nativen Abfragen für Bestrafung und Trace-Gebote.
Die Datenbank, die Übertragung zum Worker und die Browserdarstellung lagen
außerhalb dieses Zeitfensters.

| Konzern, sechs Stellungen | Bisher | Optimiert | Ersparnis im Messpaar |
|---|---:|---:|---:|
| Vollständige KI-Eingabe aufbauen | 140,2 ms | 121,9 ms | 18,9 ms (13 %) |
| Darin enthaltene Risikoprojektionen ermitteln und an die Angebote binden | 105,0 ms | 84,6 ms | 16,6 ms (17 %) |
| Nächste Aktion aus der fertigen Eingabe wählen | 45,0 ms | 37,2 ms | 5,6 ms (15 %) |
| Eingabeaufbau und Wahl zusammen | 201,5 ms | 172,9 ms | 24,3 ms (13 %) |

Die beiden Zeitspalten zeigen jeweils den Median je Stellung und danach den
Median über die sechs Stellungen. Die letzte Spalte verwendet dieselbe
Gewichtung für die innerhalb eines Messpaars bestimmten Differenzen und
Prozentsätze. Die Gesamtdauer wurde je Durchlauf direkt gemessen. Die
Risikozeile stammt aus einem separaten Paarlauf, unmittelbar nach Ermittlung
der aktuellen Corp-Sicht. Der Gesamtgewinn reichte je Corp-Stellung von
17,6 bis 39,6 ms. Alle 72 Corp-Messpaare waren im Gesamtpfad schneller.
Bei den sechs Runner-Stellungen betrug die gepaarte Ersparnis für Eingabe
und Wahl zusammen 0,4 ms (1,5 %).

Auch im regulären KI-gegen-KI-Selbstspiel baut der Simulator für beide
Seiten dieselbe Eingabe auf und ruft dieselbe Zugwahl auf. Der Zeitgewinn
pro Partie hängt von der Zahl und Art ihrer Entscheidungen ab. Gemessen
wurde hier die lokale Rechenzeit einzelner Stellungen nach einem Credit.
[Selbstspielschleife](../../../packages/ai/src/simulation/ai-game-simulator.ts) ·
[Zugwahl im Simulator](../../../packages/ai/src/simulation/simulation-decision-context.ts)

Das CPU-Profil zeigte wiederholte Vollkopien der Corp-Sicht und der Liste
legaler Aktionen sowie wiederholtes Serialisieren derselben Angebote für die
Planung. Liegt die aktuelle Liste im Faktenframe vor, kopiert die Engine
bei der Prüfung einer gewählten Aktion nur das betreffende native Angebot.
Die isolierte Nachheransicht eines simulierten
Zweigs lässt sich unmittelbar für die Sichtbarkeitsprüfung und seine
Fortsetzungen verwenden. Bei der Zugwahl teilen sich Zustands- und
Aktionsfingerprint die einmal kanonisch aufbereitete Angebotsliste.
Die KI bewertet weiterhin alle bisherigen Varianten.
[Risikoprojektion](../../../packages/engine/src/game/view/corp-action-risk-projection.ts) ·
[Zugvorschau](../../../packages/engine/src/game/view/corp-turn-forecast.ts) ·
[Zugabschluss](../../../packages/engine/src/game/view/corp-turn-completion-quote.ts) ·
[Planungskennungen](../../../packages/ai/src/plans/turn-planning-contracts.ts)

In allen zwölf Ausgangsstellungen stimmten die vollständige KI-Eingabe,
die Entscheidung samt Diagnose, das ausgeführte Ereignis und der
StateHash danach mit dem Referenzstand überein. Auch der Hash des
Ausgangszustands und die Prüfung auf verdeckte Informationen wurden
einbezogen. In einem zweiten Kontrolllauf erhielt die Zugwahl wie bei der
Worker-Übergabe jeweils eine strukturierte Kopie ihrer Eingabe. Die
gewählte Aktion wurde nativ ausgeführt und die KI traf mit fortgeführter
Chronik und vorhandenem Planungsspeicher die nächste Entscheidung.
Auch diese zwölf zusätzlichen Eingaben, Entscheidungen, Ereignisse und
Folgezustände stimmten mit der Referenz überein.

Beim ersten Lauf bestanden 514 von 515 thematischen Engine- und KI-Tests.
Im verbleibenden Test kannte die KI die Karte Blood Cat. Der nachgebaute
Aktivierungsaufruf ließ jedoch offen, welche Fähigkeit sie einsetzen sollte.
Das native Engine-Angebot bindet Karteninstanz und kanonische Trace-Fähigkeit.
Der korrigierte Test verwendet dieselbe Bindung und prüft die Ablehnung des
zusätzlichen Tags bei bloßem Zugriffsschaden. In einer Kontrollstellung mit
echten Engine-Angeboten nahm der Konzern bei gesperrtem Hinterhaltplan einen
Credit. Mit Scorched Earth anstelle von Virus Test Site führte er gegen den
bereits markierten Runner die siegbringende Schadensaktion aus.
Nach der Testkorrektur bestanden alle 515 zuvor ausgewählten Prüfungen.
Die Typprüfungen für Engine und KI sowie die Prüfungen für Quellstruktur,
KI-Hinweise und Paketgrenzen bestanden beim Laufzeitvergleich.
[Planungstest](../../../packages/ai/src/runtime/plan-first-live-runtime.test.ts)

### Corp-Handmanagement in kontrollierten Stellungen

Auf `4836d6862` unter Windows mit Node.js 24.22.3 ergaben zwölf warme
Messungen je Engine-Stellung folgende Mediane. Der Eingabeaufbau lief
auf frischen Kopien, die Zugwahl auf der fertig aufgebauten Eingabe
mit zurückgesetztem Match-Planungsspeicher.

| Stellung | Legale Aktionen | KI-Eingabe | KI-Zugwahl |
| --- | ---: | ---: | ---: |
| 5 HQ-Karten, 3 Forts | 20 | 16,6 ms | 13,5 ms |
| 5 HQ-Karten, 7 Forts | 33 | 19,1 ms | 15,1 ms |
| Cleanup, 10 HQ-Karten, davon 5 abzulegen | 1 | 5,9 ms | 5,4 ms |

Im separaten CPU-Profil der beiden normalen Zugwahlen belegten
Handinventar und Claim-Aufbereitung zusammen rund 1,3–1,4 % der
gemessenen Zeit. Beim Cleanup entfielen rund 15 % auf die Auswahl des
Abwurfsatzes. In einer eigenen Corp-Sicht mit drei Aktentresor-
Installationsorten belegte der Vorbereitungspfad rund 60 % des Profils
dieser Sicht. Er projiziert Installation und Rez pro Angebot nativ.
Der Median dieser Sicht lag bei 3,6 ms. Diese Werte betreffen
einzelne kontrollierte Stellungen mit kurzer Historie und getrennte
Aufrufe der Engine und KI.
[Handinventar und Claims](../../../packages/ai/src/runtime/plan-first-live-runtime.ts)
· [Abwurfauswahl](../../../packages/ai/src/runtime/corp-discard-choice-selection.ts)
· [Engine-Vorbereitungsquote](../../../packages/engine/src/game/view/corp-hand-preparation-quote.ts)

#### Vergleich nach der Revision des Handmanagements

Zwei gepaarte Läufe unter Windows mit Node.js 24.22.3 verglichen denselben
nativen Ausgangszustand mit `4836d6862`. Nach dem Aufwärmen wechselte die
Reihenfolge der Varianten. Die Engine-Sichten wurden je Stellung 40-mal
gemessen. Der Strukturvergleich prüfte die gesamte Corp-Sicht beider
Stände einschließlich aller Angebote und Vorbereitungsquoten. Der
zusätzliche Pflichtziehwert wurde separat geprüft.

| Corp-Sicht im zweiten Lauf | Bisher | Revision | Gepaarte Ersparnis |
| --- | ---: | ---: | ---: |
| Aktentresor mit einem Installationsangebot | 1,71 ms | 1,41 ms | 0,27 ms (14 %) |
| Aktentresor mit drei Installationsangeboten | 3,69 ms | 2,91 ms | 0,72 ms (19 %) |
| Bereits installierter Aktentresor | 0,56 ms | 0,66 ms | −0,10 ms |

Im ersten Lauf betrug die gepaarte Ersparnis bei drei Angeboten 23 %.
In beiden Läufen waren 37 von 40 Paaren schneller. Die Engine setzt
den nativen Rez im bereits isolierten Installationszustand fort und
ermittelt für diesen Schritt nur das aktuelle Rezangebot der Quelle.

Für den allgemeinen Eingabeaufbau und die anschließende Zugwahl gab es
je 32 Messpaare mit zurückgesetztem Planungsspeicher. In den zwei Stellungen
mit fünf HQ-Karten dauerte der Eingabeaufbau im zweiten Lauf im Paarmedian
4,4 beziehungsweise 15,6 ms länger (7 %). Beim Cleanup mit zehn HQ-Karten
waren es 0,25 ms für die Eingabe und 0,29 ms für die Wahl. In den drei
Kontrollen ergab der Vergleich dieselben gewählten Aktionen und Optionen.
Das CPU-Profil des Eingabeaufbaus zeigte in beiden Ständen den größten
Rechenaufwand bei Zustandskopien, Hashbildung und der Prüfung der
Engine-Fakten. Der schnellere Vorbereitungsschritt ist eine lokale
Ersparnis für Corp-Stellungen mit quotierter Handfunktionsinstallation.

#### Nachmessung in getrennten Node-Prozessen

Zwei getrennte Node.js-Prozesse verglichen den fest ausgecheckten
Ausgangsstand `4836d6862` mit dem Code aus `a2b5dadeb`. Zustands-Hashes
und angebotene Aktionen stimmten überein. Nach dem Aufwärmen wechselte
die Reihenfolge der Varianten je Messpaar. Jeder Arbeitsschritt wurde
in einem eigenen Block mit sieben Paaren gemessen. Ein Paar umfasste
je acht Aufrufe bei drei Forts und je fünf Aufrufe bei sieben Forts.

| Stellung und Arbeitsschritt | Ausgangsstand | Revision | Gepaarte Differenz |
| --- | ---: | ---: | ---: |
| Drei Forts, vollständige Eingabe | 54,8 ms | 54,0 ms | −0,6 ms (−1,2 %) |
| Sieben Forts, vollständige Eingabe | 189,1 ms | 186,2 ms | −2,1 ms (−1,1 %) |
| Sieben Forts, aktuelle Sicht und native Risikoquoten | 176,4 ms | 194,7 ms | 14,7 ms (8,1 %) |

Ein zusätzlicher Kontrolllauf verglich die Revision mit derselben Revision,
deren Corp-Sicht im Messprozess auf die frühere Pflichtziehableitung
gestellt war. Die reguläre Revision mit Bruttobedarf war bei sieben Forts
im Paarmedian 4,1 ms schneller. Dieser Kontrolllauf schwächt den Verdacht,
dass die Pflichtziehableitung die zuvor gemessene Mehrzeit verursacht.
Die separate Messung der aktuellen Sicht und der nativen Risikoquoten
zeigt bei sieben Forts zusätzlichen Aufwand in diesem Messblock.
Die dabei ausgeführten Zustandsübergänge und erzeugten Folgesichten
sind der Ansatzpunkt für weitere Messungen.

### Wiederverwendung bei Agenda-Konversion und Schutzsuche

Der lokale Vergleich mit `4c52e3c87` verwendete denselben nativen
Ausgangszustand je Teststellung unter Windows mit Node.js 24.22.3.
Je Fassung liefen zwölf Aufwärmrunden und 30 Messungen der öffentlichen
KI-Zugwahl. Eingabeaufbau und Wiederherstellung des Planungsspeichers
lagen außerhalb der gemessenen Zeit. Aktion, Root, Executor,
Choice-Auswahl und gelistete Kosten stimmten in allen Kontrollaufrufen
überein.

| Native Stellung | Median bisher / neu | p95 bisher / neu |
| --- | ---: | ---: |
| Volles HQ mit Agenden | 26,4 / 26,4 ms | 29,9 / 33,5 ms |
| Installierte Score-Beschleunigung | 48,6 / 47,0 ms | 53,7 / 59,1 ms |
| Counterbank und Defense-Reserve bei 28 Angeboten | 131,7 / 95,3 ms | 176,2 / 123,4 ms |

In der größten Kontrollstellung sank der Median um 28 Prozent. Die
einfacheren Stellungen zeigen keinen vergleichbaren Zeitgewinn. Die
Werte messen die komplette KI-Entscheidung über dieselben drei
kontrollierten Stellungen und getrennte Node-Prozesse.
[Score-Konversionssuche](../../../packages/ai/src/plans/tactical-plan-corp-score-conversion.ts)
· [Wartevergleich](../../../packages/ai/src/corp/score/score-agenda-window-comparison.ts)

Die Kontrollmessung des Defense-Planvertrags erfasst die Wiederverwendung
der Routenauswahl, die kürzere Teilmengensuche und den Aufwand der nativen
Fortquote in der Corp-Sicht.
[Defense-Kontrollmessung](corp-plan-contracts.md#kontrollmessung)
