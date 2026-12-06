# Bedingte Corp-Agenda-Installation

Die Engine-Funktion quoteCorpAgendaInstallRisk erzeugt für eine aktuelle
Agenda-Installationsaction eine gebundene Nachherprojektion. Sie führt genau
diese Aktion über applyAction auf dessen isolierter Zustandskopie aus.
Bezahlung, Root-Austausch, Installationswirkungen und Fortbindungen teilen
damit die normale Ausführung. Der aktuelle Spielzustand bleibt unverändert.

Die Eingabekomposition buildAiDecisionInput ruft die Quote außerhalb der
LegalAction-Erzeugung auf. Dadurch entsteht keine rekursive Action-Erzeugung.
Sie ergänzt ausschließlich aktuelle Corp-Agenda-Installationsangebote um
corpAgendaInstallRiskProjectionJson. Action-ID und Legalität bleiben die
des tatsächlichen Engine-Angebots; die Quote autorisiert keine neue Aktion.

Der Vertrag corp-agenda-install-risk-v1 bindet ursprüngliche StateVersion,
Action-ID, Agenda und Ziel. Bei vollständiger Projektion enthält er die reale
Remote-ID und die Corp-PlayerView des nativen Folgezustands ohne LegalActions
und PublicEvents. Ein neues Remote ist damit nur eine gebundene Annahme bis
zum tatsächlichen Installationsereignis, keine künftig ausführbare Action-ID.

Die Quelle enthält das nach der Installation verbleibende HQ, aktuelle
Zugriffsquotes, alle neu abgeleiteten Fort- und Rezkosten sowie verbleibende
Aktionen und Mittel. Weitere Zugriffe teilen das dort ausgewiesene eine
Runnerbudget; aus dem Snapshot folgt keine Unabhängigkeit mehrerer Angriffe
oder Wahrscheinlichkeit einer gegnerischen Zielwahl. Zugriff, tatsächlicher
Steal und spätere eigene Wertung bleiben unterschiedliche Aussagen.

Zufallsverbrauch, eine geänderte verdeckte R&D-Reihenfolge und offene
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
