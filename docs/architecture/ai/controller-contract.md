# AI Controller Spec

Status: **Current State**
Stand: 2026-10-18

## Ziel

Der [Spielervertrag](../engine/player-contract.md) gilt für alle Eingabequellen.
Die Engine bleibt die einzige
Regelautorität. Human, AI und Replay dürfen nur eine `PlayerAction` aus einer
aktuellen `LegalAction` ableiten. `applyAction` validiert Seite, Action-ID,
`stateVersion`, Timing, Kosten, Ziele und Choices erneut.

Der AI-Controller verwendet ausschließlich den produktiven Plan-first-Weg.
Er wählt zuerst Planinstanz, Step und Route und bindet erst danach die
konkrete LegalAction. Eine Action besitzt außerhalb dieses Vertrags keine
eigene Handlungsautorität.

## Controller-Typen

Human-, AI- und Replay-Controller bleiben für die Engine gleichartige
Quellen von PlayerActions. Der Controller-Typ verändert keine Spielregel und
gewährt keinen zusätzlichen Zugriff auf den vollständigen `GameState`.

## AI-Input

Persönlicher Fensterhalt ist eine menschliche Taktungspräferenz. Der Server
aktiviert ihn nicht für KI-Controller. Die gemeinsame Aufbereitung
`buildWithValidatedDeck` entfernt die private Taktungsregel vor ihren Fakten
und Gegenprojektionen, ohne den übergebenen Zustand zu verändern oder bereits
materialisierte Choices zu entfernen. Simulationsinputs verwenden denselben
Weg. Ein Vergleich vollständiger Eingaben mit und ohne menschliche Präferenz
sichert unveränderte KI-Fakten; Strategien und Planowner bleiben unverändert.
Details: [Fensterhalt](../engine/hidden-information-architecture.md#persönlicher-fensterhalt).

Erlaubt sind insbesondere:

- `side`;
- side-sichere `playerView`;
- aktuelle `legalActions`;
- side-gefilterte öffentliche Event-Taildaten;
- Difficulty-, Decision-, Action- und Profilidentität;
- `variationKey`, ein aus dem Partie-Seed abgeleiteter Einwegschlüssel;
- die eigene, serverseitig gebundene DeckDoctrine und daraus erlaubte
  eigene Deckinformationen;
- actor-private Matchbindung ausschließlich für Engine-zertifizierte
  Commands.

Die positive Feldliste des AI-Inputs erhält auch die bereits von der Engine
veröffentlichten Fakten `agendaStoredInHq` und `storedAgendaDefinitionId`.
Sie bestätigen eine öffentlich aufgedeckte Agenda-Verschiebung nach HQ; der
bestehende Belief-Owner verarbeitet ihre Herkunft und spätere unbekannte
HQ-Abgänge. Eine allgemeine Reveal-Liste ersetzt diesen Zielzonenfakt nicht,
insbesondere wenn dasselbe Run-Endereignis zusätzlich einen verwendeten
Breaker trasht. P692/D105–106 sichert den vollständigen PublicEvent→DTO→Belief-
Pfad einschließlich unveränderter Filterung privater Hand- und Deckdaten.

Verboten sind insbesondere:

- vollständiger `GameState`;
- gegnerische Hand- oder Deckreihenfolge;
- für die Seite unbekannte Kartenidentitäten;
- private Events und Choices der Gegenseite;
- der Partie-Seed und Hashes über den vollständigen Zustand;
- Session-, Token-, Storage- oder WebSocket-Interna als Strategieinput.

### Seed und Zustandshashes

Der Partie-Seed bestimmt jede Mischung und jede Kartenziehung. Wer ihn kennt,
kann verdeckte Karten berechnen. `buildAiDecisionInputDto` übernimmt deshalb nur
`aiVariationKey(seed)`, einen zweckgebundenen HMAC-SHA-256. Er ist je Partie
stabil und nicht umkehrbar. Der Planer verwendet ihn als Speicherschlüssel und
für reproduzierbare Streuung, etwa bei spekulativen Archives-Runs. Zufall der
Engine wird daraus nicht abgeleitet.

Ereignisse der KI-Eingabe haben den Typ `AiPublicEvent` ohne `stateHashAfter`.
Der Hash umfasst Seed und verdeckte Karten. Er bleibt bei Engine, Replay und der
serverseitigen Chronik, die damit nach einem Undo den passenden Anfang erkennt.
Auch Menschen und Zuschauer erhalten ihn nicht. Das Gedächtnis für angesehenes
ICE verwendet `approachedIceInstallation`, die öffentliche Installationsreferenz.

Tests nutzen `assertAiInputIsSideSafe` für unzulässige Felder wie `seed` und
`stateHashAfter`. Bei der Rekonstruktion historischer Checkpoints prüft der
Server die Bindung an Partie, Spielseite, Zustand, Zeitpunkt, Angebote und
Deckdaten. Die rekursive Markersuche entfällt dort wie bei der Erzeugung
von KI-Eingaben und in Simulationen.
`ai-decision-input-hidden-state.native.test.ts` und der Worker-Test des Servers
vergleichen für beide Seiten vollständige Eingaben. Dabei ändern sich
gegnerische Hand, verdeckte Installationen, beide Stapelreihenfolgen,
Ereignis-Hashes und Seed. Der direkte Test vergleicht zusätzlich die
Entscheidungen und jede verdeckte Installation nach dem Austausch der Karte.

Die KI prüft die statische Zusammensetzung ihrer Planmodule in den
Coverage-Tests beider Seiten. Die aktuelle Bindung der gewählten Route an
Spielseite, Zustand und erlaubte Aktion prüft der Scheduler zur Laufzeit.
Strategieprofile und taktische Zielbewertungen werden bei der Erzeugung
nicht noch einmal rekursiv nach verdächtigen Begriffen durchsucht.

Der Simulator erzeugt vor dem Spielstart eine reproduzierbare `matchId` aus
Seed und Deckkennungen. Enthält eine mitgegebene Kennung den Seed, verwendet
er dieselbe abgeleitete ID. Unabhängige Match-IDs bleiben erhalten.
Engine, KI-Eingabe, Replay und Selbstspiel-Auswertung verwenden die tatsächliche
Match-ID. Die `decisionId` verwendet eine getrennt abgeleitete Kennung für den
Speicher des Simulators. Im Server ist die `matchId` zufällig.

[Neue Decklabor-Pläne](../../runbooks/deck-lab.md) leiten Match-ID und Seed
getrennt aus Seedgruppe und Platz ab. Geänderte Match-IDs ändern den StateHash.
Für eine exakte Wiederholung bleiben die gespeicherte Kennung und der gebundene
Simulator der jeweiligen Reihe maßgeblich.

Gespeicherte ältere Eingaben behalten `seed` und `stateHashAfter`. Tests lesen
sie bei Bedarf mit `currentStoredAiInputs` in den aktuellen Vertrag ein. Fehlt der
Schlüssel in einer Eingabe, scheitert die Archives-Streuung mit
`ai_variation_key_missing`.

## AI-Decision

Eine direkte Entscheidung bindet genau eine aktuelle `actionId` und
gegebenenfalls `selectedChoices`. Eng zertifizierte Nahgleichstände dürfen
stattdessen einen Engine-Command für eine atomare, seed- und replaygebundene
Auswahl liefern. Reason, Evidence und `AiDecisionDebug.planFirstDecision`
erklären die Plan-, Step-, Routen- und Zugplanbindung, erzeugen aber keine
zweite Auswahlautorität.

Choice-Resolver dürfen nur die Payload einer bereits gewählten und exakt
gebundenen Action vervollständigen. Sie dürfen weder Action-ID noch Quelle,
Server, Ziel, Ressourcenstrategie, Executor oder Planpriorität neu wählen.

Bei einer kartenquellengebundenen Hidden-Zone-Choice projiziert die Engine die
kanonische Herkunft zusätzlich strukturiert als `sourceCardInstanceId` und
`sourceCardDefinitionId`. Die AI bindet diese Werte zusammen mit der bereits
gewählten Action-ID und StateVersion; den opaken `source`-String darf sie nicht
als Ersatzquelle parsen. So bleibt der auswählende Plan auch über die Choice
hinweg alleiniger Owner.

### Gewichtete Zugplanauswahl

Im eigenen freien Hauptaktionsfenster darf der Planer mehrere verschiedene,
bereits angebotene Zuganfänge ohne offene Ziel- oder Optionswahl gewichten.
Er übergibt Match, Seite, Zustandsversion, Zeitpunkt und Anlass sowie je
Familie die Linie, Aktionskennung und das positive ganzzahlige Gewicht.
Die [Engine](../../../packages/engine/src/game/randomized-turn-plan-selection.ts)
bestätigt die kanonisch sortierten Kandidaten und deren Fingerabdruck.
Die vollständigen Aktionen bleiben intern. Das gilt auch bei einem Versuch,
eine Anfrage außerhalb des vorgesehenen Fensters zu stellen.

Beim Ausführen bestätigt die Engine alle Bindungen erneut, zieht einmal
aus dem eigenen Zufallsstrom und prüft die gewählte Aktion regulär.
Der private Ausführungsbeleg enthält die tatsächlich gewählte Aktion.
Die Antwort im [aktuellen Format](../../../packages/shared/src/randomized-selection.ts)
ist mit v2 versioniert. Die Version geht in den Fingerabdruck und damit
in den Zufallskontext ein. Ein v1-Auftrag gehört nicht zum aktuellen Replayformat.

## Fail-closed und Coverage

Es gibt keinen beliebigen Fallback auf die erste stabile LegalAction. Jede
freiwillige Action benötigt eine produktive Planroute oder eine eindeutige
Disposition. Der enge Coverage-Restpfad darf nur vorher definierte sichere,
nebenwirkungsarme Engine-Fortsetzungen behandeln. Fehlende Planabdeckung,
mehrdeutige Bindung, veraltete StateVersion oder unvollständige Quotes bleiben
sichtbare Fehler und werden nicht durch plausibel wirkende Ersatzaktionen
kaschiert.

`fallbackUsed` und `timeoutUsed` bleiben Observability-Felder; sie sind keine
Erlaubnis für eine zweite Verhaltensheuristik.

## Corporation-KI

Bei null Klicks kann der private Beleg für das reguläre Zugende zusätzlich
`payoutOnly` enthalten. Dafür prüft die Engine die angebotene Auszahlung
zweckgebundener Credits bis zur letzten Marke derselben Quelle. Nach jedem
Schritt müssen nur die nächste gleiche Auszahlung und das reguläre Zugende
oder zuletzt allein das Zugende möglich sein. Alle geprüften Zugenden müssen
mit derselben Pflichtzahlung bis zum Verfall der Zweckmittel beim Wechsel
zum Runner führen. Eine spätere Wahl beim Runnerstart liegt außerhalb der
Aussage. Öffentlich fälliger aufgeschobener Schaden setzt vor der Auflösung
eine Beobachtungsgrenze. Der Beleg bindet die aktuelle Auszahlung, Quelle,
Fähigkeit, Markenzahl und Betrag.
Er enthält keine künftigen Aktionskennungen und fehlt im nummerierten Angebot.
Erst damit darf `corp.economy` eine ungenutzte, verfallende Auszahlung
ausdrücklich verwerfen. Ein fehlender Finanzierungsweg allein reicht dafür
nicht aus.

`POST /api/matches` nimmt optional `corpAiVariant` an. Ohne Angabe gilt
`oldboy` mit dem bisherigen Profil `corp-ai-v0.9-…`. Nur `maestro` aktiviert
den [gemeinsamen Planvergleich](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten).
Der Server speichert die Auswahl unabhängig von der ersten Spielseite.
Unbekannte Werte werden abgewiesen. NeuroKit ist für eine spätere lernende
Variante reserviert.

[Maestro](../../../packages/ai/src/runtime/maestro.ts) nutzt im freien
Corp-Aktionsfenster Variante H mit Entwicklungsfaktor 0,5. Alle aktuellen
Engine-Aktionen gehen in die [unabhängige Prüfung](corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)
ein. Bei zwei Klicks kann die ICE-Zielwahl ohne Fortschreiben des
Planspeichers eine Empfehlung liefern. Der gemeinsame Vergleich bleibt
aktiv. Reaktionen und bindende Folgen behalten ihre Zuständigkeit.
Die [Vorschau](../../../packages/ai/src/runtime/maestro-forecast.ts) hält den
Spielzustand beim Server und liefert dem Planer nur die Sicht der Corp.
Nur bereits geprüfte, bekannte Zugfolgen erlauben eine weitere Planprüfung.
Die Engine kann dem Aussteller der Vorschau den erreichten Zustand über
eine private Zuordnung zum konkreten Schritt bereitstellen. Der Aussteller
verknüpft ihn mit dem legalen Anfang und der **vollständigen** Folge
ausgegebener Referenzen. Bei derselben Anfrage innerhalb der Entscheidung
verwendet er den Übergang erneut. Für die erreichte Stellung erstellt er
eine aktuelle Corp-Sicht mit den dort legalen Aktionen. Neue Auskünfte
etwa zu einem Einbau können eigene Engine-Anwendungen benötigen.
Ein identischer Geldklick nach zwei verschiedenen Einbauten begründet
keinen gemeinsamen Zustand. Unbekannte, fremde und falsch zusammengesetzte
Pfade sind unzulässig. Mit dem Ende der Entscheidung verfallen die Referenzen.

Für eine [Planprüfung innerhalb der Vorschau](../../../packages/ai/src/runtime/maestro-review.ts)
stehen beide Listen legaler Aktionen vollständig zur Verfügung.
Die Engine prüft mit `matches`, ob eine Aktion zu einer konkreten
Fortsetzung gehört. Diese Prüfung und der Versand der Aktion lösen
keine Berechnung weiterer Risiken aus. Beim Agendaeinbau liefert der
Aussteller die Prognose unmittelbar für die Suche nach Wertungsprojekten.
Nur bei einer internen Stellung von Maestro darf er für den ersten
Zeitpunkt den [direkten Einbaunachweis](corp-agenda-risk-projection.md#direkter-einbaunachweis-für-maestro)
liefern. Er gehört zum Angebot desselben bestätigten Zugwegs. Die
Auskünfte zum nächsten Runner-Zug und zur Wertung bleiben eigenständig.
Bei allen übrigen Aktionen bezeichnet `pending` die verfügbaren
Auskünfte. Erst eine ausdrückliche Anfrage `risk` veranlasst die Engine,
das Zugriffsrisiko auf dem bestätigten Brett zu berechnen. Auch bei einer
Entwicklung oder beim Zugende ist diese Auskunft unabhängig von den
sofort benötigten Fakten zu Wertungsweg und Zugabschluss. Die jeweilige
`corpScoreDevelopmentQuote` und `corpTurnCompletionQuote` bleiben
mit der Aktion gebunden, selbst wenn niemand das Risiko abfragt.

Partie, Entscheidung, Ausgangsversion und vollständiger Zugweg binden
die Stellung. Die Auskunft gilt für genau eine dort angebotene Aktion
in der erreichten Version. Der Aussteller prüft die Corp-Sicht wie bei
der normalen Eingabe. Beide Aktionslisten teilen die einmal abgerufene
Auskunft. Eine fehlende oder unpassende Pflichtauskunft beendet die
Prüfung mit Fehler. Die Vorschau hat keinen eigenen Planungsfingerabdruck
und kann keine aktuelle Entscheidung einleiten. Die vollständige
Eingabe beim tatsächlich erreichten Klick bleibt unverändert.

## Server-Orchestrierung

Der Server ermittelt die legalen Angebote beider Seiten. Für einen
automatischen Schritt hat die aktive Seite mit Angeboten Vorrang. Hat sie
keine, kommt die andere Seite mit Angeboten zum Zug. Erst danach prüft der
Server, ob die ausgewählte Seite von einer KI gesteuert wird.

- AI-Actions laufen durch denselben `applyAction`-Pfad wie Human-Actions.
- Nach jeder Action werden Events, StateHash, Matchversion und Payloads
  aktualisiert.
- Der Loop stoppt bei Human-Entscheidung, Spielende, fehlender legaler
  Fortsetzung oder dem vorgesehenen Sicherheitslimit.
- Runtime-Neustart verwirft ein altes Zugcommitment und plant aus dem
  wiederhergestellten residenten Portfolio neu.
- Standardpayloads bleiben side-gefiltert.

Der HTTP-Server bestimmt die [Größe des KI-Pools](../../../apps/server/src/ai-worker-config.ts)
einmal beim Start aus CPU- und Speicherbudget oder `NETGRID_AI_WORKERS`.
Der erste Worker lädt die KI-Runtime und bestätigt vor dem Öffnen des
HTTP-Ports seine Bereitschaft. Weitere Worker starten nur bei parallelem
Bedarf. Unter Linux erhöht jeder KI-Thread seinen eigenen Nice-Wert um fünf
(bis höchstens 19). Der Hauptthread behält seine Priorität.
Im Quellbetrieb lädt der Worker direkt den Entscheidungseinstieg.

Jede Entscheidung besteht aus zwei getrennten Aufträgen. Der Eingabeauftrag
gehört zum Server. Er erhält eine Kopie des für die Partie gesperrten
`GameState`, baut daraus mit `buildAiDecisionInput` das seitensichere KI-DTO
und verwirft den Zustand. Der Planungscode läuft in diesem Schritt nicht.
Der Hauptthread bleibt dabei für andere Partien frei.

Der anschließende Planungsauftrag enthält ausschließlich das seitensichere
KI-DTO und den laufenden KI-Speicher. Regelabfragen laufen über typisierte Nachrichten
gegen den vom Server gehaltenen, für diese Partie gesperrten Zustand.
Der Server übernimmt den fortgeschriebenen KI-Speicher und wendet das
Ergebnis in der Engine an. Eine Übergabe zwischen Threads erhält die
laufende Bindung des Zugplans. Der Workerfehler führt zum bestehenden
strukturierten Entscheidungsfehler.

Der Eingabeauftrag projiziert die Ereignisse je Entscheidung neu aus der
übergebenen Engine-Historie. Ohne Worker hält der Service pro Partie und Seite
die bereits projizierten Ereignisse vor und ergänzt nur neue Einträge.
Manuell und automatisch bestätigtes Undo setzen die Historie auf den
Zielzustand zurück und verwerfen das persistierte Portfolio. Nach dem
SQLite-Commit gibt der Server die Projektion, den laufenden KI-Speicher
und vorbereitete Entscheidungen frei. Partieabschluss und Schließen des
Servers geben diese Daten ebenfalls frei.
[Manuelle und automatische Undo-Pfade](../../../apps/server/src/multiplayer.ts)

### Idempotente Aktionsantworten

Nach erfolgreicher Sessionprüfung liefert eine bekannte Idempotenz-ID ihr
gespeichertes Annahme- oder Ablehnungsergebnis. Eine abgelehnte Quittung bleibt
abgelehnt und behält ihren Fehlercode; eine angenommene terminale Aktion bleibt
auch nach Spielende angenommen. Es wird keine zweite Transition ausgeführt.
Neue Actions werden weiterhin gegen Matchstatus, Spielerzeit und Enginezustand
geprüft. Fehlt einer gespeicherten Ablehnung ihr Pflichtfehlercode, scheitert
der Pfad mit `invalid_action_receipt` statt einer Erfolgsantwort.

### Kooperative Serverausführung

`chooseAiAction` und die einzelne Engineaktion laufen weiterhin synchron.
`runAiUntilNextHuman` führt höchstens 40 Schritte aus und gibt zwischen
abgeschlossenen Schritten mit einem Timerquantum von fünf Millisekunden an den
Ereignisloop ab. Dasselbe gilt für automatische Setupfortsetzungen. Die kurze
Schedulerpause gibt Socketarbeit Zeit zum Abschluss und ist unabhängig von
der Präsentation der KI-Aktionen.

Match-Lock und Update-Admission bleiben über den gesamten Batch gehalten;
Persistenz und Erfolgsantwort folgen nach dem bestehenden Commitvertrag.
Andere Matches und HTTP-Anfragen dürfen in den Zwischenräumen weiterlaufen.
Manuelle Matchlöschung nimmt die betroffenen Match-Locks in stabiler
Sortierreihenfolge und revalidiert ihre Storage-Vorschau darunter. Eine
inzwischen veraltete Vorschau scheitert sichtbar; eine Löschung kann einen
laufenden Batch nicht unterbrechen und später durch dessen Save rückgängig
gemacht werden.

### Lebensdauer des Prozessgedächtnisses

`releaseAiMatchRuntime(matchId)` gibt residente Portfolios, Portfolio-
Snapshots, Strategic Intent und Runner-Runpläne aller Seiten und Profile des
benannten Matches frei. Die Speicher halten ihre Matchzuständigkeit als
eigene Metadaten. Die Freigabe interpretiert keine opaken Cachekeys.
Das residente Portfolio übernimmt bei einer gebundenen Entscheidungs-ID
den vollständigen Scope vor dem Versions- und Seitensuffix.

Der Server gibt dieses Gedächtnis und vorbereitete KI-Debugentscheidungen
nach erfolgreicher terminaler Persistenz, nach Matchlöschung, nach akzeptiertem
Undo sowie beim Schließen seiner Runtime frei. Ein fehlgeschlagener Commit
löscht kein noch gültiges Liveportfolio. Andere aktive Matches einschließlich
ihrer Commitments bleiben unverändert. Persistierte Portfolios und benötigte
Trace-/Replay-Evidence werden dadurch nicht gelöscht.

Server und Simulation projizieren aus dem letzten erfolgreichen Engine-Event
einen aktorseitigen Ausführungsbeleg. Die Projektion bindet Partie, Seite,
beide Zustandsversionen, die ausgeführte Action und ihre Auswahlwerte.
Bei Engine-Zufall bindet die ausstehende Lease den ausgegebenen Quote.
Das aktorprivate Receipt bestätigt die gezogene Variante aus genau dieser
Kandidatenmenge. Ein bestätigter Zufallsschritt bildet eine Beobachtungsgrenze
für die Planung. Reguläre Aktionen schreiben das Commitment anhand des
gebundenen Steps fort. Die Lease bindet dazu die aktuelle Zustandsversion
und den side-sicheren Planning-Fingerprint. Eine Abweichung führt zur
Revalidierung am aktuellen Engine-Zustand.

Der Produktsimulator verwendet den in seiner `decisionId` gebundenen
`simulationScopeId` als Owner des Prozessgedächtnisses. Nach der Deckprüfung
gibt er ausschließlich diesen Scope vor dem Lauf und im `finally` frei.
Die Engine-`matchId` bleibt unverändert und bestimmt diese Freigabe nicht.
Der Simulationsharness prüft, dass fremde Liveportfolios und Strategic
Intent auch bei einem Abbruch vollständig erhalten bleiben.

Die Regressionen liegen in `action-idempotency.test.ts`,
`ai-batch-runtime.test.ts`, `ai-runtime-lifecycle.test.ts` und
`match-join-contract.test.ts` unter `apps/server/src/`.

## Debug-Ausnahme des lokalen Betreibers

Die private Betreiber-Buganzeige ist kein normaler Controller- oder
Spielerkanal. Sie darf die vollständige Hand der jeweils aktiven KI und deren
vollständige Zugplanung zeigen, niemals jedoch die Hand des menschlichen
Spielers. Diese Ausnahme erweitert weder AI-Input noch PlayerViews,
PublicEvents, öffentliche Replays, normale Netzwerkpayloads oder Logs.
