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

Native Vergleichsfälle: packages/ai/src/corp/score/agenda-risk-turn-lines.native.test.ts.
Der Trace enthält dieselben Fenster-, Budget- und Expositionsfakten wie die
Linienwahl. Der Risikowert ist eine Utilitybewertung; unbekannte Modelle tragen
eine ausdrücklich konservative Bewertungsgrenze und keine erfundene Quote.
