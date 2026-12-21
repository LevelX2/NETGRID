# KI-Entscheidungslog-Vertrag

Status: aktueller Architekturvertrag.  
Stand: 2026-12-12

Dieser Vertrag beschreibt, wie NETGRID KI-Entscheidungen lokal nachvollziehbar macht, ohne die bestehenden Engine-, Replay-, Hidden-Info- und Observability-Grenzen aufzuweichen. Er gibt keine Karten frei und ändert keine Regelentscheidung.

## Ziel

NETGRID darf für lokale private Analyse ein KI-Entscheidungslog speichern und anzeigen. Dieses Log beantwortet: Welche KI hat wann welche legale Aktion gewählt, welche sichtbaren Gründe und Hypothesen wurden bewertet, welche Alternativen lagen nahe, und welche Unsicherheiten blieben offen.

Das Log ist Diagnosematerial. Es ist kein Teil von `AIInput`, FullState, Engine-State, Public Replay, normaler Spiel-UI, Moderationsansicht oder Standard-Observability.

## Vollständige technische Spielanalyse

Für technische Auswertungen gilt die [Projektregel für vollständige
Spielprotokolle](../../../AGENTS.md#vollständige-spielprotokolle-für-technische-analysen).
Das Analyseprotokoll darf sämtliche Spiel- und Entscheidungsdaten beider
Seiten enthalten und bei beauftragter Analyse vollständig an Dot im
Netgrid-Space gehen. Der damalige Wissensstand der handelnden Seite muss
vom vollständigen Spielzustand unterscheidbar bleiben.

Die folgenden Sicht-, Export- und Speichergrenzen betreffen den bestehenden
`AiDecisionTrace` und seine Wartungsansichten. Sie begrenzen den Inhalt
des technischen Spielprotokolls nicht. Der vorhandene Trace allein enthält
nur einen Teil der Daten für eine solche Analyse.

## Bestehende Grenzen

- [ai-decision-debug.ts](../../../packages/shared/src/ai-decision-debug.ts) definiert `AiDecisionDebug` und `AI_DECISION_DEBUG_SCHEMA_VERSION`.
- [ai-decision-sanitizer.ts](../../../packages/shared/src/ai-decision-sanitizer.ts) stellt `sanitizeAiDecisionDebug` über `@netgrid/shared` bereit. [ai-debug-fields.ts](../../../packages/shared/src/ai-debug-fields.ts) begrenzt verschachtelte Daten und maskiert gesperrte Schlüssel und Werte.
- `packages/ai/src/runtime/plan-first-decision-debug.ts` erstellt die
  Diagnoseprojektion des ausgewählten Plans aus dem Entscheidungsframe.
- `apps/server/src/multiplayer.ts` projiziert `aiDecisionDebug` bereits nur sanitisiert und perspektivabhängig in Replay-Daten.
- Der [Controllervertrag](controller-contract.md) grenzt KI-Inputs und normale
  Spielerkanäle ab.
- Die Datenklasse `D6_ai_debug_data` und der Ausschluss aus normalen Logs,
  Metriken und Standardzugriffen werden im folgenden Abschnitt definiert.

Diese Grenzen bleiben führend. Neue Trace-Felder dürfen sie nur konkretisieren, nicht umgehen.

## Datenklassifikation und Zugriff

`AiDecisionTrace` ist lokale private Wartungs- und Analysedatenklasse `D6_ai_debug_data`.

Erlaubter Zugriff:

- lokale Maintenance- oder Diagnoseansicht für den Betreiber;
- lokaler Export, wenn der Match explizit für KI-Trace aktiviert war;
- Live-Follow für aktivierte lokale Matches.

Nicht erlaubter Zugriff:

- normale Spieleransicht;
- Public Replay;
- Standard-Replay-Perspektiven außer expliziter `local_analysis`;
- Moderations- oder Sanktionsautomatik;
- normale Serverlogs, Errorlogs, Analytics, Metriken oder Telemetrie;
- Remote-Support oder Cloud-Sync ohne eigenes späteres Sicherheits- und Rechtsgate.

## Aktivierungsmodell

KI-Tracing ist beim Matchstart ausgeschaltet. Nur angemeldete Administratoren
können es in den erweiterten Optionen eines KI-Spiels einschalten. Der Server
prüft beim Anlegen Rolle, Origin und CSRF. Nach einem Match, Kontowechsel oder
Spielmoduswechsel ist die Auswahl wieder aus.

Die lokale Wartungsansicht kann die Aufzeichnung für ein laufendes KI-Match
aktivieren. Sie beginnt mit der nächsten KI-Entscheidung. Eine nachträgliche
Rekonstruktion aus FullState, `AIInput` oder privaten Payloads ist verboten.

Ein aktivierter Match speichert im Match-Metadatum mindestens:

- `aiTraceEnabled: true`;
- Zeitpunkt und lokale Quelle der Aktivierung;
- Trace-Schema-Version;
- Hinweis, ob Live-Follow und Export erlaubt sind.

Deaktivierung stoppt neue Trace-Einträge. Vorhandene lokale Trace-Einträge bleiben bis zur lokalen Löschung erhalten.

## Schema-Version

Zielobjekt: `AiDecisionTrace`.

Schema-Version: `ai-decision-trace-v1`.

Das bestehende `AiDecisionDebug` bleibt der sanitizable Debug-Kern für Replay-Projektionen. `AiDecisionTrace` ist das Persistenz- und Analyseformat. Es darf `AiDecisionDebug`-Felder übernehmen, aber nie als unkontrollierter Dump von KI-Input, Planner-Interna oder FullState behandelt werden.

Jeder Trace-Eintrag enthält genau eine KI-Entscheidung und ist append-only. Korrekturen erfolgen durch neue Diagnose- oder Migrationsversionen, nicht durch stilles Überschreiben historischer Entscheidungsdaten.

## Persistenzform

Die Datenbank speichert strukturierte Spalten und JSON. Sie speichert kein HTML, kein Markdown-Rendering und keine bereits formatierte Wartungsansicht.

Empfohlene Spalten:

- `decisionIndex` als positive, matchlokale Entscheidungsnummer;
- `matchId`;
- `matchVersion`;
- `stateVersion`;
- `turn`;
- `side`;
- `createdAt`;
- `schemaVersion`;
- `aiLevel`;
- `profileId`;
- `decisionActionId`;
- `decisionActionType`;
- `confidence`;
- `fallbackUsed`;
- `timeoutUsed`;
- `traceJson`.

`traceJson` enthält nur das versionierte Schema. Anzeige-ViewModels werden serverseitig daraus abgeleitet. HTML entsteht erst im Webclient oder in der lokalen Maintenance-Ansicht.

Wartungsdetails verwenden die Adresse
`/api/storage/maintenance/ai-decision-traces/matches/{matchId}/decisions/{decisionIndex}`.
Der Diagnosecode eines fehlgeschlagenen KI-Versuchs steht in
`traceJson.attempt.diagnosticCode`.

Die Entscheidungskette nutzt denselben Persistenzvertrag. Bei
`aiTraceMode: summary` enthält `traceJson.decisionChain` die kompakte
`traceLevel: summary`-Projektion; bei `aiTraceMode: detailed` enthält derselbe
Schlüssel die vollständige sanitizierte `AiDecisionChainDebug` mit
`traceLevel: detailed`. Es gibt dafür keine weitere Tabelle oder Logdatei.

Bei Runner-Zentraldruck nennt die Detailspur den Effekt der konkret gewählten
Run-Aktion. Ein Credit-Entzug, der den HQ-Zugriff ersetzt, wird als Entzug
beschrieben. Bedingte Ersetzungen werden nach der aktuellen sichtbaren
Bedingung ausgewiesen. Gezielte ICE-Vorbereitung beschreibt den tatsächlich
gebundenen Rez-Zustand oder die gebundene Rez-/Trash-Wahl. Diese Texte
ändern die Aktions- und Choice-Bindungen nicht.

Die genaue Feldabgrenzung liefern [`AiDecisionChainDebug`](../../../packages/shared/src/ai-decision-debug.ts) und
[`sanitizeAiDecisionChainDebug`](../../../packages/shared/src/ai-decision-sanitizer.ts).
Der Decision-Episode-Vertrag unten erläutert ihre fachliche Bedeutung.

## Metaebene

Die Metaebene ist die Standardansicht pro Entscheidung. Sie muss ohne Drilldown verständlich sein und darf keine verdeckten Details preisgeben.

Erlaubte Meta-Felder:

- `decisionIndex`, `matchId`, `matchVersion`, `stateVersion`, `turn`, `side`;
- `schemaVersion`, `aiLevel`, `profileId`, `planId`, `planKind`, `selectedActionType`;
- gewählte `actionId`, sofern diese aus LegalActions stammt;
- `score`, `confidence`, `fallbackUsed`, `timeoutUsed`, `timeBudgetMs`;
- kurze sichtbare Gründe aus `visibleReasons`;
- kurze Unsicherheiten aus `uncertainty` oder `beliefUncertainty`;
- `memoryVersion`;
- Hinweis, ob Details, Export oder Live-Follow für diesen Eintrag verfügbar sind.

Meta-Felder werden begrenzt, sortiert und als Labels oder kurze Listen dargestellt. Lange JSON-Strukturen gehören nicht in die Metaebene.

## Detailansicht

Details sind Drilldown. Sie dürfen nur nach explizitem Aufklappen geladen oder gerendert werden.

Erlaubte Detail-Felder:

- sichtbare Fakten, die aus der aktuellen PlayerView oder LegalActions ableitbar sind;
- Hypothesen als Hypothesen markiert, nicht als bestätigte Fakten;
- Unsicherheiten und Invalidierungen;
- Bewertungsgründe und Evidence-Labels;
- eigene Deck-Doctrine-Zusammenfassung ohne Deckliste;
- Gegner-Modell als abstrakte, sanitisierte Labels oder Wahrscheinlichkeiten;
- Top-Alternativen mit Ranking, Score, Confidence, Reason-Codes und legaler Action-Referenz;
- bei planintern konkurrierenden Run-Routen den side-sicher berechneten
  Routenrohwert, den Opportunitätswert einer verbrauchbaren Run-Karte und den
  daraus resultierenden effektiven Routenwert;
- Timing- und Fallback-Hinweise.

Diese Run-Routenwerte werden in `actionAlternatives` als `score` und
`scoreBreakdown` gespeichert. Damit sind sie über denselben lokalen
Maintenance-Detailendpunkt abrufbar und bleiben auch historisch prüfbar. Es
entsteht dafür weder eine zweite Tabelle noch ein nachträglicher
Rekonstruktionspfad aus FullState oder Hidden-Zonen.

Für eine Engine-randomisierte Blind-Trace-Resolution darf die private
Detailansicht zusätzlich Regelprofil, gedruckten Trace, effektives Limit,
aktuellen Link, side-sicher sichtbare aggregierte gegnerische Bid-Kapazität,
legale Bid-Range, rationale Range, Stakes, Behavioral Bias,
gewichtete Kandidaten, ausgewählten Bid, Plan-Step und den zugehörigen
`RandomDrawRecord`-Verweis enthalten. Noch verdeckte Gegengebote und konkrete
gegnerische Payment-Quellen sind auch hier keine side-sicheren AI-Fakten; sie
dürfen erst nach dem Engine-Reveal als Ergebnis erscheinen. Normale Replay-
und Spielerflächen erhalten diese Bewertungs- und RNG-Details nicht.

Die Detailansicht unterscheidet mindestens:

- `visibleFact`: sichtbarer oder aus LegalActions ableitbarer Fakt;
- `hypothesis`: Annahme der KI;
- `uncertainty`: bekannte Unsicherheit;
- `evaluationReason`: Bewertungsgrund;
- `safetyRedaction`: redigierte oder bewusst ausgelassene Information.

### Decision-Episode-Vertrag

Eine detailliert gespeicherte Plan-first-Entscheidung führt den exakten
`executionOrigin` des ausführenden Producers. Er bindet Root- und
Leaf-Planinstanz, optionales Turn-Commitment, Side, Fensterart, Fenster-ID,
StateVersion und Timingpunkt. Der Server darf diese Bindung weder aus
Evidence-Strings noch aus späteren Zuständen rekonstruieren.

`selectedStep` bindet zusätzlich die tatsächlich ausgeführte Route an
Planinstanz und Step sowie – sofern vorhanden – ParentInstanceId, NeedId und
SupportAssignmentId. Bei einem ausgewählten Start-Run persistiert
`selectedRunQuote` dessen eigene Pfad-, Credit-, Reserve-, Release- und
Risikodaten. Die Quote einer abgelehnten Alternative darf die ausgewählte
Quote nicht vertreten.

Für aktive Corp-Score-/Remote-Roots weist die private Plan-first-Diagnose
zusätzlich den Liveness-Beleg aus: blockierter Root, Blocker, Need-ID,
Provider-Instanz und dessen aktueller Head oder die typisierte Waiting
Condition. Bei einer ausgeführten Support- oder Economy-Aktion werden der
Need vor und nach der Aktion sowie `parentProgress` gespeichert. Eine bloße
Credit-Erhöhung oder ausgeführte Action darf nicht als Parentfortschritt
erscheinen, wenn der gebundene Need unverändert bleibt. Replan, Retarget und
Abandon führen ihren strukturierten Grund; Economy-Ziele führen ihre
fachliche Demand-Quelle. Diese Daten stammen aus Planning Head, Parent-/Need-
Bindung und aktuellem Assessment, nicht aus nachträglicher Rekonstruktion.

Die übrigen Episodendaten werden nicht in einer zweiten Parallelstruktur
dupliziert. Ihre autoritativen Fundstellen sind:

- residente Planinstanzen und ihre Parent-/Need-Bindungen im gespeicherten
  Runtime-Checkpoint;
- Planning Heads, `ResourceGaps`, ausgewählte und abgelehnte Turnlinien sowie
  Continuation-Status in `planFirstDecision.turnPlanning`;
- spätere Run-Fortsetzungen und Risikoneubewertungen in den typisierten
  Planinstanz-/Runner-Runplan-Daten des Runtime-Checkpoints;
- der zum Entscheidungszeitpunkt sichtbare Zustand in der separaten
  `analysisSnapshot`.

Fehlt eine dieser Producer-Strukturen, weist die Analyse das Feld als nicht
gespeichert aus. Eine nachträgliche Schätzung ist unzulässig.

`analysisSnapshot.snapshotId` bindet den nativen Snapshot, der unmittelbar
vor dieser Entscheidung erzeugt wurde. StateVersion allein identifiziert ihn
nicht eindeutig: `snap_initial` und der Snapshot vor dem ersten Mulligan
können dieselbe Version besitzen. Der Storage-Lookup verwendet die gespeicherte
ID und prüft StateVersion, MatchVersion und StateHash gegen denselben Audit.
Fehlende Referenzen, fehlende Zielobjekte und widersprüchliche Bindungen werden
getrennt diagnostiziert; weder eine erste Trefferzeile noch eine aus der
Versionsnummer erfundene ID ersetzt die Referenz. Historische Traces werden
nicht nachträglich ergänzt.

Ein Diagnose-Checkpoint kann bereits die im selben Zustand ausgewählte
TurnPlan-Lease enthalten. Ein erneuter Aufruf mit dieser Lease prüft ihre
Fortsetzung, nicht zwingend eine neue Planwahl nach einer Verhaltensänderung.
Für eine solche Ursachenregression wird der tatsächlich vorherige gespeicherte
Runtime-Stand derselben Seite verwendet; die dazwischenliegenden gegnerischen
Entscheidungen und der unveränderte Zielzustand müssen vollständig gebunden
sein. Quelle, Entscheidungsindex und Lease-StateVersion gehören zum Nachweis.
Ein Commitment wird nicht pauschal entfernt, um eine gewünschte Wahl zu
erzwingen. Der vollständige Originalseed bleibt die Kontrolle der normalen
Runtime-Fortschreibung.

Das optionale Feld `planPortfolio` enthält taktische Plankategorien und
Schritte für gespeicherte Regressionsevidenz. Der produktive Planablauf
bindet seine Planinstanzen über `residentPlanPortfolio`. Die beiden Felder
werden beim Checkpoint-Restore mit ihren jeweiligen Typverträgen geladen.

### Kompakter Checkpoint-Input

`checkpointCapture` speichert keinen vollständigen `AIInput`. Zulässig ist
nur eine explizite `inputProjection` mit Side-, StateVersion-, Timingpunkt-
und ActionNumber-Bindung sowie den drei bereits freigegebenen kompakten
Deck-Consumer-Diagnosen. PlayerView, LegalActions und PublicEvents werden
nicht darin dupliziert: Der sichtbare Zustand liegt in `analysisSnapshot`,
die historischen legalen Angebote im LegalAction-Audit.

Bei der normalen Entwicklung bleiben im LegalAction-Audit auch die vorab
gebundenen Entwicklungsvarianten erhalten. Die KI entscheidet über dieselben
Zusatzmarker in der anschließenden Choice und erhält darum den normalen
Entwicklungskopf. Die Checkpoint-Prüfung validiert das vollständige native
Angebot und die durch denselben KI-Eingabepfad erzeugte Teilmenge getrennt.
Das private Match-Replay übernimmt zudem das ursprüngliche Regelformat in
die Erzeugungskonfiguration, damit der Initialzustand denselben Hash erhält.

Der Maintenance-Replay-Export trennt diesen gebundenen Basisinput von
entscheidungsnahen Engine-Diensten. Insbesondere fordert die normale
Corp-Runtime ihre Punish-Routenquotes erst nach dem Basisinput an. Ein
isolierter KI-Aufruf ohne diesen Dienst ist deshalb kein vollständiger
Vergleich mit der historischen Entscheidung.

Nach erfolgreicher Prüfung aller neun Basisbindungen rekonstruiert der
Maintenance-Exporter die normalen, begrenzten Corp-Punish-Anfragen über
denselben KI-Request-Builder auf einer privaten Kopie des gebundenen
Engine-Checkpoints. `decisionLocalEngineQuotes` führt diese Fakten getrennt
mit Actor, StateVersion, StateHash, Requestanzahl und expliziter Verfügbarkeit.
Der Basisinput und seine neun Nachweise bleiben unverändert; die Quotes
gelten als rekonstruiert, nicht als historisch gespeichert. Ein Analysewerkzeug
bindet verfügbare Quotes vor dem normalen KI-Aufruf ein und weist fehlende
angeforderte Quotes als technische Analysegrenze aus. Es erfindet weder
Ersatzwerte noch eine historische Planwahl. Der native Zustand bleibt
unverändert; vollständiger GameState und verdeckte gegnerische Karten werden
nicht exportiert.

### Fehlversuche vor und während der Engine-Anwendung

Fehler an der residenten Portfolio-Bindung tragen zusätzlich
`attempt.planResolution.portfolioBinding`
(`resident-portfolio-binding-failure-v1`). Der Producer hält für Lesen,
Speichern und Wiederherstellen die erwartete und tatsächlich vorgefundene
Schema-, Seiten- und StateVersion-Bindung einschließlich verletzter Bedingungen
fest, bevor die lokale Snapshotreferenz verloren geht. Diese begrenzte
Fehlerevidence enthält keine Planinhalte, Karten oder Handdaten und bleibt
nach dem Verwerfen des ungültigen Portfolios in der Maintenance-Analyse
verfügbar. Sie erzeugt keinen Ersatzplan und repariert keine historischen
Fehlversuche ohne gespeicherte Bindung oder Replay-Checkpoint.

Ein fail-closed abgebrochener KI-Schritt bleibt als privater
`ai-decision-failure-attempt-v1`-Eintrag analysierbar. Scheitert bereits die
Planwahl, bindet der Eintrag Phase `choose`, aktuellen LegalAction-Satz,
Checkpoint und strukturierten Planfehler. Lehnt die Engine eine zuvor von ihr
angebotene und von der KI ausgewählte LegalAction ab, bindet Phase `apply`
zusätzlich deren exakte Action-ID und Action-Art sowie den strukturierten,
begrenzten Engine-Fehler ohne Stacktrace. Das historische Engine-Audit führt
diesen Fall als `rejected`; Zustand und Eventlog bleiben unverändert.

Die öffentliche Matchantwort erhält nur den side-sicheren Fehlercode und
einen opaken `diagnosticCode`. Konkrete Engine-Fehlermeldung, ausgewählte
Payload und Failure-Detail bleiben ausschließlich in der lokalen privaten
Maintenance-Analyse und dürfen nicht in Spieleransichten, Public Replays oder
normale Logs gelangen.

## Export

Der Export aus der Wartungsansicht ist optional und lokal. Er darf dieselben strukturierten Felder wie Meta- und Detailansicht enthalten, plus technische Diagnosefelder:

- Trace-Schema-Version;
- AI-Debug-Schema-Version, falls ein Debug-Kern eingebettet ist;
- Sanitizer-Version oder Redaction-Policy-Version;
- Hashes von Action- oder State-Referenzen, wenn sie keine verdeckten Rohdaten offenlegen;
- lokale Exportzeit;
- Hinweis, dass der Export `D6_ai_debug_data` enthält.

Export darf kein HTML aus der Wartungsansicht speichern. Exportformate sind strukturierte JSON-Dateien oder tabellarische Zusammenfassungen aus ViewModels.

## Live-Follow

Live-Follow ist eine lokale Anzeige über denselben ViewModel-Vertrag wie die historische Detailansicht. Es darf keinen eigenen Datenpfad mit großzügigeren Feldern geben.

Live-Follow zeigt zuerst Metaeinträge und lädt Details nur auf Drilldown. Es darf keine Daten in normale WebSocket-Spielpayloads mischen. Zulässig ist nur ein lokaler Maintenance-Kanal für aktivierte Matches.

## Verbote

`AiDecisionTrace`, ViewModels, Export und Live-Follow dürfen folgende Daten weder speichern noch anzeigen noch in Logs spiegeln:

- FullState, `fullGameState`, Engine-State-Dumps;
- `AIInput` oder vollständige Planner-Eingaben;
- `privatePayload`;
- `cardInstances`;
- `privateDeckSnapshots`;
- Decklisten, Deckinhalte, `deckHash`, `cloudDeckId`, fremde Hand-, R&D-, HQ-, Stack- oder Archiv-Inhalte;
- verdeckte Kartenidentitäten, Hidden-Card-IDs oder indirekte Hidden-Info-Zähler, die nicht ohnehin legal sichtbar sind;
- Session-, Reconnect-, Join-, Invite-, Recovery- oder Account-Tokens sowie Token-Hashes;
- lokale Dateipfade, absolute Projektpfade, Usernamen im Pfad oder Prozessumgebungen;
- Rohfehler mit Stacktraces, die eines dieser Felder enthalten könnten.

Verbotene Felder werden nicht nur im Rendering ausgeblendet. Sie dürfen nicht persistiert werden. Sanitizer sind ein Schutznetz, nicht die primäre Erlaubnisquelle.

## Rendering-Vertrag

Die Architektur trennt drei Schichten:

1. Persistenz: strukturierte Spalten und `traceJson`.
2. Backend-ViewModel: bereits sanitizte Meta-, Detail-, Export- und Live-Follow-DTOs.
3. HTML/UI: reine Darstellung des ViewModels in der lokalen Maintenance-Ansicht.

Der Webclient rendert keine Rohdaten aus `traceJson`. Er erhält ViewModels, deren Felder bereits klassifiziert, begrenzt und redigiert sind.

## Folgepakete

Aus diesem Vertrag folgen getrennte Arbeitspakete:

- Trace-Schema und Top-Alternativen im Shared-/AI-Vertrag ergänzen.
- SQLite-Storage und lokale Maintenance-API für aktivierte Matches bauen.
- Maintenance-Viewer mit Meta-erst-Drilldown-Ansicht bauen.
- Live-Follow und Export über dieselben ViewModels anbinden.
- Redaction-, Zugriff- und Nicht-Leak-Tests für Trace, API, Viewer, Export und normale Logs ergänzen.
