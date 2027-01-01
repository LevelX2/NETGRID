# Runner-Planowner: Aufgaben und Grenzen

Status: **aktuelle fachliche Verträge mit ausdrücklich offenen Fähigkeiten**  
Stand: 2026-12-11

Die [Ownerkarte](README.md#planowner-und-implementierungen) verbindet jede
registrierte Modul-ID mit ihrer Implementierung. Diese Seite definiert die
fachlichen Eingaben, Ziele, Bedarfe und Grenzen; der
[gemeinsame Planvertrag](planning-architecture.md) definiert Lifecycle und
Ausführungsbindung. Listen möglicher Phasen erläutern die Fachaufgabe, sie
sind weder zusätzliche TypeScript-Methoden noch eine Vollabnahme jeder Route.

**Ist und offene Reichweite:** `runner.opening_strategy` ist eine nicht registrierte
Modulidee. Die übrigen unten als produktiv gekennzeichneten Owner existieren;
ihre Route muss im aktuellen Zustand durch LegalActions und Quotes belegbar
sein. Registrierung allein zertifiziert keine vollständige Spielstärke.
Offene Domainfähigkeiten und ihre Abnahmegrenzen stehen in der
[Capability-Review](hidden-node-capability-review.md) und im
[aktuellen Arbeitsboard](../../activities/README.md).

`withinClassValue` und `stepValue` dienen der Plan- beziehungsweise
Routenrangfolge. Der TurnPlanner addiert beide Beiträge in ihrer gemeinsamen
Skalierung. Änderungen an dieser Zusammensetzung benötigen native
Konkurrenzgegenproben zwischen den Ownern; reine Summenassertionen ersetzen
keine fachliche Abnahme. Gleiche Zahlen allein belegen keine doppelt
beanspruchte fachliche Wirkung.

Für Wirtschaft (Finanzierungsbedarf), Handentwicklung, Informationsgewinn,
zentrale Server, Außenforts und laufende Runs übergibt
[`runnerAssessedCandidates`](../../../packages/ai/src/plans/runner-assessed-candidates.ts)
die bei der Bewertung ermittelten Kandidaten einmal an die Ausarbeitung der
Route. Zentrale Server und laufende Runs verwenden dabei bereits während
der Bewertung die vollständige Liste für den Siegnachweis im Archiv oder
den Vergleich eingeschränkter Run-Aktionen. Die Übergabe gilt innerhalb
derselben Bot-Entscheidung für dasselbe Signal und denselben
Scheduler-Kontext. Kandidaten und Ausschlüsse müssen unverändert sein.
Wechseln Angebotsliste, Spielseite, Zustandsversion oder Timingpunkt,
wird der gemeinsame Aktionsindex neu aufgebaut und der Vorschlag erneut
geprüft. Auch die Entdeckung und jede neue Bewertung prüfen den Vorschlag
erneut. Bei einer offenen Auswahl prüft das Modul die aktuell wählbaren
Optionen auch bei der Ausarbeitung der Route.

## 1. `runner.opening_strategy`

**Klasse:** `bounded_sequence`
**Rolle:** Opening-/Setup-Vordergrund
**Status:** offene Modulidee; nicht als eigener Owner registriert.

Zweck:

- erste strategische Linie aktivieren;
- notwendige Basis-Coverage, Economy oder Engine priorisieren;
- nach erfolgreichem Opening in normale Kampagnen übergeben.

Die Mulligan-Entscheidung selbst gehört nicht in dieses normale Planmodul.
Sie wird durch einen einmaligen, deckstrategischen Opening-Resolver mit
eigenen LegalActions und Abschlussbedingungen getroffen. Dessen Ergebnis fließt in die normale Portfolio-Discovery ein. Ein eigener
Opening-Plan ist nicht implementiert.

Die Startbewertung zählt die aktuellen Rollen `build_rig` und
`memory_support` als Setup. Sie verwendet damit dieselbe Rollensprache wie
die Kartenmetadaten; eine vorhandene Aufbau- oder Speicherkarte wird nicht
wegen einer älteren Rollenbezeichnung übersehen.

Zweckgebundene Credit-Pools allein zählen nicht als eigenständige
Startökonomie. Ihre spätere Nutzung setzt einen passenden Verbraucher voraus;
dessen Einkommen oder Kartenziehen zählt separat. Eine Quelle mit zusätzlichem
unabhängigem Einkommen oder Kartenziehen behält diesen Nutzen. Die Bewertung
ändert keine Kartenrolle und keine Kostenregel. Der native Setup-Nachweis in
`evaluation/runner-opening-economy.native.test.ts` bindet die gewählte
Mulligan-Option an die aktuelle Engine-Choice und prüft Einkommen und
Breaker-Abdeckung als Gegenfälle (SP-828).

Der Plan endet, sobald:

- die deckstrategisch notwendige Startfähigkeit vorhanden ist;
- eine dringende Response übernimmt;
- oder die Opening-Phase ausdrücklich abgebrochen wird.

## 2. `runner.pressure_central`

Beim letzten Klick kann ein kostenloser Stopp vom vorigen Runnerzug noch
als beobachtet gelten. Dafür muss die öffentliche Ereignisfolge lückenlos
den Basisrun, das kostenlose Rez und das Runende durch genau diese
Subroutine belegen. Dazwischen darf der Konzern nur die später vollständig
für die Umlenkungen ausgegebenen Credits beschaffen, regulär ziehen und
gegebenenfalls abwerfen. Jede Umlenkung braucht ihre öffentliche Zahlung,
die sichtbare Quelle und ein belegtes Runende. Die eng begrenzte Prüfung in
`central-probe-outcome.ts` gilt bei einer unbekannten, ungedeckten
ICE-Position, unbekanntem Zugriffsertrag und leerer Konzernkasse. Sie
erschließt keine verdeckte Kartenidentität. Bei Lücken oder zusätzlicher
Wirkung bleibt die erneute Probe verfügbar.

Wenn der Runner die erste Karte in F&E liegen lässt und bei einem späteren
Zugriff desselben Runs eine tiefere Karte stiehlt oder trasht, bleibt die
Entscheidung über die erste Karte gültig. Voraussetzung ist die weiterhin
bekannte, unveränderte Spitze. Neue Informationen, eine größere Zugriffstiefe
und veränderte Finanzierung werden eigenständig bewertet.

Nach einem Runnerzug mit ausschließlich mindestens drei Basis-Credits oder
einer Ziehaktion und mindestens zwei Basis-Credits darf der Zentralplan
einmalig einen teureren Erkundungsrun prüfen. Dieselbe öffentliche Zugfolge
begründet die bestehende begrenzte Handentwicklung. Die Prüfung gilt vor dem
ersten Run des Zuges für einen direkt ausführbaren Basisrun auf HQ oder F&E
mit genau einem unbekannten ICE und erfüllter Prerun-Reserve.
Reine Tag-Effekte bleiben in der Gefahrenliste sichtbar. Sie sperren die
Probe nur dann nicht, wenn der konkrete Pfad für jeden Effekt eine
bezahlbare Abwehr verbucht und weder Tags noch andere offene Risiken des
bekannten Wegs verbleiben. Gemischte Folgen und unvollständige Angaben
bleiben gesperrt. Nach den bekannten Kosten müssen die geschützte Reserve,
der Prerun-Bedarf und das Sättigungsziel der Economy weiter gedeckt sein.

Für diese Probe ermittelt `runnerSurplusProbeReserve` den Betrag, der
nach der bekannten Strecke verfügbar bleiben soll. Bei belegten Remotes,
fehlendem Ziel, unvollständiger Abdeckung oder ungeklärtem Weg gilt weiter
das Economy-Ziel plus drei Credits. Für leere geschützte Forts mit
einsatzfähiger Abdeckung von Wall, Code-Gate und Sentry zählt der teuerste
bewertbare Basisweg. Die Zielbewertung berücksichtigt sichtbare
Begegnungsverstärkungen. Je unbekanntem ICE kommen drei Credits hinzu,
insgesamt höchstens neun. Für eine mögliche Wartung wird der höchste
gedruckte Reparaturpreis der aktiven Breaker einschließlich eines
Basiscredits je Reparaturklick angesetzt.

Das Modell reserviert den vierten Klick des nächsten Runnerzugs für
den Angriff. Drei mögliche Basiscredits gleichen den Risikozuschlag
von drei für den Zentralrun aus. Es rechnet weder mit Restklicks noch
mit einem zweiten Folgezug. Diese Schätzung verspricht keinen Zugang.
Das Economy-Ziel, mindestens zehn Credits, die geschützte Liquidität
und der Prerun-Bedarf bleiben Untergrenzen. Die Berechnung ändert weder
den Sparauftrag noch das Ziel für die Handentwicklung.

Die Zulassung `runner_central_surplus_probe` gehört zur konkreten Route.
Sie eröffnet keinen Finanzierungsauftrag und verspricht keinen Zugriff.
Handpuffer, Schadensschutz, erneute Prüfung im Runfenster und die
Zugriffskadenz bleiben verbindlich. Der native Test
`surplus-probe.native.test.ts` variiert die verfügbare Liquidität und den
vorherigen Zug bei derselben legalen Runaktion. Er verfolgt auch einen
und zwei bezahlte Tag-Breaks bis zum Zugriff und prüft das Replay.

Die geprüften Wartungsfenster-Listen verwenden `deck-tactics.ts`. Die KI
prüft die Quell-ID, den versionierten Hash der Standardliste und die
mechanischen Fähigkeiten. Private Kopien und geänderte Listen behalten die
automatische Analyse. „Umweg übers Archiv“ bevorzugt die Kombination aus
Bergung und HQ-Aufklärung bei einem kostenfreien, sicher bewerteten Run
ohne konkurrierendes Agendaziel.

Ein vollständig bekannter, bereits finanzierter Zugriffspfad ohne offene
ICE-Folgen darf seine laufende Entwicklungsreserve verwenden. Nach den
Engine-gequoteten Zahlungen bleiben der Mindestkreditboden, die aktuelle
Notfallreserve, eine ausdrücklich gebundene Routenreserve und die Prerun-Quote
maßgeblich. Das gewünschte spätere Auffüllziel wird nicht als zweite Zahlung
verlangt. HQ und R&D erhalten für eine so zugelassene aktuelle Zugriffsroute
dieselbe Ausführungszulassung; ein bezahlbarer HQ-Pfad wird nicht pauschal
auf einen kostenlosen Run zurückgestuft. Ein nur möglicher künftiger
Remote-Scorepfad sperrt normalen R&D-Druck nicht über eine zusätzliche
Runwayreserve. Sichtbare und akute Fristen behalten ihren bestehenden Vertrag.
Die API-Checkpoints und nativen Gegenfälle in `human-1bb4-planning.test.ts`
und `human-1bb4-native.test.ts` prüfen Zulassung, tatsächlich bezahlten Bruch,
Mindestliquidität, unbekanntes ICE und Replay.

Öffentlich aufgedecktes, weiterhin gebundenes ICE ist kein neuer unbekannter
Informationskontakt. Die gemeinsame Runzielquote konsumiert die von der
Engine freigegebenen `runnerKnownIceRezQuotes` durch das strenge KI-DTO.
Ein bezahlbarer fester Rez wird als einzelne bedingte Antwort mit dem
bekannten gerezzten Restpfad bewertet. Mehrere einzeln bezahlbare Antworten
werden nicht zu einer angeblich gemeinsam finanzierten Corp-Linie addiert.
Bei einem Basisrun vor Runbeginn gegen ein einzelnes beobachtetes ICE mit
wählbarem Untertyp liefert die Engine für jede öffentlich finanzierbare
Variante eine eigene Projektion (`runnerSubtypeRezQuotes`). Die KI prüft
beide Bindungen und bewertet den ungünstigeren Pfad. Ein vor dem Run
gewählter Breaker-Untertyp kann dabei nicht erst nach Kenntnis der
Corp-Entscheidung geändert werden. Fehlt für eine bezahlbare Variante
die aktuelle Projektion, bleibt der Zugang unbekannt.
Die gegnerische Rezentscheidung bleibt eine Informationsgrenze. Ohne aktuelle
vollständige Quote lautet der Pfad `unknown_post_rez`; eine gedruckte Stärke
oder ein Ersatzpreis beweist keinen freien Zugang. Reicht das öffentliche
Corp-Guthaben für den bekannten Rez nicht, entsteht daraus keine belegte
Sperre. Der native Aufdeck-/Run-Test prüft beide Geldgrenzen, Hidden Info,
StateHash und Replay; Match 1364d7f8d93744eb D31 ist der historische Befund.

Die gemeinsame Run-Projektion validiert gebundene Fähigkeiten über den
vollständigen kanonischen Fähigkeitskatalog. Nur die Familie `abilities`
liefert dabei gewöhnliche `make_run`-Effekte. Verzögerte Runs anderer Familien
behalten ihren Fachowner und ihre Choice-/Zielbindung; eine gültige solche
Fähigkeit ist keine fehlende Aktionssemantik. Unbekannte oder widersprüchliche
Fähigkeitsbindungen scheitern weiterhin geschlossen.

Run-Metadaten behalten beschränkte Serverziele bei: Ein nur auf HQ oder R&D
zulässiges Run-Event ist kein allgemeines Remote-Werkzeug. Bedingter
Mehrfachzugriff bleibt als eigene, an die kanonische Fähigkeit gebundene
`conditionalAccessBonus`-Tatsache erhalten. Eine erst während des Runs zu
erfüllende Überlastungsbedingung ist kein bereits verfügbarer Mehrfachzugriff;
abgeflachte Kartensignale dürfen daraus keinen sicheren unmittelbaren
Zugriffsertrag machen. Ein normaler unbedingter Mehrfachzugriff bleibt erhalten.

Ein direkter Run mit unverhinderbarem Schadenspreis gehört weiterhin dem
Runowner; er benötigt keinen zusätzlichen Finanzierungsparent allein wegen
seines Selbstschadens. Die LegalAction erhält Schadensmenge und
Unverhinderbarkeit auch im KI-DTO. Die Runbewertung zieht den gespielten
Handkartenträger und den Schaden vor ihrem Handpuffer ab; ein sicher
tödlicher Preis sperrt diese Route. Die aktuelle Schrittprojektion bindet
den Preis an Action, Quelle und StateVersion und vergisst nach dem zufälligen
Schadensabwurf die Handidentitäten. Reine On-Play-Runs führen einen exakt
bekannten Ziehwert von null, damit ihr Kartenverbrauch auch ohne Einkommen
projizierbar bleibt. Selbstschaden als Finanzierung behält seinen bisherigen
gebundenen Parent. Der native Run-/Flatline-Test liegt unter
`packages/ai/src/runtime/through-the-sparks.native.test.ts`.

Die gemeinsame Runzielquote reicht das aktuelle `traceRulesProfile` an die
bekannte ICE-Pfadanalyse weiter. Classic darf dort weder die gedruckte
Trace-Stärke als offene Grundstärke noch bloße Runner-Credits als Link
verwenden. Der aktuelle Runpfad erhält Profil und öffentlichen Run-Linkbonus
über `currentRunPathContext`; Neuplanung und Fortsetzung behalten damit
dieselbe Regelsemantik. Dies verändert keinen Informationszweck oder dessen
Budgetgrenze.

Bei direktem Angriff auf HQ oder R&D ohne bestätigtes Agendaziel prüft
die Runzielbewertung den ersten gerezzten ICE-Kontakt vor dem Start. Trägt
eine noch nicht gewürfelte Breakerstärke den Zugang, quotiert sie den
öffentlichen Mindestwurf für die erste Core-Subroutine mit verfügbaren
Break-Zahlungsmitteln und Prävention. Tödlicher Core Damage sperrt den
Angriff bereits vor dem Stärkewurf. Die Quote gilt für Basisruns und direkt
startende Events in der Hauptaktion. Belege sind Paarung 937, Runde 1 G10/D340
sowie Runde 2 G15/D241 und G19/D259. Ein ausreichend starker Mindestwurf und
verfügbare Schadensprävention erhalten die ursprüngliche Zugriffsquote.

Bei Central Pressure ist eine vorhandene Liste von `runActionIds` verbindlich.
Eine leere Liste lässt keine Runroute zu. Nur ohne diese Liste wird eine Route
über Server und gegebenenfalls Kartenquelle zugeordnet.

Eine erreichbare Zentralstrategie kann einzelne ihrer gebundenen Runaktionen
weiterhin ausdrücklich ausschließen, etwa wegen der Reserve nach diesem
konkreten Run. `runActionExclusions` bleibt auch bei positivem Serverwert und
vorhandener Action-ID maßgeblich. Der Zentralowner überträgt diesen exakten
Ausschluss in die Disposition; die Erreichbarkeit einer finanzierten
Geschwisterroute hebt ihn nicht auf. Die native Paarung-1010-Regression prüft
eine Mehrzugriffs-Aktivierung neben einem Credit-plus-Run, die erhaltene
finanzierte Route und die eindeutige Dispositionszuständigkeit.

Entsteht für eine Zentralroute kein Drucksignal, prüft derselbe Owner den
aktuellen gequoteten Run trotzdem auf Nichtproduktivität. Das gilt für
Basisruns und aktivierte Kartenfähigkeiten mit kanonischem
`direct_start_run` gleichermaßen. Eine durch ihre eigene Vorabreserve
abgelehnte Kartenrun-Variante bleibt damit ausdrücklich beim Zentralowner;
eine finanzierte Geschwisterroute wird dadurch nicht ausgeschlossen. Action,
projiziertes Ziel und tatsächliches Zugriffsziel müssen exakt übereinstimmen.
Die native Regression in `unbound-card-run-disposition.native.test.ts` prüft
den unbekannten ICE-Pfad im letzten Klick, die volle KI-Auswahl mit legalen
Konkurrenzaktionen und die anschließende Engine-Anwendung.

Auch eine finanzierte aktivierte Direktrun-Alternative erhält dieselbe
actiongenaue Disposition wie ein Basisrun, wenn sie nicht zur aktuell
zugelassenen Druckroute gehört. Eine positive Pfadquote allein erzeugt keine
zweite Planautorität. Aktive Routen und unabhängig gebundene Runfenster bleiben
erhalten; LegalAction, Projektion und Zugriffsziel teilen denselben Matcher.
Der native Gegenfall prüft die inaktive und die aktive Variante desselben
finanzierten Kartenruns.

Begegnungs- und Umleitungsvergleiche lesen bekannte zentrale und entfernte
Zugriffswerte über `runtime/runner-known-access-payoff-context.ts`. Der Adapter
führt beide Varianten zum vorhandenen jeweiligen Payoff-Owner zurück;
Run-Window-Module importieren diese Auswerter nicht direkt. Bedingtes Guthaben,
Rig und tatsächliches Zugriffsziel werden unverändert mitgegeben.

Die Zugriffskadenz bindet Karten- und Choice-Runs über den öffentlichen
`ResolvedGameEffect.start_run`, normale Runaktionen über ihren primären
`start_run`-Vertrag. Bei einer Umleitung zählt das tatsächliche Zugriffsziel,
nicht automatisch der angegriffene Server. Ein Trash oder Steal wird demselben
Zugriffsziel zugeordnet. Fehlende oder unvollständige Runbindungen bleiben
fail-closed; Labels und Kartennamen ersetzen sie nicht. Paarung 644 D53 prüft
den Engine-Aktionspräfix, DTO, die Umleitung HQ → R&D und den unveränderten
Central-Owner für einen bezahlbaren bekannten Agenda-Zugriff.

Beim Vergleich gewöhnlicher Zugriffe auf dieselbe unbekannte Zentralzone
zählt das tatsächliche Zugriffsziel auch bei unterschiedlichen Eintrittsservern.
Ein vollständig bezahlter Pfad ohne offene ICE-Wirkung kann eine gleichwertige
Route ablösen, wenn er mehr liquide Credits schützt oder bei bedingtem Zugriff
mindestens so viel Geld wie die Alternative nach ihrer Vorabreserve übrig
lässt. Nur für diesen Vergleich darf der sichere Pfad die allgemeine
Entwicklungsreserve einsetzen. Mindest-, Notfall- und gebundene Contest-Reserven
bleiben erhalten. Ein bloß möglicher Gratis-Trash rechtfertigt die schlechtere
Route bei Unterschreiten dieser Reserven nicht. Konkrete Zusatzwirkungen und
Mehrfachzugriffe bleiben eigenständige Angebote. Die gewöhnliche Zulassung
für Handpuffer, Deckung und Zugriffskadenz gilt auch für den bevorzugten Pfad.
Match 5a983612 D60 und D77 prüfen Direktzugriff und Bypass über die gespeicherten
Engine-Quotes.

### Passagebedingung installierter Runerträge

Engine und Runzielbewertung verwenden `successfulRunVirusTriggerMatches`
aus dem gemeinsamen CardSpec-Vertrag. Serversektor und `requiresPassedIce`
bleiben an die konkrete Virusquelle gebunden. Die Runbewertung berücksichtigt
die Passage des bewerteten Erfolgspfads; im laufenden Run erhält sie
zusätzlich den öffentlichen Engine-Beleg `hasPassedIce` durch den strengen
DTO. Der Beleg bleibt gültig, wenn passiertes ICE später das Spiel verlässt.
Unbekannte künftige ICE-Bewegungen begründen keinen sicheren Passagebonus.
Counteraufbau und davon abhängiger Purgedruck teilen dieselbe Zulässigkeit.

`central-pressure/successful-run-passage.native.test.ts` prüft den vollständigen
Run ohne ICE mit null Bonus und null Chaos sowie den echten unrezzten
ICE-Pass mit anschließendem Counter. PlayerView, DTO, native Anwendung,
Replay und Hash gehören zum Nachweis; eine bloße Hintbedingung genügt nicht.

Die persistente Corp-Pool-Rezregel verwendet positive ganzzahlige
`perCounters` und unabhängig davon nichtnegative ganzzahlige
`creditsPerGroup`. CardSpec-Validator, Engine und Hintcompiler teilen
`isCorpVirusRezCostRule`; es gibt keine Begrenzung auf 2:1. Der Pool behält
eine eindeutige kanonische Regel unabhängig von installierten Quellen.
Vollständige Gruppen werden einmal beim Rez verbraucht, auch bei Preis null;
der Rest bleibt erhalten. Reguläre Cards- und Engine-Regressionen sowie die
Hintprüfung decken andere Gruppengrößen, Preise und null ab.

Die native Kombination mit Code Viral Cache führt echte Seitenzüge und die
Purge-Aktionsschuld fort. Das vorübergehende Runner-Auswahlfenster speichert
den ursprünglichen Actor in `virusPurgePreservation` und stellt ihn nach der
Counter-Erhaltung wieder her. Eine Fixture darf diesen Übergang nicht durch
manuelles Umschalten der Phase oder aktiven Seite ersetzen.

### Projektion optionaler Erfolgsalternativen

`boundMakeRunEffect` liest Ersatzwirkung, Creditgewinn, Creditverlust,
Creditbedingung, Tags und Sichttiefe aus genau der kanonisch gebundenen
Make-Run-Fähigkeit. Der Capability-Key ist ihre Identität und keine
Mechanik-Whitelist. Widersprüchliche Payloadparameter oder Fähigkeitsbindungen
scheitern geschlossen. Strukturierte direkte Engine-Runangebote behalten
ihre eigenen Angebotsfakten; globale Karten-Hints ergänzen keine Erträge
einer anderen Fähigkeit.

`runnerRunProjectionPreservesNormalAccess` und die tatsächliche Erfolgswahl
verwenden denselben fachlichen Alternativvergleich. Der gemeinsame
`scoreForPayoff` liefert dafür auch den Grundwert unbekannter Zugriffe;
fehlendes Wissen bedeutet keinen bewiesenen Zugriffswert von null.
Ein bekannter Agenda- oder nützlicher Root-Zugriff bleibt erhalten. Bei
Creditwahl enthält der Runwert nur diesen bedingten Ertrag, keine normalen
Zugriffe oder installierten Mehrfachzugriffsboni. Bei Zugriffswahl erhält er
keine alternativen Credits. Die spätere Auszahlung finanziert keinen früheren
Event-, Begegnungs- oder Runpreis.

`runnerCardRunHasVisibleDifferentialPayoff` erkennt einen ungewählten
Creditersatz nicht als Zusatznutzen. Der bestehende Central-Owner kann daher
für dieselben Zugriffe den günstigeren Basis-Run wählen und die Karte
behalten. Erfolgswahl, Ressourcenprojektion und Fortsetzung bleiben an den
tatsächlichen Root, Executor, Run, aktuelle Action und StateVersion gebunden;
der Payloadresolver kopiert nur die gebundenen Options-IDs.

`runtime/optional-run-credit-replacement.native.test.ts` prüft den realen
Basisweg, bekannte Root-Zugriffe, profitable vier- und sieben-Credit-Runs,
fehlende Vorabfinanzierung, widersprüchliche Bindungen und den vollständigen
Start-bis-Choice-Pfad mit DTO, Planbindung und Replay. Die bestehenden nativen
Enginefälle sichern den Ersatz aller Zusatz-/Root-Zugriffe und den Verzicht.
Die öffentliche Erfolgswahl nennt Quelle, Fort und tatsächliche Alternative;
der gemeinsame Chronikpfad zeigt Beginn und beide Ergebnisse in DE/EN/FR aus
beiden Sichten.

Die Installation eines Zugriffspayoffs erhält am letzten verfügbaren Klick
denselben bereits erreichten Handboden wie die allgemeine Handentwicklung.
Der Zentralparent und die allgemeine Handentwicklung konsumieren dafür dieselbe
gebundene `persistentInstallEvaluation.handAfterInstall` und den aktuellen
Defense-Puffer. Eine neutrale Wirtschaftsprojektion ohne verlässlichen
Kartenverbrauch ist kein Beleg für eine handneutrale Installation. Eine
fehlende exakte Installationsquote eröffnet diese letzte Vorbereitung nicht. Zusätzliche
Handkarten oberhalb des Bodens und Vorbereitung mit weiterem normalen Klick
bleiben zulässig. Paarung 633 D53 sichert den nativen HQ-Interface-Pfad ab;
der zusätzliche Draw beweist keinen Sieg gegen eine verdeckte Schadensfolge.
Auch bei bereits unterschrittenem empfohlenem Boden bleiben die schon
aufgebauten Handkarten erhalten; es entsteht kein unerfüllbarer neuer Handzwang.

Eine Runroute mit ersetztem Kartenzugriff erhält weder den normalen
Multiaccess-Ertrag installierter Karten noch eine terminale Agenda-Zugriffs-
Ausnahme. Ein privater R&D-Blick behält seinen Informationszweck und dessen
bestehende Zulassungsgrenzen. Die ausdrücklich bedingte Corp-Credit-Ersetzung
behält normalen Zugriff, wenn ihre Enginebedingung nicht erfüllt ist.
Eine Karte mit ausschließlich aktivierten Runstartfähigkeiten liefert keinen
passiven Bonus für eine andere Runaktion; ihr Nutzen bleibt an die tatsächlich
gewählte Fähigkeit gebunden. Echte installierte Zugriffseffekte und sinnvolle
Informationsrouten bleiben separat bewertbar.

Für den Zugriffsersatz durch Abriss gerezzter Fort-ICE bindet die Engine
den Make-Run-Effekt an die konkrete Startaktion, das Ziel, die aktuell
zulässigen gerezzten ICE und die fälligen Tags. Die Anzahl kann trotz sichtbarer
gerezzter ICE null sein (Fortschutz). Aktionsquote und aktuelle Runquote
prüfen die gebundene Anzahl gegen die sichtbare Obergrenze, nicht auf
Gleichheit. Eine Teilmenge ohne Zielidentitäten belegt keinen vollständig
freien Folgepfad. Die Runbewertung erhält nur bei vollständiger Deckung den
belegten ICE-Pfadaufwand ohne gesonderte Run-Maut als mögliche Ersparnis,
vergleicht Eventpreis und Standardaufwand zur Tag-Bereinigung und lässt
sonstige Run-Kosten und Folge-Rezzes offen. Die Auswertung schreibt keine späteren unbekannten
Rezzes oder mehrere zukünftige Läufe gut. Der ersetzte Zugriff erhält
keinen Agenda-, Multiaccess- oder Contestwert.

Auch innerhalb derselben Zielservergruppe gilt die Informationszulassung
pro konkreter Runaktion. Ein zugelassener normaler Zugriff überträgt seinen
Zweck und seine terminale Zugriffsausnahme nicht auf einen daneben angebotenen
reinen Informationslauf. Dessen eigener gequoteter Pfad muss die bestehenden
Informationsgrenzen erfüllen; eine Ablehnung bleibt an der Action sichtbar.

Ein endlicher Run-Creditpool begründet keinen Zusatznutzen, wenn dieselbe
aktuelle Route ohne Karte erreichbar ist und danach ebenso viele allgemeine
Credits übrig bleiben. Die gemeinsame Nutzenprüfung vergleicht die gebundenen
Runquotes; noch unbekanntes ICE behält seine ausdrücklich unsichere
Finanzierungswirkung. Nachträglicher Eigenschaden ist ein Preis und niemals
ein positiver Karteneffekt. Central, Remote und Coverage verwenden denselben
Nachweis. Native Paarung-552-Zustände sichern drei kostenlose Gegenrouten
sowie zwei erhaltene echte Finanzierungsrouten ab.

Ein Kartenrun mit zusätzlichem gedrucktem ICE-Rezpreis besitzt nur dann diesen
Zusatznutzen, wenn auf seinem tatsächlichen Zielpfad noch ungerezztes ICE liegt.
Bereits gerezzte ICE werden während desselben Runs nicht erneut bezahlt.
Central, Remote und Coverage verwenden dafür denselben planlokalen
Funktionsnachweis; bei gleichzeitig zugelassenem gleichwertigem Basisrun
rechtfertigt dieser wirkungslose Aufpreis keinen Kartenverbrauch oder
zusätzlichen Run-Klick. Andere echte Bypass-, Mehrfachzugriffs- und
Informationswirkungen behalten ihren eigenen Nachweis.

Das Zufallsbreaker-Risiko gilt für jede konkrete Runaktion, einschließlich
Kartenruns. Die gemeinsame Runbewertung verwendet die Hand nach den
tatsächlichen Aktionskosten und die bereits gequoteten vollständigen und
stabilen Pfade derselben Aktion. Run-Creditpools, Bypass und
Breaker-Einschränkungen bleiben damit an die konkrete Route gebunden. Ein
Basisrun mit ausreichender Handreserve legitimiert keinen Kartenrun, dessen
Kartenverbrauch den späteren Breakversuch ausschließt. Central und Remote
verwenden diese Risikofakten innerhalb ihrer bestehenden Zulassung;
notwendige Vorbereitung bleibt beim vorhandenen Defense-/Recovery-Owner.
Der native Paarung-690-Checkpoint sichert die Ablehnung bei zwei Handkarten,
die erhaltene Route bei drei Handkarten nach Kosten und die tatsächliche
Übergabe an Defense/Recovery ab.

Die gemeinsame Runquote trennt mögliche Trace-Effekte von der nach bezahlter
Abwehr verbleibenden Gefahr. Garantierte Break-, Link- oder Cancel-Kosten
bleiben im vollständigen Pfadbudget; die ursprünglichen Gefahrenrecords
bleiben als Diagnose erhalten. Der aggregierte Gefahrenabzug und erwartete
Tags enthalten nur unvermeidbare Restwirkungen. Bereits vollständig
finanzierte Abwehr darf die Central-/Remote-Konversion nicht zusätzlich als
unabgewendete Gefahr entwerten. Bei mehreren Traces bleiben der verbrauchte
Pool und eine anschließend unbezahlbare Wirkung getrennt sichtbar. Ein zur
Hand zurückkehrender Breaker steht nach seinem bezahlten Bruch auch für
weitere Trace-Subroutinen desselben ICE nicht mehr zur Verfügung. Native
Paarung-519-Kontrollen sichern Finanzierung, fehlende Coverage, gebundene
Planroute und tatsächlichen AI→Engine-Zugriff mit identischem Replayhash ab.

Das Pfadbudget führt neben den während des Runs verfügbaren Credits die
allgemein verfügbaren `traceEligibleCredits` als eigenes Teilkonto. Temporäre
Run-Credits und Bad-Publicity-Run-Credits dürfen Breaker und zulässige
Run-Kosten finanzieren, aber keine Trace-Gebote oder allgemeinen Link- und
Cancel-Aktivierungskosten. Echte allgemeine Einnahmen erhöhen beide Konten;
Run-Zahlungen verbrauchen zuerst das beschränkte Geld. Trace-Zahlungen
belasten das allgemeine Teilkonto unmittelbar. Mehrere Trace-Subroutinen und
aufeinanderfolgende ICE konsumieren denselben Ledger. Dedizierte, von der
Engine projizierte Trace-Pools bleiben zusätzlich verwendbar.

Die Engine-Zahlungsanweisung `set_hosted_credit_reservation` ist als
Bedienaktion bekannt. `runner.credit_bank` klassifiziert sie ausdrücklich
als nicht produktiv und erhält die Nutzeranweisung; kein autonomer Plan
führt diesen Schalter aus. Reservierte
endliche Breakercredits tragen in der side-sicheren `CounterCreditPool`
`reserved: true`. `visible-run-credit-facts.ts` und der gemeinsame
Runpfad-Budgetproduzent `visible-run-credit-budget.ts` schließen sie aus
aktuellen und zukünftigen Zahlungsbudgets aus. Die sichtbare Markermenge
bleibt erhalten; `input-dto.ts` bewahrt den Status an der KI-Eingangsgrenze.
Die bestehenden Run-Owner entscheiden weiter anhand
dieser Fakten; es gibt keine automatische Freigabe als Ersatzroute.

Enthält der Trace-Erfolg ausschließlich eine feste Anzahl Tags, kann die
Pfadquote zusätzlich sichtbare, bereits installierte Tag-Vermeidung ansetzen.
Allgemeine Credits finanzieren wiederholbare Zahlungen. Eine reine
Tag-Vermeidungsquelle mit Trash-Kosten ist über alle Subroutinen und ICE
hinweg nur einmal verfügbar. Die Quote bewertet die verbleibenden Tags und
lässt unabhängige Folgen der Subroutine bestehen. Das spätere
Prevention-Fenster wird aus den dann legalen Engine-Aktionen aufgelöst.

Bezahlte Vorbereitung vor dem Run, etwa ein Subtypwechsel, benötigt bereits
verfügbares allgemeines Geld. Ihre Zahlung vermindert das Gesamtbudget und
das allgemeine Teilkonto gemeinsam, bevor Break- und Trace-Alternativen
bewertet werden. Run-Credits dürfen diese Vorbereitung weder finanzieren
noch nachträglich als allgemeines Trace-Geld erscheinen.
Eine nur erwogene Morphing-Tool-Variante darf keinen widersprüchlichen
Trace-Ledger erzeugen. Ungültige eingehende Teilkonten scheitern weiterhin
sichtbar. Die aktuellen nativen Modelle in
`runtime/meta-583-morphing-budget.native.test.ts` prüfen beide Wechselrichtungen,
die tatsächliche Vorbereitung, Brechzahlung und den Agenda-Zugriff im selben
Zug einschließlich DTO und Mischbudget. Vorabkosten benötigen allgemeines Geld;
der anschließende bekannte Remote-Pfad verwendet die gemeinsame sichtbare
Zahlungsprojektion. Steal- und Trashpreise konsumieren ausschließlich deren
allgemeinen Restbetrag. Noch verfügbare Run-Credits erzeugen weder einen
negativen Geldrest für einen bereits bezahlten Pfad noch zusätzliches Zugriffsgeld.

Der vollständige Runpfad bewahrt gequotete quelleerhaltende und konsumierende
Breaks als getrennte Alternativen. Ein lokal billiger optionaler Bruch darf
die einzige spätere ETR-Abdeckung nicht verschwinden lassen. Pflichtbrüche
werden vor dem Feuern ungebrochener Subroutinen bezahlt; Creditverluste werden
anschließend am tatsächlichen allgemeinen Restgeld gekappt. Sie verbrauchen
weder zweckgebundene Run-/Breaker-Credits noch aktivieren sie Bankguthaben.
Der aktuelle Encounter-DFS führt verbrauchte Überlastungsquellen im Zustand,
Besuchsschlüssel und Folgerig mit. Pfadadmission und ausgeführter Run-Window-Step
verwenden dadurch dieselbe Quellenverfügbarkeit. Coverage-Reparatur erhält
keinen davon unabhängigen Vorrang oder Ersatzpfad.

Die Pump-Vorprüfung darf eine bereits legale Bruchaktion nur bei ausschließlich
gequoteten Kreditkosten als vorhandenen direkten Normalbruch behandeln.
Einmalige Quellen-, Wartungs- oder Markerkosten ersetzen nicht den regulären
Bruch, den zusätzlich bezahlte Stärke für spätere Subroutinen ermöglicht.
Die vollständige Budget- und Fortsetzungsprüfung bleibt danach erforderlich.

Die gemeinsame Encounter-Zahlungsquote erfasst auch einen aktuell legalen
endlichen End-Run-Bruch mit anschließendem reinem Kreditverlust. Sie bezahlt
zuerst die wirkliche Bruchaktion, kappt danach den Verlust am allgemeinen
Restgeld und führt die verbrauchte Quelle im Folgerig mit. Nur eine vollständig
gebundene sichere Fortsetzung erhält denselben Kostenvergleich wie ein
vollständiger Normalbruch mit Pump. Full-Break-Pflichten, andere ungebrochene
Wirkungen und ein unbelegter Restpfad erlauben keinen solchen Zahlungsbeleg.
Der bestehende Run-Owner entscheidet weiter über Zulassung und Auswahl.

Die Finanzierungsquote einer sichtbaren Tracegefahr vergleicht ausschließlich
allgemeinen Geldbedarf mit dem dafür verfügbaren Geld. Basislink ist Stärke,
kein Credit. Eine Belohnung nach erfolgreicher Abwehr senkt die Nettokosten,
bezahlt aber nicht das vorangehende Gebot. Der bestehende Hazardproducer
liefert dafür die fehlende allgemeine Vorabzahlung einer sicheren gequoteten
Link-/Gebotsroute; dedizierte Trace-Pools sind bereits abgezogen. Fehlt diese
Quote, rekonstruiert der Remote-Consumer sie nicht aus Stärke oder Nettopreis.

Eine abgeschlossene Pfadquote liefert diesen Ledger im
`creditBudgetAfterPath`; Nachlauf- und Zugriffsbudgets übernehmen daraus das
verbleibende allgemeine Geld. Sie rekonstruieren es nicht aus einer pauschalen
Ausgabenreihenfolge. Ein fehlender Ledger für einen abgeschlossenen Pfad oder
ein ungültiges explizites Teilkonto scheitert sichtbar. Ein einzelner
numerischer Budgetwert bezeichnet ausdrücklich nur allgemeine Credits.
Pump- und Breakprüfung übernehmen eine ausdrücklich blockierte Restpfadquote auch
dann, wenn darin keine bekannte ICE bewertet wurde: Eine öffentliche
Fort-Passgebühr kann bereits vor oder nach unbekanntem ICE unbezahlbar sein.
Dieser abgebrochene Pfad besitzt keinen abgeschlossenen Credit-Ledger. Erst
eine erreichbare Restpfadquote darf ihr allgemeines Restgeld für die weitere
Runbewertung liefern; unbekannte ICE werden dadurch nicht als bekannt bewertet.
Der gemeinsame Budgetproduzent projiziert erneuerbare öffentliche Rig-Pools
nur bei ausdrücklich gewähltem `next_runner_turn`-Horizont aus der
Engine-Auffüllquote. Der Standard und aktive Runs behalten aktuelle Mengen.
Kapazität ersetzt einen erschöpften Betrag, ohne Zweckbindungen, Stealth-
Quellkonten oder Hosting zu verlieren; sie wird nicht zu allgemeinem Geld.

Im aktiven Run übernehmen Encounter-, Pump-, Restpfad-, Fortgebühren- und
Informationsgrenzen-Quotes den aktuellen Engine-Pool
`runnerRunTemporaryCredits.remaining` zusammen mit den Bad-Publicity-Credits.
Der Runstart darf eine bezahlte Route nicht mit neun temporären Credits
zulassen, die der spätere Break-Owner als null behandelt. Jede Zahlung wird
aus den tatsächlichen aktuellen LegalActions und dem verbleibenden Pool
erneut gebunden. Trace-Zahlungen und der für Trash reservierte allgemeine
Creditbedarf behalten ihr eigenes Teilkonto; der vorhandene Run-Root und
Executor bleiben erhalten. Paarung 552 R4/G2/D183 und G5/D87 sichern die
vorher aufgegebenen bezahlbaren Breaks, G21/D454 den bereits korrekten
Gegenfall.

Bei der Übergabe eines bezahlten Encounters an die verbleibende Pfadquote
enthält `credits` das Restgeld einschließlich Run-Pools und
`traceEligibleCredits` ausschließlich das allgemeine Restgeld. Dies gilt auch
für Pump-/Vollbreak-Alternativen, optionale Schadensvermeidung und
ETR-Zahlungen. Der zweite Encounter darf Run-Geld nicht erneut als
Trace-Budget erhalten.
Die Umrechnung erfolgt ausschließlich über
`runnerRunPathCreditBudgetAfterEncounter`: Sie entfernt das getrennte
Encounter-Feld, addiert den verbleibenden Run-Pool zum Pfadgesamtbudget und
erhält das allgemeine Teilkonto. Ein unkonvertiertes `runOnlyCredits`-Feld
ist im Pfadvertrag typseitig ausgeschlossen und scheitert auch zur Laufzeit
mit einer strukturierten Diagnose. Das gilt insbesondere nach einem
tatsächlichen Break und nach der vollständigen aktuellen Zwangsbreak-Gruppe.

Die gemeinsame Breakquote trennt die aktuelle Begegnungs-Endstärke vom
zusätzlichen Stärkezuwachs, der nach der Begegnung erhalten bleibt.
Ein durch einen erfolgreichen Break erzeugter Runbonus verlängert keinen
separaten Encounter-Pump. Folge-ICE übernehmen ausschließlich den additiven
Run-/Zug-Zuwachs auf ihren bisherigen dauerhaften Stärkestand; innerhalb
derselben Begegnung bleibt die vollständig bezahlte Pumpstärke verwendbar.
Runner-Pfad und Corp-Schutzbewertung konsumieren denselben gequoteten
Dauerzuwachs. Ein fehlender oder ungültiger benötigter Wert scheitert sichtbar.
Paarung 576, Runde 3/G19, belegt sieben statt fünf Credits für zwei bekannte
ICE; unbekannte ICE bleiben davon unabhängig unsicher.

Eine ausschließlich bis nach dem nächsten Encounter geltende Jack-out-Sperre
erzwingt keinen bezahlten Quellbreak, wenn derselbe Pfadprojektor die gesamte
bekannte Fortsetzung mit allen Break-Verboten, Kosten und verbleibenden
Mitteln als erreichbar und ohne unvermeidbare Gefahr belegt. Die gebundene
Vergleichsrechnung deaktiviert rekursive optionale Effektsuchen. Unbekannte
Folge-ICE und gefährliche oder nicht finanzierte Fortsetzungen bleiben
gesperrt. Ein Zufalls-Rewind bleibt bedingter Zugriff. Paarung 644 Replay D191
belegt den Nullcredit-Contest; unbekannter Folgezustand und echtes ETR sichern
die Gegenfälle. Die Engine-Quote für eine kombinierte nächste Encounter-Sperre
enthält sowohl `preventsFutureBreaking` als auch `preventsJackOut`.

Eine solche Sperre bleibt während der gesamten nächsten Begegnung wirksam,
einschließlich der erst im Run-Effektpfad bewerteten Schadens- und optionalen
Breaks. Der aktuelle Encounter und die rekursive spätere Fortsetzung besitzen
deshalb getrennte Effektmengen: Nur die Fortsetzung darf bereits verbrauchte
Sperren entfernen. Die Sperre darf weder einen noch laufenden Schadensbreak
erlauben noch nach einer abgeschlossenen harmlosen Begegnung tiefere ICE
blockieren. Eine frische Engine-Kontrolle für Shock.r vor Neural Blade verlangt
18 Credits für vollständige Schadensvermeidung; ohne Quellbreak bleibt der
Neural-Schaden unbrechbar. Historische Checkpoints behalten ihre ursprünglichen
Fakten; ausdrücklich benannte aktuelle Testgegenmodelle beziehen die
gedruckte Sperrwirkung erneut vom Engine-Produzenten.

Unterscheiden sich bereits berechnete vollständige deterministische Pfade nur
durch bezahlte Schadensvermeidung, darf der nominell billigste Schadenspfad die Alternativen
nicht vor der konkreten Hand-/Zugriffsreserve verdrängen. Der Pfaddienst erhält
seine begrenzten, deduplizierten Schadensalternativen als typisierte Quotes.
Die bestehende Runzielbewertung prüft jede durch denselben vollständigen
Bewertungs- und Rankingpfad: Event-Handverbrauch, Prävention, verbleibende
Credits und Hand, bekannter Zugriff sowie unbekannte Zugriffsreserve bleiben
an dieselbe Action gebunden. Die Suche wird nicht erweitert und unabhängige
ETR-, Coverage- oder Finanzierungssperren werden nicht aufgehoben. Native
Zweifach-Neural-Blade-Kontrollen belegen die bezahlbare Zwölf-Credit-Route mit
zwei verbleibenden Handkarten, die günstigere Zehn-Credit-Route bei größerem
Handpuffer und den gesperrten nicht finanzierten Gegenfall.

Eine bekannte ICE mit gemeinsam bezahlbaren Subroutinen darf als vollständige
Break-Gruppe gequotet werden. ETR- und Schadensanteile derselben Gruppe
verbrauchen den Breakerpreis und zweckgebundene Credits nur einmal. Der
Pfaddienst vergleicht die bisherige Teilbreak-Route mit der vollständigen
Gruppenroute; unabhängige ICE, zusätzliche Kosten je Subroutine, Stärke,
Breakverbote und zeitlich begrenzte Mittel bleiben getrennt gebunden. Diese
Quote eröffnet keine LegalAction: Der vorhandene Run-Window-Owner führt nur
die aktuell legal gebundene Fortsetzung aus. Native Engine-Prüfungen sichern
den gemeinsamen Preis, echte Zugriffskonversion und deterministisches Replay.

Beim verdeckten Creditvergleich beendet die Engine den Run, wenn der
Runner mehr als die Corp bietet. Das legale Nullgebot erhält den Zugang
kostenlos. Pfadquote und Choice-Ausführung verwenden dieselbe Regel.
Bei Break-Kosten werden anschließende Stealth-Verluste in der angebotenen
Reihenfolge ins Ledger gebucht. Die Quote und ihre Anwendung verwenden
dieselbe Reihenfolge und veröffentlichen eine vollständige Buchung.

Die gewöhnliche Run-Startquote finanziert positiven bekannten Hirnschaden-
Schutz gemeinsam mit allen unabhängigen ETR-Breaks. Die aktuelle
Encounter-Abwehr priorisiert diesen Schutz bereits; eine vorgeschaltete
Schadens-Handpuffer-Normalisierung darf deshalb keine nur scheinbar bezahlbare
Vollroute erzeugen. Fehlende Credits bleiben eine konkrete Finanzierungslücke.
Exakt null Schaden verursacht keine zusätzlichen Schutzkosten. Der bestehende,
öffentlich belegte terminale Remote-Contest behält seine getrennte
Nicht-Flatline-Schadenszulassung, ohne unabhängige ETR-Sperren zu beseitigen.
Die nativen Checkpoints aus Paarung 515 sichern gewöhnliche Finanzierung,
finanzierten Gegenfall, Nullschaden und tatsächliche AI→Engine-Fortsetzung ab.
Auch wenn ein kostenloser Archives-Zugriff den Finanzierungsbedarf eines
anderen Zentralruns zurückstellt, prüft der Zentraldruck-Owner für jede
gewöhnliche Runaktion weiter den liquiden Mindestbestand nach Pfadkosten.
Die bestehenden Ausnahmen für exakt gebundene dringliche Zugriffe und
Vorbereitungen folgen weiterhin ihren eigenen Quotes.

Der aktuelle Payoff wird pro Runaktion am tatsächlichen `accessServerId`
bewertet. Ein Zugang über Archives mit anschließendem HQ-Zugriff übernimmt
nicht den bekannten Nullnutzen eines normalen Archives-Runs. Auch innerhalb
derselben Zielservergruppe bleiben beide Action-Routen getrennt zulässig
beziehungsweise ausgeschlossen (SP-509).
Auch die niedrige Priorität eines bloßen frischen Archives-Informationsruns
folgt dem tatsächlichen Zugriffsziel. Ein physischer Archives-Eingang mit
HQ-Zugriff erhält deshalb die gewöhnliche Zentraldruckklasse; Root, Pfadquote
und Executor behalten ihre physische Routenbindung. Paarung 662/D270 belegt
die zuvor falsche Klasse P6 und ihre Korrektur zu P4. Dieser Klassenfix
zertifiziert für sich weder die Auswahl der billigsten Route noch einen
anderen Sieger; der vollständige Kosten-/Hand-/Tempovergleich bleibt getrennt.

Die bekannten Central-/Remote-Access-Payoffs veröffentlichen Zielidentitäten
und das allgemeine Trash-Creditbudget als `RunnerAccessFacts`. Die Runbewertung
transportiert diese Fakten vollständig bis zum gebundenen Access-Commitment;
begrenzte Evidence-Listen sind ausschließlich Erklärung. Ein Budget von `0`
ist ein bekannter kostenloser beziehungsweise durch zweckgebundene Mittel
gedeckter Zugriff. `unknown` und `not_applicable` bleiben davon getrennt.
Ein unbekanntes Zugriffsziel bindet keine Trash-Reserve; ein konkretes
Trash-Commitment verlangt dagegen bekannte Ziele und ein endliches,
nichtnegatives Budget. Fehlende notwendige Fakten scheitern mit strukturierter
Plan-Diagnose, ohne Rekonstruktion aus Texten oder Ersatzbudget. Neue Fakten
erweitern weder den side-sicheren Wissensstand noch die Action-Autorität.

Öffentlich bekannte Agenden in Archives liefern ihre tatsächlichen Identitäten
an dieselbe Runbewertung wie die übrigen Zentralzugriffe. Ihre vollständigen
aktuellen Stealpreise kommen aus der Engine-PlayerView. Die zusätzliche
Archives-Rootdarstellung macht eine entsorgte Agenda nicht zu einer
installierten Karte. Sichtbarer Agendaertrag erhöht die Priorität, übergeht
aber weder Stealpreis noch Pfad-, Hand- oder Creditreserve. Ein zweiter
pauschaler Archives-Zulassungspfad darf die bewertete Route nicht ersetzen;
bezahlbare sichere Steals behalten ihren normalen Central-Parent.

Die gemeinsame Zentralzugriffsquote meldet für Archives
`known_no_current_payoff`, sobald die sichtbare Kartenliste alle Karten des
öffentlichen Ablagestapels abdeckt und keine Agenda enthält. Eine verdeckte
Archivkarte lässt das Zugriffsergebnis offen. Der Run-Window-Owner übernimmt
die Fakten für den tatsächlichen `accessServerId`. So führt ein freiwilliger
Zusatzrun ohne aktuellen Zugriffswert direkt zur nächsten produktiven Aktion.
Paarung 917/R1/G2 D82 zeigt den Informationsgewinn bei einer verdeckten
Karte. D106 belegt die direkte Credit-Aktion bei vollständig bekanntem Inhalt.

Bei der spekulativen Archives-Probe zählt ein verdeckter Abwurf am Zugende
nur dann als neue Gelegenheit, wenn die Korp abwirft. Die öffentliche
Angabe der handelnden Seite genügt auch bei verdeckter Zielzone. Ein
Runner-Abwurf in den Heap lässt bei sonst unverändertem Archiv die
bisherige Entscheidung über die Zulassung bestehen. Ein zugelassener
Informationsrun konkurriert weiterhin in P6 mit der Creditreserve.

Die Nullnutzen-Disposition für normale Archives-Runs gilt für unklassifizierte
LegalActions. Ein bereits vom Abwehrplan wegen konkreter Flatline-Gefahr
abgelehnter Run behält den Abwehrplan als Owner und dessen Ablehnungsgrund.
Zentraldruck und Remote Contest verwenden bei Discovery, Assessment und
Materialisierung ausschließlich Action-IDs ohne aktuelle Disposition. Ein
erreichbarer Pfad kann als Kampagnenziel fortbestehen, während die konkrete
Ausführung vorläufig gesperrt ist.

**Klasse:** `strategic_campaign`
**Rolle:** Vordergrund, zeitweise präemptierbar
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Parameter:

- Ziel `hq`, `rd`, `archives` oder eine typisierte Multi-Server-Sequenz;
- Druckmodus `probe`, `sustained`, `engine_growth` oder `closeout`;
- deckstrategische Linie;
- relevante Access-Engine;
- bekannte Zugriffshistorie und Sättigung;
- Serverpfad und Finanzierungsbedarf.

Das Modul kennt aus der eigenen Deckstrategie und den eigenen
DeckCapabilities, welche R&D-Druck-, Multiaccess-, Search- und
Pfadwerkzeuge grundsätzlich vorhanden sind. Es darf daraus gezielte Draw-,
Search-, Funding- oder Installations-Steps ableiten, statt nur aktuell
angebotene Runs zu bewerten.

Reine Virus- oder Bad-Publicity-Kampagnen sind nicht automatisch Modi dieses
Moduls. Für den aktuellen Domainvertrag gilt:

- serverbezogener Virusfortschritt kann planinterner Enginezustand sein;
- Archives- und Multi-Server-Sequenzen gehören in dieses Modul, wenn ihr
  Hauptzweck Zugriff oder Druck ist;
- Bad-Publicity- oder alternative Loss-Condition-Linien benötigen vor
  produktiver Freigabe einen eigenen Domainvertrag oder einen ausdrücklich
  definierten Modus;
- fehlende Abdeckung wird als `missing_module_coverage` diagnostiziert und
  nicht durch einen generischen Grund- oder Supportplan kaschiert.

Eine Bezahlaktion zum Aufheben der Runsperre ist nur dann produktiv gebunden,
wenn die aktuelle Central-Route erreichbar, positiv und frei von ihren
eigenen Action-Ausschlüssen ist. Ein durch Recurring Economy zurückgestellter
Folgerun darf deshalb keinen ausführbaren Release-Head behaupten. Die
Runtime übernimmt den konkreten Ausschluss vom Central-Owner, statt die
Runsperre ungeprüft zu lösen oder die LegalAction ownerlos zu lassen.

Der Defense-Owner veröffentlicht die LegalAction-IDs seines aktuell
ausführbaren produktiven Heads aus derselben Phasen- und Quoteprüfung wie
Discovery. Die generische Handentwicklung darf diese Aktionen nicht wegen
eines zusätzlichen Draw-Effekts als global unproduktiv klassifizieren. Das
gilt auch bei bereits vollem Handpuffer und einer von der Engine erlaubten
Zahlung mit zweckgebundenen Credits. Spätere Defense-Phasen, ungültige
Fundingbindungen und bloßes Aufgeben von Aktionen erhalten dadurch keine
produktive Zuständigkeit; bestätigte schadensbehaftete Draws bleiben
ausgeschlossen.

Mögliche Phasen:

```text
assess_target
fund_access
find_or_install_access_tool
open_path
probe
compound_access
exploit_known_payoff
closeout
recover_and_resume
```

Planinterner Fortschritt:

- neuer oder tieferer Zugriff;
- neue relevante Information;
- Agenda- oder Trash-Konversion;
- Aufbau einer Multiaccess-/Highlighter-Engine;
- Verringerung der Siegdistanz;
- Senkung realer Zugangskosten.

Eine HQ- und eine R&D-Instanz dürfen gleichzeitig Kandidaten sein. Nur eine
ist Executor. Ein Zielwechsel verlangt Planarbitration, nicht bloß eine andere
Run-Action.

Eine Vorbereitung mit Payoff beim nächsten Agenda-Zugriff benötigt einen
echten anschließenden Zugriff desselben Parents. Ein ersetzender
Informationsrun erfüllt diese Bedingung nicht. Central und Remote prüfen
vor der Vorbereitung deren eigene Klick- und Creditkosten sowie den danach
verbleibenden gequoteten Pfad, die unbekannte-ICE-Reserve und den Handpuffer.
Ein vor dem Spend zugelassener Run allein belegt keine konvertierbare Folge.
Die Folgequote verwendet auch die bestehende Funding-Admission des ausführenden
Owners einschließlich geschützter Nachlaufreserve. `run_now` ersetzt diese
Prüfung nicht. Central und Remote bewahren auch den globalen Handpuffer nach dem
Kartenverbrauch. Die konkrete bestehende Run-Action wird nach Klick-, Credit-
und Kartenverbrauch neu gequotet; dazu zählt die eigene Handkartenanforderung
eines Run-Events. Die Vorbereitung erbt die Admission, Priorität und Bewertung
des bereits ausführbaren Parents. Ein bekannter reiner Trash-Zugriff trägt
keinen Agenda-Bonus.

Übernimmt eine gezielte ICE-Umgehung einen Zentralplan, fordert der Owner
für den vorbereitenden Schritt höchstens P4 an. Die verdeckte Antwort der Korp
bestimmt weiterhin, ob die Umgehung gelingt. Dringlichkeit aus dem bisherigen
Runpfad bleibt ein Zielsignal, während der aktuelle Step seine eigene belegte
Erfolgsaussicht und die gebundene Server- und ICE-Position behält.

Ein öffentlich ausgespielter, noch nicht verbrauchter Agenda-Zugriffsbonus
verfällt am Runner-Zugende. Die Run-Owner lesen diesen Zustand aus kanonischem
Karteneffekt und den Engine-Ereignissen zu Spiel, Verbrauch und TurnSerial.
Ein bereits zugelassener echter Agenda-Zugriff erhält für diese Gelegenheit
P3; Finanzierung, Sicherheit und stärkere unmittelbare Bedrohungen bleiben
maßgeblich. Ersetzende Informationsläufe verbrauchen diesen Bonus nicht und
erhalten diese Priorität nicht. So verdrängt gewöhnlicher Ausbau den
vorbereiteten letzten Zugriff nicht.
Die Prüfung erzeugt keine zukünftigen Actions; der Owner materialisiert die
Folge nach der Zustandsänderung erneut aus den LegalActions.

Ein verpflichtender Ersatz des Zugriffs durch eigenen Creditverbrauch gegen
Corp-Credits erhält ausschließlich seinen tatsächlichen Denial-Payoff. Die
Runprojektion bindet diese geschlossene Funktion an die gedruckte Make-Run-
Capability und ihre generierten CardSpec-Effekte. Die sichtbare Obergrenze
des Entzugs berücksichtigt beide Creditpools nach bekannten Pfadkosten;
weitere Corp-Rezzes können sie vermindern. Bei null Entzug besteht kein
Zugriffswert. Verdeckte HQ-Karten, Multiaccess und ein möglicher Agenda-Steal
begründen für diese Ersatzroute keinen Matchpoint-Bonus. Die normale HQ-
Action behält ihre eigenständige Bewertung und denselben Central-Owner.

Credit-Ersatzrouten vergleichen ihren begrenzten tatsächlichen Payoff mit dem
allgemeinen Creditverbrauch der bekannten Runquote einschließlich Spielkosten.
Beschränkte Run-Pools werden dabei nicht erneut als allgemeine Ausgabe gezählt.
Beide Seiten des Vergleichs verwenden die vorhandene Credit-Wertskala. Ein
Bereitschaftsbonus darf einen nichtpositiven Tausch nicht in einen positiven
Zugriffswert verwandeln. Wirtschaftlich positive Denial-Routen behalten ihre
Bereitschaftspräferenz; unbekannte spätere Rezzes sind weiterhin keine sicheren
Kosten oder Erträge. Die nativen Zustände aus Paarung 567 sichern teuren
Rest-Denial, verlustreiches Successful-Run-Einkommen und kostenlosen nützlichen
Denial unter unverändertem Central-Owner ab. Selbsttag-Prävention und der
optimale langfristige Denial-/Zugriffsmix bleiben eigene Bewertungsaufgaben.

Nach einem tatsächlichen Rez bewertet `runner.convert_run_window` den
verbleibenden Creditentzug aus dem aktuellen Zustand. Die Engine projiziert
die aktive verpflichtende Credit-Ausgabe zum Entzug nur für den Runner und
nur am gebundenen Fort. Bei vollständig bekannter ETR-Route vergleicht der
Owner die verbleibende allgemeine Break-Zahlung mit dem maximal möglichen
Entzug nach dieser Zahlung. Sind beide Beträge gleich oder ist der Entzug
kleiner, entfällt die bezahlte Fortsetzung am letzten Runner-Klick, sofern
die Engine einen kostenlosen reinen Stop ohne weitere Folgen anbietet und
kein anderer gebundener Erfolgszweck vorliegt. Ein positiver verbleibender
Entzug bleibt ausführbar. P901/R1/G8 D138 prüft zwölf Break-Credits gegen
höchstens einen Credit Entzug und das Fortsetzen des Regelablaufs nach dem
reinen Stop (SP-902).

Der zusätzliche Wert einer HQ-Erfolgsfenster-Vorbereitung gehört zur konkret
zugelassenen Runroute des Central-Signals. Ein auf Finanzierung verschobener
Basisrun darf weder seinen Vorbereitungswert noch seine Begründung an einen
anderen Kartenrun auf demselben Server weitergeben. Kartenruns behalten ihren
eigenen gequoteten Payoff; zulässige Basisruns können weiterhin die vorbereitete
ICE-Entfernung begründen.

Der Vorbereitungswert entfällt, sobald das HQ-Erfolgsfenster bereits erfüllt
ist. Aktuelle LegalActions der Folgekarte und der öffentliche HQ-Zugriff im
laufenden Zug belegen dies. Vor dem ersten HQ-Run verlangt die Vorbereitung
denselben bepreisten, nützlichen ICE-Abriss wie dessen ausführender Consumer:
einen bekannten relevanten Pfad, bezahlbare Entfernung und einen tatsächlich
geöffneten oder günstiger gewordenen Restpfad. Run- und Kartenkosten sowie
ein verbleibender Folge-Klick werden vorab berücksichtigt. Eine bloß bezahlbare
ICE-Karte ohne zugelassenen Nutzen verleiht dem HQ-Run keinen Setupwert.
Nach der HQ-Beobachtung werden Ziel und echte Folgeaction neu gebunden;
gewöhnlicher HQ-Zugriff behält seinen eigenen Grenznutzen.

Eine so zugelassene, vollständig finanzierte HQ-Erfolgsfenster-Vorbereitung
besitzt den konkreten Runzweck `access`. Der Ein-Credit-Budgetdeckel einer
reinen Informationsprobe darf ihren bereits quotierten Pfad und die
Folgezahlung nicht erneut ausschließen. Unbekannte, verschobene oder fremde
Runrouten erhalten diesen Zweck nicht.

Bei festem Creditentzug begrenzt zusätzlich die kanonische Effektmenge den
Payoff; eigene Credits werden dafür nicht ausgegeben. Verlangt die gebundene
Ersatzwirkung ein nichtleeres Corp-Konto, bleibt bei bereits leerem Konto der
normale Zugriff erhalten. Ein unbedingter Entzug ersetzt ihn auch dann. Beide
Fälle teilen dieselbe Central-Projektion; fehlende oder widersprüchliche
Effektmengen scheitern sichtbar, statt einen Zugriffswert zu erfinden.

Die Kosten der konkreten Run-Startaktion fallen vor dem Runpfad an. Ein
fehlender liquider Startcredit bleibt als eigener Bedarf erhalten, auch wenn
der Pfad nach bezahltem Start garantiert und kostenlos wäre. Erst während eines Runs verfügbare
Runmittel oder der auf null begrenzte Zahlungsmittelrest finanzieren den
Start nicht. Eine gültige gebundene Engine-Vorauszahlungsquote behält ihren
eigenen Vertrag. Der Remote-Owner bietet den unterfinanzierten Kopf nicht
direkt an; Economy kann den konkreten Bedarf für denselben Remote-Parent
decken. Vor dem Run werden aktuelle Aktion, Preis und Zahlung neu gebunden.

Die terminale Finanzierung eines vollständig bekannten Remote-Pfads zertifiziert
die gesamte gebundene Route erneut mit deren garantiertem liquiden Budget und
verbleibendem Run-Klick. Eine am ersten unbezahlbaren ICE oder an dessen erster
unbezahlbarer Subroutine endende Quote liefert nur eine Untergrenze. Das Erreichen
dieser Untergrenze macht eine Fundingfolge nicht `covered_guaranteed`; der
Consumer muss mit dem tatsächlichen Folgenbudget garantierten Zugriff ohne
weitere Finanzierungslücke nachweisen. Die vorhandene Handreserveprüfung bleibt
zusätzlich verbindlich. Diese Ressourcenprüfung erzeugt keine LegalAction und
keine zusätzliche Entscheidungsautorität.

Auch eine Finanzierung zur Abwehr sichtbarer Tracegefahr verwendet diese
vollständige Nachprüfung. Die gebundene Fundingfolge muss mit ihrem wirklichen
Folgebudget den ganzen bekannten Run ohne unvermeidbare Restgefahr erreichen;
ein kleinerer lokaler Fehlbetrag genügt nicht. Der konkrete Tracebedarf bleibt
auch bei einer allgemeinen `run_now`-Empfehlung erhalten. Nach realer Auszahlung
entscheidet derselbe Remote-Parent erneut über den Run. Die native Kontrolle
prüft den knappen Originalzustand sowie die ausreichend finanzierte Gegenfolge
einschließlich maximalem gegnerischem Gebot und deterministischem Replay.

Der konkrete terminale Gefahrenbedarf bleibt auch ohne allgemeine
`route_funding_gap` oder `post_run_floor_gap` erhalten. Enthält die Route noch
unbekanntes ICE, zertifiziert der Finanzierungsdienst nur die bestehende
terminale Contest-Zulassung nach der vollständigen neuen Quote: derselbe Run
und Server, bezahlte bekannte Gefahren, erfüllte Vorabreserve und verbleibender
Run-Klick. Die Unsicherheit des übrigen Pfads bleibt bestehen. Der Bank-Owner
bindet seine endliche Auszahlung an genau diesen Parentbedarf und prüft die
neue Quote ebenfalls; ein lokaler Tracefehlbetrag allein genügt nicht.
P719/R3 G26 D349 sichert den verlorenen Bedarf bei `run_now`; Gegenfälle mit
fremdem Ziel, unbezahlter Route, blockierter Reserve, verbleibender Gefahr oder
fehlendem Payoff halten den Provider zurück.

Ein vor der Finanzierung als nicht bestreitbar bewerteter Zugriff sperrt diese
prospektive Prüfung nicht: `accessPayoffContestable: false` kann allein aus der
aktuellen Liquiditätslücke folgen. Erst die vollständige Quote nach der realen
Auszahlung entscheidet über den Zugang. Für die Garantie des vollständig
bekannten Pfads bleiben unbekanntes ICE, unvermeidbare sichtbare Gefahren,
fehlender aktueller Payoff, fehlender Run-Klick und eine nicht gedeckte
Gesamtroute Ausschlussgründe. Der gesonderte bedingte terminale Contest behält
seine oben beschriebene Reserve- und Gefahrenprüfung. Der Bank-Executor bindet weiterhin den
aktuellen Remote-Parent und dessen konkreten Bedarf, statt den Lauf selbst zu
autorisieren.

Ein Zentralzugriff am Runner-Matchpoint darf ohne aktuelle Remote-Scorebedrohung
das vorhandene Runbudget verbrauchen. Die allgemeine gewünschte Auffüllreserve
ist dann keine zusätzliche Restguthabenpflicht; der Sicherheitsfloor, reale
Pfadkosten und die Reserve für unbekanntes ICE bleiben verbindlich. Eine
vorhandene Remote-Bedrohung behält ihre Reserve.

Die Reserveverbrauchs-Fakten vergleichen dafür den tatsächlichen marginalen
liquiden Abfluss. Ein Zentralrun, dessen bekannter Pfad die aktuelle Bank
unverändert lässt, verbrennt keine Remote-Reserve allein deshalb, weil die
Startbank unter einem zukünftigen Auffüllziel liegt. Empfehlung und Score
konsumieren dieselbe korrigierte Tatsache. Reale Bankausgaben, Coverage-,
Schadens-, Handpuffer- und Prerun-Reserven bleiben verbindlich; unbekannte ICE
erhalten dadurch keine Zugriffsgarantie.

Eine öffentlich belegte Corp-Wertung aus einem weiterhin tief geschützten
Remote begründet dessen vorausschauende Liquiditätsreserve auch ohne
laufenden Einkommensmotor oder aktuell installierte Agenda. Der Fort muss
weiterhin einen legalen Run und einen technisch erreichbaren bekannten Pfad
besitzen; die bestehenden Kosten- und Risikoschwellen bleiben maßgeblich.
Ein leerer geschützter Fort allein belegt diese frühere Wertung nicht.
Unterhalb dieser Reserve stellt Central einen bloßen Informationsrun hinter
eine tatsächlich angebotene freie Geldaktion zurück. Mehrfachzugriff,
konkrete Zugriffsvorbereitung, bekannte Beute und zugelassene terminale
Zentralchancen behalten ihre eigenen Verträge. Dies erklärt auch den
R&D-Vorrang bei finanzierter Schnittstelle, ohne eine feste Serverreihenfolge
einzuführen. D184 aus Match c0b46 und
`scoring-remote-reserve.native.test.ts` prüfen diese Abwägung.

Ein bekannter Trace-Effekt, der den Zugriff verhindert, ist bei unbezahlbarer
Basisstärke und ohne bezahlbare Break- oder Abbruchantwort kein bedingt
erreichbarer Zugriff. Die gemeinsame Runquote weist diesen Pfad als
`no_access` aus; der vorhandene Run-Owner erhält den Finanzierungsbedarf.
Ist die Basisabwehr bezahlbar und nur ein zusätzliches Corp-Gebot unsicher,
bleibt die bedingte Route erhalten. Reine Tag- oder Schadensfolgen werden
dadurch nicht zu Zugriffssperren.

Ist eine aktuelle Basis-Run-Action nach exakter Runbewertung zwar legal, aber
erst nach einem gebundenen Funding- oder Vorbereitungsschritt sinnvoll,
bleibt sie eine ausdrücklich dispositionierte Alternative von
`runner.pressure_central`. Economy besitzt nur den vorbereitenden Step und
darf den Run weder ownerlos lassen noch selbst Server oder Run-Action wählen.

Eine aktuell legale, kostenlose Fähigkeit, die bereits angesammelten
Multi-Central-Druck in eine persistente gegnerische Aktionsreduktion
umwandelt, bleibt eine Route dieses Central-Plans. Sie bindet sich zuerst an
die residente Central-Instanz; ohne residente Instanz verwendet sie die nach
aktueller Priorität, Grenzwert und stabiler Serverordnung bestimmte
Central-Instanz. Weil die Wirkung ohne Klick- oder Creditverbrauch jetzt
konvertierbar ist und bis zum nächsten gegnerischen Purgefenster an Wert
verlieren kann, wird die Route als P3-Konvertierungsfenster bewertet. Daraus
entsteht weder ein kartenbezogener Parallelplan noch eine neue Server- oder
Runautorität.

Die unmittelbar vervollständigbare letzte Zentralverbindung bleibt ebenfalls
beim bestehenden Zentralziel. Eine öffentliche Engine-Quote bindet das auf
installierter Quelle gedruckte Erfolgsrun-Counter, die aktuellen sichtbaren
Servercounter und die kostenlose Konversion an die tatsächliche gegnerische
Aktionsreduktion. Der Owner lässt dafür nur einen aktuell legalen Basisrun
auf ungeschütztes ICE-freies Ziel ohne Creditkosten zu; Hand-, Schadens- und
Reserveschutz gelten weiterhin. Er behandelt diesen konkreten Nutzen als
P3-Konversionsfenster, auch wenn im Archives-Zugriff keine Agenda liegt.
Die abschließende Actionklassifikation respektiert eine exakt zugelassene
Central-Route mit diesem konkreten Nutzen; bekannt agenda-leere Archives
sind dadurch kein pauschaler Widerspruch mehr. Gewöhnliche agenda-leere
Archives ohne zugelassenen Zweck bleiben ausgeschlossen.
Terminale P2-Contests behalten ihren Vorrang. Frühere Installation und
mehrzügiger Aufbau mehrerer fehlender Verbindungen sind damit nicht belegt.
Nach dem Run entscheidet derselbe Owner anhand neu angebotener LegalActions
über die echte Konversion. Fehlt nach der letzten Aktion ein weiteres Runangebot,
bleibt nur die residente Zentralidentität erhalten; ihre alten Run-, Kosten-
und Risikofakten werden nicht als neue Route übernommen. Bei kaltem KI-Start
bindet der öffentliche, der Quelle zugeordnete letzte Zentralcountereffekt
die Identität. Ausführbarkeit und Konversionsaktion kommen ausschließlich
aus dem aktuellen LegalAction-Angebot. Die Engine hält bezahlbare klicklose aktivierte
Fähigkeiten auch nach der letzten Basisaktion offen.

### HQ-Inspektion über einen Archives-Run

Der Zentraldruck bewertet einen finanzierten Archives-Run auch für eine
installierte, aktuell nutzbare Zugriffsersetzung, die die gesamte HQ-Hand
zeigt. Eine Agenda oder ein installierter Root-Zugriff in Archives behält
seinen eigenen Zugriffswert. Die Bewertung nutzt nur die öffentliche
Handgröße und den side-sicheren HQ-Beobachtungsstand. Solange die Hand
vollständig bekannt bleibt, entfällt ein weiterer Inspektionslauf. Kennt der
Runner bereits den Rest der Hand, stellt er eine Ein-Karten-Nachschau zurück,
wenn sie seinen letzten Klick verbraucht oder eine angebotene Geldaktion zum
Auffüllen der gewünschten Creditreserve konkurriert. Die erste Inspektion
einer unbekannten Hand behält ihren Informationswert.
Der Run-Window-Owner prüft das tatsächliche Angebot beim Zugriff erneut.

### Vertikale Implementierung des Zentraldrucks

`runner/central-pressure/central-pressure-dispositions.ts` bestimmt die
ausführbaren Zentralrun-Aktionen und begründet zurückgestellte direkte
sowie an Karten gebundene Zentralruns. Der Live-Scheduler übergibt die
bereits zugeordneten Aktionen und die zulässigen Runfenster. Er führt die
Ergebnisse in derselben Reihenfolge mit denen der anderen Planmodule zusammen.
Die für die aktuelle Entscheidung neu berechnete Planungsidentität lebt
auf der Eingabe dieser Entscheidung. Der vom Aufrufer gelieferte Stand
bleibt als Vergleichspunkt für Replay und Diagnose erhalten.

Für HQ und F&E bewertet `runner.pressure_central` die nach dem Zugriff auf
installierte Upgrades verbleibenden Karten. Die Engine liefert über
`runnerHqAccessBonus` und `runnerRdAccessBonus` die aktuellen Boni aus
installierten Quellen und Zählern. Die Zugriffszahl der Aktion und der Bonus werden
zuerst auf den sichtbaren Bestand begrenzt. Jedes aktive, bekannte Upgrade
mit zwingender Reduktion überspringt danach die entsprechenden noch
ausstehenden Karten. Bei F&E beginnt die bekannte Folge weiter hinten.
Bei HQ zählt die verbleibende Zahl zufälliger Zugriffe. Ohne verbleibende
Karte entfällt auch die Chance auf eine zuvor im HQ gesehene Agenda.

Installierte Ziele behalten ihren eigenen Wert. Vor dem Run und im
Zugriffsfenster bewertet dieselbe Trash-Logik die Wirkung und die nach
dem ICE-Pfad verfügbaren Mittel. Ein Trash eröffnet künftige Zugriffe.
Die im laufenden Run übersprungene Karte bleibt übersprungen.
Zugriffsersatz und unabhängige Erfolgswirkungen behalten ihre eigene
Bewertung. Die Runner-Eingaben der VPS-Partie `match_0141ab70b1cc9b0f`
vor den Aktionen aus Version 154 und 175 sichern die freie Planwahl in
`runner/central-pressure/central-access-reduction.test.ts`.

Ein HQ-Zugriff ohne belegten Zugriffsertrag und ein noch zu finanzierender
R&D-Zugriff ohne belegten Zugriffsertrag behalten ihren Informationszweck.
Mehr liquide Credits ändern weder den Zweck noch die Pfadkostengrenze der
Informationsprobe. Für einen direkt ausführbaren Basisrun auf HQ oder F&E
mit unbekanntem Zugriffsertrag zählt gegen das Budget von einem freien
Credit nur die liquide Zahlung, wenn die Route den zweckgebundenen Anteil
belegt und die Restkasse dazu passt. Dafür müssen bekannte Kosten und
garantierter Pfadpreis übereinstimmen, Finanzierung und Reserve müssen
erfüllt sein. Verdecktes ICE darf dabei die einzige Unsicherheit der Route
sein. Vorbereitung, Zugriffsersatz und zusätzliche Effekte sind ausgenommen.
Für Handpuffer und die Ausführung zählt weiter der volle Pfadpreis.

Bei solchen einfachen Informationsruns auf unbekannte Einzelzugriffe
vergleicht `runner.pressure_central` HQ und F&E auf derselben Skala. Es
gewichtet den Informationsgewinn und berücksichtigt verdeckte ICE, freie
Ausgaben sowie den Verbrauch zweckgebundener Mittel bei weiteren Klicks.
Hat die Korp im unmittelbar vorigen Zug gewertet, steigt der Wert einer
frischen HQ-Einsicht mit der öffentlichen Handgröße und dem Fortschritt
beider Seiten zum Punkteziel. Das ist eine Heuristik innerhalb der
bestehenden Prioritätsklasse. Sie unterstellt keine Agenda im HQ.
Ohne diesen Wertungsdruck gilt für `run_if_free` auch im Vergleich mit
Remotes und Rig-Aufbau die Obergrenze von 60. Zugriffe über dem liquiden
Probenbudget behalten ihre eigene Bewertung, etwa am Matchpoint.
Die Zielbindung bleibt im Assessment, die Vergleichswerte stehen an der
konkreten Run-Action.

Eine einfache HQ-Erkundung ohne bekannten Ertrag stellt der Zentralplan
zurück, wenn ihr vollständig quotierter Pfad den letzten nachweisbaren
Brecher am Runende verbraucht und der ebenso vollständig quotierte aktuelle
F&E-Pfad genau von dieser Quelle abhängt. Der Nachweis bindet Rig, eigene
Deckliste, sichtbaren Heap und verfügbare Ersatz- oder Suchmöglichkeiten.
Ein einfacher Geldklick muss als Alternative verfügbar sein. Die KI setzt
keine Kenntnis der Korp-Hand oder der künftigen F&E-Spitze voraus. Mehrfachzugriff,
konkreter Ertrag, eine terminale Chance, verbleibende Ersatzmöglichkeiten und
nicht vollständig quotierte Wege gehen nicht in diese enge Erhaltungsregel
ein. Die Runfenster-Ausführung und der kanonische Selbsttrash bleiben
unverändert.
Die Gegenproben stehen in
`runner/central-pressure/central-information-value.native.test.ts` und
`runner/central-pressure/last-central-breaker-conservation.native.test.ts`.

Ein möglicher Sieg kann einen Direktzugriff am eigenen
Matchpoint zulassen. Vor einer teuren Informationsprobe braucht der
Finanzierungsschritt entweder die belegte terminale Letztchance oder am
Matchpoint eine vollständig quotierte Route nach der Zahlung. Konkrete
HQ-Erfolgsfenster und bekannte Zugriffserträge behalten ihre eigene Bindung.
Die Gegenproben prüfen den finanzierten Remote in D105 sowie die gewöhnliche
Informationsprobe und den gedeckten Matchpoint-Zugriff aus Paarung 571.

Die terminale Central-Letztchancen-Ausnahme setzt zusätzlich voraus, dass kein
anderer aktuell legaler Remote-Run einen garantiert erreichbaren, finanzierten
und nach seiner Reservequote zulässigen Zugriff bietet. Die Prüfung umfasst
auch Remotes außerhalb des unmittelbar bedrohten Score-Forts. Bekannter
Nullnutzen, unvermeidbare Gefahr, fehlende Zugriffskonversion und veraltete
Actions begründen keine solche Alternative. Ein unbekanntes Root wird dadurch
nicht als bekannte Agenda behandelt.

Diese aktuelle P2-Letztchance behält ihre Zulassung auch nach einem bereits
erfolgten Zentralzugriff ohne Ertrag. Die gewöhnliche Zugriffskadenz darf
eine weiterhin finanzierte, sichere Normalzugriffsroute mit offener
Agenda-Chance vor der öffentlichen Verlustfrist nicht sperren. Bekannter
Nullnutzen, gescheiterte Stop-Proben und ungebundene Zugriffsevents bleiben
ausgeschlossen. Eine ausführbare Remote-Vorbereitung behält ihre eigene
Bindung. Vor derselben Frist lässt Central einen vorbereitenden ICE-Abriss
nur zu, wenn danach noch ein aktuell angebotener Normalzugriff auf das
gebundene Fort in den Zug passt. Die Gegnerreaktion und der tatsächliche
Restpfad werden danach neu geprüft. Ohne Verlustfrist bleibt mehrzügiger
Abriss regulär bewertbar. Die API-Checkpoints 5C95/D209 und D214 sichern
die unveränderte erste Chance und ihre Fortsetzung am letzten Klick.

Bei einem weiteren kostenlosen HQ-Basisrun mit unbekanntem Zugriffsziel
berücksichtigt Central die letzte Beobachtung. Brachte sie im selben Zug
keine neue Information, ist die Zugriffstiefe unverändert oder geringer
und fehlt die letzte Komponente einer Virenumwandlung nicht gerade hier,
prüft der Plan den gebundenen Bedarf für das bedrohte Nebenfort. Gibt es
dort eine fehlende Abdeckung, eine Antwort im Deck und eine aktuelle
kostenfreie Ziehaktion, nach der noch genug Aktionen für den Basisrun
übrig sind, entfällt die Ausnahme für den sofortigen Wiederholungsrun.
Die normale Prüfung weiterer Zugriffe bleibt zuständig. Coverage entscheidet
über die konkrete Vorbereitung. Nach dem Ziehen wird neu geplant.
`simulation/terminal-hq-coverage.native.test.ts` prüft den ersten Zugriff,
neue Information, die ergebnislose Wiederholung und den letzten Klick.

Der Zentraldruck begrenzt HQ-Mehrfachzugriff auf die öffentlich sichtbare
HQ-Handgröße. Deckt der Grundzugriff mit den bereits installierten Boni
das ganze HQ, erhält der Kartenrun keinen Wert für weitere Zugriffe.
Derselbe Vergleich gilt für einen öffentlich höchstens eine Karte großen
F&E-Stapel: Der normale Einzelzugriff schöpft ihn bereits aus. Die gemeinsame
Faktenfunktion `runnerBasicCentralAccessCoversStoredCards` wird sowohl für
den Runertrag als auch beim Vergleich gleichwertiger aktueller Routen verwendet.
Sie behauptet keine künftige Ziehung oder ungequoteten F&E-Modifier.
Ein gleichwertiger sicherer Basisrun erspart den Kartenverbrauch und
gegebenenfalls den Preis. Andere belegte Folgen des Kartenruns behalten
ihren eigenen Wert. `freshly-rigged.native.test.ts` prüft den bezahlten
Mehrfachzugriff, die noch unerfüllte Installationsbedingung und den legalen
Verzicht auf einen Kartenrun ohne zusätzlichen Zugriffsertrag.

Im letzten Klick vergleicht der Zentraldruck aktuelle Basis- und Kartenruns
mit normalem Zugriff auf HQ oder R&D, wenn eine öffentlich begründete
terminale Bedrohung im Remote ansteht. Eine bekannte Remote-Agenda muss
genügend Punkte für den Corp-Sieg liefern. Ein finanzierter Remote mit
relevantem Zugriff oder belegter Vorbereitung behält seinen Contest-Anspruch.
Ein aus dem öffentlichen Verlauf abgeleiteter Remote ohne Agenda-Chance
blockiert die Zentralroute nicht. Bei unbekanntem ICE bleibt eine bedingte
Route mit vollständig finanzierter Vorabreserve und ohne weitere offene
ICE-Wirkungen vergleichbar. Mindestreserve, Handpuffer und sichtbare
Steal-Kosten bleiben bindend. D112 aus Match ce27c6b1 und die Gegenproben
prüfen den HQ-Basisrun, Mehrfachzugriff und die Remote-Alternativen.

Ein aktuell legaler Run auf das ungeschützte Archiv besitzt einen
P1-Sieganspruch, wenn der Bestand vollständig sichtbar ist, der Zugriff
keine offenen Effekte enthält und die aktuelle Engine-Quote einer sichtbaren
Siegagenda ihren Steal finanziert. Der Zentraldruck bindet den Anspruch an
die konkrete Archiv-Action. Normale und spekulative Zugriffe behalten ihre
jeweiligen Prioritätsklassen.

Ein HQ-Zugriff ohne Diebstahl oder Trash verbraucht die gewöhnliche
Zugriffskadenz. Ein belegter Informationsgewinn aus dem gerade beendeten
Zugriff oder eine größere von der Engine belegte Zugriffstiefe kann einen
finanzierten HQ-Basisrun mit Normalzugriff erneut zulassen. Der
Zentraldruck berücksichtigt einen aktuell lohnenden Zugriffsertrag und
eigenständige Run-Erträge separat. Der TurnPlanner vergleicht die
zugelassenen Routen mit den anderen Klickoptionen. Nach dem tatsächlichen
Zugriff wird neu geplant.

Für bekannte HQ-Karten teilen Zentraldruck und Run-Window die fachliche
Trashbewertung. Der Zentraldruck bewertet den Druck mit den nach dem
konkreten sicheren Pfad verbleibenden allgemeinen Credits, der
aktuellen Reserve und der belegbaren Kartenwirkung. Der gedruckte
Trashpreis liefert die Planungsbasis, bis die Engine den tatsächlichen
Zahlungsweg im Zugriff bindet. Ein bezahlbarer Trash kann fachlich
unterliegen. Sichere und mögliche Kopien liefern die Grenzen für
Trefferchancen im normalen zufälligen Zugriff. Schätzungen nominaler
Zugriffstiefe können den Grenznutzen informieren, während eine zusätzliche
Zugriffstiefe für eine erneute Zulassung die veröffentlichte Engine-Zahl
braucht. Ein vollständig bekannter HQ-Bestand ohne Zugriffsertrag liefert
keinen eigenen Grund für einen weiteren Klick. Bleibt in jedem möglichen
Bestand mindestens eine Karte unidentifiziert und kann ein zufälliger
Einzelzugriff bei mehr als der Hälfte der möglichen Treffer neues Wissen
liefern, erhält der freie Run seinen Informationswert auch bei bekannten
Kandidaten. Der D50-Gegenfall aus `match_d1532f829371a95f` behält zwei
sichere Karten und lässt bei fünf Handkarten den kostenlosen HQ-Run zu.
Mögliche Kandidaten ohne belegte Kopie in HQ rechtfertigen keinen teuren
Informationsrun auf einen bekannten Pfad. Für den Vergleich mit R&D
zählen sicher bekannte Karten mit geringem HQ-Ertrag auch dann, wenn
weitere HQ-Kandidaten einen möglichen Ertrag offenlassen.

Die Regressionsfälle aus `match_8f30c57337f1af9d` prüfen den fehlenden
Trashnutzen vor dem Run (D131), den tatsächlichen Verzicht (D142),
den verbrauchten Informationszugriff (D146) und die kostenpflichtige
Wiederholung (D306). Der gebundene D19 aus `match_910071d4b10c4a02`
belegt die weiterhin zulässige Folge-Route unter demselben
Zentraldruckplan. Native Gegenfälle prüfen bezahlten Trash, tatsächlichen
Verzicht, bekannten Agenda-Diebstahl und einen Folge-Run nach neuer
Information.

#### HQ-Wissen bei verdeckten Installationen

`BeliefState` leitet HQ und die betroffenen verdeckten Installationen
aus einer gemeinsamen Folge side-sicherer Beobachtungen ab. Jeder
beobachtete verdeckte Abgang verbraucht eine passende Karte aus jedem
noch möglichen HQ-Bestand. Ein späterer Rez oder Zugriff schränkt einen
Abgang über dessen `installedPositionKey` ein. Die übrigen Abgänge bleiben
dabei wirksam. Die Projektion führt Mindestmengen in HQ, mögliche
bekannte Kopien und Grenzen für unidentifizierte Karten. Eine
vollständig bekannte Hand erfordert dieselbe konkrete Multimenge in
allen zulässigen Beständen.

Die Rekonstruktion fasst gleiche HQ-Multimengen zusammen. Aufdeckungen
aus dem aktuellen Ereignispräfix werden an ihren jeweiligen Abgang
gebunden. Für weiter verdeckte Installationen führt das Modell die mit
dem jeweiligen HQ-Bestand vereinbaren Kandidaten. Ein späterer
Entscheidungspunkt rekonstruiert mit den dann zusätzlich beobachteten
Ereignissen. Unsichere Quellenbindung bleibt unsicher. Ein Widerspruch
wird mit Eventbezug ausgewiesen, die tatsächliche Beobachtung bleibt
erhalten. Die bei einem reinen Zugriff oder einer Einsicht belegte
HQ-Größe begrenzt den Bestand vor dem Eintrag der frisch beobachteten
Karten. D168 aus `match_8f30c57337f1af9d` belegt den Fall Jenny Jett.
Kontrollierte native Spiele prüfen zwei tatsächlich installierte und
später in beiden Reihenfolgen gerezzte ICE.
Die Aktionsdiagnostik jeder Zentralroute führt den ausgewerteten Belief-Stand.
Ein öffentlich beobachteter Corp-Draw invalidiert die bekannte R&D-Spitze
und verändert die Zugriffsbewertung. Die D112-Gegenprobe hält die LegalActions
fest und prüft den Wechsel des tatsächlichen Zugriffsziels von R&D zu HQ.

Der Pilot `runnerCentralAccessVariation` materialisiert im letzten Klick bei
maximal zwei fehlenden Runner-Siegpunkten jeweils eine vollständige freie
Basisrun-Linie auf ungeschütztes HQ und R&D mit unbekanntem Zugriffsertrag.
Beide Linien haben P4, keine offene Pflicht, keinen bekannten Pfadrisiko-
oder Ressourcenunterschied und höchstens 20 Punkte Abstand im TurnPlanner.
Bei Gleichstand erhalten sie Gewicht eins. Innerhalb des Bandes erhält die
höher bewertete Linie Gewicht zwei. Eine laufende Bindung, eine belegte
Siegroute und ein relevanter Ressourcen- oder Sicherheitsunterschied
begrenzen die Variation. Die Engine wendet genau eine Variante über
`ai_turn_plan_selection` an. Der validierte Spielbeleg stellt vor dem ersten
Run-Fenster die konkret gezogene Planinstanz und ihren Step wieder her.
Die Runtime-Option ermöglicht einen Vergleich bei identischen Decks und
Seeds. Der Pilot deckt vorerst das Auswahl- und Zugriffsfenster ab.

Die Informationsroute bewertet ein öffentlich beobachtetes kostenloses
Run-Ende im laufenden Zug: Folgt auf den Basisrun ausschließlich kostenloses
ICE-Rezzen und ein von der Engine bestätigtes End-the-Run-Fenster ohne
Zugriff, rechtfertigt unveränderter Aufbau keine erneute identische Probe.
`run-analysis/runner-free-stop-observation.ts` liefert das öffentliche
Endereignis für Zielserver und Zug; `central-probe-outcome.ts` entscheidet
dessen Zulassung im Central-Owner.
Ein installierter Informations- oder Multiaccess-Bonus macht ein weiterhin
unbekanntes Zugriffsziel nicht zu einem belegten Payoff und öffnet diese
unveränderte, kostenlos gestoppte Probe nicht erneut.
Aktuell garantierter Zugriff, Kartenruns und geänderte Board-/Effektzustände
bleiben eigenständig bewertete Routen. Ein neuer Zug
öffnet eine neue Beobachtung; Kartenidentitäten oder verborgene ICE-Quotes
werden aus der Historie nicht rekonstruiert. Das Eingabe-DTO bewahrt dafür
die öffentlichen Engine-Felder `result`, `encounterContinue` und
`encounterWillEndRun`. Fehlende Outcome-Facts beweisen kein Run-Ende.
Ein öffentliches `decline_rez` ohne aufgelösten Effekt und reine
Runner-Bewegungen am selben Server erhalten die laufende Beobachtung.
Encounter-Auflösung, Zahlungen, Schaden und Zustandsänderungen werden
weiterhin getrennt klassifiziert. Auch reine Finanzierung durch ein Ereignis erhält sie,
wenn die öffentlichen Engine-Effekte ausschließlich Runner-Credits vergeben
oder Credits auf einer eigenen Karte einlagern beziehungsweise abheben. Andere Counter-Veränderungen
werden dadurch nicht als Finanzierung freigegeben.
Gemischte oder nicht quotierte Ereignisse eröffnen die Bewertung erneut.

Der Remote-Owner verwendet dieselbe Beobachtung für einen wiederholten
Basisrun mit bezahlbarem Trashziel und weiterhin nur bedingtem Probe-Zugriff.
`remote-contest-admission.ts` lehnt diese einzelne Runvariante ab, ohne ihren
bekannten Trashwert oder die Engine-Pfadquote zu verändern. Scorebedrohungen,
terminale Contests und garantierter Zugriff bleiben separat zugelassen.
Eine bezahlte Verteidigung belegt keine kostenlose Wiederholung: Der erneute
Run kann die Corp weiter Credits kosten und wird regulär bewertet.

Post-Break-ICE-Trash ist eine Vorbereitung der bestehenden
Central-Instanz. `post-break-trash-preparation.ts` vergleicht die
verbleibenden Zugriffe im aktuellen Zug mit Installation und exakt reservierten
Trash-Credits. Die erste Route setzt ein einzelnes bekanntes, gerezztes ICE mit
vollständig brechbaren End-the-Run-Subroutinen voraus. Verdeckte, bedingte oder
nur teilweise mitigierte Pfade begründen diese Vorbereitung nicht. Wartet ein
ansonsten sicherer, wertvoller HQ- oder R&D-Basisrun allein wegen der
Liquiditätsreserve nach einem Einzelzugriff auf Finanzierung, kann die
vollständig finanzierte Entfernung bei positivem Ertrag über mehrere
verbleibende Zugriffe zugelassen werden. Dafür bleiben Mindestliquidität,
Remote-Reserve, Zugriffskadenz und Handpuffer verbindlich. Die Zulassung ist
an genau diesen Run und die gequotete Entfernung gebunden. Quelle,
ICE-Ziel, Server, Kosten und Beobachtungs-StateVersion bleiben am Parent
gebunden; Installation und Run werden nach jeder Engine-Änderung neu bewertet.
Priorität und Grenzwert des bestehenden Central-Owners bleiben erhalten.
Nach der Installation übersteht die gebundene Entfernung auch eine notwendige
Unterbrechung durch Handbuffer- oder Sicherheitsaktionen. Der Central-Owner
prüft die weiterhin installierte Quelle, dasselbe ICE-Ziel sowie den aktuell
vollständig finanzierten Pfad erneut; er verlangt keine zweite Amortisierung
der bereits ausgeführten Installation. Eine vorübergehend blockierte
Runroute behält ihr Ziel, erhält dadurch aber weder höhere Priorität noch
eine Ausführungsfreigabe. Fehlende Quelle, geändertes Ziel oder fehlendes
Budget verwerfen die Bindung.

`runner.convert_run_window` übernimmt diese Bindung. Im echten Post-Pass-Fenster
verifiziert er die kanonische CardSpec-Fähigkeit, das aktuelle gerezzte Ziel und
die tatsächlich angebotenen Kosten gegen den reservierten Betrag. Erst dann
vollendet der Step die vorbereitete Entfernung vor dem weiteren Zugriff.
Aus der Vorabquote werden keine zukünftigen LegalActions erzeugt.

`packages/ai/src/runner/central-pressure/` bündelt den Owner:

- `central-pressure-signals.ts`: Ziel- und Routenvergleich, Zugriffskadenz,
  Vorbereitung, angesammelte Druckkonversion und ausdrückliche Disposition;
- `central-pressure-development.ts`: Aufbau einer konkreten Access-Engine;
- `central-pressure-funding.ts`: exakt gebundene Finanzierung dieser Vorbereitung;
- `central-pressure-plan-module.ts`: Discovery, Assessment, Materialisierung
  und Fortschrittsbeleg der residenten Central-Instanz.

Die Runtime liefert aktuelle Runbewertungen, Coverage- und Safety-Fakten,
Vorbereitungsrouten und den residenten Parent. Finanzierung und Reserveprüfung
nutzen gemeinsam mit Remote die Dienste in
`run-analysis/runner-plan-run-funding.ts`; aktuelle Route, Risk-Quote und
Access-Commitment kommen aus `runner-plan-run-route-facts.ts`. Sabotage- und
Bypassvorbereitung sowie ihre exakten Choices teilen
`runner-run-preparation.ts` und `runner-run-preparation-choice-binding.ts`.
Diese Dienste wählen keinen Executor. Die gemeinsame Herkunft eines laufenden
Runs ist in `plans/runner-run-origin-contract.ts` typisiert. Kein Central-Modul
importiert die Live-Runtime oder eine Planregistry zurück.

Der Run-Window-Owner bindet Zahlungsangebote und die Fortsetzung einer
unterbrochenen Aktion an die Seite, StateVersion und den Timingpunkt der
aktuellen Engine-Entscheidung. Bei einem bestehenden Zahlungsfenster
müssen auch die ursprüngliche Aktions-ID und die Fenster-ID übereinstimmen.

## 3. `runner.contest_remote`

Eine Installation oder ein Untertypwechsel vor dem Run darf den entscheidenden
Agendapunkt nur mit einem an Aktion und Zustand gebundenen Engine-Nachweis
beanspruchen. Das ICE-freie Fort enthält dabei eine bekannte Agenda. Weitere
Root-Karten müssen bekannt und gerezzt sein. Der Nachweis spielt den Zugriff
in der tatsächlichen Reihenfolge durch, einschließlich eines möglichen
Trashverzichts und des gesamten Stehlpreises. Verdeckte Inhalte oder eine
ungelöste Reaktion lassen den Nachweis offen.

Bei einem reinen Informationsrun auf ein Fort mit offenem Asset und
unbekannten, unentwickelten Karten vergleicht der Plan die bekannten
Wegkosten mit dem Preis für das Asset und der verbleibenden Mindestreserve.
Eine dringliche Wertung, zusätzliche Kapazität oder eine günstigere Route
verhindern die pauschale Zurückstellung. Bei bekannten Inhalten vergleicht
die KI die tatsächlich zugänglichen Trashziele nach dem verbleibenden
ICE-Pfad und dem noch ausstehenden Zoll. Bereits gezahlte Beträge bleiben
im aktuellen Guthaben berücksichtigt.

Auf der letzten regulären Aktion darf ein einfacher Run gegen eine verdeckte
Karte mit mindestens zwei Fortschrittsmarkern einen Credit des spekulativen
Puffers verwenden. Voraussetzung sind genau ein unbekanntes ICE, ein
kostenfreier bekannter Pfad ohne prognostizierten Schaden und keine sichtbare
Rez-Unterstützung während des Runs. Handpuffer, Programminvestition,
Zugriffskosten und bekannte Pfadpflichten bleiben wirksam. Das unbekannte
ICE bleibt ein Risiko.

Bei einer möglichen spielentscheidenden Wertung vergleicht
[Remote Contest](../../../packages/ai/src/runner/remote-contest/remote-income-run.ts)
die Wartung einer Einkommensquelle mit Basiscredits und dem sofort finanzierbaren
Run auf dasselbe Fort. Bei genau einem unbekannten ICE und
kostenfreiem bekanntem Pfad darf die Vorbereitung zuerst die letzte fehlende
der drei üblichen Breakerklassen wiederherstellen, wenn das Startguthaben
beim Run mindestens erhalten bleibt. Das rechtfertigt den Tausch von
zusätzlicher Liquidität gegen breitere Abdeckung. Es gibt keine Annahme
über die Identität des ICE.

Die Engine berechnet im Runner-Hauptfenster für zwei bis fünf verbleibende
Aktionen die Kosten und Erträge einer bedingten Folge aus normaler Wartung,
wiederholbarem Einkommen und abschließendem Run derselben Quelle.
`runnerIncomeRunPreparation` enthält nur den aktuellen Aktionsbezug und
Ressourcenbeträge pro Quelle und Fort. Die Berechnung endet vor dem Run
oder an einem neuen Antwortfenster. Der Plan bindet bei jeder Entscheidung
nur die aktuelle Aktion. Eine Guthabenprognose darf eine an den aktuellen
Kontostand gebundene Aktivierung nicht auf einen anderen Betrag übertragen.
Die Zurückstellung einer gewöhnlichen P5-Wartung
in §6 bleibt für alle übrigen Angebote wirksam.

Die gemeinsame Trashbewertung berücksichtigt Zugriffslimits, die Wahl
zwischen Zahlung und Tag sowie den möglichen Verlust passender installierter
Runner-Karten. Eine aktive, installierte Zollquelle wird gegen den aktuellen
Mindestkreditbestand und den gebundenen Bedarf bewertet. Ein bereits bezahlter Zoll
ist verbraucht. Die aktuelle Enginequote zum ersten Tag kann das Risiko
zusätzlich belegen. Ein verdeckter Fund im HQ hat keinen aktiven Zoll.

Die gemeinsame Trashbewertung für bekannte erneuerbare Einkommensquellen
verwendet den aktuellen Mindestkreditboden anstelle des gewünschten späteren
Wirtschaftsaufbaus. Das gilt für passives Zugbeginneinkommen und profitables
wiederholbares Aktionseinkommen aus kanonischen Kartenfunktionen. Der reale
Trashpreis, unsichere Wirkung und eine konkret gebundene Parent-Verpflichtung
bleiben entscheidend. Ein positiver Nutzen erlaubt weder unbezahlbare Kosten
noch das Unterschreiten dieser tatsächlichen Reserven. Endliche gespeicherte
Pools erhalten dadurch keinen erneuerbaren Ertrag. Vorab bewertetes Runziel
und tatsächlicher Access verwenden denselben Mindestboden aus der aktuellen
Economy Posture; ein bekannter Einkommens-Root bleibt damit auch vor dem
Run ein ausführbares Denial-Ziel. Match 1bb4 D12/D139 sowie generische
Kosten-/Reservegegenfälle prüfen beide Owner und den nativen Trash.

Eine bekannte aktive, ungewartete und unbegrenzte Ein-Aktions-Rückführung
offener Nichtagenden aus den Archives unter F&E ist bei nur einer oder zwei
verbleibenden F&E-Karten ein konkretes Denial-Ziel. Der gemeinsame
Access-Funktionsfakt bindet Quelle, aktuelle Sicht, Deckanzahl und mindestens
ein wirklich offenes geeignetes Archivziel. Verdeckte Archivkarten werden
nicht erraten; ein größeres F&E, eine inaktive Quelle oder ausschließlich
verdeckte Ziele begründen diesen aktuellen Zweck nicht.

Zielbewertung und tatsächlicher Access-Trash verwenden denselben aktuellen
Funktionsfakt sowie die echten Preise und Reserven. Der bestehende Remote-
Owner ordnet diesen gebundenen Trash-Zweck in P4 dem Druck auf die normale
Deckout-Siegbedingung zu. Er wird dadurch weder zu einem garantierten Sieg
noch zu einer terminalen Wertungsfrist. Gegenantworten und unbekanntes ICE
bleiben offen. Die Finanzierungsangabe eines Runziels enthält auch die
tatsächlich quotierte Prerun-Creditreserve; eine dort geblockte Creditlücke
darf nicht zugleich als fehlender Geldbedarf veröffentlicht werden.
`access/corp-deck-recovery.native.test.ts` prüft die tatsächliche Auswahl,
Zahlung und Engine-Fortsetzung sowie Sicht-, Zustands- und Budgetgrenzen.

Am Zwei-Punkte-Matchpoint kann bereits ein einzelnes ICE ein verdecktes,
noch nicht avanciertes Wertungsziel schützen. Der öffentliche Terminalfakt
verwendet dafür keine Mindestzahl von zwei ICE. Er gibt die gewöhnliche
Zukunftsreserve für den bedrohten Remote frei; tatsächliche Pfadkosten,
Coverage und Sicherheit bleiben bei der aktuellen Runquote. Weder die
verdeckte Kartenidentität noch ein sicherer Agendaertrag werden behauptet.
Der unveränderte API-Checkpoint B815/D57 prüft den einzelnen Keeper sowie
die Gegenfälle ohne Wertungsfrist und mit fehlendem Zahlungsbudget.

Eine öffentliche terminale Remote-Frist mit zwei verbleibenden Aktionen kann
eine aktuelle vollständige, verpflichtende Stack-Suche als Vorbereitung tragen.
Der Remote-Owner setzt dafür einen durch Sicht und Decksnapshot vollständig
abgeglichenen eigenen Stackbestand, ein kanonisches Bypass-Ereignis und genau
eine bekannte, gerezzte ETR-Schicht voraus. Die gemeinsame Pfadquote zieht
beide Ausgaben ab und prüft Zugriff, Stealzahlung und Sicherheitsreserve.
Eine bereits ausführbare Contest- oder konkrete Installationsfolge behält ihren
Vorrang. Der verdeckte Root wird weiterhin nach dem öffentlichen Wertungsfenster
bewertet.
Die gemeinsame Aktionsklassifizierung übernimmt ausdrücklich gebundene
Remote- und Zentralvorbereitungen als unabhängige Owner-Nachweise. Ein
Coverage-Plan darf seine eigene Suchverwendung wegen eines fehlenden Breakers
oder einer unvollständigen temporären Route ablehnen; daraus entsteht kein
globaler Ausschluss einer vom anderen Run-Owner gebundenen Vorbereitung.
Zurückgewiesene Zentralvorbereitungen liefern diesen Nachweis nicht.

Der Resolver übernimmt ausschließlich das im Remote-Step gebundene eigene
Suchziel aus der aktuellen Engine-Choice. Die ausgeführte Suche öffnet ein
neues Informationsfenster. Erst danach bewertet der Remote-Owner die tatsächlich
angebotene Bypass-Action. Paarung 939 G6/D119–124 belegt das unmittelbar
abgewendete Wertungsfenster als verifizierten Teil von SP-650. Längere Such-
und Finanzierungsfolgen bleiben offen.

Bei einer vom bestehenden öffentlichen Terminal-Contest-Vertrag erkannten
Remote-Frist verwendet die gemeinsame Prerun-Quote
`terminal_remote_last_chance`. Der Ressourcenvertrag unterscheidet dabei
bekannte Zahlungen, zukünftige Liquidität und unsicheres Risiko. Die gemeinsame
Interpretation liegt in
[`runner-run-resource-policy.ts`](../../../packages/ai/src/run-analysis/runner-run-resource-policy.ts):

- `preserve_runway` schützt die gewöhnliche Reserve für Entwicklung und spätere
  Runs. Weder Corp-Matchpoint allein noch ein fremdes Runziel geben sie frei.
- `terminal_contest` gibt dieses Budget für den aktuellen, öffentlich bedrohten
  Remote frei. Nach dem Run darf null liquide Reserve verbleiben. Bereits
  bezahlte Programminvestitionen und pauschale Credit-/Handpuffer für unbekannte
  ICE sind kein hartes Veto. Ihre Unsicherheit bleibt in Route, Quote und
  Evidence sichtbar; `conditional_access` wird dadurch nicht garantiert.
- Bekannte ICE-, Run- und Stealkosten, fehlende bekannte Coverage, unmittelbar
  tödlicher Schaden sowie ausdrücklich gebundene konkrete Zahlungsverpflichtungen
  bleiben verbindlich. Ein Zukunftspolster ist keine solche Verpflichtung.
- Eine konkrete Handvorbereitung darf den Angriff verbessern, wenn sie mit dem
  verbleibenden Run im aktuellen Zug zusammenpasst. Ein spekulativer Puffer für
  unbekannten Zugriff darf die letzte ausführbare Chance nicht verbrauchen.

Der Run-Evaluator erzeugt die aktuelle zweckgebundene Quote. Direkte
Konversion, Funding-Admission und Remote-Owner konsumieren dieselbe Politik;
ein Consumer darf den allgemeinen Mindestbetrag nicht zusätzlich auf eine
bereits freigegebene terminale Route aufschlagen. Economy führt ausschließlich
den an Server, Action und Remote-Parent gebundenen Vorbereitungsschritt aus.
Nach diesem Schritt wird die Route erneut mit den tatsächlichen Ressourcen
bewertet. Ein Run-Window revalidiert die öffentliche Frist vor der weiteren
Ressourcenquote. Entfällt sie, gilt wieder die gewöhnliche Reservepolitik.
Bekannte neue Sperren bleiben unabhängig davon beim zuständigen Run-Owner.

Ist der terminale Remote-Pfad wegen unbekannten ICE nur bedingt erreichbar,
darf sein Owner freie Klicks vor dem Angriff für zusätzliche liquide Credits
verwenden. Voraussetzung sind eine aktuell zulässige terminale Route und eine
exakte freie Basis-Geldaktion vor einem normalen Basisrun. Die bestehende Funding-Suche finanziert höchstens
die allgemeine Zielreserve beziehungsweise den mit den übrigen Klicks
erreichbaren Betrag; ein Run-Klick bleibt reserviert. Dieser Bedarf behauptet
keinen Preis für verdecktes ICE. Economy bindet ihn an denselben Remote-Parent
und quotiert nach jedem echten Schritt erneut. Ein vollständig bekannter Pfad,
eine erfüllte Zielreserve oder der letzte Klick erzeugen diese zusätzliche
Vorbereitung nicht. D243 sowie die native Folge aus Geldaufnahme und Run
sichern diese Grenze einschließlich deterministischem Replay ab.

Die nativen Zustände und Gegenfälle in
`terminal-remote-reserve-policy.test.ts` prüfen die gemeinsame Budgetfreigabe,
Funding → Run mit unverändertem Parent, unvollständig bepreiste Präfixe,
konkrete Zusatzverpflichtungen und bekannte unüberwindbare Stops. Der
unveränderte API-Checkpoint `match_941dab6aa9a05dd1` D187 hält zugleich fest,
dass die Budgetfreigabe einen echten bekannten Zahlungsfehlbetrag nicht löst.

Bei einem Run mit normalem Zugriff bestimmt die öffentliche Frist bereits
am Runstart den Zweck `contest`, auch
wenn der verdeckte Root noch als unbekannter Zugriffsertrag geführt wird.
Die spätere Probe-Klassifizierung darf diesen Zweck nicht in `information`
zurückstufen. Programmzahlungen und Encounter-Fortsetzungen bleiben an
denselben Parent und dessen Reserve gebunden; gewöhnliche Informationsruns
behalten ihr eigenes Ausgabenlimit. Die gespeicherte Salazar-Stellung D154–156
und der Informationsrun D51/D55 aus den menschlichen Partien prüfen beide
Richtungen in `human-salazar-run-purpose.test.ts`.

Bei einer öffentlich erkennbaren Siegfrist und einem Remote ohne ICE prüft
dieselbe Prerun-Quote den Handpuffer für verdeckten Zugriff unter akutem
Schadensdruck. Ein in der Engine gequoteter Basisdraw mit genau einer
zusätzlichen Handkarte und ohne Ziehsteuer erhält Vorrang, wenn danach
derselbe kostenlose Basisrun noch im aktuellen Zug ausführbar ist. Die
Vorbereitung nutzt `runner.defense_and_recovery`, der Run bleibt bei
`runner.contest_remote`. Der Mindestpuffer setzt die bekannte
Zugriffsgrenze um. Kosten einer verdeckten Agenda bleiben bis zum Zugriff
offen.

Im bereits gebundenen terminalen Contest verwendet der Run-Window-Owner dieselbe
Ressourcenpolitik unabhängig von der Zahl noch verfügbarer Hauptaktionen. Die
frühere Ausnahme nur für eine reine ETR-Zahlung bei null Aktionen entfällt.
Die aktuelle legale Zahlung muss weiterhin den Encounter finanzieren;
bekannte Restkosten und konkrete Gefahren werden separat geprüft. Unbekanntes
ICE und unbekannter Zugriff bleiben bewusst eingegangene Risiken. Normale
Runs behalten ihre Reserve. Die nativen Stellungen aus Paarung 588 G11 und
590 G4 prüfen bezahlten und kostenlosen Break, Parent-/Executorbindung,
unterschiedliche Restaktionen sowie die Rückkehr zur gewöhnlichen Politik bei
entfallener Siegfrist. Veraltete und unbezahlbare Zahlungen erhalten weiterhin
keine aktuelle Zahlungsquote.

Der vorgelagerte Materialfilter erhält eine öffentlich belegte terminale
Remote-Frist auch bei negativem allgemeinem Risikowert, wenn die exakte
aktuelle Runquote durch die gemeinsame direkte Terminalzulassung gedeckt ist.
Dieselbe Zulassung gilt bei der anschließenden Bindung der konkreten Action.
Ein allgemeines `run_now` zusammen mit Dringlichkeit ersetzt diesen Nachweis
nicht; eine ungeklärte Trace-Gefahr bleibt blockierend. Die bereits getrennt
zertifizierten Nicht-Flatline- und festen Tag-Cleanup-Routen bleiben erhalten.
Die vorhandenen Prüfungen auf Vorabreserve, Finanzierung, Vorbereitung,
kritischen Schaden, Wiederholung eines gescheiterten Pfads und konkreten
Zugriff bleiben wirksam. Das schafft keinen garantierten Steal aus einer
verdeckten Agenda und öffnet keine Route mit fehlender Abdeckung. Die
Entscheidung bleibt beim bestehenden Remote-Owner und dessen gebundener
Run-Action, statt vor dessen Aufnahme am gewöhnlichen Materialwert zu enden.

Bei leerer Grip und leerem Stack darf der bestehende Contest-Owner seine
letzte öffentlich belegte terminale Chance mit einem riskanten Zufallsbruch
zulassen. Der begrenzte Nachweis verlangt einen aktuellen Basisrun, vollständig
bekannte gerezzte ICE, genau eine zufällig zu brechende feste ETR und ansonsten
nur ausdrücklich null Schaden oder vollständig bezahlbare ETR-Maut. Sichere
Coverage, eine aktuelle Draw-/Installationsalternative, unbekannte ICE,
positiver Schaden, zusätzliche Stops oder offene Kosten sperren diesen Pfad.
Der Nachweis bleibt als typisierter Teil des Run-Risikovertrags an Quelle,
Server, Version, Breaker, ICE und Subroutine gebunden. Der Run-Window-Owner
revalidiert denselben Restpfad und darf ausschließlich die genau gebundene
kostenlose ETR-Brechung von der allgemeinen Zufallsbruch-Handreserve ausnehmen.
Andere Sicherheits-, Zahlungs- und Break-Ausschlüsse bleiben wirksam. Paarung
581/R4/G34/D408 belegt die sonst sichere Aufgabe der letzten Chance; der
Originalwürfel verliert weiterhin, zwölf von 24 getrennten Gegenwürfeln
gewinnen über die vollständige Engine-Folge. Das ist keine sichere Coverage
und keine allgemeine Zulassung gefährlicher Runs (SP-731; Bezug zu SP-125).

Der gemeinsame Vergleich pro Zielserver berücksichtigt nur Runvarianten, die
der Run-Owner auch zulässt. Ist ein Basisrun vorhanden, repräsentiert ein
Kartenevent ohne sichtbaren Mehrwert den Server nicht. Sonst kann eine später
abgewiesene Eventvariante die exakte Coverage-Bindung des Basisruns verdrängen
und den Remote-Parent verlieren. Die Prüfung nutzt den bestehenden
`runnerCardRunHasVisibleDifferentialPayoff`-Vertrag vor der Rangfolge;
produktive Eventruns und ihre eigenen Ressourcenquoten bleiben erhalten.
`meta-403-round7-planning.test.ts` sichert den ursprünglichen terminalen
Parent, Coverage-Executor und P2-Vorrang trotz übervoller Hand ab.

Positionswissen verarbeitet auch eine öffentlich ausgewiesene Selbstentsorgung
innerhalb einer aktivierten Fähigkeit. Der tatsächliche Trash der Quelle wird
über Definition und stabile installierte Position gebunden; bekannte
Geschwisterpositionen werden entsprechend verschoben. Auszahlung ohne Trash
und die Entsorgung einer anderen Quelle entfernen dieses Wissen nicht. Die
ursprüngliche Ereignisfamilie bleibt erhalten, damit eine installierte Quelle
nicht zusätzlich als Abgang aus HQ gezählt wird. Ein später verdeckt
installiertes Ziel erhält dadurch keine alte Kartenidentität.

**Klasse:** `bounded_sequence` oder bei wiederkehrendem Ziel
`strategic_campaign`
**Rolle:** Vordergrund; bei unmittelbarer Score-Threat P2
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Mögliche Phasen:

```text
classify_remote
assess_score_threat
fund_access
obtain_path_answer
run_remote
resolve_access
recontest_or_complete
```

Der Plan muss unterscheiden:

- akute Siegagenda;
- wirtschaftlich wertvolles Asset;
- leeres oder bekannt wertloses Remote;
- Ambush-/Damage-Risiko;
- deckstrategisch begründeten wiederholten Remote-Druck.

Ein unbekanntes avanciertes Root darf vor einem bereits bezahlbaren Basisrun
eine exakt gebundene Einzelkarten-Aufdeckung erhalten. Der Remote-Owner prüft
die aktuellen Aufdeckkosten, mindestens einen verbleibenden Run-Click sowie
Pfadkosten und native Runreserve gemeinsam. Ein allgemeiner Wunsch nach
weiterer Liquidität sperrt diesen Schritt nicht, wenn der vorhandene
Run-Konversionsnachweis die konkrete Route bereits freigibt und nach der
Aufdeckung deren Geld- und Aktionsbedarf gedeckt bleibt. Ein offener
Fundingbedarf, ein
bekanntes oder bereits exakt aufgedecktes Root und der letzte Click erzeugen
diese Vorbereitung nicht. Der konkrete Informationsschritt bleibt bei
`runner.contest_remote`; weitere Sabotage- und Bypassrouten behalten ihre
eigenen Nachweise.

Das Aufdeckgedächtnis verliert die Positionsbindung beim bestätigten
ICE-Tausch. Eine ICE-Verschiebung kann mehrere Indizes verändern und
invalidiert die ICE-Positionen der betroffenen Forts. Zur Auswahl muss
die aktuelle Option an eine sichtbare Position gebunden sein.

Quelle, Action, side-sichere Root-Instanz, Position und StateVersion werden
vor der Aufdeckung gebunden. Die anschließende Engine-Choice übernimmt nur
das eine passende aktuelle Optionsfeld; sie wählt weder ein anderes Fort
noch eine neue Strategie. Fehlende oder widersprüchliche Bindung scheitert
geschlossen. Nach der privaten Beobachtung wird der mögliche Run regulär
neu bewertet, ohne die bisherige Run-Action über die Informationsgrenze zu
fixieren. Paarung 493/R1/G7/D44 und native Engine-Gegenfälle sichern diesen
Übergang; Paarung554/R4/G14/D49 ergänzt den nativen Fall unterhalb der
allgemeinen Economy-Zielreserve. Allgemeine ICE-Offenlegung aus SP-358
bleibt eine eigene Frage.

Ein allgemeiner Matchpoint-Fokus wird vor den konkret bewerteten Remote-Routen
zusammengeführt. Er darf deren aktuelle Finanzierungs- oder Coverage-Bindung,
Zugriffsvertrag und Risikoquote nicht überschreiben. Ein bereits berechneter
Bank-Support bleibt damit am selben Remote-Parent und Bedarf gebunden; eine
fehlende bezahlbare Route wird durch den Bedrohungsfokus nicht ausführbar.

Die geteilten terminalen Remote-Fakten berücksichtigen auch das weiterhin
gültige Positionswissen des Belief-Owners. Eine aufgedeckte und danach wieder
verdeckte bekannte Nicht-Agenda begründet weder durch Advancement noch durch
früheres Scoring aus demselben Server einen Agenda-Notfall. Unbekannte weitere
Root-Karten und erinnerte Agendas behalten ihre Bedrohungsprüfung; Austausch
und Wissensinvalidierung bleiben beim bestehenden Belief-Owner. Paarung 559
G10 D239 sichert den Originalzustand nach dem Aufdecken einer TRAP sowie
die produktive Planentscheidung und die relevanten Gegenfälle.

Auch vier fehlende Corp-Punkte können durch einen bereits sichtbar avancierten
Remote im nächsten Zug erreicht werden. Die gemeinsame Bedrohungsquelle
`runner-terminal-contest-threat.ts` erhält dieses Fenster bereits ab einem
Counter, wie bei einer möglichen Vier-Advancement-Agenda mit drei Punkten.
Sie behauptet keine verdeckte Kartenidentität. Eine bekannte oder gültig
erinnerte kleinere Agenda und eine Nicht-Agenda begründen dieses Vier-Punkte-
Fenster nicht. Paarung719/R6/G25/D351 belegt die Folge: Der fehlende gemeinsame
Bedrohungsfakt verhinderte die vollständige Bank→Darlehen→Basiscredit-Finanzierung
des bekannten 24-Credit-Pfads. Der Bank-Owner führt nur seine Auszahlung aus;
die bestehende Funding- und Run-Zulassung prüft danach jeden echten Zustand
erneut. Unvollständig geprüfte bekannte Pfade und fehlende Run-Klicks erhalten
dadurch keine Finanzierungszusage. Unbekanntes ICE erhält auch bei garantiertem
Finanzierungsertrag keine Zugriffsgarantie.

Erinnerte, weiterhin gültige Remoteagenden geben ihre Definitionsidentität
an dieselbe Engine-Selbstkostenquote wie bekannte Zentralagenden weiter.
Der aktuelle vollständige Servermodifikator bleibt zusätzlich gebunden; eine
wieder verdeckte Root wird dadurch nicht öffentlich aufgedeckt.
Fehlt einer terminalen, vollständig bekannten Route nur die Finanzierung,
darf der vorhandene Last-Chance-Finanzierungsbedarf auch eine bereits
zulässige nichttödliche Handreserve-Unterschreitung vorbereiten. Vor der
Freigabe wird die komplette Route mit den garantierten Ressourcen neu
gequotet. Unbekannte ICE, tödlicher Schaden oder fehlender Endklick
erhalten keine Freigabe. Finanzierung und Run behalten denselben
`runner.contest_remote`-Parent.

Jede unmittelbar ausführbare Run-Variante prüft ihre eigene Vorabreserve.
Die Bereitschaft einer Bypass-Variante desselben Servers zertifiziert weder
den normalen Run noch dessen unbekannte Encounters. Ein blockierter
Variantenvertrag erhält eine ausdrückliche Ablehnung; der ausführbare
Geschwisterpfad bleibt beim selben Remote-Parent.

Auch der Sonderpfad für eine sichtbare Agenda erhält einen noch offenen
Coverage-Bedarf an der exakten Run-Action. Eine hypothetisch brechbare Route
nach bezahltem Subtypwechsel ist vor diesem Rig-Schritt nicht direkt ausführbar.
Eine aktuelle Variante ohne diesen Bedarf darf am selben Fort bereits starten;
ihre Freigabe überträgt sich auch bei terminalem Contest nicht auf den
unvorbereiteten Basisrun. Nach jedem echten Vorbereitungsschritt werden die
aktuellen Engine-Fakten erneut bewertet.

Das gilt auch ohne entdeckte ausführbare Remote-Planinstanz: Blockiert die
aktuelle Variante an ihrer typisierten Vorabreserve, klassifiziert der
Remote-Owner sie ausdrücklich als unproduktiv. Sie darf nicht ownerlos
bleiben und dadurch den gesamten TurnPlanner trotz ausführbarer Erholung
abbrechen. Der native Präfix von Paarung 578 G27 sowie die wieder
aufgefüllte Hand prüfen Sperre, vollständige Coverage und regulären Tagabbau.

Ein Erstbegegnungs-Bypass um gerezztes oder unbekanntes, rezzbares ICE
erhält den Wert eines frischen Zugriffs, wenn die Route zur unbekannten
Remote-Root garantiert und vollständig bezahlt ist. Ohne offene ICE-Wirkungen
darf sie die allgemeine Entwicklungsreserve bis zur Mindestreserve einsetzen.
Beim letzten Klick darf ein Bypass um bereits gerezztes ICE auch die
allgemeine Mindestreserve nutzen. Die Kosten des Run-Events, sichtbare
Steal-Kosten, die Notfallreserve und die Sicherheitsprüfung des Runpfads
bleiben bindend. Eine akute Scorebedrohung behält ihren eigenen Reservevertrag.
Die Root bleibt unbekannt und der Verbrauch der Eventkarte fließt in die
Bewertung ein. Match 7097801c D33 belegt den Bypass mit drei Credits und
einem Klick. Match 734d6341 D34 und die Gegenfälle mit unbekanntem Rest-ICE
oder offenen Steal-Kosten sichern die Grenzen.

Coverage-Unterstützung gehört zur exakt bewerteten Run-Action. Eine auf demselben
Server bereits ausführbare Bypass-Variante übernimmt nicht den Breakerbedarf
des normalen Runs, auch bei einer terminalen Scorebedrohung. Die bestehende
Reconciliation entfernt die überholte Parentbindung und erhält unabhängig
sinnvolle Rig-Projekte. Paarung 524 G6 D158 prüft den gesamten Originalpräfix,
den Remote-Executor und die echte Engine-Anwendung der bereiten Eventroute.

Ersetzt eine aktuell ausführbare gezielte ICE-Entfernung die blockierte
Runroute, entfernen Central- und Remote-Signal den bisherigen `supportNeedId` bereits
bei der Routenbildung. Der ersetzte Coverage-Bedarf darf nicht zugleich eine
Child-Bindung verlangen, während der Parent seinen eigenen Vorbereitungsschritt
ausführt und keine offene Need mehr veröffentlicht. Die bestehende
Coverage-Reconciliation erhält unabhängig weiterhin sinnvolle Breakersuchen;
vor dem Routenwechsel bleibt eine tatsächlich benötigte Child-Bindung erhalten.
Die gespeicherten Entscheidungen D159/D160 aus Paarung 425 prüfen beide Seiten
dieses Übergangs mit den historischen LegalActions und Runtime-Checkpoints.

Die Discovery einer solchen gebundenen Vorbereitung verlangt noch keinen
bereits erreichbaren Folgerun: Der aktuelle Vorbereitungsschritt kann gerade
dessen Blocker beseitigen. Davon getrennt bleiben die bereits zugelassenen,
positiv bewerteten Kampagnenköpfe, mit denen Coverage seine Vorbereitung
abstimmt. Diese beiden Mengen dürfen in der gemeinsamen Disposition nicht
zusammenfallen. Die drei Kontrollen in
`runtime/runner-targeted-ice-trash-plan.test.ts` sichern Entfernung gerezzten
und ungerezzten ICE sowie die Rez-oder-Trash-Variante ab.

Öffnet eine gezielte ICE-Vorbereitung ein Zahlungsfenster, behält der
ursprüngliche Zentral- oder Remoteplan sein gewähltes ICE, auch wenn der
Einkommensplan eine Bank aktiviert. Bei der Fortsetzung prüft der Owner
Quellkarte, Aktion und Fenster-ID. Die anschließende Zielauswahl bindet an
die StateVersion der fortgesetzten Aktion und übernimmt das zuvor gewählte ICE.
Paarung 557/R1/G18/D320 ergänzt den Zentralfall mit verdrängter Run-Finanzierung: Der aktuelle HQ-Vorbereitungsschritt behält keinen Need des noch nicht neu quotierten Folgeruns. Der Funding-Owner und seine fail-closed Parentprüfung bleiben unverändert.

Die Runpfad-Projektion trennt einen nicht tödlichen Handpufferverstoß von
unmittelbarer beziehungsweise Cleanup-Flatline. Ein bekannter Zugriff bleibt
bei überlebbarem Schaden grundsätzlich abfangbar; der bestehende
Contest-Owner entscheidet weiterhin, ob sein terminales Letztchancenfenster
den normalen Handpuffer überstimmen darf. Die Schadensprojektion summiert dazu
alle bekannten Folgequellen einschließlich Zugriffsschaden auch nach einer
ersten Reservewarnung weiter. Eine Reservewarnung allein darf weder
`accessPayoffContestable` noch die bekannte Überlebbarkeit auf `false` setzen.
Es entsteht keine zusätzliche Runwahl oder Ausnahme im Choice-Resolver.
Diese Nicht-Flatline-Zulassung betrifft den normalen Schadenspuffer.
Eine zusätzlich bekannte ETR-Sperre ohne passende Coverage oder eine offene
Finanzierungslücke bleibt auch bei diesem terminalen Contest verbindlich.
Die Finanzierung umfasst neben Event- und ICE-Kosten auch die anschließende
Agendaübernahme aus frei verfügbaren Credits. Die Engine liefert hierfür
eine an Fort und StateVersion gebundene öffentliche Mindestquote, auch bei
unbekanntem Root; sie enthält ausschließlich öffentliche aktive oder für den
laufenden Zugriff persistierte Steal-Modifikatoren. Null wird ausdrücklich
gequotet. Eine bekannte Agenda benötigt ihre vollständige, zusätzlich an ihre
Instanz gebundene Quote. Die AI-DTO erhält beide Verträge; fehlende, veraltete
oder widersprüchliche Quotes zertifizieren keinen bezahlbaren Agenda-Contest.
Historische Ablehnungen ersetzen keine aktuelle Kostenquote. Der Fehlbetrag
geht an den bestehenden Funding-Owner und sperrt auch eine gezielte
Bypass-Vorbereitung für dieselbe Agenda. Bekannte Trash-Ziele und gequotete
Access-Replacements behalten ihre eigenen Zugriffsverträge.

Ein bereits zugelassener terminaler Remote-Contest erhält seine gebundene
nichttödliche Handboden-Ausnahme auch bei noch unbekannter Rootkarte. Der
Run-Window-Owner prüft dazu den tatsächlichen Contest-Parent, dessen terminale
Bedrohung, aktiven Zugriffszweck und Run-Risikovertrag; er erfindet keinen
bekannten Agenda-Payoff. Normale Informationsruns, abgelehnte Zugriffe,
fehlende Bindungen sowie sofort tödlicher Schaden bleiben ausgeschlossen.

Bei aus der side-sicheren Central-Memory identifizierten Agendas ergänzt die
kanonische Engine-Definitionsquote die aktuelle öffentliche Fortquote um die
Eigenkosten der Agenda. Mehrere bekannte Kandidaten reservieren den höchsten
Einzelpreis; eine bloße Typbeobachtung erfindet keine Kartenidentität. Der
bestehende Central-Parent behält ein solches Ziel, wenn seine exakt gebundene
Finanzierungsroute garantiert gedeckt ist, auch wenn der aktuell noch
unfinanzierte Zugriff lokal keinen positiven Wert besitzt.

Ein dringender Score-Contest finanziert die echte Pfad- und Zugriffslücke bis
zum nichtnegativen Restbudget. Der allgemeine Liquiditätsboden vergrößert
diesen Fehlbetrag nicht; ausdrücklich gebundene Reserven und unbekannte
Folgerisiken gelten weiterhin. Eine gequotete Zahlung-oder-ETR-Subroutine wird
mit genau dieser Subroutine an die Engine-Breakerquote gebunden, damit eine
billigere oder kostenlose Brechung in derselben Pfadberechnung erhalten bleibt.

Nach der verbindlichen Moduswahl einer gedruckten Subroutine bleibt die
Runner-Zahlung beim tatsächlichen Run-Root und Executor. In diesem Fenster
existiert nur die gebundene `resolve_choice`-Aktion. Die Engine liefert deshalb
die noch offenen Subroutinen des aktuellen Encounters zusätzlich in
`subroutineModeQuote.encounterRemainingSubroutineIds`: nach bereits gebrochenen,
aufgelösten und ignorierten Subroutinen sowie den aktuellen Trode-/Wartungsregeln.
Ein leeres Array belegt ein leeres Restpaket; ein fehlendes Array belegt nichts.
Der positive DTO-Vertrag bindet diese Fakten an Quelle, Run, Choice, Option und
StateVersion. Der vorhandene Run-Risikodienst nutzt sie nach der Zahlung für
seine Restpfadprüfung. Er erzeugt keine Ersatz-Fortsetzungsaktion. Native
Owner-, Zahlungs-, Abbruch-, Replay- und Bindungsgegenfälle liegen im regulären
AI-Paketpfad `runtime/printed-subroutine-payment.native.test.ts`.

Die Quote zertifiziert `blockedOnlyByDamage` erst nach Prüfung aller bekannten
Folge-Encounters. Der allgemeine Grund `harmful_unbroken_run_effect` genügt
nicht: Eine Break-/Jack-out-Sperre ist kein bloßer Handpufferverstoß, und eine
frühe Schadensquelle darf eine spätere ETR- oder Zahlungssperre nicht verdecken.

Bestätigt dieselbe kumulative Schadensprüfung dagegen, dass der gesamte
bekannte Schaden innerhalb des aktuellen Handpuffers liegt, führt die gemeinsame
Runbewertung diesen Nachweis mit der vollständigen Pfadquote zusammen. Eine
ausschließlich zur Schadensvermeidung verlangte, unbezahlbare Brechung ist dann
keine Zugriffssperre. Unabhängige ETR-, Kosten- und unbekannte Folgerisiken bleiben
erhalten; der vorhandene Run-Owner entscheidet über die resultierende Route.

Interne Vergleichsrechnungen für einen Quell-Break dürfen die rekursive Suche
nach optionalen Folgeeffekt-Breaks begrenzen. Direkt gequotete, notwendige
Subroutine-Breaks an der Folgeschicht bleiben dabei zulässig. Andernfalls würde
eine vorhandene Breaker-Abdeckung allein durch die Vergleichsmethode verloren
gehen und ein Finanzierungs- oder Zugriffsplan zur unnötigen Breakersuche werden.

Ein Remote mit genau einem bekannten, gerezzten Damage-Ambush konsumiert
bereits vor dem Runstart dieselbe quellgebundene Abbruchbewertung wie das
Run-Window. Der Remote-Owner sperrt dafür seine Run- und Vorbereitungsvarianten
mit expliziter Evidence; ein bereits laufender Run behält seinen gebundenen
Parent und die bestehende Jack-out-Entscheidung. Unbekannte, ungerezzte oder
gemischte Roots erfüllen diese spezifische Abbruchbedingung nicht.
Targeted-ICEtrash und Bypass prüfen diese Bedingung bereits vor dem Binden
einer Vorbereitung. Ein gesperrter Zielserver darf keinen unmaterialisierbaren
Vorbereitungs-Parent erzeugen; andere zulässige Zielserver behalten ihre Routen.
Die Access-Effektprojektion wählt die zur sichtbaren Rez-Lage aktive installierte
Card-Spec-Variante einschließlich des Engine-Defaults für Agenda und rezzbare
Karten. Eine inaktive erste Variante darf spätere aktive Varianten nicht
verdecken; unbekannter Rez-Zustand oder mehrere gleichzeitig aktive, nicht
gemeinsam projizierbare Varianten werden ausdrücklich als unbekannt ausgewiesen.
Ein weiterhin gültiges `declined_trash_memory_active` erhält beim Remote-Owner
eine explizit nicht produktive Bewertung für jede aktuelle Run-Variante, auch
wenn Pfad und Trashzahlung inzwischen rechnerisch bezahlbar sind. Das bloße
Weglassen eines nicht zugelassenen Contests ersetzt diese Action-Zuordnung
nicht; andere produktive Zielserver behalten ihre eigenen ausführbaren Heads.

`draw_for_answer` ist nur zulässig, wenn:

- eine konkrete fehlende Antwort benannt ist;
- ein Draw diese Antwort plausibel liefern kann;
- Handüberlauf und verbleibende Folgeaktionen den Plan nicht entwerten.

### Folgen einer Run-Umlenkung

Die Run-Zielbewertung vergleicht den Run bei Corp-Verzicht mit jeder
sichtbaren und bezahlbaren Runstart-Umlenkung. Die Engine liefert Instanz,
Fort und Preis. Reine Installations-/Rez-Credits zählen bei der Zahlung
nicht. Bei erfolgreicher Umlenkung verwendet die Bewertung das tatsächlich
angegriffene Fort und zieht den Umlenkungspreis vom Corp-Guthaben ab.
An das ursprünglich vorgeschriebene Fort gebundene Erfolgswirkungen
entfallen, wenn die Bedingung nicht mehr erfüllt ist. Mehrere Kopien am
selben Fort teilen dieselbe Pfadquote.

Der gemeinsame Folgenvergleich verwendet das für den Runner ungünstigste
verfügbare Ergebnis. Er bewertet Zugriff, Fortsetzungskosten,
Netz-/Fleisch-/Kernschaden und möglichen Programmverlust, auch durch einen
Trace. Die Schadensquote berücksichtigt aufgebrauchte Prävention und die
aktuelle Handgröße. Unbekanntes ICE bleibt bedingt. Eine bekannte tödliche
Umlenkung oder eine schädigende Eröffnung mit versperrtem Zugriff sperrt die
Runroute in Zentral- und Remote-Planung. Ein späterer unbezahlbarer
ICE-Stopp lässt bereits quotierte Trace-Gefahren am ersten Encounter
bestehen. Bei versperrtem Zugriff zählt für diese Sperre nur der dort
erreichbare Subroutinenpräfix. Ein sicherer, gleichwertiger Zugriff
am Ausweichfort behält seinen Wert, während der Zugriff auf das ursprünglich
gewählte Fort weiterhin bedingt ist.

Schon bei der Wahl eines Runs vergleicht die Zielbewertung den Break mit den
sichtbaren und finanzierten Zielen eines erreichbaren Deflectors. Ein bekannter
äußerer ICE-Stopp darf vor dem Deflector liegen, wenn seine deterministische
Passage aus allgemeinen Credits quotiert ist. Die Folge verwendet das
tatsächliche Eintritts-ICE und die nach dem Präfix verbleibenden Credits.
Unbekannte äußere ICE oder noch offene Zustandsänderungen begrenzen diese
Vorabquote. Eine erzwungene einzelne Ausweichroute mit belegtem Zugriffsertrag
kann einen Run tragen. Mehrere Corp-Wahlziele und der mögliche Zahlungsverzicht
gehen in den Vergleich ein, ohne einen Zugriff auf ein bestimmtes Fort zu
garantieren.

Im laufenden Run vergleicht `runner.convert_run_window` diese Folgen mit dem
vollständig quotierten Break. Die Engine bindet die erste tatsächlich
auflösbare Deflector-Subroutine im angebotenen Continue. Deterministische
Creditgewinne und -verluste davor werden über die nativen Mutationen
einbezogen. Neue Choices und ungeklärte Wirkungen begrenzen die Projektion
bis zum nächsten echten Fenster. Ein erfolgreicher Zielwechsel lässt die
nachfolgenden Subroutinen des alten ICE zurück. Bei Verzicht auf eine
bezahlte Umlenkung bleibt dieser Rest im Encounter und wird mit dem
verbleibenden Guthaben neu bewertet. Die Engine erzeugt die Zielbretter nach
Umlenkungszahlung und Encounter-Aufräumung vor den Eintrittseffekten des
nächsten ICE. Ein bezahlbarer Break wird bevorzugt, wenn er den besseren
Pfad erhält. Der direkte Angriff auf eine sicher erreichbare
Umlenkungsquelle behält den Trash-Ertrag für die entfallenden Optionen.

### Vertikale Implementierung des Remote-Contests

Ein terminaler Remote-Contest darf einen bekannten festen Trace-Tag annehmen,
wenn die vollständige aktuelle Basisrun-Quote garantierten Zugriff ohne
unbekanntes ICE, weitere Schäden oder sonstige Restwirkungen belegt und noch
im selben Zug genug Aktionen und freie Credits für die normale Entfernung
aller Tags verbleiben. Die Zulassung liegt in `remote-contest-admission.ts`;
sie aktualisiert den bestehenden Remote-Parent nach erfüllter Coverage.
Sie verändert weder die Gefahrenquote noch die Entscheidungen im Trace- oder
Tagfenster. Dauerhafte Counter, unbekannte Tagmengen, offene Pfadkosten und
Run-Geld als Ersatz für freie Entfernungskosten zertifizieren diese Folge
nicht. Der native Zustand P572/R2/G39/D121 prüft den echten Run, Tycho-Steal,
Tagabbau und Replay; ein anderer späterer Gesamtsieger folgt daraus nicht.

Ein terminaler Remote-Contest ersetzt keine fehlende Zahlung für bekannte
Hindernisse. Seine spekulative Reserve ist dagegen kein solcher Fehlbetrag.
Ein finanzierbarer Bedarf bleibt am Remote-Parent. Nach der Finanzierung
zertifiziert derselbe Owner mit den gequoteten Folgeressourcen den gesamten
bekannten Restpfad, auch wenn die Route zusätzlich unbekanntes ICE enthält.
Die erste unbezahlbare Subroutine liefert nur eine Untergrenze und darf nicht
als vollständiger Runpreis eine Auszahlung freigeben. Die Funding-Suche darf
über diese Untergrenze hinaus weitere Schritte prüfen; der Run-Klick bleibt
reserviert. Der Ertrag der Finanzierung kann garantiert sein, der Zugriff
über unbekanntes ICE bleibt ausdrücklich bedingt. Identische unterfinanzierte
Wiederholungen erhalten dadurch keine neue Zulassung.

Die gemeinsame Funding-Admission übernimmt auch die Creditlücke der
Vorabreserve. Eine gequotete bekannte Pfadkostenlücke allein genügt bei
unbekanntem ICE nicht; eine blockierte Vorabreserve ist keine direkte
Konversion, auch nicht bei terminaler Dringlichkeit. Die kleine
Letztchancenfinanzierung des bekannten Pfads setzt vollständig bekanntes ICE
voraus. Bei einem dringlichen Remote darf der Bank-Owner stattdessen eine
endliche Folge verschiedener aktuell angebotener Bankauszahlungen an denselben
Bedarf binden. Der Run-Owner quotiert deren garantiertes Nettobudget mit der
unveränderten Risikopolicy und reserviert den Run-Klick. Nur eine danach
zugelassene vollständige Route rechtfertigt den ersten Bank-Step; unbekanntes
ICE bleibt bedingter Zugriff. Nach jeder Auszahlung werden Bedarf, Quelle,
Klickbudget und Reserve neu geprüft. Dieselbe endliche Bankquelle wird nicht
mehrfach als Auszahlung gezählt.

`packages/ai/src/runner/remote-contest/` enthält:

- `remote-contest-signals.ts`: Bedrohungs- und Zielbewertung, Vorbereitung,
  Runvarianten, Proberouten und Wiederaufnahme des gebundenen Parents;
- `remote-contest-admission.ts`: unmittelbare Pflicht, Letztchancenfenster,
  nicht tödlicher Handpuffer und konkret verbleibende Gefahrenfinanzierung;
- `remote-contest-plan-module.ts`: Discovery, Assessment, Routen und Priorität.

Central und Remote konsumieren dieselben Run-, Funding-, Vorbereitungs- und
Choice-Dienste unter `run-analysis/`. Diese Finanzierung konsumiert die
Remote-Zulassung aus `remote-contest-admission.ts`; sie erhält dadurch keine
eigene Ausnahmestrategie. Die Runtime liefert Coverage, sichtbare Runbewertungen
und den aktiven Parent. Das Run-Window führt den begonnenen Run weiter aus und
konsumiert dabei denselben Remote-Vertrag. Der Remote-Owner importiert keine
Registry, Live-Runtime oder Central-Implementierung zurück.

## 4. `runner.rig_and_coverage`

Beim [Programmaustausch](../card-rules/module-swap.md) vergleicht Coverage
die zugelassenen Einbauwege für dasselbe Handprogramm am selben Platz.
Eine Installation mit noch offener Wahl eines zu zerstörenden Programms
entfällt, wenn ein vollständig belegter Austausch mindestens dieselbe
Abdeckung erreicht und weder mehr Klicks noch mehr Credits kostet.
Dabei darf nur das zurückgenommene Programm die Auslage verlassen.
Abweichende Ziele, Hostbindungen und Zahlungen bleiben getrennt.
Eine gleich günstige direkte Installation ohne Verlust behält Vorrang.

Muss die gebundene Run-Konversion zuerst finanziert werden, bleibt ihre
Speichervorbereitung zurückgestellt, solange ein passender Finanzierungsschritt
ausführbar ist. Eine eigenständig nutzbare Installation bleibt wählbar.
Shell Traders ersetzt keine Installation, solange der gebundene, profitable
Einkommensschritt für genau diese Handkarte ansteht. Öffnet der Schritt ein
exklusives Zahlungsfenster, bleiben Bedarf, Einkommensquelle und Zielkarte
gebunden. Angebote und abgelehnte Suchaktionen der vorherigen Hauptphase
dürfen dort keine Aktionsklassifikation erzeugen.

Eine installierte Breaker-Rolle kann für einen konkreten Weg unzureichend sein.
Meldet die aktuelle Runbewertung trotz passender Rolle fehlende Abdeckung,
prüft Coverage für den Basisrun die sichtbaren Einbauwege im laufenden Zug.
Ein universeller Einmalbreaker kann beispielsweise nur eine Subroutine brechen.
Entscheidend ist der neu bewertete Weg nach der konkreten Installation mit
Speicherbedarf, Restklicks, bezahltem Einbau, Runpreis und Reserven. Der
Zentraldruck behält seine Preisgrenze für reine Informationsruns und die
Ausnahme bei möglichem Sieg. Ein blockierter Weg hat keinen vergleichbaren
bisherigen Breakpreis.

Der Nachweis bindet genau die geprüfte Installationsaktion an den
Runbedarf. Es bleibt ein Projekt für fehlende Abdeckung mit regulärer
Priorität, sofern keine akute Fortbedrohung vorliegt. Nach dem Einbau
entscheidet der zuständige Angriffsplan anhand der aktuellen Angebote.
`installed-role-path.native.test.ts` prüft diese Grenze einschließlich
knapper Mittel und einer bereits ausreichenden Einmalantwort.

Eine bereits gewählte Ziehaktion für eine konkrete Coverage-Antwort behält
ihren Coverage-Root und Executor im nachfolgenden Zahlungsfenster. Nur der
exakt gebundene Ziehschritt mit aktueller Quelle, Rolle, Phase und
LegalAction wird neu materialisiert; alte Suchoptionen werden nicht
übernommen. Coverage prüft installierte Hardware als Aktionspreis bereits
bei der Aufnahme einer Ziehroute über die gemeinsame Economy-Bewertung.
Eine nützliche Ziehwirkung überstimmt keinen dort abgelehnten Verkauf.

Ein eigenständiger Coverage-Root im Schritt `install_answer` behält seinen
bereits gewählten Einbau, wenn das exklusive Zahlungsfenster die gewöhnlichen
Runangebote ausblendet. Erhalten bleiben nur der exakt gebundene aktuelle
Installationskopf, der ursprüngliche selbstständige Bedarf und die konkrete
bekannte Handquelle mit erforderlicher Rolle. Aktuelle Kosten, Fensterbindung,
Schritt und gegebenenfalls die ursprüngliche Ausführungslease müssen stimmen.
Die gewöhnliche direkte Handinstallation prüft ihre physische Action-ID
auch ohne Lease oder nach Bankauszahlung mit derselben nativen ID-Bildung;
die reine Identitätsabfrage ist keine Legalitätsprüfung.
Alte alternative Installationen, Finanzierungsquotes und Runbewertungen sind
keine neuen Angebote. Andere Coverage-Bedarfe und delegierte Rootketten bleiben
unverändert. Nach dem Einbau endet diese Zahlungsbindung.

Eine bereits gewählte Coverage-Direktsuche aus dem Stack oder die Rückholung
einer exakt bekannten Programm-Instanz aus dem eigenen Heap behält auch dann
ihren ursprünglichen Root und Executor, wenn das Zahlungsfenster neben
der zahlbaren Fortsetzung noch optionalen Bank-Support enthält. Nur die
aktuelle Fortsetzungsaktion mit der exakt gebundenen Quelle und
Zieldefinition wird erneut angeboten; anschließend bindet die reguläre
Engine-Suchwahl den legitimen Treffer. Bei einer für den Defense-Handpuffer
gebundenen Ziehaktion darf Economy den optionalen Bank-Support ausführen.
Die Defense-Instanz bleibt dabei als suspendierter Besitzer erhalten, bis
die exakte Engine-Fortsetzung wieder unter ihr ausgeführt wird. Blendet das
Zahlungsfenster die gewöhnlichen Runangebote aus, bleibt der zuvor gewählte
Defense-Handpuffer erhalten: gleicher Root, Executor und Ziehstep, aktueller
Payment-Receipt, bekannte Eventquelle, unveränderter Handstand unter dem
Mindestpuffer, positiver Netto-Draw und nichtleerer Stack sind erforderlich.
Nur die gebundene Ziehaktion wird erneut angeboten; ein aktuell größerer
Mindestpuffer wird dadurch nicht abgesenkt.

Die Startzugreihenfolge erkennt Territoriumsunterhalt und private
F&E-Einsicht an ihren kanonischen Effekten. Garantiertes Einkommen bleibt
vorrangig; die Einsicht darf vor der optionalen Unterhaltswahl liegen,
ohne verdeckte Karten oder eine spätere Mischreaktion vorwegzunehmen.

Coverage-Finanzierung verlangt denselben garantierten, sofortigen und
allgemein verwendbaren Nettoertrag wie die gemeinsame Funding-Zulassung.
Bedingte Erträge, Bankentnahmen und zweckgebundene Vorräte erzeugen keinen
gewöhnlichen Funding-Kopf. Nach bereits gebundener Vorbereitung, Installation
oder Finanzierung werden keine unbenötigten Acquisition-Fakten quotiert.
`coverage-audit.native.test.ts` prüft beide Grenzen und die native Installation.

Coverage vergleicht ein künftiges Rig mit neu abgeleiteten bedingten
Engine-Stärkefakten. Der öffentliche marginale Producer
`projectVisibleConditionalStrengthForRig` verwendet dieselbe kanonische
Counterbedingung wie die echte Begegnung und bindet alle Quellen sowie die
tatsächlich vorgesehenen Empfänger neu. Eine Handkarte ist kein Empfänger der
alten Rigquote. Sichtbare Einbauantworten, Deckalternativen, Programmtausch
und Same-Turn-Vorbereitung teilen diese Projektion; die weitere Runbewertung
erhält denselben projizierten Input. Installation, MU, Zahlung und tatsächliche
Action bleiben beim vorhandenen Owner. Beschädigte Ausgangsbindungen liefern
ausdrückliches Unknown und keinen behaupteten Pfadwert. Native Engine- und
Coverage-Regressionen vergleichen die Fakten mit der tatsächlich ausgeführten
Installation, einschließlich Verschleiß, mehrerer Quellen und DTO.

Ein von der aktuellen Runquote belegter bekannter Coverage-Blocker mit eigener
Antwort begründet bereits während der Suche ein P4-Projekt. Allgemeine
Standardrollen ohne konkreten Runpfad bleiben P5, auch wenn ihre Antwort schon
auf der Hand liegt. Beim öffentlichen gegnerischen Matchpoint entsteht aus
einer solchen rein vorsorglichen Rolle kein neuer Such- oder Installationskopf;
konkrete Run-, Recovery- und terminale Projekte behalten ihren eigenen Vertrag.
Die historischen Checkpoints aus Match 1364 D25 und D43 sichern die Wall-Suche
und -Installation gegenüber ungebundenem Code-Gate-Aufbau ab.

Die vorsorgliche Vollständigkeit des Rigs ist kein unabhängiger Kaufgrund,
wenn alle aktuell installierten ICE bekannt sind und der betreffende Typ
darunter fehlt. Ebenso bleibt sie hinter einer bestehenden Run-Finanzierung
zurück und darf bei der Installation den Mindestkreditboden nicht aufbrauchen.
Konkrete Coverage-Projekte werden zuvor aus ihren eigenen Runquoten erzeugt
und behalten ihre Zulassung. Unbekanntes ICE ist keine Aussage über den
gegnerischen Deckinhalt. D105 und D178 aus Match c0b46 prüfen die unterlassene
vorsorgliche Installation zugunsten der Finanzierung.

Bei mehreren passenden Breakern bindet die vorsorgliche Planung die Antwort
und ihren Preis nach der Prüfung der Kreditreserve an dieselbe bewertete
Installationsaktion. Die Reihenfolge der Handkarten darf keine ausgeschlossene
Installation einem fremden Plan zuordnen. Der Test
`coverage-install-reserve.native.test.ts` variiert die Handreihenfolge bei
unveränderten legalen Installationen und einer konkreten Fortbedrohung.
Auch bei derselben Karteninstanz kann nur ein Teil der angebotenen
Zahlungen die Reserve wahren. Coverage führt die dabei ausgeschlossenen
Action-IDs am Bedarf mit. Coverage erklärt jede abgelehnte Zahlung anhand
dieser IDs, auch wenn die Handentwicklung die delegierte Variante bereits
aus ihren Vorschlägen entfernt hat. Bindet ein anderer aktueller Bedarf
dieselbe Aktion, bleibt dessen Route erhalten.
Die zugelassenen Zahlungen und das optionale Programmopfer bleiben getrennt.

Beim vorab gebundenen MU-Opfer unterscheiden die vorhandenen
`runner-program-install-trash-*`-Helfer aktuell benötigte Breaker-Abdeckung
von einer nur vorsorglichen Rolle. Eine einzigartige aktive Root-Aufklärung
erhält bei verdeckten installierten Roots einen eigenen Erhaltungswert, der
aus ihrer kanonischen Fähigkeit stammt. Tatsächlich benötigte Coverage bleibt
geschützt; Aufklärung ist kein absolutes Opferverbot. Host samt mitverlorenen
Programmen und verbleibende gleichwertige Quellen werden gemeinsam bewertet.
Diese Abwägung erfolgt vor der Installation. Eine bereits gebundene Choice
wird anschließend nicht neu entschieden.
`runner-development.native.test.ts` prüft Installation, gebundenes Opfer,
erhaltene Maus beziehungsweise benötigten Sentry-Brecher sowie Replay.

Eine aktuell angebotene garantierte, unbeschränkte Soforteinnahme kann vor
der eigenen gehaltenen Breakerantwort vorbereitet werden, wenn erst deren
Installationspreis die Einstiegsschwelle dieser profitableren Einnahme
unterschreiten würde. `coverage-pre-install-income.ts` bindet Quelle, Ziel,
LegalAction und StateVersion, verlangt Platz für beide Aktionen und erhält den
aktuellen Handpuffer. Die Einnahme muss das gewöhnliche aktuelle Einkommen
übertreffen und darf keine Zieh-, Zufalls- oder Zusatzkostenfolge enthalten.
P2 und zertifizierte Konversionen im selben Zug werden nicht verzögert.
Coverage besitzt diesen Vorbereitungskopf; nach der echten Engine-Ausführung
werden Installation und Run frisch bewertet. D61 sowie der ausdrücklich
konstruierte native Gegenpart prüfen Reihenfolge, Ownership und Replay.

Eine bekannte, mit den vorhandenen Quellen technisch brechbare Pfadvariante
behält ihren vollständigen Finanzierungsbedarf. Eine billigere unvollständige
Variante, die zuvor eine benötigte Quelle verbraucht, darf diese Geldlücke
nicht als fehlenden Breakertyp ausgeben. Vorhandene Coverage wird über die
gemeinsamen Rollenfamilien geprüft, einschließlich `breaker_fracter` für
`breaker_wall`; eine identische Zweitinstallation schließt keine Geldlücke.

Eine konkrete, durch bekanntes gerezztes ICE blockierte Route darf eine
Basiskarte als Antwortsuche trotz voller Hand begründen. Eine passende Antwort
muss im eigenen Stack möglich und ihr bekannter
Einbaupreis zusätzlich zum Mindestkreditboden gedeckt sein. Eine passende
Handantwort, ein leerer Stack, ein bereits erreichbarer Pfad oder ausschließlich
unbekanntes ICE rechtfertigen diese Ausnahme nicht. Sie bleibt an den
Coverage-Owner und dessen aktuelle Draw-Action gebunden; nach jeder privaten
Beobachtung werden Bedarf und Angebote neu bewertet. Die normale Zugkadenz
gilt auch für diesen finanzierten bekannten Coverage-Pfad: Ohne akute
terminale Coverage-Frist entsteht daraus kein zweiter Draw desselben Zugs.
Die allgemeine Vollhandrotation erhält dadurch keine Ausnahme.
Die nativen Regressionen in `coverage-credit-draw-real-engine.test.ts`
prüfen Engine-Ausführung, Gegenfälle und Replay.

Bei einem konkreten Remote-Weg mit `blocked_missing_coverage` und
einer vom Weg benannten Lücke hat dieser Befund Vorrang vor der
allgemeinen Rollenliste installierter Programme. Ein nur einmal nutzbarer
Universalbreaker kann etwa eine einzelne Subroutine beantworten und
trotzdem den ganzen Weg nicht öffnen. Der so erhaltene Bedarf durchläuft
die reguläre Bindung von Ziel, Vorbereitung und Kosten.
`maintenance-score-followup.native.test.ts` prüft die Reparatur mit und
ohne einen solchen Universalbreaker bis zum Angriff auf dasselbe Fort.
Eine gebundene Einkommensvorbereitung darf dabei vor dem Angriff liegen.

Eine normale Reparatur kann die bestehende Phase `prepare_coverage` erfüllen,
wenn die installierte gewartete Quelle die konkrete Breaker-Lücke schließt.
Die vorgeschaltete Rollenermittlung zählt nur aktuell aktive Rigkarten als
Abdeckung. Eine gewartete Breakerquelle bleibt installiert, erfüllt aber
keine aktive Coverage-Rolle; sonst würde ihre Lücke bereits vor der
Reparaturbewertung verschwinden. Der native Matchpoint-Nachweis bindet den
öffentlichen Scoring-Verlauf desselben Forts, den Remote-Parent und dessen
Coverage-Child und führt Reparatur, Run, Break und Steal tatsächlich aus.
Eine bereits aktive Antwort und eine bezahlbare Reparatur ohne Geld für den
anschließenden ETR-Break bleiben getrennte Gegenfälle.
Der Owner bindet das aktuelle Engine-Angebot mit vollem Preis und quotiert den
bekannten Zielpfad erneut nach dieser Zahlung und Wiederherstellung.
Bei einem bereits gebundenen Remote-Parent darf zusätzliches unbekanntes ICE
die Vorbereitung eines konkret bekannten Blockers nicht sperren. Der bekannte
Pfad muss vorher blockiert und nach der Restaurierung vollständig bezahlbar
sein; Reparatur, aktueller Run und bekannte Aktionsverluste müssen noch passen.
Das zertifiziert keinen Zugang durch unbekanntes ICE. Der nächste Engine-Frame
bewertet Run, Reserve und neue Informationen erneut.
Eine teurere Reparatur ersetzt keine bereits günstigere Handantwort. Eine
ungebundene allgemeine Reparatur erhält dadurch keine neue Prioritätsklasse;
Handpufferreparatur bleibt bei Development. Der normale Step erzwingt danach
einen frischen Engine-Frame.

Die Finanzierung des allgemeinen Rig-Aufbaus erhält denselben aktuellen
Handpuffer wie die Zulassung einer Handkartenentwicklung. Ein Einkommen aus
einer Handkarte darf nicht als aktueller Funding-Kopf delegiert werden, wenn
seine vollständige Quote diesen Puffer unterschreitet. Maßgeblich ist das
Minimum aus aktueller Handgröße und dem bestehenden Defense-Puffer; bereits
fehlende Karten werden dadurch nicht zum neuen Aufbauzwang. Der gemeinsame
Funding-Dienst erzeugt die Quote, Coverage konsumiert ausschließlich deren
zulässige Action-IDs. Konkrete servergebundene Runvorbereitungen behalten ihren
eigenen Parentvertrag. Paarung 590, Runde 4, G4 D68 belegt die zuvor fälschlich
delegierte Score!-Finanzierung mit drei Handkarten. Der normale Suchpfad und
die getrennte Portfolioreserve mit vorgeschaltetem Draw bleiben verfügbar.

Eine kostenpflichtige Subtypvorbereitung für einen Zentralrun konsumiert
bereits vor dem Wechsel die Handpufferzulassung des Zentralparents. Derselbe
gemeinsame Test und die aktuellen Defense-Handfakten gelten vor Vorbereitung
und Runstart. Die Vorbereitungskosten werden vom Preis des anschließenden
Runs getrennt: Ein danach tatsächlich kostenloser Pfad, konkrete Agenden
und die bestehende terminale Letztchance behalten ihre bisherigen Grenzen.
Ein Wechsel repariert keinen fehlenden Handpuffer. Paarung 590, Runde 2,
G33 D166/D168 sichert die zuvor gegensinnigen bezahlten Umstellungen ohne
anschließenden Run; die vorbereitete Route darf keinen eigenständigen
Coverage-Auftrag ohne zulässigen Run begründen (SP-026).

Der generische Aufbau kauft keine zweite Antwort für die letzte offene
Standardrolle, wenn ein bereits installiertes, noch unkonfiguriertes Programm
diese Rolle laut kanonischer Engine-Fähigkeit einmalig während eines Runs
kostenlos wählen kann. Genau eine fehlende Rolle bei bereits installierter
Wall-/Gate-/Sentry-Restabdeckung begrenzt diese Zurückhaltung. Das ändert
keinen Installed-Fakt und zertifiziert keinen Run; konkrete servergebundene
Coverage-Projekte, Noisy-Verbote und Pfadquotes bleiben eigenständig. Mehrere
offene Rollen, eine bereits verbrauchte Wahl, nur gehaltene Programme und
kostenpflichtige Konfiguration begründen diese Zurückhaltung nicht.
`coverage-pending-subtype.ts` liefert den begrenzten Owner-Fakt. Paarung 590
G17 D280 sichert die vorhandene Fubar-Fähigkeit, zehn native Folgeschritte und
die normale Auswahl ohne den zusätzlichen Zehncredit-Einbau.

Ein belegter Coverage-Blocker vor einem Remote mit verdecktem oder bekanntem
Agendamaterial erhält bereits vor Matchpoint ein konkretes P4-Projekt,
sofern eine eigene Antwort bekannt ist und installiertes gerezztes ICE
eine aktuelle Engine-Quote besitzt. Der Coverage-Bedarf bindet den
`runner.contest_remote`-Parent, Run und `parentNeedId`; der Root behält
seinen offenen Bedarf während Suche, Finanzierung und Installation.
Damit konkurriert eine frühe gezielte Suche mit der aktiven Strategie,
statt als ungebundener allgemeiner Rig-Aufbau liegenzubleiben. Verdecktes
Material wird dadurch nicht zur bekannten Agenda oder zum P2-Nachweis.
Leere Remotes und ausschließlich unbekannter Schutz erhalten diesen
Projektanspruch nicht. D49/D59 aus Match e553 prüfen frühen Bedarf,
delegierte Suche und die negativen Gegenfälle.

Der vertikale Owner liegt in `packages/ai/src/runner/rig-coverage/`.
Die Dateien trennen Lückenbildung (`coverage-signals.ts`), Breaker-Aufrüstung,
Kosten-Recovery, Search-/Install-/Funding-Unterstützung, Actionzuordnung,
Dispositionen und exakte Fortsetzungsbindungen (`coverage-bindings.ts`).
`coverage-plan-module.ts` besitzt die Planphasen und Materialisierung.
Suchbedarf und Upgrade-Ökonomie liegen ebenfalls in diesem Verzeichnis.

Eine durch bekannte Run- und Stealkosten gesperrte Route verliert dadurch
nicht ihren Nutzen für eine günstigere Breaker-Vorbereitung. Die aktuelle
Runbewertung kennzeichnet mit `accessPayoffRequiresFunding` ausschließlich
einen bekannten finanziellen Blocker bei weiterhin sinnvollem Zugang.
Coverage darf dafür eine Kosten-Recovery suchen; der aktuelle Run bleibt
gesperrt und jede spätere Installation oder Finanzierung wird neu quotiert.
Unbekannte Stealkosten, tödlicher Zugang und ein fachlich nicht nutzbares Ziel
erzeugen diesen Nachweis nicht. Die beiden nativen Meta-490-Drawrouten und
der Gegenfall ohne vollständige Stealkostenquote sichern die Trennung ab.

Ein zusammengesetzter Karteneffekt mit positivem Draw-Anteil darf auch bei
genau einer Karte den vorhandenen `draw_for_answer`-Bedarf bedienen. Der
bekannte Stack muss weiterhin eine passende Antwort enthalten. Bei fehlender
Coverage zählt auch eine nach eigener Deckrekonstruktion verbliebene
Heap-Suchrückholung, wenn ein passender Breaker sichtbar im Heap liegt und
die kanonischen Effekte Programme oder beliebige Karten zurückholen.
Eine reine Top-Heap-Rückholung genügt diesem Suchnachweis nicht. Dies erweitert
nur die Ziehroute; direkte Stack-Suche und Suchwerkzeug-Aufbau benötigen
weiterhin eine tatsächliche Stack-Antwort. Explizite Kostenverbesserungsfilter
bleiben unverändert. Nach dem Ziehen wird die tatsächlich erhaltene Karte
neu geprüft und gebunden; weder Stackreihenfolge noch sofortige Konversion
sind zugesichert (SP-653, Paarung 555). Die aktuelle native Aktion muss
vorhanden sein und die bestehende Draw-Tax-Prüfung bleibt wirksam.
Der Creditanteil erzeugt keinen zweiten Economy-Executor. Die
Originalentscheidung und eine echte Engine-Anwendung prüfen Plananschluss,
Klick-, Credit- und Kartenänderung; bei leerem Stack entsteht kein Coverage-Draw.
Die Ziehkadenz zählt öffentliche Runner-Ziehereignisse des aktuellen Zuges
bis zur StateVersion der aktuellen Spielersicht.

Eine deckweite Suchwerkzeug-Fähigkeit zertifiziert keine aktuelle Stack-Suche.
Der Coverage-Produzent prüft zusätzlich die ausführende Programm-Suchfunktion
beziehungsweise den an diese Action gebundenen Stack-Sucheffekt. Eine reine
Heap-Rückholung darf nur mit einer passenden sichtbaren Heap-Zielinstanz
gebunden werden. Echte Stack-, Stack-oder-Heap- und allgemeine Stack-Kartensuchen
bleiben zulässig. Paarung 656 sichert die native falsche Worm-Bindung bei
ausschließlich Afreet im Heap sowie die erhaltene passende Heap-Rückholung ab.

Eine notwendige MU-Ersatzinstallation bleibt auch mit angehängten
Recurring-Credit-Zahlungsvarianten ausführbar. Ob ein direkter
Installationsgeschwisterpfad besteht, wird ausschließlich an der vorhandenen
nativen `install_card`-Aktion und deren `runnerProgramTrashBeforeInstall`
festgestellt. Ein Action-ID-Suffix ist kein Beleg für freie MU. Coverage,
Quellinstanz und die anschließende exakte Programmopfer-Choice behalten
denselben Executor; eine tatsächlich direkte Installation wird weiterhin
ohne Opfer ausgeführt.

Eine finanzierbare Same-turn-Breaker-Vorbereitung darf auch eine volle Rig
ersetzen. Der Coverage-Owner verwendet dafür ausschließlich die ausreichende,
akzeptable Opfermenge der bestehenden Installationsbewertung und die native
Programmtrash-Installationsaction. Die Projektion entfernt die vollständige
Host-Trash-Hülle, erhält die übrigen Breaker und bewertet danach denselben Run
mit tatsächlichen Installationskosten, Klicks und Reserve erneut. Die spätere
Choice bleibt an dasselbe vorab gebundene Opfer und denselben Executor gebunden.
Eine solche konkret finanzierbare Remotevorbereitung widerlegt die Behauptung,
ein zentraler Run sei die letzte verfügbare Gewinnchance; sie erzeugt keinen
Garantieanspruch auf verdeckte Root- oder ICE-Identitäten.

Die gemeinsame Runanalyse erhält auch exakt null Breakkosten eines tatsächlich
geprüften bekannten ICE-Pfads als numerisches Ergebnis. Fehlende Bewertung
bleibt von einer belegten kostenlosen Breakroute unterscheidbar; der
Coverage-Consumer ergänzt keinen Ersatzwert. Bekannte positive Kosten bleiben
auch ohne geprüfte ICE erhalten. Die native Kontrolle prüft die
Codecracker-Installation vor demselben Remote-Run, die unveränderte Planbindung
und Replay; unbekannte weitere ICE bleiben unbekannt.

Kosten-Recovery vergleicht installiertes Rig, sichtbare Handantwort und
bekannte Stack-Alternative unter demselben finanzierten Pfadbudget. Die
aktuelle Run-Finanzierung bleibt davon getrennt: Eine bei Geldmangel größere
garantierte Trace-/Breakreserve ist keine Betriebskostenersparnis einer
neuen Installation. Zulassung verlangt niedrigere vollständige
Installations- plus Pfadkosten als die so gequotete bestehende Abdeckung.
Gleiche Kosten erzeugen keinen Effizienzbedarf, auch bei kostenloser Kopie.
Für eine aktuell angebotene Handinstallation stammt der Preis aus deren
konkreter `LegalAction`, einschließlich Modifikatoren; `VisibleCard.installCost`
ist der Basispreis und ersetzt diesen Nachweis nicht. Eine noch unbezahlbare
Handantwort trägt lediglich die bestehende, ausdrücklich als solche benannte
Basispreis-Schätzung für spätere Finanzierung. Ihre tatsächliche Installation
wird im neuen Frame erneut anhand des aktuellen Angebots zugelassen.
Eine dauerhafte, günstigere Rig-Installation aus dieser bedingten Recovery darf
auch den letzten Klick verwenden. Sie verspricht keinen anschließenden Run im
aktuellen Zug; die native Folge muss dann den Zug beenden. Die folgende
Sofortvorbereitung einer durch Reserve zurückgestellten, bereits finanzierten
Route hat dagegen ihren eigenen vollständigen Install-/Zieh-/Run-Horizont.

Das gilt auch für einen technisch finanzierten Zentralpfad, den seine
allgemeine Nach-Run-Reserve zurückstellt. Hier bindet Coverage nur eine
bereits legale Handinstallation, die den Pfad inklusive Installationskosten
verbilligt und freien Speicher nutzt. Maßgeblich ist der bereits erreichte
gemeinsame Defense-Handpuffer. Ein erforderlicher, aktuell belegter Ziehschritt
muss neben dem Installations- und einem Run-Klick Platz finden. Installations-
und Ziehklick gehen mit dem bestehenden Klickwert in den Vergleich ein.
Öffentlich belegter Zentraldruck in mindestens zwei eigenen Zügen begründet
einen auf zwei Zugriffe begrenzten Nutzungshorizont, solange der Corp mehr
als zwei Siegpunkte fehlen. Ein späterer Run wird anhand seiner eigenen
Quote neu zugelassen. D97 aus Match ce27c6b1 prüft Installation, Handaufbau
und die erneute HQ-Pfadquote.

Eine unbezahlbare vollständige Schadensvermeidung kann den vorhandenen
Coverage-Owner ebenfalls mit einer günstigeren Handinstallation beauftragen.
Das gilt auch dann, wenn die aktuelle Runbewertung wegen des unbezahlbaren
Breakpfads einen Schadenspuffer verlangt. Die Vorbereitung quotiert denselben
Run nach tatsächlichem Karten-, Klick-, Credit- und MU-Verbrauch erneut;
der aktuelle empfohlene Handpuffer bleibt erhalten. Eine explizite
`not_required`-Reserve benötigt keine zusätzliche unbekannte-ICE-Reserve.
Der Zentralparent übernimmt ausschließlich den positiven gequoteten
`projectedCentralPressureValue` dieser exakt gebundenen vollständigen Folge,
statt den negativen Wert des alten unbezahlbaren Pfads weiterzureichen.
Der Basisrun bleibt bis zur Installation gesperrt. Native Zustände aus
Paarung 578 prüfen Codecracker vor Brain Wash/Nerve Labyrinth sowie
Handpuffer und letzten Klick als Gegenfälle.

Eine begrenzte Programmsuche in der eigenen Stack-Spitze
verwendet den generierten CardSpec-Zieltyp, die Anzahl betrachteter Karten
und die Kosten je übernommener Karte. Sie ist kein R&D-Informationswerkzeug
und garantiert keinen Treffer im gesamten Stack. Coverage und Entwicklung
binden vor der Aktivierung ein konkretes Ziel; aktive Suche verlangt bezahlbare
Übernahme und freie Handkapazität. Die Engine übergibt Karteninstanz und
Kartendefinition der Quelle strukturiert an die nachfolgende Choice. Deren
Resolver übernimmt ausschließlich das gebundene Ziel, falls es unter den
tatsächlichen Optionen liegt, ansonsten die erlaubte leere Auswahl. Er
entwickelt dort keine neue Suchstrategie und übernimmt keine weiteren Programme.

Die Coverage-Zielwertung reserviert bei einer bezahlten begrenzten
Spitzensuche zusätzlich die normalen Installationskosten des gebundenen
Programms. Bei erst einem Credit führt eine Übernahme des zehn Credits
teuren Snowball noch zu keiner finanzierten Coverage. Der terminale
Remote-Owner prüft Erwerb, Installation, Finanzierung und Run in seiner
bestehenden vollständigen Folgeroute.

Die maximale Optionszahl allein macht eine begrenzte Spitzensuche nicht zur
Mehrkartensuche. Die Coverage-Fortsetzung trennt beide Verträge anhand der
vorher gebundenen kanonischen Quellfunktion. Auch bei einer abweichenden
aktuellen Choice-Quelle prüft anschließend derselbe exakte Einzelzielresolver
die ursprüngliche Bindung und scheitert bei Quellenverlust sichtbar.

Die Materialisierung verwendet nur die Actionmenge der aktuellen
Beschaffungsphase: direkte Suchaktionen in `search_answer`, Installationen
des Suchwerkzeugs in `setup_search_engine` und Ziehaktionen in
`draw_for_answer`. Ein höher bewerteter Zieheffekt darf nicht als Suchroute
ausgeführt werden. Discovery und Assessment verwenden dieselbe Zulassung;
die anschließende exakte Suchzielbindung bleibt unverändert verpflichtend.
Auch die Actionzuordnung verwendet diese Phasenregel. Konkurrierende
Ziehevents bleiben für die Handentwicklung verfügbar, solange Coverage
Suche oder Suchwerkzeug-Aufbau materialisiert. Sie werden nicht zugleich
von Coverage beansprucht und dort ohne ausführbaren Head ausgeschlossen.

Die Lückenbildung bindet Installationen an die tatsächlich ausgewählte
Handantwort. Ist für einen Bedarf keine Handantwort ausgewählt, bleibt
`installActionIds` ausdrücklich leer. Insbesondere darf eine benötigte
Effizienzverbesserung keine beliebige zweite Kopie des vorhandenen Breakers
als Antwort beanspruchen. Damit verwenden Phasenwahl und Disposition dieselbe
Quellenbindung; spätere Ausschlüsse können keinen zuvor gesperrten Ziehpfad
zur ausführbaren Route machen. Suche und Draw bleiben beim bestehenden
Coverage-Owner und werden nach neuer Information erneut gebunden.

Eine verpflichtende Draw-Replacement-Choice erhält den Handzweck ihres exakt
gebundenen `draw_for_answer`-Executors. Der Coverage-Owner schützt die einzige
sichtbare installierbare Antwort auf dessen benötigte Breaker-Rolle, solange
das installierte Rig diese Rolle tatsächlich noch nicht abdeckt. Konfigurierbare
Handantworten verwenden ihre kanonischen möglichen Modi; installierte Programme
verwenden ausschließlich ihre aktuelle Coverage. Der vorhandene Discard-Vertrag
vergleicht die übrigen tatsächlich gezogenen Optionen. Quelle, Origin, Executor,
StateVersion und Optionsbindung bleiben beim bestehenden fail-closed Resolver.
Paarung 524 G18 D33 belegt Antworterhalt, G35 D124 den unveränderten Duplikatabwurf.

Die Handentwicklung übernimmt eine Coverage-Zuordnung nur für die typisierte
`handAnswerDefinitionId` oder eine tatsächlich gebundene Installationsaction
derselben Definition. Rollenübereinstimmung allein überträgt keine Ownership
auf eine andere Handantwort. Die ausgewählte Definition bleibt auch während
der Installationsfinanzierung gebunden; definitionsgleiche weitere Kopien
behalten die bestehende ausdrückliche Zurückstellung.

Eine unbezahlbare Antwort auf der Hand sperrt keinen bereits exakt gebundenen
günstigeren Stack-Suchweg. `coverage-search-alternatives.ts` prüft bekannte
Such- und Installationskosten, freie Handkapazität, bekannte eigene
Stack-Verfügbarkeit und freie MU. Nur die vollständig finanzierte Beschaffung
erhält die Suchphase und Action-Ownership; eine direkt bezahlbare Handantwort
und eine bereits zertifizierte Konversion im selben Zug behalten Vorrang.
Die Suchzulassung konsumiert die an diese aktuelle Action gebundenen
kanonischen Funktionseffekte für vollständige Stack-Suche. Ein veraltetes
zusätzliches Payload-Diagnosefeld ist keine Voraussetzung. Begrenzte
Stack-Spitzensuche und Heap-Rückholung erhalten dadurch keinen garantierten
Stack-Beschaffungsnachweis. Paarung587/Runde2/G36/D159 sichert Temple vor
weiterem Ansparen auf die zehnCredit-Handantwort.
Die gestufte Suche verspricht keinen sofortigen Run. Nach der gebundenen
Such-Choice wird die tatsächliche Installation neu materialisiert.

Ein Zahlungsfenster erhält die exakt ausgewählte Coverage-Aktion auch in
`draw_for_answer`. Der bisherige Executor muss die Originalaktion in
`drawForAnswerActionIds` führen; Phase und benötigte Breaker-Rolle bleiben
unverändert. Für `install_answer` gelten entsprechend die Install-IDs,
für `search_answer` zusätzlich die konkrete Suchziel- und Versionsbindung.
Fehlende oder abweichende Bindungen scheitern mit `invalid_support_graph`;
die Zahlungsunterstützung erzeugt weder einen neuen Bedarf noch ein Suchziel.
Nach der exakt gebundenen Kostenfortsetzung einer Suche erhält der bisherige
Coverage-Executor auch seine aktive Portfolio-Zuordnung zurück. Dafür wird
die vorhandene Executor-Auswahl mit dem erhaltenen Plan verwendet; ihr Root
muss dem ursprünglichen Zahlungs-Origin entsprechen. Ein zwischenzeitlicher
Economy-Executor darf nicht die folgenden Quellen-, Ziel- oder Speicher-Choices
besitzen. Das vorab gebundene Suchziel und seine akzeptablen Speicheropfer
bleiben erhalten; abweichende Root- oder Suchversionsbindungen scheitern.
Eine erst im privaten Stackfenster sichtbar gewordene Programm-Instanz wird
vor ihrer Auswahlfortsetzung an denselben Coverage-Executor gebunden, auch
bei einer Stack-oder-Heap-Suche mit temporärer Installation. Der Owner prüft
das aktuelle Suchfenster, Quelle, Zieldefinition und ausreichende akzeptable
MU-Opfer. Bereits bekannte Heap-Ziele behalten ihre Vorbindung. Die spätere
Speicher-Choice vervollständigt nur dieses exakte Opfer; sie erfindet keine
neue Auswahl (SP-165, Paarung 555).
Die vorgeschaltete Stack-/Heap-Quellenwahl gehört ebenfalls demselben
Coverage-Executor. Eine definitionsgebundene Stack-Antwort wählt ausschließlich
die aktuelle Stack-Option; eine instanzgebundene Heap-Antwort verlangt genau
diese weiterhin sichtbare Programm-Instanz im eigenen Heap. Der Resolver prüft
Originalaction, Quelle, unmittelbar folgende StateVersion, Parent-/Need-Kette
und aktuelle Optionsmenge. Er darf ein fehlendes Ziel nicht durch ein anderes
Heap-Programm ersetzen. Paarung 592/Runde 3/G29 belegt Rent-I-Con aus dem Stack
anstelle des zuvor irrtümlich gewählten temporären Cloak aus dem Heap.
Eine allgemeine Rig-Coverage ohne gebundenen Run-Parent ist dagegen ein
dauerhaftes Aufbauziel. Sie darf eine ausdrücklich am Zugende zurückkehrende
Suchinstallation nicht als Antwort materialisieren. Der Need-Produzent entfernt
diese Route samt Suchzielbindung und liefert einen eigenen Diagnosegrund;
ein anderer konkreter Coverage-Parent darf dieselbe Quelle weiter zulassen.
Paarung 592/G29 spart nach der Quellenkorrektur weiterhin nur Credits und
belegt diese zusätzliche Grenze. Der native akute Remote-Fall G34/D159
bleibt als Gegenprobe zulässig. Dies erweitert SP-757s Lebensdauerbindung auf
den allgemeinen Coverage-Aufbau, ohne einen sofortigen Run zu garantieren.
Bei einer delegierten direkten Programminstallation bleibt derselbe offene
Central-Bedarf auch im anschließenden Zahlungsfenster erhalten. Der
Coverage-Executor bindet dafür die konkrete Handkarte, Rolle, Kosten und
aktuelle Installationsaktion an den ursprünglichen Central-Plan. Die
vorherige Suche, alternative Einbauten und frühere Runangebote werden dabei
nicht erneut angeboten. Fehlt die Parent- oder Bedarfsbindung, kann die
Installation nicht als eigenständiger Coverage-Plan fortgesetzt werden.

Auch bei einer bereits bezahlbaren Programmsuche für einen konkreten
Central-Run-Parent bleibt dessen ursprünglich ausgewählter Coverage-Need
während des exklusiven Kostenfensters offen. Die aktuelle Engine-Fortsetzung
und alle angebotenen Unterstützungsaktionen müssen an Originalaktion,
Fenster und Version gebunden sein. Derselbe residente Central-Parent und
Coverage-Executor bewahren die bereits ausgewählte physische Suchquelle und
das Ziel. Die Projektion übernimmt nur diesen Suchkopf und den offenen
Bedarf; alte Runangebote und Preis-/Risikoprojektionen erhalten keine neue
Ausführungsautorität. Andere Coverage-Gaps dürfen diese eine ausgesetzte
Suchaktion nicht als neue Auswahl beanspruchen. Der bestehende
Fortsetzungs- und Choice-Owner prüft anschließend unverändert Herkunft und
Zielbindung, setzt die tatsächliche Ausführungszeit und schließt erst das
native Zahlungs- bzw. Kartenwahlfenster. Eine fremde oder fehlende Parent-,
Quell-, Ziel- oder Fensterbindung bleibt abgewiesen.

Während der Zahlungsunterstützung bleibt auch die ursprüngliche Parentkette
der Coverage-Aktion erhalten. Eine allgemeine Neuentdeckung derselben
Coverage-Instanz darf deren Remote-Parent nicht entfernen. Jede Kante wird
gegen die bisherige Bindung, beide residenten Elterninstanzen und den weiterhin
offenen Supportbedarf geprüft. Fehlende Eltern oder geschlossene Bedarfe werden
nicht rekonstruiert; sie scheitern mit `invalid_support_graph`.

Öffnet die Engine für die gewählte Coverage-Aktion ein ausschließlich an
diese Aktion gebundenes Zahlungsfenster, ist der offene Remote-Bedarf noch
nicht erfüllt. Die Discovery erhält während dieses Fensters die vorhandene
Remote-Instanz und ihren exakt gebundenen Coverage-Gap gemeinsam. Dass
vorübergehend kein Start-Run angeboten wird, schließt diesen Bedarf nicht.
Die Fortsetzung verlangt unveränderte Root-/Child-/Need-Identitäten, den
aktuellen Engine-Fensterschlüssel und den unmittelbar folgenden Zustand;
sie erzeugt weder einen fehlenden Parent noch einen geschlossenen Bedarf.
Nach dem Fenster gilt wieder die normale aktuelle Discovery. Der native
Sneak-Preview-Zustand aus Paarung 563 G34/D313 und fehlende, veraltete oder
widersprüchliche Bindungen sind fokussiert geprüft (SP-684).

Eine nur bis Zugende gültige Suchinstallation verlangt zusätzlich einen
vollständigen aktuellen Ressourcenhorizont. `coverage-temporary-search.ts`
quotiert die exakt gebundene Suchaktion und Runaktion mit ihren aktuellen
LegalAction-Kosten, dem kanonisch bekannten eigenen Breaker und der vorhandenen
MU-Opferbewertung. Die gemeinsame Runbewertung liefert danach Pfad-, Risiko-,
Handpuffer- und Finanzierungsbedarf. Nötige sichere Ziehaktionen und erwarteter
Klickverlust werden vor der gemeinsamen vollständigen Funding-Suche reserviert.
Fehlt die gesamte Folge innerhalb dieses Runnerzugs, bleibt die Suchquelle mit
konkretem Ablehnungsgrund beim Coverage-Owner ausgeschlossen. Ein vollständiger
Parentbezug allein genügt nicht. Die Quote erzeugt keine LegalAction, keinen
Engine-Zustand und keine verborgene Karte; jede Ausführung rematerialisiert
weiterhin am tatsächlichen Folgezustand. Native letzte-Klick-, Handpuffer- und
unbezahlbare Pfade sowie tatsächlich genutzte temporäre Remote-Antworten
sichern die Grenze (Paarung 592, SP-757).
Eine abgelehnte Coverage-Folge lässt die aktuelle LegalAction für einen
eigenständig gebundenen Defense-Schritt verfügbar. Paarung 917/R1/G28 D456
belegt das Wiederauffüllen des Grips durch Junkyard BBS bei leerem Stack.
Die Quote hält den unbezahlbaren Installations- und Run-Pfad geschlossen.

Diese Horizontquote übernimmt die Zulassung des bestehenden Run-Owners. Sie
darf weder eine vorläufige fehlende Zahlbarkeit noch einen allgemeinen
Post-Run-Reservewert als zweite, strengere Entscheidung verwenden. Garantierte
Handvorbereitung wird über die gemeinsame Runquote bewertet. Eine weitere
Finanzierung genügt nur, wenn ihr tatsächlicher Abschluss auch die bestehende
Run-Zulassung erfüllt: Der Funding-Owner quotiert Bank, Klicks und Handzahl nach
allen Routenschritten und ruft die gebundene Verbraucherprüfung auf. Evidenztexte
werden dafür nicht ausgewertet, und gezogene Karten erhalten keine erfundenen
Identitäten. Bei einem akuten P2-Remote-Bedarf umfasst dieselbe Prüfung auch
permanente Suchquellen samt noch nötiger normaler Programminstallation. Eine
erst später installierbare Handkarte erfüllt keinen unmittelbar fälligen Run.

`coverage-services.ts` benennt sieben Dienste: aktuelles Remote-Material,
bekannten verzögerten ICE-Abgang, direkte Run-Verwertbarkeit, Run-Funding,
materiellen Zentraldruck, dessen Kadenz und die gemeinsame Funding-Suche.
Diese Parentbewertungen werden aus der Live-Komposition eingespeist;
Coverage entscheidet daraus über seine eigene Vorbereitung. Der Owner importiert
weder die Live-Runtime noch die Core-/Tactical-Registry. Gemeinsame Funding-,
Rollen-, Quellen- und Run-Payoff-Fakten liegen außerhalb der Registries.
Die Live-Runtime koordiniert weiterhin Ausschlüsse zwischen mehreren Ownern.

Eine gehaltene günstigere Breaker-Antwort darf auch vor einem aktuell
unbezahlbaren Remote-Pfad mit unbekanntem ICE vorbereitet werden. Coverage
quotiert zuerst die native Installation samt MU, Handverlust und Restklicks.
Der Remote-/Funding-Dienst muss danach entweder die direkte Konversion oder
eine garantierte Finanzierungsroute innerhalb desselben Zuges zulassen;
bekannte Pfadkosten, Handpuffer und die Reserve für unbekanntes ICE bleiben
verbindlich. Die Funding-Garantie betrifft die Ressourcenfolge und behauptet
keine sichere Passage des unbekannten ICE. Der ursprüngliche Run bleibt
exakt gebunden. Der Remote-Owner berücksichtigt diese vollständig finanzierbare
Vorbereitung bereits beim Vergleich seiner Runvarianten, damit ein teureres
Run-Event den Bedarf des günstigeren Basisruns nicht verdrängt. Finanzierung
und Installation bleiben Child-Schritte des Remote-Parents, auch bei Matchpoint.
Paarung 570/R2/G29/D598 prüft den gesamten gewinnenden Restzug und die Grenzen
für Restklicks, Credits, Handpuffer, fehlende Installationsaction und volle MU.

**Klasse:** `development_project` oder dringender `bounded_sequence`
**Rolle:** Vordergrund/Background je Dringlichkeit
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Verantwortung:

- Wall-, Code-Gate-, Sentry- und Spezial-Coverage;
- Universal- und probabilistische Coverage;
- MU-/Slot-Konflikte;
- Suche, Draw, Recovery und Installation;
- Bezahlbarkeit des anschließenden Runpfads;
- deckstrategischer Rig-first- oder Minimal-Rig-Modus.

Coverage kann vor seiner bereits gebundenen Handantwort eine konkrete Quelle
für Programminstallationscredits installieren. Die Engine zertifiziert deren
unbedingten Anfangspool aus dem kanonischen Installations-Lifecycle. Der Owner
verlangt aktuelle Installationsactions, genügend Aktionen und freie MU für beide
Karten sowie eine sofortige liquide Ersparnis oberhalb von Quellenkosten und
entgangenem öffentlichem Klick-Einkommen. Terminale Vorbereitung und eine bereits
gebundene Konversion im selben Zug werden dadurch nicht verlängert. Quelle,
Antwortinstanz und StateVersion bleiben an denselben Coverage-Step gebunden;
nach dem Aufbau wird die tatsächliche bezahlte Installation neu materialisiert.
Der begrenzte Nachweis behauptet keine vollständige längerfristige Amortisation.

Die Deck-Fähigkeitsmatrix trennt mögliche
Deck-/Handantworten von der tatsächlich installierten Abdeckung. Bei einem
kanonischen Break-Matcher mit gewähltem Untertyp zählt nur der öffentlich
sichtbare aktuelle Modus jeder installierten Instanz. Noch nicht gewählte
Modi und weitere Handkopien erzeugen keine aktive Abdeckung; unterschiedliche
installierte Kopien dürfen ihre jeweils gewählten Rollen gemeinsam abdecken.
Diese Fakten schließen erfüllte Setup-Bedarfe vor weiterer Suche oder Draw.

Die MU-Opferbewertung unterscheidet feste Breakerfunktionen anhand der
kanonischen Break-Fähigkeiten. Das gemeinsame gedruckte Merkmal `icebreaker`
macht eine Wall- und eine Code-Gate-Antwort nicht gegenseitig redundant.
Diese Einordnung wirkt vor der Installationswahl und Opferbindung; ein bereits
ausgewählter `PlanExecutionOrigin` wird im folgenden Choice-Fenster weiterhin
unverändert ausgeführt.

Die Opferbewertung bindet jede Kandidateninstanz an das tatsächliche eigene
Rig und bewertet alle Programme, die beim rekursiven Engine-Trash mit ihrem
Host verloren gehen. Redundanz und einzigartige Coverage werden gegen das
nach diesem gesamten Verlust verbleibende Rig geprüft; zwei gemeinsam
verlorene Kopien decken danach keinen Bedarf. Dieselben sichtbaren
Hostverlust-Fakten verwendet die Shell-Traders-Ersatzbewertung. Die
freisetzbare MU bleibt dagegen die von der aktuellen Engine-Choice gequotete
MU der auswählbaren Wurzel. Gedruckte MU von auf einem Daemon gehosteten
Kindern wird nicht als zusätzliche Opferkapazität erfunden. Andere kanonische
Hostmechaniken behalten ihren tatsächlichen MU-Vertrag. Fehlende oder
zyklische eigene Hostbindungen scheitern mit strukturierter Diagnose.
Für die Installation mit Programmtrash in einem vollen Daemon bindet der
Plan das Opfer anhand der Zielinstanz `hostOnCardId` und des von der Engine
angegebenen Bedarfs `runnerHostMemoryToFree`. Nur direkte Gäste dieses
Daemons stellen dort MU bereit. Der Verlust ihrer eigenen Gäste fließt
weiterhin in die Bewertung ein. Die native Regression steht in
`runner-paid-program-trash-real-engine.test.ts`.
Choice-ID, StateVersion, Planinstanz, Executor und ursprünglicher Step
bleiben bei der reinen Optionsauflösung unverändert.

Die Programmzugehörigkeit im eigenen Rig umfasst auch die von der Engine
projizierte Form `installedAsRunnerProgram`. Deren effektive MU haben Vorrang
vor dem gedruckten Kartentyp und den gedruckten MU. Vorprüfung, Opfermenge und
verbindliche Optionsauflösung verwenden dieselben aktuellen Instanzfakten;
eine gewöhnliche Ressource wird dadurch kein zulässiges Programmopfer.
Bei einer bereits geöffneten Choice für den vorher gebundenen Programmtausch
prüft die Optionsauflösung die installierte Programmform erneut. Sie behält
den exakten Ursprung und das vorab bewertete Opfer.
Die Engine verwendet auch für das Angebot und die Ausführung des optionalen
Programmtauschs die effektiven MU der installierten Instanz.

Der MU-Nutzen eines Opfers ist auf den aktuell gebundenen Speicherbedarf
begrenzt. Eine größere einzelne Karte oder eine ausreichende Opfermenge
erhält für überschüssige MU keinen Bonus, der höhere Rollenverluste
kompensiert. Installationsbewertung und verbindlicher Speicher-Checkpoint
verwenden diese Begrenzung im bestehenden Opfer-Owner. Eine bereits
gebundene historische Opferwahl wird im Choice-Fenster nicht neu geplant.

Die Ersetzungsbewertung berücksichtigt die exakt bekannte eingehende
definitionsgleiche Programm-Instanz beim Vergleich der verbleibenden Rollen.
Ein bereits installiertes identisches Programm gilt dadurch nicht als einzige
Abdeckung, wenn seine gebundene Ersatzkopie dieselbe Rolle übernimmt. Das gilt
auch für die verpflichtende Speicherwahl einer Shell-Traders-Installation.
Andere beim Host-Trash verlorene Programme werden dadurch nicht ersetzt;
unterschiedliche Definitionen, abweichende sichtbare Untertypmodi und reine MU-Checkpoints erhalten diesen
Duplikatnachweis nicht. Die vorhandene Verlustbewertung entscheidet weiterhin
zwischen einer zweiten verbrauchbaren Breakerkopie und mehrfacher Economy.
Paarung 582/G7/D280 und G19/D186 erhalten so Stealth-Quellen; G23/D296 behält
bei bereits mehrfacher Economy die zweite Breakerkopie. Vorab gebundene
historische Opferwahlen behalten ihre unveränderte Bindung.

Deckinventar und Handantworten übernehmen die ICE-Kategorien aus dem
kanonischen Breakerprofil. Bedingte Zusatzeffekte im Regeltext erweitern diese
Abdeckung nicht: Ein Folgeeffekt nach einer vollständig gebrochenen Wall ist
keine allgemeine Sentry-Antwort. Für die Beschaffung eines konfigurierbaren
Breakers gelten seine kanonischen `coverageCandidates`; die installierte
Instanz deckt weiterhin nur ihren tatsächlich gewählten Modus ab.

Bei einer Installationsaction mit bereits festgelegtem `selectedSubtype`
zählt für den Coverage-Step genau diese Variante. Der Owner prüft den Modus
bereits beim Aufbau der Installationswerte und übernimmt ihn in die
sichtbare Runpfadprojektion. Materialisierung und Actionzuordnung verwenden
dieselbe Rollenprüfung. Mögliche Modi der Kartendefinition dürfen keinen
abweichenden aktuellen Installationsmodus als erfüllte Antwort ausweisen.
Eine erst später zulässige Moduswahl bleibt eine eigene gebundene Vorbereitung.
Die Handentwicklung verwendet dieselbe Prüfung bei der Übergabe an den
Coverage-Owner. Andere legale Installationsmodi bleiben beim zuständigen
Entwicklungsplan klassifiziert. Dessen ausführbare Alternativen nehmen keine
bereits dem Coverage-Owner zugeordneten Varianten wieder auf.

Mögliche Phasen:

```text
identify_required_coverage
locate_answer
fund_answer
resolve_mu
install_answer
validate_run_path
```

Das Modul darf nicht bei jeder spielbaren Programminstallation wachsen. Es
arbeitet auf eine konkrete Coverage- oder Rig-Fähigkeit hin.

Die diagnostisch sortierte Liste fehlender ICE-Abdeckung bestimmt keine
Suchpriorität. Bei der Ableitung des Rollenbedarfs stehen Wall, Code Gate und
Sentry vor ergänzenden AP-/Trace-Merkmalen. Ein bekannter Sentry mit dem
Untertyp `killer` benötigt dadurch eine Sentry-Antwort; das alphabetisch frühere
`ap` darf keinen unerfüllbaren Suchbedarf erzeugen. Rein spezielle AP-, Trace-
und unbekannte ICE behalten ihren spezifischen beziehungsweise universellen
Bedarf. Suche und Optionsbindung folgen weiterhin exakt dem gewählten
Coverage-Plan, Step und Executor.

Eine exakt gebundene Upgrade-/Kosten-Recovery-Route bleibt an ihre gewählte
Karteninstanz gebunden. Fehlt ihre tatsächliche sichtbare Antwort, liefert
der Signalproducer eine ausdrücklich leere `installActionIds`-Liste.
Eine ausgelassene Liste würde sonst beliebige rollenkompatible Installationen
in die Phasenwahl aufnehmen, obwohl sie den gebundenen Bedarf nicht erfüllen.
Dispositionen und Materialisierung bestimmen so dieselbe Beschaffungsphase;
eine spätere Duplikat-Zurückstellung darf die zuvor ausgeschlossene Drawroute
nicht wieder zur ausführbaren Route machen. Weitere Handkopien derselben
Definition, die nur diesem Bedarf zugeordnet sind, erhalten eine ausdrückliche
Zurückstellung beim Coverage-Owner; sie erzeugen weder einen zweiten generischen
Entwicklungsplan noch eine Lücke in der LegalAction-Klassifikation. Der
Entwicklungsproducer übernimmt diese Zuordnung nur für die durch
`handAnswerDefinitionId` oder eine konkrete Installationsaction gebundene
Definition und ihre weiteren Kopien. Eine ausdrücklich leere Antwortliste
oder die Antwort einer anderen Definition übernimmt keine nur
rollenkompatible Handkarte; deren eigenständiger Entwicklungsbedarf bleibt
beim Entwicklungs-Owner. Lehnt ein
exakt gebundener Zentraldruck- oder Remote-Parent seinen aktuellen Payoff mit einem Wert
kleiner oder gleich null ab, bleibt auch seine Installation ausdrücklich
zurückgestellt. Eine andere positive oder unabhängige Coverage-Bindung
derselben Action bleibt davon unberührt. Diese Dispositionen ändern weder
die gewählte Kopie noch Action-ID, Parent-/Need-Bindung oder Executor.

Bei vollständig bekannter, bereits abgedeckter, aber zu teurer ICE-Kette
vergleicht die Kosten-Recovery alle Breaker-Rollen gegen die Kosten des
gesamten Pfads. Die erste ICE-Rolle darf die Suche nicht auf diese Rolle
verengen. Aktuell legal installierbare Handantworten stehen wie bisher vor
Such- und Draw-Routen; innerhalb dieser Klassen entscheidet die gesamte
Installations- und Pfadkostensumme. Noch unbezahlbare bekannte Handantworten
dürfen weiterhin ihren bestehenden Installations-Finanzierungsbedarf erzeugen;
bei gleicher Antwort und gleichen Kosten bleibt die kanonische Rollenreihenfolge
stabil. Der gewählte Rollenbedarf, die konkrete
Installation und der anschließende Run bleiben an denselben Parent gebunden.

Hat diese Kosten-Recovery oder ein Upgrade bereits eine konkrete Antwort
gewählt, bleibt deren Handverfügbarkeit maßgeblich. Eine allgemeine
rollenpassende Handkarte darf eine noch im Stack liegende bessere Antwort
nicht als `answerInHand` ersetzen. Die Beschaffungsphase behält damit das
gewählte Ziel; eine weitere Kopie des bereits teuren Breakers wird nicht
zur Installationsantwort dieses Recovery-Bedarfs.

Ein konkreter Remote- oder Zentraldruck-Parent darf außerdem eine sichtbare Handinstallation als
Kosten-Vorbereitung binden, auch wenn seine ICE-Kette noch unbekannte Teile
enthält. Der Coverage-Owner vergleicht dafür den bekannten Pfad mit dem
aktuellen und dem ergänzten Rig einschließlich sichtbarer zusätzlicher
Break-Gebühren. Die Installation muss legal, ohne Programmopfer und mit freier
MU ausführbar sein. Ihre Kosten müssen sich bereits auf dem bekannten Pfad
dieses einen Runs ausgleichen; Installations- und Run-Klick sowie die gesamte
bekannte Creditquote müssen im aktuellen Zug verfügbar bleiben. Ein bekannter
nicht finanzierter Zugriff oder ein fehlender positiver Parent-Payoff lässt
diese Vorbereitung nicht zu.

Bei Zentraldruck bleiben die aktuelle positive Basisrun-Empfehlung, materieller
Zugriffswert, verfügbare Zugriffskadenz und erfüllte Prerun-Reserve Voraussetzung.
Die bekannte Ersparnis muss Installation und entgangene Basiscredit-Klicks
bereits bei diesem einen Run übersteigen. Nach Verbrauch von Karte, Klicks,
Credits und MU wird derselbe Run neu gequotet. Zugriff und Hand-/ICE-Reserve
müssen weiterhin zulässig sein; das Restgeld nach bekanntem Pfad und Zugriff
darf nicht unter die schon zugelassene Ausgangsroute fallen. Ein allgemeines
späteres Economy-Auffüllziel ersetzt diesen gebundenen Budgetvergleich nicht.
Der bestehende Coverage-Kindplan führt ausschließlich die aktuelle
Installation unter demselben Zentralparent aus. Die tatsächlich neue
Runbewertung entscheidet anschließend über den Run.

Die Quote garantiert nur die Einsparung am bekannten Pfad. Unbekannte ICE und
spätere Rez-Entscheidungen bleiben ausdrücklich bedingt. Nach der Installation
bewertet der bestehende Parent Pfad, Zugriff und Reserven mit dem neuen
Rig erneut; eine Reserve aus dem alten Rig darf eine konkret gebundene,
kostenneutrale Vorbereitung nicht als beliebige überlappende Installation
verwerfen. Direkte terminale Runs auf vollständig bekannten, bereits
bezahlbaren Pfaden behalten ihre bestehende Priorität.

Eine heute zu teure bekannte ICE-Kette darf die Prüfung einer günstigeren
Handinstallation nicht bereits durch ihren ungeförderten Payoff sperren.
Der Coverage-Owner quotiert Installation, freie MU, verbleibende Aktionen,
ganzen Runpfad und aktuelle Engine-Stealkosten gemeinsam neu. Nur eine
finanzierte, positiv bewertete Konversion erhält die vorhandene
`sameTurnRunConversion`-Bindung. Der Remote-Owner darf diese günstigere
Vorbereitung gegenüber einer noch zu finanzierenden Eventroute desselben
Servers wählen; eine bereits unmittelbar ausführbare Route behält Vorrang.
Unbekanntes ICE zertifiziert diesen zusätzlichen Konversionsnachweis nicht.
Die bestehende kostenneutrale Vorbereitung am bekannten Teil eines bedingten
Pfads bleibt getrennt erhalten. Nach der Installation werden echte
LegalActions, Zugriffskosten und Risiko erneut bewertet.

Die dringende Remote-Coverage trennt dabei den gesamten bekannten Pfadpreis
vom benötigten Bargeld. Bereits installierte, aktuell gefüllte und kompatible
Run-Creditpools werden im bestehenden Pfaddienst genau einmal verbraucht;
dessen vollständiges Zahlungsledger bestimmt den verbleibenden liquiden
Bedarf. Diese Credits finanzieren weder Installation noch Run-Eintritt oder
den gebundenen Bargeldrest. Leere Pools werden im aktuellen Zug nicht neu
gefüllt, Typ- und Stealth-Verbote bleiben wirksam. Paarung 693 D98 belegt die
unnötige Score!-Zwischenfinanzierung vor Corrosion; deren Kartenverbrauch
verhindert anschließend den sicheren Zugriff. Der korrigierte Coverage-Child
installiert dieselbe Antwort direkt unter dem Remote-Parent. Die spätere
Runzulassung prüft den Handpuffer weiterhin eigenständig; D100 mit zwei
Handkarten bleibt abgelehnt (SP-826).

Eine lokale Economy-Zurückstellung von Mehrzweck-Hardware gilt nur für ihren
Einkommenszweck. Eine bereits exakt gebundene Coverage- oder MU-Vorbereitung
derselben Installation bleibt beim Coverage-Owner ausführbar. Andere,
ungebundene Kopien bleiben zurückgestellt; echte globale Sicherheits- und
Installationsausschlüsse werden dadurch nicht entfernt.

Der gemeinsame Fact-Service `RunnerRigDemandProjection` bildet dafür
ausschließlich vorhandene planlokale Bedarfe ab. Jeder Demand trägt Owner,
Ursprung, Parent-/Need-Bindung, Horizont, Garantiegrad, Bedarfsart und
side-sichere Providerzustände. Nur `required_simultaneously` und
`preferred_simultaneously` eines konkreten Plans dürfen allgemeinen
MU-Ausbau begründen; `doctrine_option`, Handfülle oder ein nur irgendwann
möglicher Draw dürfen das nicht. Die Projektion wird je `stateVersion` und
side-sicherem Planning-Fingerprint neu aufgebaut, scheitert bei fehlenden
MU-/Providerquotes fail-closed und besitzt weder Plan-, Action-, Executor-
noch Discard-Autorität.

Mehrere alternative Coverage-Needs dürfen dieselbe wiederverwendbare
Breakerbelegung über einen expliziten `memoryReuseKey` teilen. Ihre einzelnen
Parent-/Need-Bindungen bleiben erhalten; innerhalb eines simultanen Sets zählt
diese Belegung nur einmal. Der Fact-Service verlangt dafür identische
Capability- und Provider-/MU-Fakten und scheitert bei Widerspruch fail-closed.
Ohne explizite Wiederverwendung bleiben Bedarfe unabhängig; unterschiedliche
Programminstanzen und additive Supportpools werden nicht zusammengelegt.

Ein installierter Speicherprovider ist bereits in der aktuellen Kapazität
enthalten und kein zusätzlicher Ausbau. Bei exklusiver Deck-Hardware zählt
für einen MU-Bedarf ausschließlich der Zuwachs nach Abzug des ersetzten
installierten Decks. Eine identische Ersetzung oder ein anderes Deck mit
derselben Kapazität kann daher keinen weiteren Speicherbedarf erfüllen.

Sichtbare additive Programme mit `conditional_support` dürfen ihren echten
MU-Verbrauch in den bevorzugten simultanen Meilenstein eines bereits
vorhandenen required-/preferred-Coverage-Parents einbringen. Sie erzeugen
selbst keinen Capacity-Parent. Der daraus abgeleitete MU-Ausbau bleibt beim
Coverage-Owner und wird vor der Memory-Projektion aus demselben gebundenen
Demand-Set berechnet. So kann ein künftiger Breaker zusammen mit bereits
sichtbaren kompatiblen Run-Credit-Programmen eine frühe MU-Vorbereitung
begründen, ohne aus allgemeiner Programmdichte ein Zielrig zu erfinden.

Nach erfüllter Breaker-Abdeckung liefert zusätzlich der bestehende
Handentwicklungs-Owner einen begrenzten nächsten Support-Meilenstein aus
`hand-development/strategic-support-development.ts`. Ein vorhandener
pumpfähiger Breaker, sichtbare bezahlbare Handprogramme und ein nicht akut
bedrohtes Entwicklungsfenster sind Voraussetzung. Höchstens zwei Programme,
je eines pro Funktionsart (bedingte Counter-Stärkesenkung, passive
Stärkesenkung, kompatible erneuerbare Breakercredits), bilden einen
`preferred_simultaneously`-Bedarf. Ein schon belegter Virusplatz, drei
gleichartige passive Stärkesenkungen beziehungsweise bereits sechs
erneuerbare Breakercredits begrenzen spekulativen weiteren Ausbau.

Die Projektion erhält diesen konkret zugelassenen Entwicklungsbedarf auch
ohne offene Coverage-Lücke. Eine Kapazitätsvorbereitung gehört dann zum
Handentwicklungs-Owner, nicht zu einem erfundenen Coverage-Plan. Speicher wird
nur angeboten, wenn der nächste sichtbare Meilenstein den freien Platz
überschreitet. Speicherinstallation, Folgeprogramme und Creditreserve müssen
zusammen finanzierbar sein; jeder Speicherprovider wird mit seiner eigenen
aktuellen LegalAction geprüft. Handfülle allein erzeugt weiterhin keinen
Speicherbedarf. Nach jeder echten Installation wird neu bewertet; es werden
keine zukünftigen Action-IDs festgeschrieben.

Die kumulative Installationsbewertung konsumiert einen solchen bevorzugten
Supportbedarf für genau die gebundene Handkarteninstanz auch nach dem
Speicherausbau. Ein zugelassener endlicher Entwicklungsmeilenstein bleibt
mittlerer Bedarf; er darf nicht durch eine reine Dublettenprüfung wieder
verloren gehen. Ungebundene weitere Kopien, fehlende kompatible Verbraucher,
Reservegrenzen und akute Abschlussfenster erzeugen dadurch keinen neuen
Investitionsbedarf. Die Auswahl bleibt beim bestehenden Recurring-Owner.

Ein Basic Draw für eine im eigenen Deck side-sicher bekannte Antwort wird als
exakte Route dieses Coverage-Plans gebunden. Eine volle Hand ist dabei keine
harte Sperre: Der Plan darf den sichtbaren Cleanup-Trade-off bewerten, wenn die
fehlende Rolle konkret benannt ist und die Antwort nachweislich noch im Stack
liegt. Er darf dafür jedoch keinen lediglich allgemein legalen Draw anhand des
semantischen Typs übernehmen; die konkrete `actionId` muss vom Coverage-Support
gebunden sein.

[Offene Programmreserven](../card-rules/open-program-reserves.md) trennen
bedingte Quellvorbereitung, erfolgreichen Bergungsrun und spätere Installation.
Der bestehende Entwicklungsowner bindet den Installationskopf; Zentral-/Runowner
konsumieren den konkreten Bergungsnutzen des Rig-Owners auch bei leerem Archives.
Ein Ersatzteil ist bis zum aktuellen Engine-Installationsangebot keine nutzbare
Coverage und keine Handkarte. Der bestehende MU-Choiceowner liest seine konkrete
Reservebindung und bewertet die üblichen Speicheropfer.

Die Programmbergung erhält eine eigene Funktionsgruppe je auslösendem
Fort. Der spätere Einbaurabatt erzeugt weder allgemeines Einkommen noch
zusätzliche Aktionen. Ein installierter Graumarkt deckt diese Funktion
nicht ab. Unabhängige tatsächliche Erträge bleiben separat bewertbar.

Ein reiner Einmalbreaker mit Selbsttrash und ohne Stärkevergleich erhält
Bergungswert, wenn ein einzelnes bekanntes, gerezztes ICE mit genau einer
Routine zum Beenden des Runs den Zugriff sperrt. Die Rigbewertung vergleicht
den aktuellen Weg mit dem bedingten Weg nach Vorbereitung. Der vorhandene
Aufbau behält im Vergleich sein volles Budget. Die Vorbereitung muss nach
den heutigen Einbaukosten noch den Break finanzieren können. Ein freier
Platz in der Reserve allein genügt nicht.

Der Runplan berücksichtigt diese einmalige Zahlung beim normalen Run auf
ein solches Fort nur, wenn der reguläre Weg fehlt oder zu teuer ist.
Die sichtbare Engine-Quote bindet ICE, Breaker, Routine und Preis. Der
verbrauchte Breaker steht für Folgeerträge nicht mehr zur Verfügung.
Begegnungsausschnitte, abhängige Hosts und weitere ICE erhalten aus diesem
Modell keine Zugriffszusage. Bei der Begegnung entscheidet weiterhin der
Runfensterplan anhand der aktuellen Engine-Aktion und ihrer Brettprojektion.

Sind HQ und R&D wegen fehlender Breaker blockiert, kann die Handentwicklung
Connections für Bad Publicity vorbereiten. Das Ereignis muss auf der Hand
liegen. Klicks, Credits und Handpolster müssen für die gesamte Folge reichen.
Dafür kommen nur kostenlose, nicht einzigartige Connections mit einer
optionalen Zusatzaktion gegen späteren Schaden infrage. Die Zusatzaktion
bleibt ungenutzt. Andere installierte Connections sperren diese Vorbereitung.
Die KI bindet jeweils nur den aktuell angebotenen Einbau oder das Ereignis
und prüft nach jedem Schritt erneut. Der zweite Einbau erfüllt den Bedarf
an zwei verschiedenen Karten, auch wenn ihre Fähigkeiten identisch sind.
Nur für die gebundene Aktion entfällt die Ablehnung als Duplikat.
Die spätere Auswahl erfolgt anhand der dann angebotenen Optionen.

Beim freiwilligen Angebot einer Zusatzaktion mit Schaden am Zugende
übernimmt die KI den Aktionsgewinn, die Schadenshöhe, den Typ, den Zeitpunkt
und die Unvermeidbarkeit aus der an die Quelle gebundenen Engine-Aktion.
Das Kostenprofil erfasst die Verpflichtung erst für die Aktivierung.
Der Einbau selbst ist schadensfrei. Ohne konkreten übergeordneten Plan
rechtfertigt die Zusatzaktion den Schaden nicht.

Bei `runner_start.reserve_trade` bindet die Handentwicklung die vom
Quellenprofil erlaubte Entscheidung. Bei einem verpflichtenden Handel
vergleicht sie die angebotenen Einbauten mit dem Verkauf. Fehlt ein
lohnender Einbau, wählt sie den Verkauf. Bei der Werkstatt darf das
Ersatzteil liegen bleiben. Eine Rücknahme setzt die ausdrückliche
Option `return` voraus.

Stehen Werkstatt und „Die zweite Wirbelsäule“ zu Zugbeginn gleichzeitig
zur Verfügung, folgt nach dem Einkommen zuerst das Angebot für das
Ersatzteil. Die Handentwicklung bewertet den Einbau aus der Hand
anschließend mit dem tatsächlichen Rig und den verbleibenden Credits.
Eine Reparatur der Wirbelsäule stellt das nächste Angebot wieder her.
Für die Priorität prüft die Handentwicklung, ob neben der Reparatur
noch ein aktuell angebotener Einbau aus der Hand finanzierbar ist.
Eine spätere Installation oder Zusatzaktion bleibt dabei offen.

Bei `runner.trashed_program_reserve` besitzt die Handentwicklung auch die
Auswahl der nachweislich getrashten eigenen Programme. Sie verwendet die
offene, mit der aktuellen Ablage gebundene Auswahl statt einer hypothetischen
Rückholung. Vergleichbare positive Deckbedarfe bevorzugen einen ICE-Brecher
gegenüber einem anderen Programm; ohne Nutzen verzichtet sie. Erst der
spätere Zugbeginn eröffnet die getrennte, normal bezahlte Installation.
Beim mehrteiligen Vorrat werden alle aktuell angebotenen Einbauvarianten
mit ihren eigenen Engine-Quotes bewertet.

Die Handentwicklung darf einen Einbau
vorziehen, der erstmals in diesem Zug einen sofort finanzierbaren
Mehrfachzugriff aus der eigenen Hand ermöglicht. Die Engine stellt dafür die Runner-Sicht nach der genauen Einbauoption
zur lokalen Auswertung bereit. Die aktuelle KI-Eingabe übernimmt nur
gebundene Kosten- und Zugriffsbefunde ohne künftige Aktions-IDs. Eine offene
Folgeentscheidung, ein Speicheropfer, ein Zufalls- oder Informationswechsel
beendet die Vorschau. Die Runbewertung prüft Zugriffstiefe, Weg, Risiko
und Reserven. Ein drohender Spielsieg der Korp im Remote sperrt diesen
Zusatznutzen für die Zentrale.

Ist genau ein Außenfort als mögliche Sieggefahr bekannt, prüft dieselbe
Handentwicklung zusätzlich den regulären Angriff auf dieses Fort. Dazu
projiziert die Engine für dieselbe angebotene Entscheidung den Einbau
und das Behalten des Ersatzteils. Beide Zustände müssen ohne Zufall,
verdeckten Informationswechsel oder weitere Wahl erreichbar sein.
Die Runbewertung muss in beiden Fällen denselben direkten Angriff
sofort empfehlen, den Weg vollständig finanzieren und einen sicheren
Zugriffsweg mit positivem Wert erkennen. Nur wenn nach sichtbaren
Gefahren und Einbaukosten mehr liquide Credits bleiben, zählt der
Einbau als konkrete Runvorbereitung. Zweckgebundene Credits zählen
nur über den bewerteten Zahlungsweg. Bei Gleichstand, unklarem Weg
oder fehlender Behalten-Option bleibt die normale Einbauprüfung maßgeblich.
Das ändert weder Punktwerte noch Prioritätsklassen. Erst nach dem Einbau
entscheidet der aktuelle Runplan neu. Die native Gegenprobe in
`reserve-workshop.native.test.ts` variiert das ICE vor dem Außenfort.

Die Restbeträge `remainingAfterInstall` und `remainingAfterKeep` sind
Finanzierungswerte der geprüften Route. Bei öffentlichen optionalen
Begegnungsverstärkungen berücksichtigt `run-target/path.ts` auch Antworten,
auf die die Korp später verzichten kann. Unter den geprüften Varianten
geht eine blockierende Antwort vor, danach entscheidet der höhere
`visibleBreakCost`. Dadurch kann sogar der Verzicht auf eine zusätzliche
Subroutine maßgeblich sein, wenn ihre Aktivierung die ICE-Stärke senkt.
Für einen Kostenvergleich zuerst dieselben Korp-Entscheidungen und
Zahlungsquellen gegenüberstellen. Ein erst im Begegnungsfenster gewählter
einmaliger Stärkebonus kann einen bezahlten Schub ersparen. Die Differenz
zum tatsächlich verbleibenden Guthaben allein belegt keinen Rechenfehler.

Eine Vorbereitung ohne Materialvorteil oder Verwendungszweck bleibt als
`explicitly_nonproductive` beim Entwicklungsplan. Sie steht auch dann
nicht zur Wahl, wenn kaum andere Pläne Fortschritt versprechen.

Eine exakt gebundene Antwort im eigenen sichtbaren Heap bleibt unabhängig
von verbleibenden Stack-Antworten eine Recovery-Route. Eine Suchaktion darf
nicht zugleich als passende Heap-Rückholung und als Suche ohne Deckantwort
klassifiziert werden. Der Coverage-Support trennt diese Mengen vor der
Speicher- und Opferbindung; deren tatsächliche Ablehnungen bleiben wirksam.

Liegt die Antwort unter anderen sichtbaren Heap-Karten, darf derselbe
Coverage-Owner eine begrenzte Top-Heap-Vorbereitung an seinen Remote-Parent
binden. Voraussetzung sind eine kanonisch wiederholbare Rückholfähigkeit ohne
Limit oder zusätzliche Bedingung, die exakte aktuelle Top-Karte, freie MU und
ein vollständig bekannter, finanzierter ICE-Pfad. Die Quote reserviert alle
Rückhol-, Installations- und Run-Klicks sowie ihre Credits; eingeschränkte
Creditpools bezahlen ausschließlich den passenden Runpfad. Jede Folgeaktion
wird aus den nächsten LegalActions neu materialisiert. Die erste Rückholung
ist ausdrücklich eine Vorbereitung und wird nicht als bereits erhaltene
Coverage-Antwort ausgegeben.

Ein Coverage-Bedarf darf höchstens einen Draw pro Runner-Zug ausführen. Das
gilt sowohl für den allgemeinen Rig-first-/Setup-Anker als auch für einen
nicht terminalen konkreten Runbedarf. Der Draw ist eine private
Beobachtungsgrenze; weitere Klicks desselben Zugs müssen nach der Neuplanung
anderen produktiven Plänen, einer exakt gebundenen Suche, Finanzierung oder
Installation offenstehen. Eine akute, als P2 belegte terminale
Coverage-Unterbrechung wird von dieser Draw-Kadenz nicht abgeschwächt.

Eine Runner-main-Fähigkeit, welche die aktive Coverage eines bereits
installierten flexiblen Breakers umstellt, gehört ebenfalls ausschließlich
`runner.rig_and_coverage`. Die sichtbare Runpfadquote muss Quellinstanz,
Definition, Ziel-Coverage sowie Klick- und Creditkosten der Vorbereitung
liefern. Das Modul bindet daraus die exakte aktuelle `LegalAction` als
Kindplan des zuständigen Zentraldruck- oder Remote-Contest-Plans. Ohne einen
solchen konkreten Runbedarf wird die Umstellung ausdrücklich als unproduktiv
klassifiziert; sie darf weder ownerlos bleiben noch vorsorglich auf Verdacht
ausgeführt werden.

Die Zulassung einer solchen Vorbereitung verwendet auch die
Informationsprobe-Regel ihres Run-Parents. Eine Mode-Umstellung darf keinen
Runbedarf vortäuschen, dessen bekannte Pfadkosten nach der Vorbereitung die
zugelassene Informationsprobe weiterhin ausschließen. Terminale oder
nachweislich anders verwertbare Runlinien behalten ihre vorhandenen Ausnahmen.

Die terminale Zentralchance bei unerreichbarer Remote-Scorebedrohung verwendet
für Parent und Coverage-Kind denselben Zulassungsnachweis aus
`runner-run-purpose.ts`. Überschreibt der Parent damit die gewöhnliche
Creditreserve-Empfehlung, muss er weiterhin jede in der Quote enthaltene
Subtypvorbereitung exakt binden und vor dem Run ausführen. Die Ausnahme hebt
weder bekannte Zugriffssperren noch eine blockierte Runreserve auf.

Der Vergleich sichtbarer Breaker-Modusvarianten erhält bei gleicher
Zugänglichkeit zuerst bezahlbare Antworten auf bekannte ICE-Gefahren.
Eine teure Gefahrenvermeidung darf nicht als Ersparnis verschwinden, nur weil
eine kostenpflichtige Umstellung sie unbezahlbar macht. Erst danach vergleicht
die Pfadquote die verbleibenden Kosten. Die konkrete Run- und Risikowahl bleibt
beim gebundenen Planowner.

Eine vorbereitende Modusänderung darf für keinen Runzweck eine aktuell
blockierte Runreserve umgehen; Umstellungskosten sind dabei eingerechnet.
Eine Scorebedrohung allein erlaubt keine unfinanzierte Vorbereitung, die eine
bereits nutzbare andere Route wieder schließt. Die vorhandenen exakt gebundenen
terminalen Ausnahmen bleiben beim gemeinsamen Run-Finanzierungsdienst.
Eine allgemeine Economy-Untergrenze entzieht einem bereits zugelassenen
Access-Parent hingegen nicht seine nötige Modusvorbereitung.

Bei einer noch nicht installierten konfigurierbaren Breakerkarte berücksichtigt
derselbe Coverage-Owner die typisierten `coverageCandidates` des kanonischen
Hints. Sie sind mögliche zukünftige Modi und keine gleichzeitig aktive
Rig-Abdeckung. Der konkrete Installationspfad bleibt an Quelle, LegalAction,
Rolle und Parent gebunden; die Engine-basierte Pfadprüfung wahrt Moduskosten
und die Bindung einer einmaligen Moduswahl. Feste Deckdoktrin-Rollen dürfen
diesen nachgewiesenen Installationspfad nicht erneut verwerfen.

Die Coverage-Suchbindung fasst die gewählte Action-ID und die zugehörige
StateVersion zusammen. Die Fortsetzungen über Stack-/Heap-Auswahl,
Zahlung, Programminstallation und Mehrkartensuche prüfen die vollständige
Bindung mit demselben Guard. Die nachgelagerten Choice- und
Ownership-Prüfungen binden weiterhin die konkrete Engine-Aktion und ihr Ziel.

Eine Coverage-Suche mehrerer Stackkarten in die Hand bleibt im privaten
Suchfenster unter ihrem ursprünglichen Root und Coverage-Executor.
`coverage-multi-search-choice.ts` prüft die gewählte Quellenaction,
StateVersion, Bedarfsbindung und aktuellen Engine-Optionen. Der Owner wählt
zuerst die exakt gebundene Antwort. Für weitere Karten bewertet er die bereits
gewählten Handkopien mit; derselbe beantwortete Suchbedarf erhält keinen
weiteren Antwortbonus. Die Projektion installiert keine Karte und erzeugt
weder Credits noch freie MU. Erforderliche Kopien bleiben zulässig. Der
Payload-Resolver konsumiert ausschließlich die fertige, versionsgebundene
Auswahl. Der gespeicherte Zustand 471/R3/G5/D135 und Gegenfälle sichern
Quellbindung, unveränderte Action/Ownership und exakte Optionszahlen.

## 5. `runner.develop_board_and_hand`

Bei einer Installation mit wählbarem Untertyp bindet Coverage nur die
passende native Variante. Die Handentwicklung prüft die übrigen zulässigen
Untertypen derselben Karte unabhängig von der Angebotsreihenfolge.
Bei der Untertypwahl eines Icebreakers deklariert die Engine
`executionParameters.selectedSubtype` sowohl für die direkte Installation
als auch für die Variante mit vorherigem Programmabwurf. Der
[Zugplaner](turn-campaign-planner.md#12-routendefinierende-invocation)
bindet Untertyp, Zahlungsquellen und Programmabwurf unabhängig voneinander.
So bleiben verschiedene Untertypen derselben Quelle auch innerhalb eines
einzigen Plans als eigene Kandidaten vergleichbar.
Eine direkte Installation ersetzt den freiwilligen Programmabwurf nur
bei gleicher Karte, gleichem Untertyp und gleichem Host.

`hand-development/run-access-installation.ts` bewertet eingeschränkte
Brechercreditquellen und Cyberpunk-Crew als Vorbereitung eines aktuell
angebotenen Zugriffs. Voraussetzung ist die vollständige, versionsgebundene
native Installationsquote mit tatsächlich bezahltem Nachherbrett. Handkarte,
Credits, MU und verbleibende Aktionen werden gemeinsam berücksichtigt. Eine
Quelle muss den konkreten Pfad öffnen oder dessen bezahlten Zugriffswert
verbessern; liquide Credits ersetzen keine erforderlichen Tarnungscredits.
Eine Crewinstallation muss den tatsächlichen Mehrfachzugriff oder Solo-Trash
des angebotenen Hits gegenüber dem bisherigen Brett verbessern. Ein Unique-
Ersatz erhält keinen Bonus für ein zusätzliches Mitglied.

Die Runtime injiziert dafür
`run-analysis/runner-development-run-access.ts` über die kleine Schnittstelle
`RunnerDevelopmentRunAccessServices`. Der Adapter verwendet die bereits
vorliegenden Runprojektionen und den bestehenden Runbewerter einschließlich
Reserve, Finanzierung und Central-Zugriffstakt. Development importiert weder
den Runbewerter noch Central-Signale direkt. Nur ein zugelassener Nachherpfad
mit genügend Restaktionen, verbleibender Mindestreserve und positivem
Grenzwert nach Installationskosten begründet einen gebundenen P4-Aufbaukopf.
Nach dessen nativer Ausführung entscheidet Central anhand frischer Angebote
über den Run; die Vorbereitung verspricht weder eine zukünftige Aktion noch
einen Zugriff.

Fehlt einem installierten Brecher bereits das Mindestguthaben für einen
Bruch, prüft `runtime/runner-breaker-supply.ts` die sichtbaren Vorräte mit
den Empfängerbindungen der Runbewertung. Das gilt auch für eine zwingend
mit Tarnung zu bezahlende Umgehung. Ein optionaler Stärkezuwachs allein
begründet keinen Pflichtbedarf. Die letzte passende Quelle auf der Hand
erhält bei der Abwurfentscheidung `support_for_need`. Jede weitere
Abwurfwahl berücksichtigt die verbliebene Hand.

Solange ein geschütztes Ziel keinen bezahlbaren Zugang hat, darf
`runner.develop_board_and_hand` bei zulässigem Nachzug gezielt auf eine
fehlende Quelle hinziehen. Die eigene Deckliste abzüglich bekannter
Instanzen außerhalb des Stapels muss eine passende Kopie zulassen.
Eine Quelle auf der Hand beendet diesen Suchbedarf. Bei der Programmsuche
und Hardwaresuche gilt dieselbe Zuordnung von Quelle und Empfänger.
Die übliche Prüfung von Handplatz, Rotation und legalem Angebot bleibt aktiv.

`hand-development/stealth-breach.native.test.ts` prüft Nachzug, Aufbau vor
einem späteren Run, Pflichtabwurf und ausgeschöpfte Quellen. Der Nachweis
für einen sofortigen Zugriff umfasst die freie KI-Auswahl,
bezahlte Installation, Umleiter-Pump und -Bruch mit Ablenkung, F&E-Hit und
Mehrfachzugriff sowie Cop-Aufbau vor einem HQ-Hit einschließlich Ownership
und Replay. Gegenfälle erhalten den Verzicht bei unzureichender Reserve,
verrauschendem Empfänger und Crew ohne passenden Hit-Zuwachs.

Die Vorbereitung einer wiederholbaren Einkommensquelle darf den aktuellen
Handpuffer nur vorübergehend beanspruchen, wenn eine freie Ziehaktion und
der Wiederaufbau der Creditreserve in den Restzug passen. Eine akute
Schadensgefahr oder eine bereits ausgelöste Gefahr nach einem Run schützt
den Puffer. Nach jeder Aktion werden die Angebote erneut geprüft.

Bei „Restwert-Express“ zählt das Deckprofil die Werkstätten, die Hardware
und die Vorbereitungen mit Einbau aus der Hand und anschließendem
Mehrfachzugriff. Die Werkstatt benötigt eine Aktion und Hardware in der
Ablage. Ihr Wiedereinbau zu Zugbeginn liefert keinen Handkarteneinbau für
„Frisch zusammengesteckt“. Diese Vorbereitung braucht zwei Aktionen, einen
Credit und ein eigenes bezahlbares Ziel aus der Hand. Erst nach dieser
Installation bewertet die KI die von der Engine angebotenen Runziele.
Die Handentwicklung bindet die gewählte Zentrale an ihren aktuellen
Schritt. Die aufgelöste Zielwahl startet den Run und liefert dessen
Ursprung auch für spätere Entscheidungen über Programmverlust oder
Rücksprung. Die Zuordnung setzt lückenlose Engine-Übergänge voraus.

Verlangt das bereits gebundene Engine-Fenster eine Pflichtinstallation,
macht ein strategisch unerwünschtes Programmopfer ein legales Angebot nicht
unbrauchbar. Nur für diese Pflichtwahl darf der Development-Owner aus der
vollständigen sichtbaren Speicherbewertung eine ausreichende, möglichst
kleine nachteilige Ersatzmenge vorab binden. Diese wird nicht als
freiwillig akzeptierte Speicherprojektion ausgegeben. Der nächste echte
Engine-Schritt prüft dieselben Programmziele und die benötigten MU gegen
das aktuelle Angebot, mit unverändertem Root, Executor und Zustandsübergang.
Freiwillige Installationen lehnen nachteilige Opfer weiterhin ab.

Eine begrenzte Stack-Sichtung mit optionaler Übernahme gefilterter
Nicht-Programmkarten ist ein eigener Suchkopf. Die Aktionssemantik bindet
ihn an die angebotene kanonische Fähigkeit. Ohne aktuell gebundene
Erwerbsroute erfasst die Handentwicklung das Angebot als nicht produktiv.
Die Sichtung begründet weder einen garantierten Kartenzuwachs noch
Breaker-Coverage. Die übrigen legalen Routen stehen weiter zur Wahl.

Im privaten [Versuch aus FB-10](../deck-library/first-blood/nachweise.md#indirekte-suche)
liest die Handentwicklung bei der Plansuche, ob eine gefilterte Auswahl
über eine einmalige Suche eine Karte für das Handlimit erreichen könnte.
Sie trennt die Ziele dieser Suche von bekannten Kartenorten und aktuellen
Angeboten. Die Beobachtung erfolgt nach der Prüfung auf eine gebundene
Erwerbsfolge und beeinflusst weder Zulassung noch Auswahl. Sie sagt
nichts über die verdeckten obersten Karten aus.

Eine Sichtung beim tatsächlichen Installieren bleibt ein bezahlter
Beobachtungskopf der Handentwicklung. Der Hintcompiler bindet `topdeck_info`
und `search` an `timing: install`; die Zugrestsuche endet dort an einer
privaten Beobachtungsgrenze. Sie behauptet weder einen Treffer noch eine
bekannte Folgeinstallation. Im geöffneten Fenster bewertet
`hand-development/stack-inspection.ts` die sichtbaren Optionen mit der
vorhandenen Handbewertung (`discardKeepScore`) dieses Owners. Gemeinsame
Choice-Helfer liefern dabei nur die zulässigen Optionen. Auswahl und Restreihenfolge
bleiben an Quelle, Choice, aktuelle Action, Optionsmenge und StateVersion
gebunden. Der Engine-Preis je aufgenommener Karte erreicht den positiven
DTO-Leser und wird gegen den Handwert abgewogen. Die gebundene Auswahl trägt
ihre tatsächliche Gesamtausgabe; die aktuelle Zugprojektion und der
Payloadresolver übernehmen sie ohne erneute Auswahl. Native Gegenfälle
prüfen Zahlung und Verzicht trotz ausreichender Credits.
Der [gemeinsame Stack-Sichtungsvertrag](../card-rules/top-stack-inspection.md)
führt Parameter, Engineowner und Darstellung. Native Regressionen prüfen
den gewählten Installationskopf, die Beobachtungsgrenze, Handaufnahme und
Nichttreffer sowie die private Ablage unter dem Stack.

Der gedruckte Creditwortlaut eines einmaligen Events zertifiziert kein
aktuelles Einkommen. Ohne garantierte positive allgemeine Liquiditätsquote
erhält es keinen akuten Economy-Engine-Bedarf aus der Handentwicklung.
Zufällige oder unquotierte Einnahmen verdrängen so keinen belegten Aufbau.
Economy besitzt die Finanzierung gebundener Bedarfe; die reguläre
Handentwicklung darf eine aktuell legale Handkarte mit garantierter positiver
Liquiditätsquote direkt ausspielen. Ein gedruckter Preis allein begründet
keinen speziellen Vorfinanzierungsplan für ein noch unquotiertes Ereignis.
Der native Gegenfall prüft fehlenden aktuellen Bedarf bei vier Credits und
das echte Ausspielen von Score! nach einem tatsächlichen Basiscredit: fünf
Credits vor dem Spiel, neun danach, mit vollständiger Zahlung und Replay.
Er schreibt keine ungeprüfte KI-Vorfinanzierung oder freie zukünftige Action
fest. Match 1364 D10
sichert die Abgrenzung anhand von Playful AI und Livewire’s Contacts ab.

Bei [zustandsabhängigem Einkommen](../card-rules/current-credit-income.md)
verwenden Handentwicklung und Economy den aktuellen garantierten Nettoertrag
der geordneten Engine-Ressourcenquote. Der Hint beschreibt eine dynamische
Funktion, keinen festen Gewinn. Die Finanzierung einer offenen endlichen
Portfolioreserve bleibt bei Economy. `funding-income-alternatives.ts` bindet
deren genau gequoteten aktuellen Einkommenskopf an StateVersion und Creditstand.
Ein gleich teures reines Einkommensereignis mit höchstens gleichem Nettoertrag
erhält eine ausdrückliche Zurückstellung desselben Owners; es darf nicht über
eine zweite akute Handentwicklung höher priorisiert werden. Abweichende Kosten,
zusätzliche Wirkungen und eigenständige Bindungen anderer Fachowner bleiben
erhalten. Ertrag, Bezahlbarkeit und Handpuffer werden nach jeder Aktion frisch
geprüft, auch nach einem vorbereitenden Draw. Die nativen Tests in
`runner/economy/rip-income.native.test.ts` und
`runner/economy/meta-569-reserve-hand-prefix.native.test.ts` sichern
Ertragsvergleich, gleichwertige Alternativen, Revalidierung und Zieh-Vorgänger.

Bezahlte Post-Pass-Counter verwenden die kanonische Mechanikerkennung
`postPassCounterProfile`. Die funktionale Abdeckung lautet
`post_pass_counter_pressure`. `persistentEconomicFunctions` trennt strukturierte
Credit-Ausgaben von echten Erträgen; Kostentext erzeugt keine Wirtschaftsrolle.
Ein unabhängiger tatsächlicher Creditgewinn oder Installationsrabatt bleibt
erhalten. Vollständige Aktivierungsprofile führen Kosten und Wirkungen
zusammen; einzelne passive Hint-Ausschnitte sind kein vollständiger
Fähigkeitenkatalog. Dynamische Erträge bleiben Funktionen ohne behauptete
Sofortbeträge. `strategicSupportPrograms` und
`conditional-strength-support-development.ts` bewerten die Vorbereitung im
bestehenden Development-Owner als begrenzte bedingte Investition. Sie benötigen
eine echte aktuelle Installationsaction, freie MU, Installations- und
Aktivierungsbudget sowie einen aktiven pumpenden Breaker als Verbraucher.
Die Runner-private `runnerPostPassCounterPreparations` bindet Quelle,
Capability, Zustand und bekannte ICE-Ziele. Die Engine setzt deren Counter
über denselben Mutationsowner und leitet die Stärkequote neu ab; die KI
berechnet keine eigene Stärkesenkung. Die Annahme umfasst ausschließlich die
Counterplatzierung auf dem aktuellen bekannten ICE, keine Installation,
spätere Runangebote oder garantierte Brecheinsparung. Der spätere Entscheid
bleibt beim Run-Owner. Native Vorbereitungstests prüfen den gewählten
Development-Kopf und die tatsächliche Installation sowie fehlendes Budget,
fehlenden Verbraucher und ein bereits wirkungsloses Ziel.

Aktuelle reine Ziehaktivierungen mit Aktions-, Credit- und optionalen
Quellenwartungskosten erhalten `runnerActivatedDrawQuote`. Die Engine bezahlt
auf einer isolierten Kopie über `payActivatedCardImplementationCosts` nur den
aktuellen Preis; danach leitet sie Handlimit und zählbare Draw-Fakten neu ab.
Die Quote bindet Action, Capability, Quelle, StateVersion und die Grenze
`after_activation_costs_before_draw`. Künftige Kartenidentitäten und spätere
Dispositionen bleiben eine Informationsgrenze. `boundCurrentStepProjection`
übernimmt vollständige Zahlung und Kapazitätsänderung. Development prüft
freien Handraum nach Zahlung; Defense und Coverage behalten ihre vorhandenen
Ziehzwecke. Cleanup und Zugrestsuche sehen dieselbe verminderte Kapazität.

Die nativen Regressionen in
`tests/maintenance-window/generic-runner-contracts/mailbox.native.test.ts`
belegen für Briefkasten Null 689 den tatsächlich gewählten und ausgeführten
Vierkarten-Kopf, zwei aktive Kopien, die Reduktion von sieben auf sechs
Handplätze, Handüberhang, kurzen Stack und ungültige Bindungen. Der vorhandene
Engine-Kartentest sichert Wiederherstellung und Replay ab.

Wartungspreise und ausschließlich zweckgebundenes Wartungsguthaben sind keine
allgemeinen Einkommens- oder Aktionswirtschaftsprovider. Die persistente
Funktionsbewertung trennt anhand der strukturierten Effekte tatsächliche
Credit-Einkommen, dessen Timing und Installationsrabatte. Eine installierte
Wartungsquelle darf eine anders wirkende Wirtschaftsinstallation nicht als
bereits abgedecktes Duplikat sperren. Die API-gebundenen D118-/D119-Checkpoints
von `match_ecf106d324087122` sichern die wieder zugelassenen Installationen
mit Plan, Step und aktueller LegalAction ab.

Unbegrenztes, bedingungsloses Ein-Klick-Einkommen oberhalb der Basisaktion
wird aus der kanonischen Enginequote als `repeatable_income_engine` bewertet.
Der normale Modus bleibt von einem zusätzlichen verbrauchenden
Überlastungsmodus getrennt. Bereits installiertes gleichwertiges oder besseres
Einkommen erfüllt denselben Bedarf. Eine native Installation darf ihre eigene
bekannte Handkarte als Ziel binden; echte zusätzliche Ziel- oder Choice-Bedarfe
bleiben von der begrenzten Einkommens-Erholungsquote ausgeschlossen.
Verbleibende Klicks und Mindestreserven begrenzen diese Quote weiterhin.
Fehlt die sichere Anlaufliquidität, finanziert der Economy-Child den konkreten
Development-Parent. Zukünftiges Einkommen wird nicht zu aktuell ausgebbaren
Credits. Die API-Checkpoints D47/D50 von `match_8b16da2cabe9c885` prüfen
Installation beziehungsweise gebundene Finanzierung nach einer fachlichen
Neubewertung; ein historisch erhaltener Live-Step ist davon zu unterscheiden.

Die Deckprojektion verlangt vor der Aufnahme als Breaker eine strukturierte
Breakerfunktion oder tatsächliche Breakermerkmale. Reine Schadensprävention
wird nicht durch ein erwähntes Schadenswort zur AP-Coverage.

Normale Wartung kann mehrere Engine-gequotete Zahlungsrouten besitzen.
Die Zahlungsbeträge bleiben durch die Input-DTO-Grenze erhalten und werden
als routenbestimmende Choices an den TurnPlan gebunden. Die Action-Semantik
trennt Gesamtpreis, liquide Credits und gehostete Credits; die vorhandenen
Wartungsfacts verwenden den tatsächlich fälligen liquiden Anteil.
Development und Economy führen je Wartungsziel eine Planinstanz mit der
günstigsten aktuell zulässigen Zahlungsroute. Coverage und Information
vergleichen dieselben aktuellen Preise in ihren bestehenden Routen.
Keine neue Auswahl- oder Reparaturstrategie entsteht daneben. Die Projektion
endet nach der Zahlung an der Enginefortsetzung, sodass geleerte Quellen,
Wartungszustand und mögliche Ziehwahl erst im nächsten Frame weitergeplant
werden. `tests/maintenance-window/for-the-next-breakdown/ai.native.test.ts`
belegt die native gebundene Zahlungsroute mit Selbsttrash und die anschließende
Development-Ziehwahl einschließlich erfolgreicher Engine-Anwendung.

Die Kartenprojektion führt den optionalen Wartungsnachschub mit dem Timing
`after_normal_maintenance` und der Bedingung eines abgeschlossenen normalen
Wartungsvorgangs. Die Metadaten behaupten keinen sofortigen Kartenzuwachs.

Die optionale Ziehwahl nach dem ersten normalen Wartungsabschluss, nach der
ersten eigenen qualifizierten Wiederinstallation sowie nach dem ersten
tatsächlich erlittenen Schaden eines Seitenzuges gehört diesem Owner.
Der Schadensauslöser und seine Quellenbindung bleiben ausschließlich bei der
Engine; der Plan konsumiert das aktuelle Fenster auch während eines Runs oder
im Korpzug. `hand-development/normal-maintenance-draw.ts` übernimmt das
tatsächlich geöffnete Enginefenster mit Quelle, vollständiger Optionsmenge,
Action-ID und StateVersion als aktuelle Development-Route. Es bindet Ziehen
bei positivem Engine-gequotetem Handzuwachs und finanzierbaren sichtbaren
Ziehsteuern; sonst bindet es den ausdrücklichen Verzicht. Diese begrenzte
Policy behauptet weder zukünftige Wartungsanlässe noch unbekannte Ziehkarten.
Der Payloadresolver überträgt ausschließlich die Option des gewählten
Development-Executors. Jede Kopie wird nach vorherigen Ziehunterbrechungen
neu am aktuellen Fenster bewertet. Native Tests belegen beide Entscheidungen,
unveränderte Action-/Choice-/Ownerbindung, tatsächliche Anwendung und Replay.

Der bedingte Nachzug `after_reinstallation` bleibt von sofortigen Ziehquellen
getrennt. `installation-reward-development.ts` bewertet Handzuwachs, sichtbare
Ziehsteuern und Kapazität aus der privaten Enginequote nach vollständigem
Quellenaufbau und qualifizierter Installation. Die bestehende
`installPreparation`-Bindung trägt den finanzierten Empfänger in denselben
Development-Plan; der nächste Frame bindet dessen aktuelle LegalAction.
Ein fehlender Empfänger oder eine unterbrochene/unbekannte Quote begründet
keinen Aufbau. Die konkrete Ziehwahl wird anschließend am aktuellen Fenster
neu entschieden. Herkunft, Erstereignis und Ausführung führt der
[Wiederinstallationsvertrag](../card-rules/runner-installation-rewards.md).

Ein wiederverwendbarer Post-Pass-Derez mit eigener Wartung kann als begrenzte
Vorbereitung zugelassen werden. `post-break-derez-development.ts` verlangt
einen ruhigen Entwicklungshorizont, freie MU und einen vollständig bekannten,
gerezzten ICE-Pfad. Vorhandene aktive Breaker müssen jede Schicht vollständig
brechen können; unbekannte innere Schichten werden nicht ausgelassen.
Aktuelle Installation, vollständiger Break, spätere Aktivierung und
Economy-Mindestreserve müssen zusammen finanziert sein. Die Vorbereitung
kauft eine bedingte Folgeoption; sie erzeugt weder einen Run noch garantierte
gegnerische Rezkosten. Auch der letzte aktuelle Klick darf diese Vorbereitung
bezahlen; der Folge-Run benötigt später neue Engineangebote. Die konservative
Pfadreserve setzt Breakerstärke je ICE zurück und zählt keine endlichen
Ressourcen oder zustandsändernden Breaks mehrfach. Eine so ausdrücklich zugelassene aktuelle
Development-Action wird durch die allgemeinere Handdiagnose `no_current_need`
nicht nachträglich gesperrt. Andere Kosten-, MU- und Reservesperren bleiben
wirksam. Die nativen Narkose-Kontrollen verwenden die normalen 45-Karten-
Testdecks und sichern tatsächliche Auswahl, Engine-Ausführung und Replay ab.

Die normale Wartung derselben überlasteten installierten Derez-Funktion gehört ebenfalls
Development. `post-break-derez-repair-facts.ts` bindet das aktuelle
Engineangebot an Quelle, Version und vollständigen Klick-/Creditpreis;
`post-break-derez-repair.ts` verwendet dieselbe begrenzte Vorbereitung wie die
Installation. Bereits belegte MU und Installationskosten werden dabei nicht
erneut berechnet. Wartung, vollständiger sichtbarer Break, spätere
Aktivierung und Mindestreserve müssen finanziert bleiben. Ohne diesen
Verbraucher, bei einer Wertungsfrist oder zu wenig Geld hält Development die
Aktion ausdrücklich als derzeit nicht produktiv zurück. Sie bleibt damit
zugeordnet, ohne einen Reparaturzwang oder eine allgemeine Ersatzroute zu
erzeugen. Die Projektion endet nach der bezahlten Wartung an der realen
Engine-Fortsetzung. Native Kontrollen auf dem aktuellen Engine-Stand sichern
tatsächliche Wartung, Routing, Zahlungsgrenzen und Replay. Gegenfälle prüfen
Wertungsfrist, zu wenig Geld und fehlenden bekannten Verbraucher. Die
Lebenszyklusprüfung umfasst Installation, Nutzung, Überlastung und deren
normale Wartung. Der technische Engineaktionstyp bleibt `repair_card`.

### Vollständige Quellenkosten und Restpfad nach Post-Pass-Derez

Die fortgesetzte Familie `derez_fully_broken_passed_ice` erkennt beide
CardSpec-Kostenformen: Creditpreis mit Wartungseintritt und endlichen
`trash_source`. Die allgemeine Mechanikerkennung hängt nicht von
Wiederverwendbarkeit oder Reparierbarkeit ab. Nur die normale
Reparaturbewertung verlangt einen wiederherstellbaren Wartungszustand.

`runnerPostPassDerezQuote` bindet das tatsächliche Angebot an Action-ID,
StateVersion, Timing, Quelle, Capability, Run, Fort und ICE-Position. Die
Engine führt die aktuelle Aktion auf einem isolierten Zustand über den
nativen Post-Pass-Resolver aus. Dieser und die bedingte Vorbereitung teilen
`applyContinuingPostPassDerezTransition` samt Zahlungs-, Wartungs-, Derez- und
Leave-Play-Ownern. Danach werden sichtbare Brettfakten vollständig neu
abgeleitet: Rig einschließlich gehosteter Programme, MU, Handkapazität,
Trace-Unterstützung, öffentliche Agenda-Zugriffspreise und sämtliche sichtbaren
ICE-Quotes.
Ein neutraler oder einfacher Effekt auf dem Ziel beweist keine Invarianz
anderer ICE. Insbesondere können deren Stärke und dynamische Subroutinen
von anderen gerezzten ICE oder der Zahl installierter Programme abhängen.
Derezzte Karten behalten die reguläre verdeckte Sicht; die Fortposition
bindet den Vorher-/Nachhervergleich ohne erneute Offenlegung.

Der bestehende Runwindow-Owner bewertet die frisch quotierten Fakten mit
seinem gemeinsamen Restpfad- und Reserveweg. Ausgangskosten werden nicht als
Nachherbeweis wiederverwendet. Er bewahrt Zugriffsziel und Reserve und stellt
bei Selbsttrash zusätzlich die endliche Programminvestition dem nur bedingten
Rez-Druck gegenüber. Null Creditpreis erzwingt keinen Einsatz. Planinstanz,
Step und Route bleiben die alleinige Handlungsautorität; nach der echten
Aktion entstehen die nächsten Angebote regulär neu. Die Zugprojektion trägt
den aktuellen Preis und einen möglichen Verlust passiver Handkapazität.

Development nutzt für Installation und Reparatur denselben Vertrag. Die
aktuelle Vorbereitung wird mit ihren Ausführungsownern bezahlt. Je bekanntem
gerezztem Ziel wird anschließend nur die ausdrücklich angenommene
Brettänderung nach vollständigem Brechen, Quellenzahlung und Derez quotiert.
Es entstehen weder künftige LegalActions noch Run-IDs oder Break-Belege.
Die KI reserviert den vollständigen bekannten Brechpfad bis zum Ziel auf dem
vorbereiteten Brett und den inneren Restpfad mit den neuen Engine-Fakten nach
der Quellenzahlung. Der Horizont bleibt ein bedingter späterer Run; weder
Eintritt noch Korp-Antworten oder erneute Rez-Zahlungen sind garantiert.
Unvollständige Sicht, nicht erfasste Zusatzkosten, Zufall oder offene
Fortsetzungen liefern ausdrücklich unbewiesene Ergebnisse ohne Zahlenersatz.

Native Regressionen decken relative Restpfade, beide Kostenformen,
gehosteten Programmverlust, Parametervarianten, Installation, Nutzung und
Reparatur sowie bezahlbaren Verzicht über den zuständigen Plan ab. Replay,
StateHash und private Angebots-/DTO-Grenzen werden dabei mitgeprüft.

### Weitere gebundene Development-Fortsetzungen

Nach einem vollständigen Ziehvorgang bewertet Development eine optionale
Handinstallation aus den aktuellen privaten Engineangeboten neu. Die
vorher unbekannten Ziehkarten begründen keine vorweg gebundenen Ziele.
Installationsfit und die bestehende MU-Opferbewertung wählen die konkrete
Route oder einen ausdrücklichen Verzicht. Der Payloadresolver liest nur die
aktuelle Plan-/Optionsbindung; MU-Folgefenster behalten deren Executor und
Opferbindung. Regel und Nachweise stehen bei
[Ziehen und freiwilliger Handinstallation](../card-rules/draw-optional-grip-install.md).

Beim [Installationsangebot für einen Suchtreffer](../card-rules/search-found-grip-install.md)
prüft Development auch den Aufschubgrund der Handbewertung. Verletzt der
Kauf die Creditreserve, bleibt die gefundene Karte auf der Hand. Dasselbe
Aufschubkriterium gilt für Reservehandel. Die einmalige Auswahl nach einem
Ziehvorgang bewertet Development weiterhin anhand des Installationsfits
und der verfügbaren MU.

Programmaustausch durch Modulwechsel oder Kestrel M-2 behält die normale
Zuständigkeit des installierten Programms: Eine aktuelle Breaker-Antwort wird
als exakt gequotete Installation im Coverage-Plan geführt, während Quelle und
Handprogramm verschieden bleiben. Die installierte Hardware bleibt im Rig;
nur bei einem Event projiziert der Step zusätzlich dessen Handabgang.
Development bewertet andere aktuelle Austauschzwecke ohne zweite Auswahl für
einen bereits gebundenen Coverage-Auftrag. Der aktuelle Step bildet die
jeweiligen Handabgänge und die Rücknahme ab; Runpläne planen anschließend
vom realen Enginezustand. Grenzen und normale Fortsetzungen stehen bei
[Modulwechsel](../card-rules/module-swap.md).

Die aktuelle normale Reparatur eines installierten Handlimit-Providers bleibt
bei Development. Ein privater Engine-Nachweis bindet Quelle, Aktion, Version,
volle Zahlung und die tatsächlich reparierte Handgrenze. Bestehender
Handüberhang begründet den Schutz der dadurch erhaltenen Karten; ohne diesen
aktuellen Bedarf erhält Reparatur einen negativen P6-Wert. Die Reparatur ist
keine Einkommensquelle und behauptet keinen späteren Runertrag. Details und
Grenzen stehen bei [Wechselschacht](../card-rules/hot-plug-bay.md).

Die Programm-Austauschbewertung erkennt neben einer identischen Kopie einen
bekannten gewöhnlichen Breaker als Ersatz seiner vollständigen bisherigen
Abdeckung. Dafür müssen beide strukturierten Deckfähigkeiten hoch belastbar
sein, sämtliche Breakerrollen erhalten bleiben und neue Einschränkungen oder
zusätzliche Nebenwirkungen fehlen. Zusätzliche kanonische Fähigkeiten sind
kein gleichwertiger Ersatz. Der gesamte Verlust gehosteter Programme wird
weiterhin einzeln geprüft. Diese Feststellung erzeugt keinen Installationszweck:
Kosten, Nutzen und die konkrete Parent-/Step-/Routenbindung bleiben beim
Coverage-Owner.

Bei einer exakt nachgerechneten Vorbereitung im selben Zug darf dieser Owner
einen ausschließlich optionalen Stealth-Verlust ohne vorhandene Stealth-Credits
als aktuell folgenlos behandeln. Vorhandene Stealth-Credits, andere Risiken,
fehlende Abdeckung, MU-, Handpuffer- und Finanzierungsprobleme behalten ihre
Sperren. Der native Zustand 586/R3/G30/D339 belegt die gebundene Installation
unter dem terminalen Remote-Parent; die Engine prüft Austausch, Run und Steal.

Ein kanonisch reines Programminstall-Aktionsbundle ohne aktuell angebotenen
Engine-Spielkopf erzeugt keinen akuten allgemeinen Geldbedarf. Sein nur während
der Installationsfolge nutzbarer, danach verfallender Credit ist keine liquide
Economy. Die bestehende Bewertung produktiver legaler Installfolgen bleibt
beim Development-Owner. Paarung 581/R4/G24/D65 belegt die Wirkung auf den
Bank-Consumer: Weiterladen erreicht denselben wichtigen Remote-Steal rechtzeitig
mit drei Restaktionen und insgesamt drei zusätzlichen Credits. Die Korrektur
entsteht beim falschen Handbedarfsproduzenten, nicht durch Abschwächen der
Bank-Schutzbedingungen (SP-730; Bezüge zu SP-266 und SP-681).

Kartenname und Definition-ID dienen der Identität und Bindung, nicht als
Funktionswörter für die Handentwicklung. Der Funktionstext konsumiert
Regeltext, Kartentyp/Subtypen und die erzeugten semantischen Signale. So wird
eine Expose-Karte mit „Search“ im Namen nicht zur Suchmaschine und eine
einmalige Zahlungsquelle mit „Bank“ im Namen nicht zur manuellen Sparbank.

Eine zugriffsgetriggerte globale Expose-Quelle erhält ihren aktuellen
Informationsbedarf aus tatsächlich unbekannten installierten Corp-Karten,
einschließlich Root-Karten. Sind alle relevanten Ziele bekannt, darf ein
positiver Installationsfit diesen fehlenden Bedarf nicht wieder erzeugen.
Die Investition garantiert keinen späteren HQ-Erfolg. Andere
Informationsfähigkeiten behalten ihre eigenen Ziel- und Consumerverträge.

Bei Hardware mit Speicherbonus und einer zusätzlichen wiederholbaren Engine
begrenzt fehlender MU-Bedarf nur den Speicherzweck. Eine eigenständig als
`ready_now` bewertete Engine mit positivem Installationsfit behält ihren
Entwicklungsbedarf im bestehenden Owner. Reine Speicherhardware ohne gebundenen
MU-Bedarf bleibt zurückgestellt; Liquiditätsreserve, konkrete Zugriffe und
unmittelbare Punkte-Konversionen werden weiterhin separat geprüft.

Derez während der Encounter-Auflösung ist bekannte Zugriff-Unterstützung,
kein `unknown` und kein Einkommen. Die Rollen- und persistente
Funktionsprojektion erhalten diesen Fakt. Eine ungebundene generische
Installation entsteht daraus nicht: Der ganze Break-/Derez-/gegnerische
Re-Rez-/Folgerun-Investitionsconsumer aus SP-307 bleibt eine gesonderte offene
Frage. Ein Run-Ereignis mit optionalem späterem Derez bleibt ein Run-Ereignis.

Rollen und persistente Funktionsprofile verwenden dieselben typisierten
Ausgabefakten. Reine Schadens- oder Tag-Abwehr wird durch genannte Creditkosten
nicht zu einem Einkommensmotor. Eine Belohnung innerhalb eines Abwehrfensters
ist kein frei nutzbarer Zieh- oder Suchmotor. Tatsächlich unabhängiges Einkommen,
Ziehen, Suchen oder zusätzliche Aktionen bleiben als eigene Funktionen erhalten;
der aktuelle Bedarf und die finanzierte Installation gehören weiter dem
bestehenden Handentwicklungs- beziehungsweise Defense-Owner.

Zielpräferenzen und Vermeidungshinweise eines Hint-Targetprofils ordnen
Kandidaten innerhalb einer gebundenen Fähigkeit. Sie erzeugen keine
Kartenrolle oder funktionale Coverage: Eine Präferenz für das Entfernen
gegnerischer Wirtschaft ist insbesondere kein eigenes Einkommen. Die
Handentwicklung projiziert diese Beschreibungen deshalb nicht in ihren
Funktionstext. Die ausdrücklich erzeugte Planrolle
`protect_virus_counters` liefert weiterhin Virus-Unterstützung für
Zugriffspläne; sie wird nicht aus einer Zielpräferenz abgeleitet. Der native
531/R1/G5/D27-Checkpoint und reale Einkommens-, Informations- und
Virus-Schutzkarten sichern diese Grenze samt fehlender Installationsbank ab.

Die Suchkadenz verwendet ausschließlich ein tatsächlich abgeschlossenes
`resolve_choice`-Ereignis des aktuellen Runner-Zuges. Die Aktivierung eines
Suchwerkzeugs mit noch offener Choice ist kein Suchabschluss; frühere Züge
sperren keine neue strategisch gebundene Suche. Eine noch bekannte Programmkarte
in der Hand begrenzt weitere allgemeine Suchen desselben Zuges, beweist aber
keine konkrete Coverage-Antwort. Diese Kadenz und `answerInHand` behalten
getrennte Diagnosegründe; konkrete Coverage-Bedarfe und die exakte Quellen-/
Ziel-/Optionsbindung bleiben bei ihren bisherigen Ownern.

Die strategische Programmsuche zählt bekannte eigene Instanzen in Grip, Rig,
Heap, Score Area, Set-aside und Removed genau einmal. Set-aside ist kein
verfügbarer Stackbestand. Ein fehlendes Ziel eröffnet keinen Suchplan.
Eine vorgebundene Stack-Suche bewahrt Quelle, Ziel und Executor durch die
separate Quellwahl, eventuelle Zahlung und anschließende Kartenwahl. Die
Quellwahl setzt die Continuation-StateVersion fort; der Payloadresolver darf
kein anderes Ziel erfinden (SP-504/SP-505).

Eine vorgeschaltete Bankzahlung bewahrt die bereits ausgewählte Development-
Programmsuche oder Heap-Suche mitsamt Quelle, Ziel, Originalaction und
Auswahlversion. Die Neuentdeckung während der Zahlung darf diese Bindung nicht
überschreiben. Nach dem exakten Engine-Zahlungsfenster wird derselbe residente
Executor unter seinem ursprünglichen Root reaktiviert. Widersprüchliche oder
fehlende Suchbindungen werden sichtbar abgewiesen; die Fortsetzung wählt kein
neues Suchziel (SP-656, Paarung 555/R5/G11/D155–157).
Die Engine kann die zahlbare Fortsetzung neben weiterhin legalem optionalem
Bank-Support anbieten. Wählt der Planscheduler diesen Fortsetzungskopf, bleibt
er dieselbe ursprüngliche Auswahl. Er durchläuft dieselben Quellen-, Ziel-,
Root- und Versionsprüfungen wie die Engine-Fensterauflösung; eine neue
Auswahlversion darf die alte Bindung nicht ersetzen. Eine freiwillige weitere
Bankzahlung ist kein notwendiger Zwischenschritt, wenn die aktuelle
Engine-Fortsetzung bereits zahlbar ist.
Die abgearbeitete Zahlungs-Origin endet bei dieser Übergabe. Der offene Bedarf
und das ursprüngliche Suchziel bleiben im zuständigen Executor gespeichert.
Coverage bindet `selectedSearchStateVersion` über seinen bestehenden Binder
an die tatsächlich ausgeführte Quellenaction: Die nächste native Choice muss
unmittelbar auf diese Version folgen. Bei Development bleiben die ursprüngliche
Auswahlversion und die separate Engine-Continuation-Bindung erhalten. Ein
Versionsfeld darf nicht ohne seinen jeweiligen Consumer als unveränderlicher
Auswahlzeitpunkt behandelt werden. Regressionen prüfen beide Schedulerpfade
und die vollständige native Folge aus Zahlung, Quellenwahl und Programmwahl;
ein korrekter aktueller Ausführungskopf allein belegt diese Übergabe nicht.

Vor der Quellenaction prüft derselbe Development-Owner jedes strategische
Programmziel gegen genau diese aktuelle LegalAction. Bei direkter Installation
reserviert er Quellenkosten und den kanonischen Zielpreis gemeinsam; kostenlose
Installation bleibt kostenlos. Aktuell bekannte MU müssen das Ziel aufnehmen
können. Development besitzt dafür keine Programmopfer-Continuation und darf
deshalb bei fehlendem MU keinen Opferplan voraussetzen. Eine Suche in die Grip
hat dagegen keinen unmittelbaren Installationspreis oder MU-Verbrauch. Jede
Quelle bindet ihr eigenes ausführbares Ziel; reguläre Installation einer
Suchressource ist noch keine ausgeführte Suche. Fehlende oder widersprüchliche
Kosten-/MU-Fakten scheitern sichtbar, statt nach der Quellenzahlung ein anderes
Ziel zu wählen. Eine aktuell legale Installation einer Suchquelle darf der
Development-Owner für einen konkreten späteren Suchzweck vorbereiten. Dieser
Installationsstep bindet ausschließlich seine aktuellen Installationsactions
und erzeugt noch kein `programSearchCommitment` für ein ungeöffnetes Suchfenster.
Die nativen Producerzustände 506/G2/D63, G9/D153 und G35/D132
belegen die Quellen-, Kosten- und Speichergrenzen; echte Enginekontrollen
erhalten vollständig bezahlte, kostenlose und gestufte Suchpfade.

Eine Zahlung für das Trash einer vollständig gebrochenen, gerade passierten
ICE ist kein Einkommen. Die typisierte `ice_trash`-Wirkung mit Ziel
`trash_fully_broken_passed_ice` und Timing `encounter_resolution` erhält die
Rolle `access_payoff` und persistente `access_support`-Coverage. Sie begründet
keinen allgemeinen Economy- oder Setup-Bedarf, auch nicht bei hohen Credits
oder strategischem Installationsfit. Die produktive Vorbereitung bleibt beim
vorhandenen, exakt gebundenen Zentraldruck-Parent mit finanzierter aktueller
Run-/Break-/Trash-Folge. Paarung 475/R13/G1/D47 belegt den früheren falschen
Economy-Zweck; native Eingabe, generierter Hint und echte Engine-Folge sichern
die Korrektur und ihre Zulassungsgrenzen.

Eine ausschließlich gegnerische permanente ICE-Installationssteuer ist
Zugriffs-/Denial-Unterstützung, kein eigenes Einkommen. Der Handentwicklungs-
Owner konsumiert dafür den strukturierten Corp-Scope und den positiven
Installationskostenaufschlag. Das persistente Funktionsprofil erhält die
eigene Abdeckung `corp_ice_install_tax`; allgemeine Creditwörter erzeugen
keine `economy_engine` und niedrige eigene Credits keinen akuten Geldbedarf.
Gemischte Wirkungen mit eigenem Einkommen fallen nicht unter diesen engen
Nachweis. Bei servergebundener Installation bindet Development eine aktuelle
LegalAction für einen Server mit sichtbarem Verteidigungsanreiz. Sichtbare
Agenda-Payoffs bleiben Ziele des Run-Plans. Die Installationssteuer
unterstützt das aktuelle strategische Ziel auf HQ oder R&D. Öffentliche Runs
über mehrere Runnerzüge können ebenfalls anhaltenden Druck auf einen dieser
Server belegen. Ein Remote braucht eine konkrete strategische Bindung,
vorhandenes ICE und wiederholten Druck, weil die Korp ihren Score-Server
wechseln kann. Archives ist für diesen Entwicklungsplan ausgeschlossen.
Fehlt ein solches Ziel, bleibt die Karte auf der Hand. In Match 32b2 D45
bindet die KI HQ. Paarung 625/D19 prüft die Abgrenzung zu eigenem Einkommen.

Ein ausschließlich für Tagentfernung bestimmter Creditpool ist Defense-Support,
keine allgemeine Sparbank oder liquide Economy. Der Handentwicklungs-Owner
konsumiert die erzeugte `restricted_credit`-Wirkung mit Ziel `tag_clear` zusammen
mit der initialen Befüllung desselben gehosteten Pools. Rollen- und persistente
Funktionsbewertung erhalten `tag_clear_credit_support`; allgemeine Creditwörter
erzeugen dafür keinen Bankzweck. Unabhängige echte Auszahlungseffekte gemischter
Karten bleiben ausgenommen. Die native Eingabe 661/D62 und beide kanonischen
Tag-Clear-Poolkarten sichern diese Grenze. Der aktuelle Defense-Bedarf und ein
etwaiger Nutzen der zusätzlichen Schadensprävention bleiben getrennte Fragen;
die Rollenreparatur belegt keinen besseren Gesamtsieger.

Einmalige Suchereignisse werden auch anhand ihres aktuellen kanonischen
`effectKind` für Stack- oder Heap-Suche erkannt. Ohne exakt gebundenen
Zielplan erhält die Aktion die bestehende ausdrückliche Zurückstellung;
produktive Coverage- und Entwicklungs-Recovery behalten ihre Zielbindung.
Zusätzliche Kartenhinweise sind für diese bereits bekannte Aktionssemantik
keine Voraussetzung.

Der Owner ist unter `packages/ai/src/runner/hand-development/` gebündelt:
`hand-development-evaluation.ts` und die persistente Installationsbewertung
liefern den Kartenwert; `development-discovery.ts` erzeugt zugelassene
Kartenpläne und ihre Funding-Needs aus typisierten aktuellen Fakten der
anderen Owner. `development-signals.ts` liefert Draw-, Such- und
Entwicklungssignale. `development-plan-module.ts` besitzt Discovery,
Assessment und Materialisierung der registrierten Planinstanzen.

`development-search-targets.ts`, `development-restricted-sequence.ts` und
`development-choice-bindings.ts` bündeln Zielwahl, begrenzte Installfolgen und
die unveränderte Bindung durch Engine-Zahlungs-/Choice-Fenster. Zwei explizite
Installations-Prüfdienste und der gemeinsame Keep-Scorer liefern Bewertungen;
sie wählen keine neue Action. `development-funding.ts` benutzt die geteilten
exakten Funding-Routen in `runtime/runner-exact-funding-routes.ts`. Die
Runtime komponiert die Owner-Fakten und führt weiterhin die gemeinsame
Zugplanung aus; sie enthält keine zweite Handentwicklungs-Discovery.

Der Entwicklungsowner liefert die Disposition für eingeschränkte
Aktionskapazität ohne produktive Folgeaktion. Für Programminstallationsfolgen
bindet er die temporären Credits an die aktuelle LegalAction und deren
Semantikprojektion. Die Zahl der noch verfügbaren Aktionen und der
Handpuffer begrenzen die betrachteten Zielkombinationen. Gleiche
Bewertungen behalten die deterministische Zielreihenfolge. Die Runtime
verwendet das aktuelle Fortschrittssignal in allen Projektionen desselben
Entscheidungsframes.

Vor dem Ausspielen von Valu-Pak prüft die Handentwicklung die möglichen
Kombinationen. Sie plant pro Kartendefinition höchstens ein Exemplar
ein. Die Einzelbewertungen aller Kopien beruhen auf demselben Rig
und belegen keinen zusätzlichen Nutzen nach dem ersten Einbau.
Die Suche vergleicht weiter Kombinationen mit anderen Programmen.
Nach der Folge kann die KI weitere Kopien am dann sichtbaren Rig neu
bewerten. Eine einzelne dringende Installation bleibt zulässig, wenn
sie die temporären Credits tatsächlich braucht.

Während einer geöffneten Folge gehören die aktuelle Programminstallation,
ihre Geschwistervarianten und der Abschluss zu
`runner.develop_board_and_hand`. Die Fortsetzung der Folge, die Einstufung
ihrer Alternativen und die Verteidigung erkennen die gebundenen Angebote
über `isCurrentProgramInstallGrantAction`. Die Prüfung bindet Seite,
Zustandsversion, Zeitpunkt, Installationsart, das Kostenprofil für
temporäre Credits und die positive Restkapazität. Die Verteidigung
nimmt diese Angebote weder als eigene Installation noch als abgelehnte
Alternative auf. Besteht das gesamte Aktionsfenster aus solchen Angeboten,
eröffnet die Rig-Planung keine eigene Vorbereitung für einen Breaker aus
der Folge. Im normalen Aktionsfenster bewerten beide Module ihre
Installationen wieder selbst. Ein fehlender Plan für eine geöffnete
Folge bleibt ein Fehler.

`runner-program-bundle.native.test.ts` prüft die freie Entscheidung
mit zwei gleichen Programmen sowie die Ausführung mit zwei verschiedenen
Programmen und einer weiteren Kopie. Eine kontrollierte Handvariante
prüft zusätzlich die Zuständigkeit für eine legal installierbare
Schutzkarte vor und während der Folge. Eine zweite Stellung prüft
den Wechsel der Zuständigkeit für Wizard’s Book von der Rig-Planung zur
Handentwicklung beim Öffnen von Valu-Pak.

Das persistente Funktionsprofil übernimmt Tag-Prävention aus den kanonischen
strukturierten Hints als eigene funktionale Abdeckung. Dadurch verliert eine
finanzierte Schutzinstallation ihren bereits belegten Defense-Bedarf nicht
beim Vergleich mit dem bestehenden Rig. Vorhandener gleichartiger Schutz,
Kosten und aktuelle Bedarfsgrenzen bleiben Teil derselben Bewertung. Paarung
559 G38 D224 prüft Nasuko Cycle am realen Consumer, die unveränderte
Defense-Ownership und die tatsächliche Engine-Installation.

Die persistente Installationsbewertung darf eine vorübergehend unterschrittene
Creditreserve durch noch im selben Zug verfügbare reine Einkommensaktionen
bewerten. Dafür sind eine aktuelle gewöhnliche LegalAction ohne Opfer-,
Host- oder Choicebedarf, ausreichender bekannter MU, bessere unbedingte
wiederholbare Liquidität laut kanonischem Engine-Fakt und genügend restliche
Aktionen bis zur vollständigen Wunschreserve erforderlich. Tags, akute
Schadens-/Deliverygefahr, verlorener Handpuffer, sichtbare Scorebedrohung und
Matchpointnähe erlauben diese Freigabe nicht. Endliche Pools, Draw-Mischungen
und bedingte Erträge begründen sie nicht. Der gequotete spätere Ertrag wird
niemals dem aktuellen Geldbestand zugeschlagen; jede Folgeaction wird erneut
bewertet. Bestehende Bank- und Entwicklungspläne konkurrieren weiter regulär.
Paarung557/R1/G13/D105 belegt für vier echte Engineaktionen denselben gesamten
Endzustand mit einer zusätzlichen Credit sowohl bei Newsgroup- als auch bei
Short-Term-Contract-Installation zuerst. G23/D25 ergänzt die knappe Bank;
Gegenmodelle sichern Klick-, MU-, Quellen-, Schadens- und Zeitschranken.

Die Admission in `development-discovery.ts` schützt die vorhandene
Mindesthandreserve auch vor einer optionalen Installation, deren echte
LegalAction-Kosten die restlichen Aktionen verbrauchen. Maßgeblich ist das
projizierte `netHandDelta` einschließlich unmittelbar gebundener Draw-Effekte.
Der geschützte Bestand ist höchstens die aktuell vorhandene Hand; eine
bereits zu kleine Hand wird nicht als ausreichende Reserve ausgegeben.
Installationen mit erhaltener Reserve oder verbleibender Folgeaktion behalten
ihre bisherige Prüfung. Spezial-Owner und der gemeinsame Scheduler bleiben
für ihre eigenen Routen verantwortlich.

**Klasse:** `bounded_sequence` oder `development_project`
**Rolle:** Vordergrund/Support
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.
Ein pauschaler `play_best_hand_card`-Owner existiert nicht.

Der Deckpaar-Beleg für eine wirtschaftlich bessere Breaker-Variante stammt
aus `ownDeckSnapshot.cards`. `quantityKnownInDeck` beschreibt dagegen den
verbleibenden Stackbestand und dient der aktuellen Verfügbarkeit. Beide
Kopien in der Hand oder eine letzte installierte Kopie löschen deshalb keine
ursprüngliche Deckpaarung. Ohne eigenen Runner-Snapshot bleibt die Paarung
mit `own_deck_snapshot_unavailable` ausdrücklich unbelegt; Vorteile,
Strategieausrichtung, primäre Coverage, MU und Reserve bleiben eigenständige
Zulassungsbedingungen im bestehenden Entwicklungs-Owner.

Erfolgsrun-Counter mit Stärkesenkung auf vollständig gebrochener ICE werden
mechanisch als Rig-Unterstützung klassifiziert. Ihre Installation erhält über
`conditional-strength-support-development.ts` den konkreten Zweck
`prepare_successful_run_strength_counters`; ein bloßes `unknown:setup` ist
kein Ersatz. Die vorbereitete erste Kopie darf auch am letzten Klick einen
P5-Aufbauplan erhalten. Ihr begrenzter Optionswert setzt einen installierten
pumpfähigen Verbraucher und bekannte positive oder noch unbekannte ICE
voraus. Er ist keine sofortige Runverbilligung und garantiert weder
Erfolgsrun, vollständigen Break, Countererhalt noch einen gegnerischen Purge.
Vollständig bekannte Nullstärke, Tags, Matchpoint, kurze Deckreste und
sichtbare Remote-Fristen schließen diesen Vorratszweck aus. Direkte
Installationslegalität, MU und tatsächliche Kosten bleiben verbindlich.

Eine vorhandene `rig_first`- oder `economy_setup_before_pressure`-Ausrichtung
liefert bis zu 15 zusätzliche Optionspunkte innerhalb dieses Aufbauzwecks.
Sie erzeugt weder Legalität noch Consumer oder Bedarf. Zusätzliche Kopien und
Installkosten mindern den Optionswert. Die bestehende Zugplanung entscheidet
weiterhin zwischen diesem Aufbau und dringenderen Spielzügen. Regressionen
beginnen mit der echten Karte in der Hand, prüfen produktive Auswahl,
Plan/Route/Executor und die aufeinanderfolgende Speicher-/Virusinstallation
ohne Runtime-Reset.

Verantwortung:

- eine strategisch nützliche Karte spielbar machen;
- ein Deck- oder Board-Engine-Stück entwickeln;
- sinnvollen Draw, Search, Install oder Eventeinsatz koordinieren;
- generische Karten ohne eigenen Spezialplan verwertbar machen.

Ein Host mit erneuerbaren, nur für seinen gehosteten Breaker verwendbaren
Credits erhält seinen Entwicklungszweck aus
`hand-development/hosted-breaker-development.ts`. Der Vergleich bindet eine
konkrete kompatible Handkarte und die aktuelle legale Installationsaktion.
Ein zweiter Breaker derselben Definition ist bei positivem Zusatznutzen
zulässig; bloße Bezahlbarkeit oder eine Deckkopie genügt weiterhin nicht.
Die gespeicherten D54/D120-Zustände aus `match_26a1db342966ffbe` bleiben
negative Kontrollen für einen nicht rentablen Hostaufbau.

Die Bewertung vergleicht die liquiden Kosten vollständig bekannter zentraler
ICE-Pfade mit und ohne Hosting. Beide Pfadquoten verwenden das Trace-Profil der
aktuellen Runner-Sicht. Vorhandene erneuerbare Pools werden in beiden
Alternativen aufgefüllt; nur die zusätzliche Ersparnis zählt. Der bedingte
Horizont beträgt höchstens fünf Runnerzüge, begrenzt durch beide Deckreste.
Installcredits und zusätzliche Installklicks werden abgezogen. Ein beim ersten
Breaker tatsächlich vermiedener MU erhält 0,5 Creditäquivalente Optionswert,
bei konkretem zusätzlichem Handprogramm und Speicherengpass 1,5. Das ist eine
begrenzte Policy, keine garantierte Runfolge oder heutiges Guthaben.
Positive Investitionen beanspruchen P4 mit höchstens 300 Punkten; Tags,
sichtbare Agenda-/Advancementfristen, Matchpoint, fehlende Folgeklicks und
ungenügende Runreserve schließen sie aus. Fehlende bekannte Pfade oder
Nullersparnis werden nicht durch einen allgemeinen Kartenbonus ersetzt.

Bei schon installiertem Breaker bleibt die alte Kopie zunächst erhalten.
Ihre spätere Entfernung wird weder vorausgesetzt noch als bereits freie MU
verbucht. Die aktuelle Folgeinstallation bindet ausschließlich die von der
Engine angebotene Hostroute. Ein bereits produktiver gleichartiger Host oder
ein verfügbarer leerer kompatibler Host verhindert weitere redundante
Hostkäufe. Coverage berücksichtigt bei der planinternen Wahl einer vorhandenen
Hostroute den gebundenen Kreditvorrat; dringende Coverage bleibt höher
priorisiert als der Hardwareaufbau.

Die öffentliche `hostOnCardId` bleibt in der positiven AI-DTO-Allowlist erhalten.
Die Regression prüft die wiederholte DTO-Projektion sowie frühe und spätere
Installationsfolgen mit echten Engine-Aktionen, einschließlich vollständig
belegter normaler MU. Die bekannte Pfadbewertung berücksichtigt bei gleichen
mechanischen Breakkosten die für die konkrete Breakerinstanz verfügbaren
Credits vor dem stabilen Instanz-ID-Tiebreak. Budgetfreie Kostenanfragen
vergleichen weiterhin ausschließlich mechanische Kosten.

Auch die negative Ersatzbewertung eines exklusiven Decks ist verbindlich:
`already_satisfied` verwirft die Installation als Duplikat, selbst wenn ein
allgemeines Teilprofil vermeintlich zusätzliche Speicher- oder Kreditkapazität
meldet. Eine identische Neuinstallation ersetzt diese Kapazität; sie addiert sie
nicht. Die realen G1D123/G4D230-Zustände der Paarung 456 sichern die Ablehnung
beim Entwicklungsowner. Ein durch dieselbe Ersatzbewertung bestätigtes
`positive_upgrade` bleibt zugelassen.

Die allgemeine Handentwicklung und konkrete Supportpläne verwenden dieselbe
side-sichere Handrotationsbewertung. Ein generischer Draw bei voller Hand setzt
eine bekannte Karte mit niedrigem aktuellen Haltewert voraus, etwa eine als
redundant, derzeit unnötig oder schwach und auf absehbare Zeit unbezahlbar
klassifizierte Karte. Strategisch starke oder akut benötigte Karten werden
nicht allein wegen ihrer Kosten zu Rotationszielen. Ein konkreter
Coverage-Kindplan kann unabhängig davon einen bewusst bewerteten
Cleanup-Tausch eingehen; Owner, Parent-Need und Draw-Action bleiben dabei exakt
gebunden. Der tatsächliche Draw ist eine private Beobachtungsgrenze und führt
danach zur Neuplanung statt zu einer vorweggenommenen Folgekarte.

Eine garantierte aktivierte Ein-Karten-Drawquelle ohne eigenen Kartenverbrauch
darf dieselbe bekannte Vollhandrotation ausführen. Ihre zusätzliche aktuelle
Wirkung, etwa Einkommen, bleibt in der gemeinsamen Aktionsprojektion erhalten.
Die Zulassung erfordert weiterhin das bekannte Rotationsziel; größere Draws
und handkartenverbrauchende Ereignisse erhalten daraus keine allgemeine
Überlaufzulassung.

Eine aktuelle kanonisch gebundene Runner-Main-Aktivierung mit ausschließlich
eigenen Draw-Effekten wird im gemeinsamen Aktionssemantik-Producer als
`draw.card` projiziert. Grundlage sind die vollständigen Effekte genau dieser
Fähigkeit aus der `PlanningCardView` und die gültige aktuelle Engine-Drawquote;
ein Draw-Hint auf Kartenebene genügt nicht. Kosten, tatsächlicher Netto-Handgewinn,
Draw-Steuern und Choices bleiben unverändert in ihren bisherigen Projektionen.
Die vorhandene `payload.cardId` muss dieselbe Instanz wie `action.source`,
`AbilityRef` und die kanonisch gebundene Aktionsquelle bezeichnen.
Gemischte Fähigkeiten erhalten dadurch keine reine Draw-Semantik. Besteht kein
aktueller Recovery-, Coverage-, Entwicklungs- oder sonstiger exakt gebundener
Draw-Zweck, lehnt der vorhandene Development-Owner diese optionale Aktivierung
wie einen gewöhnlichen Draw ausdrücklich ab. Das erweitert weder den
Handpuffer noch die allgemeine Überlaufzulassung; nach dem privaten Draw wird
der Bedarf am neuen Zustand erneut geprüft.

Besteht die volle Hand vollständig aus solchen bekannten Rotationszielen und
enthält keine geschützte Karte, darf die Handentwicklung vor einer optionalen
Economy-Reserve auf P5 wechseln. Voraussetzung sind bereits gedeckter
Mindestkreditboden, Entwicklungsreserve und Notfallreserve. Eine gemischte
oder strategisch brauchbare Hand und eine offene dieser Finanzierungsgrenzen
behalten die bisherige Priorität; ein leerer Stack erzeugt keinen Draw.
Dieser Nachweis erhöht ausschließlich die Priorität der gebundenen
Handrotation und gibt keinen allgemeinen Draw-Bonus.

Ein sofortiges Draw-Ereignis erhält keinen zusätzlichen allgemeinen
Kartenentwicklungsplan allein aufgrund seiner Draw-/Search-Rolle, wenn sein
gequoteter Netto-Handzuwachs die freie Handkapazität übersteigt. Die gemeinsame
Action-Economy-Projektion berücksichtigt dabei bereits den Verbrauch der
Ereigniskarte und die tatsächlichen Kosten. Ein abstraktes Setup-Ziel belegt
keinen Nutzen erzwungener Abwürfe. Konkrete Antwortsuche und Handrettung bleiben
bei ihren gebundenen Coverage-/Defense-Ownern zulässig; deren Actions werden
durch eine generische `no_current_need`-Bewertung nicht ausgeschlossen.
Die gespeicherten D26/D29-Zustände aus `match_cd4828fc5a7c0c7f` sichern diese
Trennung: begründeter erster Sentry-Draw mit Cleanup-Trade-off gegenüber einem
ungebundenen zweiten Fünferdraw bei acht Handkarten und einem Restklick.

Zusätzliche Kartensichtung durch die Engine-Draw-Projektion ist kein weiterer
Handzuwachs. `projectedGrossDrawCount`,
`projectedPostDrawDispositionCount` und `projectedNetHandDelta` bleiben getrennt:
Draw Taxes verwenden den Bruttowert, Handkapazität den Nettowert. Die konkrete
private Auswahl bleibt unter dem ursprünglichen Executor und dessen gebundener
`trash_lowest_visible_drawn_card`-Policy. Sie bewertet erst die tatsächlich
aufgedeckten eigenen Optionen; eine unbekannte Stack-Reihenfolge wird nicht
vorweggenommen.

Auch eine bestätigte `RunnerRecycleDrawProjection` mit positivem Bruttozug
bindet die Auswahl vor dem Mischen an die gewählte Ereignisaktion und ihren
ausführenden Plan. Die installierte Filterkarte ist die Quelle der späteren
Auswahl. Die Engine liefert dafür die ursprüngliche Aktions-ID und die jetzt
sichtbaren gezogenen Karten. Eine fehlende oder abweichende Bindung führt
weiterhin zu `window_origin_missing`.

Der Review zum zusätzlichen Filterwert (2026-09-13) führt bewusst keinen
allgemeinen Draw-Bonus ein. Owner für allgemeine Rotation ist die
Handentwicklung; eine konkrete Breaker-Suche bleibt beim Coverage-Parent.
Die Zahl zusätzlich gesichteter Karten allein quantifiziert weder die
Verbesserung der Handqualität noch den Trefferwert eines konkreten Bedarfs.
Generische Heap-Rückholung bei überfüllter Hand prüft außerdem die
schrittweise Cleanup-Auswahl desselben Retention-Dienstes. Nach jedem
projizierten Abwurf werden Duplikate und Kartenwerte neu bewertet;
Main-Action-Ausführungsboni gelten dabei nicht. Eine anschließend wieder
abgeworfene Zielkarte rechtfertigt keine generische Recovery. Die Projektion
erzeugt keine zukünftige LegalAction oder Choice-Bindung.

Auch eine aktivierte kanonische Heap-Suche bleibt beim Development-Owner,
wenn ihre exakte Engine-Zielliste keine sinnvoll behaltene Rückholung ergibt.
`development-recovery-dispositions.ts` klassifiziert diese aktuelle Action
mit `runner_heap_recovery_has_no_retained_hand_value`. Gebundene
Development-, Coverage-, Handpuffer- und Funding-Routen sowie vorhandene
Dispositionen behalten ihre Zuständigkeit. Unaufgelöste Fähigkeitsprojektionen
bleiben fail-closed. Der API-Checkpoint aus Match
`match_24f44370ddbd6a2a`, D40, prüft dies mit einer redundanten Breakerkopie
bei voller Hand und erhält die legale Informationsroute samt Step und Executor.

Ein späterer Filterwert benötigt daher einen belegten planlokalen
Draw-vs.-Alternativen-Fall und eine side-sichere Bedarfs-/Qualitätsverteilung
an der privaten Beobachtungsgrenze. Er darf keine garantierte Folgekarte,
zusätzliche Netto-Handkapazität oder geringere Draw Taxes behaupten.

Die fokussierte Engine-Simulation
`simulation/crash-everett-draw-plan-continuation.test.ts` sichert hierfür
vergleichbare Zustände mit und ohne Filter bei 0, 2, 5 und 6 Handkarten:
Ein bestehender Central-Plan behält seinen Vorrang. Ergänzend prüfen die
beiden Choice-Folgen die unveränderte Action-/Executor-Bindung ohne und mit
zwei Draw Taxes. Economy- und Tax-Projektionstests sichern getrennte Brutto-
und Nettowerte. Das ist begrenzte Entscheidungsevidence, kein Nachweis einer
allgemeinen Spielstärkeverbesserung; produktives Verhalten bleibt unverändert.

Eine bereits überfüllte Hand sperrt weiterhin generischen Draw. Die oben
gebundene finanzierte Suche für einen bekannten blockierten ICE-Pfad bleibt
eine konkrete Coverage-Ausnahme. Eine an eine
sichtbare terminale Remote-Bedrohung gebundene Coverage-Suche darf dagegen
auch dann eine legale Basiskarte ziehen, wenn eine passende Antwort im eigenen
Stack verbleibt. Das Handlimit darf diesen bereits begründeten P2-Bedarf nicht
in zweckloses Credit-Sammeln umwandeln. Weder der gegnerische verdeckte Root
noch die Reihenfolge des eigenen Stacks werden dafür vorausgesetzt.

Required- und preferred-gebundene Rigkarten sind keine generischen
Rotationsziele. Handdruck verändert ihren Installationswert nur als begrenzter
Gegenfaktualvergleich: Eine bereits legal installierbare Karte kann früher
entwickelt werden, wenn dadurch der Verlust gebundenen Rigmaterials vermieden
wird und keine geringer bewertete ungeschützte Cleanup-Alternative sichtbar
ist. Dieser Vergleich erzeugt selbst weder Bedarf noch Legalität.

Eingeschränkte wiederkehrende Run-Credits werden nur aus dem kanonischen
Kartenmechanikvertrag bewertet und an einen konkreten kompatiblen Coverage-
Parent gebunden. Killer-Credits verlangen einen belegten Killer;
Non-noisy-Credits schließen noisy Provider aus. Die Supportkarte bleibt bei
`runner.develop_board_and_hand`, der Coverage-Bedarf bei
`runner.rig_and_coverage`; `sourceNeedId` erhält die Parentbindung. Eine
abstrakte spätere Run-Option genügt nicht und es entsteht kein zusätzlicher
Run-, Economy- oder Choice-Owner.

Passives Einkommen nach erfolgreichen Runs wird aus
`successful_run_end_credit_resource` in einen wiederholbaren, bedingten
Economy-Effekt übersetzt. Die persistente Bewertung erkennt den vorhandenen
`successful_run_followup_engine` mit Credit-Ausgabe. Der Owner vergleicht
Installationskosten einschließlich Installationsklick mit einem begrenzten
Ertrag: verbleibende bezahlbare Runs dieses Zuges plus höchstens ein Run je
Folgezug, insgesamt höchstens drei Züge und begrenzt durch beide Deckreste.
Ein aktuell legaler, erreichbarer HQ-/R&D-Run mit vorhandener Reserve-Quote
muss nach der Installation weiter finanzierbar sein. Unbekannte ICE bleibt
als Unsicherheit sichtbar; der bedingte Ertrag ist niemals verfügbares Geld.
Tags, Score-/Matchpoint-Dringlichkeit, zu kurzer Horizont, weniger als zwei
aktuell finanzierbare Runs und bereits ausreichende Liquidität verhindern
die Aufwertung. Ein positiver Überschuss wird innerhalb der bestehenden
Handentwicklung mit höchstens 300 Bewertungspunkten (100 je bedingtem
Netto-Credit) und P4 statt allgemeinem Aufbauwert eingebracht. Diese
Kalibrierung ist eine begrenzte Policy-Projektion, keine Erfolgsgarantie oder
Installationspflicht; P1–P3 und die gemeinsame Zugplanung bleiben maßgeblich.
Eine zurückgestellte, aktuell gequotete Investition erhält keinen allgemeinen
Handentwicklungsplan als Ersatz. Damit kann eine späte oder taktisch
unbegründete Installation nicht über den alten pauschalen Aufbauwert wieder
zugelassen werden. Bereits separat begründete Spezial-Owner bleiben erhalten.
Die passive Quelle benötigt keine zusätzliche Aktivierungsreserve, wohl aber
die bestehende Mindestreserve und die konkrete Run-Reserve.

Memory-Support wird aus einem positiven kanonischen MU-Bonus oder der
eigentlichen Kartenregel erkannt. Aggregierte Planning-Annotationen wie eine
Target-Präferenz mit dem Wort `memory` dürfen eine Eventkarte nicht zu
Memory-Hardware umklassifizieren.

Alle eigenen Handkarten werden bei der Planerkennung klassifiziert:

```text
1. Beitrag zu einem bereits vorhandenen Plan
2. eigenständige kartenbezogene Planinstanz
3. derzeit nicht sinnvoll entwickelbar
```

Eine Karte der ersten Gruppe wird als Route oder Beitrag des vorhandenen
Plans behandelt. Eine Economy-Karte kann beispielsweise den Funding-Step
eines R&D-Plans erfüllen; eine Multiaccess-Hardware kann unmittelbar zum
R&D-Plan gehören.

Für eine Karte der zweiten Gruppe erzeugt das gemeinsame Modul eine eigene,
an die konkrete Karteninstanz gebundene Planinstanz, aber nur wenn mindestens
ein Admission-Kriterium erfüllt ist:

- mehrere vorbereitende oder konvertierende Steps;
- persistenter Engine- oder Boardzustand;
- relevantes Verfallsfenster;
- eigene geschützte Fortsetzung;
- nachhaltige Transformation von Board oder Strategie;
- kein bestehender Domainplan kann den Zweck als Route oder `PlanNeed`
  aufnehmen.

```text
runner.develop_board_and_hand:<cardInstanceId>
```

Damit entstehen nicht für jede Karte neue Plantypen. Es entstehen mehrere
Instanzen desselben Moduls nur für fachlich persistenzwürdige Vorhaben.
Einfache One-shot-Karten bleiben planlokale Routen oder kurzlebige
Opportunity-Proposals. Damit wird der alte globale Kartenwettbewerb nicht als
globaler Wettbewerb vieler Kleinstpläne reproduziert.

Der Zweck einer kartenbezogenen Instanz darf die eigenständige sinnvolle
Nutzung der Karte selbst sein. Sie muss nicht künstlich einem bereits
existierenden strategischen Plan zugerechnet werden. Der Modulzustand
beschreibt mindestens:

- Zielkarteninstanz und Kartensemantik;
- erwarteten eigenständigen oder unterstützenden Nutzen;
- Kosten, benötigte Slots und Ressourcen;
- notwendige Vorbereitungs- und Folgeaktionen;
- Timing und Verfallsfenster;
- Completion- und Abandonment-Bedingung.

Beispiel:

```text
Eine spezielle Karte wie Delta passt in keinen vorhandenen Domainplan
→ eigene kartenbezogene Planinstanz
→ Funding oder Setup als Steps
→ Karte spielen/installieren
→ erwarteten Effekt konvertieren
→ Plan completed
```

Das Modul priorisiert zugelassene Instanzen auf Planebene. Wo mehrere
One-shot-Karten denselben Domain-Step erfüllen, entscheidet dagegen die
planlokale Routenauswahl. Dadurch bleiben persistenzwürdige Wechselgründe
sichtbar, ohne jede Handkarte künstlich zum strategischen Vorhaben zu machen.

Eine Karte darf mehreren bestehenden Plänen helfen. Eine zusätzliche
eigenständige Instanz wird aber nur erzeugt, wenn sie darüber hinaus einen
eigenen belastbaren Entwicklungszweck besitzt. So entstehen keine
wertgleichen Duplikatpläne für dieselbe Nutzung.

Die dritte Gruppe bleibt diagnostiziert, aber nicht ausführbar. Sie kann nach
neuen Credits, Slots, Boardzuständen oder Strategiebedingungen später eine
Planinstanz erhalten.

Nicht zulässig bleiben:

- Karte spielen, nur weil sie legal und roh positiv bewertet ist;
- turn-limitierte Vorbereitung ohne Commitment;
- temporäre Suchinstallationen als dauerhaften Wirtschafts-, Speicher- oder
  Zentraldruckaufbau behandeln. Suchquellen mit kanonischem End-of-turn-Bounce
  benötigen einen eigenen aktuellen Coverage-/Runverbraucher; die allgemeine
  langfristige Strategie-Suchroute kann diesen nicht bescheinigen. Permanente
  Suchen in die Hand und konkret gebundene temporäre Coverage bleiben bei
  ihren bestehenden Ownern.
- Installation ohne absehbaren Nutzen oder mit kritischem Ressourcenbruch;
- Draw bei voller Hand ohne Überlaufbehandlung.

`play_best_hand_card` entfällt als pauschaler strategischer Fallback. Seine
berechtigten Funktionen werden entweder durch Domainrouten oder durch
Admission-geprüfte kartenbezogene Planinstanzen ersetzt.

### Bewertungsintegration freiwilliger Handinstallationen

`currentRunnerInstallOption` erschließt eingebettete Engine-Installationsquotes
für dieselbe normale Hand- und Installationsbewertung. Choice, Option, Karte,
Version und echte Resolve-Action bleiben gebunden; es entstehen keine
zusätzlichen LegalActions. Die Zielkarte beansprucht die Resolve-Action nicht
als eigene `legalActionId`, damit eine abgelehnte Einzelroute nicht die gesamte
Choice sperrt. Die Runtime bewertet jede tatsächliche Host-/Installationsvariante
mit frischem Kontext statt einem für eine andere Option vorbereiteten Cache.

Development konsumiert den konkreten Bedarf des bestehenden Coverage-Owners.
Der passende Breaker erhält im gemeinsamen abschließenden Rig-Fit den Wert
des aktuellen Auswahlfensters; allgemeiner neuer Rigaufbau ist damit kein
fachlicher Gleichstand. Preise und Reserven stammen aus der jeweiligen
Enginequote. Für eine MU-Fortsetzung bewertet der vorhandene Opferowner zuerst
die akzeptable Auswahl; deren gebundene Freigabe erreicht die gemeinsame
Installationsbewertung. Der Payloadresolver übernimmt nur die gewählte Bindung.

`hand-development/optional-grip-install.native.test.ts` prüft die Auswahl des
passenden Wallbreakers trotz günstigerem Decoder und vertauschter Instanz-IDs
bis zum echten Zugriff, einen realen Installationsrabatt bei knappen Credits
sowie normale und MU-Fortsetzungen nach der letzten Aktion. Die Engine bietet
die Optionen weiterhin aus der vollständig beobachteten Hand nach allen
Ziehreaktionen an. Source- und Zielkarte bleiben getrennt gebunden; der neue
Draw ist eine Informationsgrenze.

### Passive Stärkeinvestition

`hand-development/passive-strength-investment.ts` bewertet eine reine passive
ICE-Stärkereduktion als eigenständigen Entwicklungszweck. Die Engine projiziert
die zusätzliche Installation ausschließlich auf bekannte gerezzte ICE. Der
bestehende Runpfad vergleicht danach die tatsächlichen liquiden Kosten mit und
ohne Installation einschließlich kompatibler Creditpools. Passive
Stärkeinvestitionen und die Hosted-Breaker-Entwicklung verwenden für beide
Alternativen denselben Trace-Kontext der Engine-Spielersicht. Bei sichtbaren
ICE-Traces muss das Profil vorliegen. Die Pfadquote verwendet für Begegnungen
`encounterStrength` aus der Engine-Quote; bereits installierte
Stärkemodifikatoren werden nicht erneut addiert.

Die Alternative ohne Installation erhält das aktuelle Cashbudget, die
Installationsalternative das Budget nach den Installkosten. Die geschützte
Liquiditätsreserve muss nach dem günstigeren projizierten Run erhalten bleiben;
Bruttokosten des alten Pfads sind dafür kein Ersatz. Regressionen prüfen sowohl
einen gespeicherten echten Entscheidungszustand als auch die Budgetgrenze mit
kompatiblen Programmkrediten und den unmittelbar zu knappen Gegenfall.

Der unmittelbare P4-Investitionsvergleich verlangt weiterhin eine aktuell
finanzierte HQ-/R&D-Route und mindestens zwei Credits Überschuss aus dem
aktuellen und einem bedingten künftigen Run, nach Installcredits und einem
Creditäquivalent je Installklick. Sein Wert bleibt auf 300 begrenzt.

Daneben bewertet `hand-development/passive-strength-development.ts` denselben
Installationszweck über höchstens drei künftige Runnerzüge, begrenzt durch
beide Deckreste. Ein Run im Installationszug ist dafür keine Voraussetzung.
Bekannte zentrale ICE-Pfade werden mit und ohne zusätzliche Reduktion gegen
denselben bedingten Verbraucher und erneuerte Creditpools verglichen. Ein
bereits installierter Breaker begründet bei positivem Nettoertrag einen auf
200 begrenzten P4-Wert. Ein kompatibler Handbreaker erhält einen
Readiness-Abschlag auf 0,75; ein nur im eigenen Deck verbleibender Breaker
zusätzlich die Ziehwahrscheinlichkeit über den begrenzten Horizont, ohne
Kenntnis der Reihenfolge. Solche Vorbereitungen bleiben P5. Installkosten und
MU des noch fehlenden Verbrauchers werden reserviert; ein Host ist dafür
keine Voraussetzung. Die beste einzelne Pfad-/Verbraucheralternative zählt,
nicht die Summe wechselseitig alternativer Einsparungen.

Ohne bekannte zentrale ICE wird nur ein begrenzter P5-Optionswert bewertet:
120 Punkte mal Readiness, geteilt durch die Anzahl gleichartiger installierter
Quellen plus eins, abzüglich zehn Punkten je Installcredit/-klick, maximal
80 Punkte. Zusätzliche freie Liquidität in Höhe der Installkosten muss dabei
erhalten bleiben. Das ist eine generische Entwicklungspolicy und keine
Behauptung konkreter Einsparungen an verdeckten Karten oder ein Deckbonus.
Auf bekannten Pfaden belegte Nullersparnis erhält keinen Ersatz-Optionswert.

Beide Bewertungen verlangen einen legalen Install ohne Programmopfer, freie
MU und erhaltene Reserven. Tags, sichtbare Scorefristen und Matchpoint
begrenzen die langfristige Investition. Zukünftige Ersparnis ist niemals
heutiges Geld. Erneuernde eingeschränkte Creditpools behalten auch bei null
aktuellen Credits ihre öffentlichen Kapazitäts-, Verwendungs- und
Refresh-Metadaten in der Engine-PlayerView. So werden verbrauchte Quellen
im Zukunftsvergleich nicht als dauerhaft verschwunden behandelt.

Die Handbewertung übernimmt einen positiven typisierten Nachweis additiver
Kapazität in die funktionale Rolle. Eine frühere pauschale
`duplicate_or_low_value`-Einstufung darf diesen Nachweis nicht nachträglich
verwerfen. Echte Redundanz, negative Ersatzbewertung, MU-Druck und Reserven
bleiben wirksam. Der Test mit zwei gleichzeitig installierten Clowns verwendet
verschiedene Karteninstanzen und prüft die echte Planwahl; eine weitere
Kopie wird mit und ohne vorherigen Speicheraufbau geprüft.

Planinstanz, Step, Route und Aktionsauswahl bleiben bei den bestehenden
Ownern. Es entsteht weder ein starres Zielrig noch eine zweite Strategiesteuerung.
Die Kernfunktionen des Clown-Decks sind Krash als Coverage, Clown als passive
Kostensenkung, Spin Chip als optionaler Host, Cloak/Vewy als kompatible
erneuerbare Finanzierung sowie Cybermodem als Speicher-/Credit-Unterstützung.
Streetware stellt Aufbauwirtschaft bereit. Die jeweiligen Owner werden mit
kanonischen Karten und Engine-Aktionen geprüft; Krash bleibt ohne Host
installierbar. Ein eigener Installationsbonus für dieses Deck ist nicht aktiv.

`hand-development/run-strength-stock.ts` bewertet einen durch die kanonische
Mechanik belegten, selbstverbrauchenden Run-Stärkeboost außerdem als Vorrat.
Ein sofortiger Run oder eine gebundene Zielroute ist dafür nicht erforderlich.
Ein installierter zugriffsfähiger Breaker mit bezahltem Pumpen, freie MU,
eine direkte legale Installation ohne Programmopfer und erhaltene
Liquiditätsreserven begründen einen begrenzten P5-Entwicklungszweck.
Der Optionswert beträgt höchstens 80 Punkte: 30 je zusätzlicher Stärke,
abzüglich zehn je Installcredit und Installklick. Das ist keine Behauptung
einer bestimmten Ersparnis an verdeckter ICE und kein deckspezifischer Bonus.

Tags, sichtbare Agenda-/Scorefristen und ein zu kurzer Deckhorizont sperren
diese Vorratsentwicklung. Eine bereits installierte Run-Stärkequelle genügt;
weitere spekulative Kopien belegen keinen zusätzlichen Vorratsbedarf. Nach
Verbrauch wird der Bedarf neu beurteilt. Höher priorisierte Coverage, Abwehr
und Zugriffe bleiben beim jeweiligen Owner. Die spätere Aktivierung bleibt
bei `runner.convert_run_window`; die Vorratsbewertung bindet weder eine
zukünftige Action-ID noch einen garantierten Folgerun und verändert dessen
Zulässigkeit oder Finanzierungsquote nicht.

Die Real-Engine-Regression prüft tatsächliche Plan-, Step- und Routenwahl mit
letztem Klick, direkte Engine-Anwendung, die genannten Gegenfälle und die
spätere Aktivierung mit normalen Pumpaktionen als Alternative. Gegen bereits
ohne Pumpen brechbare ICE bleibt der Vorrat in der geprüften Folge erhalten.

Ein aktuell legaler, kanonisch selbstverbrauchender Run-Stärkeboost mit
nachgewiesener Pumpersparnis verwendet dieselbe vollständige Encounter-
Zahlungsrechnung wie gewöhnliche Pumps. Die Projektion entfernt die verbrauchte
Quelle, erhält die zusätzliche Stärke über die Encounter-Grenze und prüft
Restpfad sowie Root-Reserve mit dem verbleibenden Kreditbudget. Ein separater
pauschaler Aktionswert darf diese vergleichbaren Zahlungen nicht überstimmen.

Ein reines, bei Benutzung verbrauchtes Programm-Suchwerkzeug erhält keinen
allgemeinen wiederholbaren Draw-Aufbauwert. Vor seiner Installation muss ein
aktueller Coverage- oder Rig-Demand-Consumer gebunden sein; eine bloße
Deckdoktrin genügt nicht. Ohne diesen Consumer erzeugt Development weder
einen Aufbaukopf noch einen Fundingbedarf. Die tatsächliche Suchzielwahl
bleibt beim bisherigen Beschaffungsowner. Gemischte unabhängige Funktionen
werden durch diese enge kanonische Funktionsprüfung nicht gesperrt.
`hand-development/single-use-search-setup.native.test.ts` prüft die freie
Entscheidung gegen unbegründeten frühen Aufbau bei knapper und verfügbarer
Liquidität sowie die anschließende native Aktion und Replay.

### Vorbereitung beschränkter Wartungsguthaben und Installationsrabatte

Endliche Wartungsguthaben und Installationsrabatte erhalten ihren Nutzen im
bestehenden Development- beziehungsweise Coverage-Owner durch tatsächlich
finanzierte, aktuell sinnvolle Empfänger. Sie erzeugen weder allgemeines
Einkommen noch akuten Liquiditätsbedarf. Ein allein aus einer Rollenbezeichnung
oder neuer Funktionsabdeckung abgeleiteter Installationsbonus genügt nicht.
Unabhängige echte Einkommensfunktionen einer gemischten Quelle bleiben erhalten.

`runnerNormalMaintenancePreparationQuote` verbindet die reale Installation
mit normaler Reparatur über die vorhandenen Engine-Übergangs- und Zahlungsowner.
Für eine beschränkte Guthabenquelle enthält sie bezahlte Reparaturpräfixe mit
höchstens drei verschiedenen Empfängern bei einem Suchbudget von 64 Besuchen.
Die Quote führt die wirklich verbrauchten Quellencredits, sämtliche Kosten,
das verbleibende Budget und das vollständig neu abgeleitete Brett weiter.
Eine bereits durch vorhandene gehostete Mittel ohne liquide Zahlung
finanzierte Einzelreparatur begründet keinen zusätzlichen Guthabenaufbau.
Gemeinsame Präfixe berücksichtigen deren tatsächlichen gemeinsamen Verbrauch.
Mehrere legale Zahlungsteilungen derselben Reparatur bilden einen
Funktionsplan. Der Owner bindet daraus die aktuelle Route mit dem höchsten
verbleibenden liquiden Budget und Aktionsrest; Varianten erzeugen keine
doppelten Planidentitäten. Unterbrochene,
informationenändernde oder suchbudgetüberschreitende Zweige bleiben explizit
unbekannt. Eine gebundene `targetRequirements`-Beschreibung eines aktuellen
Installationsangebots ist für sich keine offene Choice.

Eine permanente normale Wartungskostenreduktion verwendet den Modus
`install_discount_source` und `discountOptions`. Der Engine-Owner vergleicht
bezahlte normale Reparaturpräfixe mit und ohne die neue Quelle über dieselben
Wartungsaktionen. Die Einsparung enthält keinen hypothetischen späteren
Wartungszyklus. Auch hier gelten drei verschiedene Empfänger, 64 Besuche,
private Beobachtungsgrenzen und vollständig abgeleitete Nachherbretter.
Development erkennt die reine Funktion als `maintenance_support`; der Aufbau
verlangt eine Einsparung einschließlich Quellenpreis und Klickgelegenheit,
einen verbleibenden Run-Klick und einen finanzierten bekannten Pfad, für den
jeder reparierte Breaker tatsächlich erforderlich ist. Ein einzelner
unwirtschaftlicher Empfänger und vier Klicks bei drei nötigen Reparaturen
begründen keinen Aufbau. Gebündelte Wartung einer bereits installierten
Quelle bleibt beim bestehenden Reparatur-Owner; gemischte unabhängige
Kartenfunktionen erhalten ihre bisherige Bewertung.
`hand-development/maintenance-discount-preparation.native.test.ts` prüft die
freie Aufbauentscheidung, den ausdrücklich kontrollierten nativen
Reparaturpräfix, Gegenfälle, DTO-Grenze und Replay.

Der bisherige Wartungs-Ziehweg konsumiert dieselbe Vorbereitung einschließlich
der einmaligen Belohnungsberechtigung, Handkapazität und Ziehsteuer. Coverage
bewertet restaurierte Breaker anhand des tatsächlichen Nachherbretts und der
bezahlbaren sichtbaren Pfade. Development bewertet eine restaurierte
fortgesetzte Derezzfunktion mit derselben Fachbewertung wie eine direkt
angebotene Reparatur; eine günstigere aktuelle Nutzungsroute verdrängt den
zusätzlichen Quellenaufbau. Bei mehreren nötigen Reparaturen zählen ihre
Kosten und abhängigen Rigbeiträge gemeinsam. Eine bereits verbrauchte
Ziehbelohnung schließt andere sinnvolle Wartungszwecke nicht aus.

Development konsumiert dieselben beschränkten Guthabenpräfixe auch für die
Wiederherstellung einer reinen zentralen Mehrfachzugriffsfunktion ohne
Ziehbelohnung. Es verlangt einen aktuell nützlichen vollständigen Zentralpfad,
finanziert Quelleninstallation, Reparatur und Run gemeinsam und prüft das
gesamte vorbereitete Rig erneut. Gleichwertige aktive Quellen und günstigere
direkte Reparaturen verdrängen unnötigen Aufbau. Bei gleichem Zugriffswert
entscheidet der geringere tatsächliche liquide Vorbereitungspreis vor der
Zusammenführung; vorhandenes Wartungsguthaben darf nicht durch einen zufällig
früher sortierten Barzahlungsweg verdrängt werden. Die bestehende native
Regression `runtime/maintenance-restoration.native.test.ts` prüft diese Zahlung.
Der native Nachweis in
`maintenance-funding-preparation.native.test.ts` beginnt vor der
Kofferinstallation und führt über die bezahlte Reparatur bis zum echten
aktivierten Panorama-Run; spätere Zugriffe werden dadurch nicht garantiert.

Die private Vorbereitung bindet den aktuellen Installationskopf und seine
StateVersion. Verschachtelte Bretter tragen zusätzlich ihre explizite
`boardStateVersion` aus dem isolierten Übergang: Dortige Quote-Bindungen werden
in genau diesem Faktenframe validiert. Wiederverwendbare Funktionsfakten
enthalten keine zukünftigen Action- oder Run-IDs. Erst nach der echten Aktion
werden die nächsten LegalActions und Planrouten erneut entdeckt. Positive
Validatoren, DTO-Projektion und das Entfernen dieser privaten Fakten aus
nummerierten Spielerangeboten gehören zum selben Vertrag.

`runnerInstallDiscountQuote` projiziert die tatsächliche Installation einer
Rabattquelle und begrenzte Präfixe aktuell bekannter Grip-Programminstallationen
über dieselben Preis-, MU-, Legalitäts- und Übergangsowner. Der Preis ohne die
neue Quelle stammt aus derselben Engine-Preisableitung; die KI berechnet
keinen eigenen Rabatt. Höchstens drei Empfänger und 64 Besuche begrenzen den
Nachweis. Unaufgelöste Antworten, private Informationsänderungen, zusätzliche
Opfer-/Hostkosten und nicht belegte Fortsetzungen ergeben keinen behaupteten
Aufbaugewinn.

Development verlangt nützliche Empfänger, tatsächliche Einsparung gegenüber
Quellenpreis und Klickgelegenheit sowie die bestehende Budgetuntergrenze.
Bereits gleichwertige Breaker und doppelte Coverage zählen nicht mehrfach.
Fehlende, kostenlose oder erst unbekannt zu ziehende Programme begründen
keinen Rabattbedarf. Coverage darf dieselbe Vorbereitung für konkret fehlende
verschiedene Breakerkategorien übernehmen. Der aktuelle Kopf bleibt die
Installationsaction der Quelle; spätere Programminstallationen werden erst
in ihren wirklichen Engine-Frames gebunden.

Ein reiner Installationsrabatt erhält keinen unabhängigen Economy-Zweck durch
den beschreibenden `resource.connection`-Subtypmarker der Hint-Projektion.
Eine zusätzliche mechanische Einkommens- oder Ressourcenwirkung bleibt dagegen
ein eigenständiger Funktionsfakt. Native Rabattgegenfälle und gemischte
Funktionsprofile sichern diese Trennung.

Die regulär entdeckten nativen Regressionen
`hand-development/maintenance-funding-preparation.native.test.ts` und
`hand-development/install-discount-preparation.native.test.ts` beginnen vor
der Quelleninstallation. Sie prüfen den tatsächlich gewählten Plan-/Step-/
Routenkopf, Zahlung und Folgeaktionen, Bedarf und Gegenfälle, beschädigte
Faktenbindungen sowie deterministisches Replay. Der Koffer 715 wird so für
Ziehwartung und Breakerwiederherstellung aufgebaut; die Werkstatt 647 für drei
konkret fehlende und bezahlbare Breaker. Ein manueller alternativer
Installationskopf ersetzt diese Nachweise nicht.

`packages/engine/src/index-tests/mechanics/runner-program-install-discount.test.ts`
sichert Preise, Grip-/Stack-/Heap-Grenzen, MU, Hosting und Einzigartigkeit im
regulären Engine-Paketlauf. Die zweite einzigartige Werkstatt darf normal
bezahlt installiert werden; erst die gemeinsame Eindeutigkeitsauflösung
entfernt die nicht behaltene Kopie. Die Engine-Regel benötigt kein früheres
Installationsverbot.

### Vorbereitung von Trashkostenrabatten

`trash-cost-reduction-development.ts` bewertet eine installierbare
[Rabattquelle](../card-rules/runner-trash-cost-reductions.md) innerhalb der
bestehenden Handentwicklung. Die aktuelle Enginequote bindet bezahlte
Quelleninstallation und Vorher-/Nachherpreise ausschließlich öffentlich
bekannter installierter Nodes und Upgrades. Derselbe Access-Bewerter wie beim
wirklichen Zugriff prüft deren materiellen Trashnutzen. Höchstens zwei
verschiedene nützliche Empfänger tragen den begrenzten bedingten Aufbauwert;
ihre gemeinsamen Trashpreise, die Credituntergrenze, Quellenkosten und
Klickgelegenheit müssen finanziert sein. Fehlende, unbekannte oder bereits
kostenlose Empfänger erzeugen keinen Rabattbedarf. Unabhängige Funktionen
gemischter Quellen behalten ihre bisherige Bewertung.

Der P5-Installationskopf verspricht weder einen späteren Run noch einen
garantierten Zugriff oder heutiges Einkommen. Der spätere Run- beziehungsweise
Access-Owner entscheidet mit seinen frischen Angeboten und Preisen. Die
nativen Fälle in `hand-development/rip-derek.native.test.ts` prüfen die
tatsächliche Quelleninstallation, den fehlenden öffentlichen Nutzen als
Gegenfall, die gesondert kontrollierte Access-Fortsetzung und die positive
DTO-/Versionsbindung.

## 6. `runner.economy`

Ein gebundener Einkommens-/Run-Verbund ist vollständig eine Runroute des
zuständigen Runowners. Die Engine quotiert vor jeder Aktivierung die tatsächliche
eigene Quelle, ihren Abschaltpreis, den wirklichen Gewinn nach Modifikatoren,
einen aktuell legalen Zielserver sowie normale Rungebühr und Eintrittsverlust.
`runner-prepaid-run-facts.ts` übernimmt diese aktuelle Bindung; die Runzielbewertung
verwendet die garantierte verbleibende normale Credituntergrenze der Engine.
Der Einkommenspräfix ist keine eigenständige Funding- oder P6-Liquiditätsroute.
`boundCurrentStepProjection` erlaubt ausschließlich den zu dieser Quote passenden
aktuellen Preis und endet an der Engine-Fortsetzung. Spätere Runergebnisse und
erneute Fähigkeiten werden dadurch nicht vorweggenommen. Normaler Bank-Support
bleibt ein gebundenes Zahlungsfenster; seine Pflichtfortsetzung erhält weder
einen zweiten Gewinn noch einen weiteren Run-Aktionspreis.

Dieselbe Enginequote gilt für Abschaltungs-/Run-Verbünde ohne Einkommen:
`baseCreditGain: 0` ist ein gültiger gebundener Preis-/Runpfad. Zusatzzugriffe
eines erst zu beginnenden Runs gehören zum auslösenden Runowner;
`future_run_effect` mit Ziel `make_run` begründet keine zusätzliche
Zuständigkeit von `runner.run_window` vor einem aktiven Run.
`all-at-once.native.test.ts` prüft den Zentralrun und die vollständige
Bankzahlung mit echter `chooseAiAction`-Auswahl, unverändertem Root-/Executorplan,
aktueller Engine-Anwendung und Replay.

`maintenance-income-repair.ts` bindet Reparatur als gewöhnliche P5-Entwicklung
einer bereits installierten Einkommensfunktion. Voraussetzung ist die aktuelle
Enginequote `maintenanceIncomeRepairQuote`: tatsächlicher Reparaturpreis,
verbleibende Aktionen und eine danach wieder aktive, unbedingte, unbegrenzte
öffentliche Ein-Aktions-Einnahme. Der reguläre Economy-Owner bewertet ausschließlich
die Verbesserung gegenüber dem aktuell nutzbaren Einkommen. Der erhaltene
Creditboden, Tags, sichtbare Remote-Scoregefahr, aktuelle Schadensabwehr und
Matchpointgrenzen bleiben verpflichtend. Fehlende aktuelle Folgekapazität,
fehlende Verbesserung oder diese aktuellen Schutzgründe begründen nur die
gegenwärtige Zurückstellung. Spätere Aktivierungen bleiben
`require_fresh_engine_offer`; weder zukünftige Einnahmen noch erfolgreiche Runs
werden als aktuelles Geld verbucht. Andere Reparaturfamilien ohne diesen
geschlossenen Funktionsnachweis erhalten hier keine Economy-Zulassung.

Der vertikale Owner liegt in `packages/ai/src/runner/economy/`.
`economy-signals.ts` bildet endliche Zugliquidität und die durch bestehende
Verbindlichkeiten angepasste Reserve. `installed-card-liquidation.ts` bindet
die aktuelle Choice und bewertet Erhalt gegen Liquidation;
`economy-plan-module.ts` prüft den noch materiellen Parent, revalidiert den
Funding-Vertrag und materialisiert ausschließlich passende Kandidaten.
Die Signalbildung erhält die gemeinsame Funding-Suche als einen Dienst.
Bedarfe anderer Pläne entstehen weiterhin bei deren fachlicher Koordination.
Geteilte Funding-Kriterien liegen in `plans/runner-funding-candidates.ts`,
Entwicklungszulassung und begrenzte Funding-Meilensteine in
`plans/runner-development-contracts.ts`; beide sind unabhängig von der Registry.

Bei einer Handkarte mit installierter Hardware als zusätzlichem Preis
kann der Runner eine bereits genutzte Stapelsuche verwerten. Dafür darf
die Hardware ausschließlich bei der Installation suchen. Marker, gehostete
Karten und fortlaufende Fähigkeiten schließen diese Bewertung aus.
Die Engine-Projektion muss das übrige Rig, seine Kapazität, den Linkschutz
und die Forts unverändert lassen. Nur der garantierte Nettoertrag zählt
für die Finanzierung. Nach dem Ziehen bewertet die KI die neuen Angebote.

Die optionale Verwertung installierter Karten bewertet reine passive
MU-Provider nach ihrem noch benötigten Kapazitätsbeitrag. Der Economy-Owner
bindet dafür die aktuelle Verkaufschoice, die kanonisch einzige
MU-Erhöhung und den vollständigen unveränderlichen eigenen Programmpool.
Bleibt nach Entfernung bereits genügend MU für sämtliche gedruckten
Programmkopien dieses Pools, besitzt diese reine Zusatzkapazität keinen
weiteren Installationsbedarf. Vergangene Installkosten werden dabei nicht
noch einmal als Erhaltungsnutzen berechnet. Andere Fähigkeiten, gehostete
Karten, Counter, Lifecyclebindungen, unbekannte eigene Kartendefinitionen,
zusätzliche Programmkopien und abweichende aktuelle MU-Kosten bleiben
außerhalb dieses Nachweises. Der gebundene Economy-Step wählt weiterhin
die genaue Option; der Choice-Resolver bewertet keine Karte neu. Die Quote
ist eine aktuelle marginale Kapazitätsbewertung, keine Zusage gegen spätere
gegnerische Eingriffe oder über einen ganzen alternativen Spielausgang.

[Hardware als zusätzliche Spielkosten](../card-rules/installed-hardware-play-cost.md)
nutzt denselben Economy-Nachweis für vorgebundene Eventvarianten.
`installed-card-cost-assessment.ts` lässt zusätzlich erschöpfte, endliche,
nur bei Installation geladene Vorräte zu, sofern keine weitere Funktion
verloren geht. Die Restkapazität stammt aus dem vollständig bezahlten
Engine-Übergang; alle übrigen Rig- und Fortfakten werden mitgeprüft.
Kostenprofil, Funding und Zugprojektion behalten den Hardwarepreis.
Andere Pläne dürfen die bestätigte Wirkung nutzen, ohne das Opfer selbst
neu zu bewerten. Der native Nachweis umfasst einen tatsächlichen Plankopf,
Verzicht bei nützlicher Hardware und die normale Speicherbereinigungschoice.

**Klasse:** je Instanz `bounded_sequence`, `recurring_cycle` oder
`development_project`
**Rolle:** Support, Vordergrund oder Background
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Aktuelle Teilaufgaben des Owners:

- Finanzierung des exakt gebundenen Parentbedarfs;
- endliche Portfolioreserve und produktive Restzugliquidität;
- Reparatur einer installierten, wiederholbaren Einkommensfunktion;
- Auflösung der aktuellen optionalen Verwertung installierter Karten.

Bankinstallation, Bankaufbau und Bankauszahlung führt `runner.credit_bank`;
Handentwicklung und wiederkehrende Quellen besitzen eigene Fachowner.
Ein Funding-Step addiert zum einmaligen Parentwert nur seinen exakten
Fortschrittswert. Reparatur und Verwertungschoice führen ihren gesamten
Nutzen einmal im Assessment; ihre Steps erhalten keinen zweiten Vollwert.
Der inkrementelle P6-Liquiditätsvergleich bleibt davon getrennt.

Eine durch eine aktive Ressource spielbare oberste Ablagekarte hat
andere Folgen als eine Handkarte. Die gemeinsame [Quellenprüfung](../../../packages/ai/src/actions/runner-heap-play-source.ts)
bindet die aktuelle Karte und die gewährende Ressource. Sie gilt auch
für zustandsabhängige Einkünfte und geordnete Ziehkosten. Die Reserve
vergleicht reine Einnahmen nur bei gleicher Herkunft und gleichen
Zahlungskosten als austauschbar. Der Schutz des Handpuffers gilt
weiterhin für die tatsächlich verbrauchten Handkarten.

Die Verwertungsroute revalidiert vor der Materialisierung die aktuelle
Enginechoice, Quelle, StateVersion und genau die gewählte Option samt
Zielbindung und typisiertem Verzichts-/Verwertungsnachweis. Der Payloadresolver
übernimmt diese bereits getroffene Wahl. Die Signalerzeugung und der
Routenkopf teilen die gemeinsame Prüfung des exakten Engine-Choice-Angebots.
Reparaturangebote werden vor der Schadensbewertung gesammelt; ohne
materialisierbares Reparaturangebot entfällt diese Historienarbeit.
Aktionszuordnung, bevorzugte Zahlungsroute und aktuelle Schutzbedingungen
werden innerhalb des Frames einmal ermittelt.
`economy-audit.test.ts` sichert Werte, aktuelle Choicebindungen, den
Reparatur-Leerpfad und die unveränderte inkrementelle P6-Wertung ab.

Die Schwelle „genug Geld“ ist kontextabhängig. Sie berücksichtigt:

- nächste Planroute;
- Survival- und Trace-Reserve;
- erwartete Run- und Breakkosten;
- mögliche alternative Kartenentwicklung;
- Deckphase und Bankkonversion.

Mehr Geld wird bei vorhandener Reserve nicht automatisch wertlos. Es verliert
aber gegenüber konkret ausführbaren strategischen Plänen an Priorität.

Die exakte Funding-Suche vergleicht bei vollständig gleichen finanziellen
Routen zusätzlich den vom Runner-Owner gequoteten, innerhalb des Handlimits
behaltenen Handgewinn. `runtime/runner-funding-hand-quote.ts` verwendet dafür
nur aktuelle LegalActions, garantierte unmittelbare allgemeine Credits und
bekannte Hand-/Stackmengen ohne zusätzliche Risiken oder Ressourcentausch.

Bei `draw_discard_gain` belegt die Engine die gesamte Folge aus Ziehen,
Pflichtabwurf und Einkommen. Die Finanzierungsbewertung vergleicht auch
einen negativen Handertrag dieser Folge. Maßgeblich sind die tatsächlich
ziehbare Menge und der Nettoeffekt aus der aktuellen Engine-Projektion.
Bei gleichem behaltenem Handertrag einschließlich der Zwischenschritte
schont die KI zunächst vorhandene Handkarten und dann den Stack. Dadurch
bleibt ein gewöhnlicher Credit bei leerem Stack günstiger als derselbe
Credit mit Abwurf. Die Handentwicklung kann Kartenwechsel weiterhin nach
ihrem eigenen Zweck bewerten. Die konkrete Abwurfwahl bleibt bei ihrem
bestehenden Owner.

Funding-Folge und Run-Quote führen dieselben Hand- und Stackbestände nach
jedem Schritt fort. Eine Handpuffer-Reparatur kann nur aus dem nach der
Finanzierung verbleibenden Stack reserviert werden.
Unvergleichbare Nebenfolgen bleiben ausdrücklich diagnostiziert. Die bestehende
Routenauswahl konsumiert diese Quote vor ihrer Ergebnisbegrenzung; Cash-Ertrag,
Klickbedarf, Zuverlässigkeit, Horizont und gleiche Vorabkosten behalten Vorrang.
Basic Credit bleibt für zusammengesetzte Routen verfügbar. Ein echtes
Draw-Einkommensereignis kann so denselben Parentbedarf finanzieren und dabei
zusätzliche Handkarten erhalten; ein gesonderter Kartenbonus entsteht nicht.

Die endliche P6-Portfolioreserve quotiert ihren erreichbaren Restzug statt
nur einen zusätzlichen Credit. Der bestehende Funding-Dienst darf dafür
einen aktuellen Basisdraw als Vorbereitung einer bereits bekannten
Einkommenskarte binden. Die Quote erhält die Karteninstanz, verwendet nur
die Engine-Drawprojektion und zählt Ziehkosten, sichtbare Drawtax, Stack,
Klickbudget und den vollständigen Handpuffer. Unbekannte Kartenidentitäten
haben keinen Wert. Die ganze Folge muss mehr liquide Credits liefern als
eine konservative Ertragsobergrenze der aktuellen nicht handverbrauchenden
Einkommensalternativen. Nur ein über diesen ganzen Restzug offener Reservebedarf
erlaubt den Vergleich; ein früher erreichbares Reserveziel gibt seine Klicks
weiterhin frei. Der Draw bleibt eine konkrete, versionierte Route
des Economy-Parents und endet an seiner normalen Beobachtungsgrenze; danach
wird vollständig neu geprüft. Diese Zulassung gilt ausschließlich für die
P6-Reserve, niemals als gelockerter Run-, Defense- oder Darlehensnachweis.
Paarung 569 R2 G2 D370 belegt Draw → Networking → Basiskredit mit elf Credits
und drei Handkarten gegenüber acht Credits und drei Handkarten der alten
Vier-Basiskredit-Folge.

Ein günstiges positives Deckverhältnis bei Matchpunkt darf produktive
Restliquidität nicht selbst ausschließen. `economy-signals.ts` bildet ihre
endlichen P6-Routen zunächst unabhängig von der Wartebedingung. Erst wenn dabei
keine solche Route besteht, darf der vorhandene Deckdruck-Wartepfad zusätzlich
den vollständigen Ablehnungsnachweis aller übrigen freiwilligen Aktionen
verlangen. Ein regelbewiesener terminaler Sieg bei bereits leerem Corp-R&D
bleibt beim priorisierten Owner `runner.secure_terminal_win`.

Run-Funding entsteht nur aus einer echten, berechneten Lücke des gebundenen
Runplans. Der Bedarf ist das Maximum aus dem noch offenen Route-Gap und der
Unterschreitung des nach dem Run zu schützenden Credit-Floors; ein künstliches
Mindest-Gap ist unzulässig. Ist das Ziel bereits direkt positiv konvertierbar,
entsteht kein Funding-Step. Existiert ein anderes direkt ausführbares,
positiv bewertetes Runziel mit materiellem Zugriffsnutzen, gibt ein nicht
dringlicher Funding-Step diesem Run den Vorrang. Die gemeinsame Zulassung
prüft für effektiven Archiveszugriff dieselben vorhandenen sichtbaren Agenda-
und qualifizierten Hidden-Payoff-Fakten wie der Central-Owner. Ein materiell
abgelehnter Archives-Run darf weder Basic- noch Bankfinanzierung sperren.
Maßgeblich ist das effektive Zugriffsziel, damit ein physischer Archives-Run
mit Zugriff auf HQ seine echte Konkurrenzwirkung behält. Nur eine belegte akute Score-Bedrohung darf diese
Alternativsperre überstimmen.

Eine direkt konvertierbare Geschwisterroute auf demselben Server blockiert
Funding auch bei akuter Score-Bedrohung: Finanziert wird nicht die teurere
Variante, wenn dieselbe Serverkonversion bereits exakt ausführbar ist. Der
akute Floor-Override gilt nur für die konkrete Terminalroute. Er erlaubt
eine positive, direkt ausführbare Route mit nichtnegativem Restguthaben unter
dem normalen Credit-Floor, beseitigt aber weder ein reales Route-Gap noch
negative Credits nach dem Run. Diese Fälle bleiben echte Fundingbedarfe.

Ein Bank-Cashout wie Broker ist ebenfalls kein allgemein positiver
Economy-Step. Er wird an eine konkrete, planfähige Kartenentwicklung mit
echtem Credit-Gap gebunden und muss dieses Gap mit verbleibendem
Same-Turn-Konversionsfenster vollständig schließen. Der Zielbestand muss die
Kosten der Kartenentwicklung abdecken, und die gemeldete Lücke muss der
Differenz aus Zielbestand und aktuellem Guthaben entsprechen. Nach Cashout und
Entwicklung muss der erforderliche Handpuffer erhalten bleiben. Eine
Unterschreitung ist nur mit einem expliziten, an dieselbe Zielkarteninstanz
gebundenen akuten Survival- oder Coverage-Nachweis zulässig. Fehlt eine
solche konvertierbare Zielroute, bleibt der Cashout nicht produktiv; die
Runtime darf ihn nicht mit allgemeinem „später nützlich“-Wert rechtfertigen.

Ein angebotener Bank-Cashout darf auch einen derzeit unbezahlbaren terminalen
Remote-Pfad finanzieren. Die negative ungeförderte Runbewertung ist dafür
kein Ausschluss: Der Run-Owner muss mit dem garantierten Nettobudget den
vollständigen bekannten Pfad, die Reserven und den verbleibenden Run-Klick
belegen. Ein Kostenpräfix bis zur ersten unbezahlbaren Subroutine genügt nicht.
Die Bank bindet ihre Auszahlung an genau den offenen Bedarf des Remote-Parents
und übernimmt dessen Materialwert. Sie bleibt alleiniger Action-Executor;
der allgemeine Economy-Plan beansprucht diesen Bedarf dann nicht zusätzlich.
Mehrere ausreichende Banken ergeben genau einen Provider, bestimmt im
Bank-Owner nach Klickkosten, Auszahlung und stabiler Instanzreihenfolge.
Ein fremdes Darlehen darf die bereits belegte Bankroute nicht aus deren
Finanzierungssuche verdrängen.

Eine an einen Run gebundene Darlehensroute darf eine zertifizierte reine
Creditlücke schließen. Der noch unfinanzierte Parent muss dafür nicht bereits
`reachable` sein. Bei einer exakt dringlichen Score-Bedrohung ist auch seine
durch `blocked_unpayable` negative aktuelle Bewertung kein Ausschluss der
Finanzierung. Auch bei einem `reachable`-Parent mit exakt gebundener
terminaler Hazard-Finanzierungslücke ist die negative ungeförderte Bewertung
kein zusätzlicher Ausschluss. Der garantierte Nettoertrag muss nach dem
gesamten bekannten Run die vollständige Ausstiegsreserve erhalten. Nur ein direkt zwingender
terminaler Remote-Contest mit vollständig bekanntem, garantiert erreichbarem
Pfad ohne Finanzierungslücke darf diese spätere Rückzahlungsreserve bis auf
null verbrauchen; der Konversionsklick bleibt reserviert. Fehlende Coverage,
andere Pfadsperren, außerhalb dieser Ausnahme unzureichende Reserve und
ungebundene oder spekulative Darlehensverwendung bleiben ausgeschlossen.
Ein an der ersten unbezahlbaren Subroutine abgebrochener Pfad ist dabei nur
ein bekannter Kostenpräfix. Die Finanzierungszulassung prüft denselben
Action-/Server-Parent erneut mit dem garantierten Nettobudget und dem
Handverbrauch der Finanzierungsaktion. Nur dessen vollständiger erreichbarer
Pfad darf die Ausstiegsreserve belegen; die aktuelle LegalAction und ihre
StateVersion bleiben die Ausführungsautorität.
Bei unbekanntem ICE konsumiert diese Prüfung die aktuelle Coverageklasse
der finanzierten Reservequote: Stabile und riskante Universalabdeckung sind
beide zulässig, sofern die übrigen Pfad-, Hand- und Rückzahlungsreserven
erfüllt sind. Das spezielle Risikoflag des ungeförderten Parents ist kein
allgemeiner Universal-Coverage-Nachweis. Die unbekannte Fortsetzung bleibt
bedingt; sie erhält insbesondere keine Ausnahme von der Rückzahlungsreserve.
Beim letzten zwingenden Contest gilt die Vollpfadprüfung bereits für die
erste Funding-Suche. Eine bezahlbare Teilstrecke darf keine unvollständige
Basic-Credit-Folge zertifizieren und dadurch die vollständige Finanzierung
verdrängen. Paarung 568 G15 D440 und D442 belegen den bekannten 26-Credit-Pfad:
Loan finanziert ihn rechtzeitig, während einzelne Basiscredits den letzten
Run-Klick verbrauchen würden.
Die Handkosten zählen auch Installationen aus dem von der Engine gebundenen
Grip-/HQ-Bereich; eine Installation aus einem anderen Bereich verbraucht
keine Handkarte. Der finanzierte Zustand muss außerdem die bestehende
Direktkonversions- beziehungsweise Terminalzulassung und die gemeinsame
Remote-Schadensreserve erfüllen. Ein nach Finanzierung nicht mehr materieller
oder wegen Handmangels blockierter Parent rechtfertigt kein Darlehen, selbst
wenn die volle Rückzahlungsreserve vorhanden wäre.
Die Rückzahlungsprüfung gehört zur vollständigen Funding-Route. Ein einzelnes
Darlehen darf nicht vorher ausscheiden, wenn Bankauszahlung oder zusätzliche
Basiskredite innerhalb desselben Zugbudgets erst gemeinsam den bekannten Pfad
und die Ausstiegsreserve finanzieren. Die Suche setzt nach einer numerisch
ausreichenden, am Consumer aber abgelehnten Teilroute fort. Ein bereits
vollständig finanzierender gewöhnlicher Weg behält seinen Executor.
`runner-bank-run-funding-continuation.ts` quotiert dafür einen garantierten
Bankpräfix und den vorhandenen Nichtbank-Funding-Dienst. Der Bank-Owner bleibt
Executor ausschließlich seiner aktuellen Auszahlung; Darlehen und Run werden
nach dem echten Zustandswechsel neu materialisiert. Paarung719/R5/G27 prüft
diese Parent-/Needbindung sowie Reserve-, Quellen-, Klick- und Versionsgrenzen.

Eine exakt angebotene Rückholung der bekannten obersten Heapkarte darf eine
Economy-Vorbereitung desselben terminalen Remote-Funding-Needs bilden.
`runner-heap-income-preparation.ts` konsumiert den bestehenden Recovery-Vertrag
und das kanonische Darlehensprofil. Nur die reine, garantierte Einzelrückholung
einer bekannten Ressource ohne zusätzliche Wirkung oder Choice ist zulässig.
Die begrenzte Projektion zählt Rückholkosten, spätere normale Installation,
notwendige Basiskredite und Run-Klick. Sie muss den vollständig bekannten,
garantiert erreichbaren letzten Contest ohne unfinanzierte Hazard- oder
Handgrenze belegen. Sie erzeugt keine zukünftige LegalAction und nimmt keine
unbekannte Heap- oder Stackkarte an. Der Economy-Executor erhält nur die
aktuelle Rückholaction; nach deren Ausführung muss die Engine die Installation
tatsächlich anbieten. Generische Recovery-Bewertung bleibt beim bisherigen
Handentwicklungs-Owner. Paarung719/R5/G28 belegt die26-Credit-Folge und ihre
Kredit-, Klick-, Quellen-, Sichtbarkeits- und Servergegenfälle.
Dieselbe Vorbereitung ist bei einer aktuell bekannten terminalen
Hazard-Finanzierungslücke zulässig, wenn die vollständig finanzierte Quote
danach sämtliche Grenzen erfüllt. Die generische Top-Heap-Zurückstellung
konsumiert den bestehenden delegierten Funding-Bedarf und verwirft dessen
gebundene Recovery-Action nicht erneut. Paarung719/R5/G38 prüft dafür einen
von zunächst24 auf vollständig35Credits steigenden bekannten Pfad und die
38-Credit-Vorbereitung. Unbekanntes ICE bleibt außerhalb dieser Zulassung.
Der Economy-Schrittwert konsumiert den gequoteten Ertrag der gesamten
Vorbereitung statt eines bei reiner Recovery nicht vorhandenen Sofortertrags.
Der native Regressionstest prüft zusätzlich, dass die strenge gemeinsame
Debug-Sanitisierung den vollständigen Root-, Need- und Actionblock erhält;
ein ungültiger Zahlenwert darf dessen gespeicherten Nachweis nicht verlieren.

Die prospektive Einzelquote wird durch
`quoteRunnerRunAfterGuaranteedFunding` beim Run-Owner erzeugt. Funding- und
Bank-Owner konsumieren diese Quote; sie rufen weder eine zweite Runbewertung
noch eine eigene Actionauswahl auf.

Jede Finanzierung für einen aktuellen Run berücksichtigt den Handverbrauch
aller Finanzierungsaktionen, ihren belegten Netto-Handgewinn und bekannten
Selbstschaden. Auch eine reine Creditfolge darf den bestehenden Handpuffer
nicht aus der gemeinsamen Aktionsrechnung ausklammern.
Die allgemeine Economy-Projektion hält Quellenverbrauch und Selbstschaden als
getrennte Fakten. Die aktuelle Restzugsuche verbindet beide am gebundenen
unverhinderbaren Selbstschadensschritt: Sie projiziert den gesamten Handverlust,
die durch Core-Schaden verringerte Handkapazität und anschließend unbekannte
Handidentitäten. Die bestehende Finanzierungsrechnung zieht den Selbstschaden
bereits separat ab und darf ihn dabei nicht erneut als Quellenverbrauch zählen.
Vor jeder weiteren Kartenentscheidung ist die echte private Beobachtung nötig;
ohne genaue aktuelle Bindung entsteht kein zertifizierter Selbstschadensendstand.
Der Handpuffer stammt aus der Reservequote genau dieses Run-Parents. Fehlt
die Quote, bleibt die Finanzierung unbewiesen. Sinkt der Puffer darunter,
reserviert die Finanzierungssuche die mit der aktuellen Engine-Projektion
belegten Basisdraws einschließlich Klickkosten, Stack-Kapazität und sichtbarer
Draw Taxes. Finanzierung, Pufferreparatur und der bereits reservierte Run-Klick
müssen zusammen in denselben Zug passen. Ein nach Zufallsschaden noch benötigter
Grip-Verbrauch einer späteren Finanzierungsaktion ist nicht garantiert.
Dasselbe gilt für die konkrete Handquelle des finanzierten Runs: Verbraucht
die Fundingfolge diese Quelle oder kann ihr Zufallsschaden sie verwerfen,
belegt ein rechnerisch ausreichender Handpuffer keine garantierte
Konversionsroute. Der bestehende Funding-Service prüft die Quelle der aktuell
gebundenen Run-LegalAction und weist diese Ursache ausdrücklich aus; er wählt
keinen Ersatzrun. Reine Creditfolgen mit erhaltener Quelle und finanzierte
Basisruns ohne Handquelle bleiben zulässig. Der native Checkpoint P692/D117
sichert diese Grenze: drei Core-Schaden leeren sicher auch die für den
R&D-Parent benötigte Library Search, kleinere Zufallsschadensvarianten
garantieren ihre Erhaltung ebenfalls nicht.
Die Ressourcenprüfung erzeugt keine zukünftigen Kartenidentitäten oder
LegalActions. Das tatsächliche Nachziehen bleibt beim bestehenden Hand-Owner;
jede Folgeentscheidung wird aus dem aktuellen Zustand neu geprüft.

Ein nativer Gruppen-Break bindet sein ICE einmal als Kartenbezug und alle
vom Engine-Angebot bereits ausgewählten Subroutinen als eine ungeordnete
Menge im selben TurnPlanner-Aufruf. Die einzelnen Subroutinen sind keine
alternativen Ziele. Quelle, StateVersion und beobachtete Zielbindungen
bleiben zwingend; das Limit für echte alternative Zielkombinationen bleibt
unverändert.

## 7. `runner.defense_and_recovery`

Droht im nächsten Konzernzug mehr Schaden als die Hand auffängt und
ist vollständiger Tag-Abbau unerreichbar, kann die aktuelle Ziehaktion
Vorrang vor einem einzelnen Tag-Abbau erhalten. Nur für die gegenwärtige
legale Teilreduktion mit bekannten Kosten und ohne anderweitige Zuordnung
gilt `runner_partial_tag_clear_deferred_for_next_corp_turn_buffer`. Mit
erreichter Handreserve oder ohne produktive Ziehaktion entfällt dieser
Aufschub. Andere ungedeckte Aktionen bleiben diagnostizierbar.

Eine normale Reparatur, die ausschließlich die kanonische
Schadensprävention derselben eigenen Quelle wiederherstellt, gehört
ebenfalls Defense. Bei vollständigem nativen Reparaturangebot ohne
zusätzlichen Ertrag behauptet die KI keinen zukünftigen Schadenspayoff.
Ohne aktuellen Schadensbedarf bleibt der Schritt zurückgestellt; bei
sichtbarer Gefahr ohne gebundene Nachher-Quote bleibt er ausdrücklich
unbewertet. Andere Reparaturmechaniken und unabhängig produktive,
gebundene Vorbereitungen behalten ihre Owner.

Nach einem Run kann eine Reparatur vor zwei aufeinanderfolgenden
Schadenspaketen schützen. Dafür muss der Runner sowohl den Schaden beim
Erhalt eines Tags als auch eine bezahlbare Operation mit tagabhängigem
Körperschaden im HQ oder auf der F&E-Spitze kennen. Der Verteidigungsplan
bewertet diese Gefahr aus Runner-Sicht. Der Entwicklungsplan kann die
angebotene Reparatur auch dann priorisieren, wenn die Hardware keinen
zusätzlichen Handplatz sichern muss. Die KI setzt keine zweite Operation
im HQ voraus. Über die Verhinderung jedes einzelnen
Schadenspakets entscheidet der zuständige Plan im aktuellen Reaktionsfenster.

Der Defense-Plan für den Runner verwendet den Schlüssel `runner`. Vorschlag,
Finanzierungsbedarf und Revalidierung verwenden die gemeinsame [Planidentität](../../../packages/ai/src/runner/defense-recovery/defense-identity.ts).
Ein Bedarf mit fremder Elterninstanz bleibt auch bei passenden Kosten und
aktueller Zustandsversion gesperrt.

Normale Tag-Clear-, Hazard-Counter- und Reaktionsreserve-Finanzierung verlangt
die gemeinsame garantierte, sofortige, positive allgemeine Liquiditätsprojektion.
Eine Action-ID im Bedarf allein ersetzt diesen Nachweis nicht.

Hat die aktuelle RIP-Schutzinstallation einen zugelassenen Defense-Kopf,
bleiben bereits bezahlbare, nativ gebundene Hazard-Marker-Entfernungen
dieses Owners ausdrücklich für diesen Kopf zurückgestellt, sofern keine
unabhängige aktuelle Route oder bestehende Disposition sie besitzt.
Die revalidierte nächste Defense-Phase kann sie nach der Installation
normal als Kopf wählen; weder Klicks noch Credits oder Marker werden durch
die Zurückstellung verbraucht.

Beim Run-Quota-Statusmarker klassifiziert Defense bei jedem aktuellen Angebot ein
nativ und aktuell an das eigene Programm, die Markerquelle und den
Klickpreis gebundenes Entfernen auch dann, wenn es nicht zur Auswahl kommt.
Ist der bekannte Quota-Schaden mit dem sichtbaren Grip überlebbar und ein
reguläres Ziehen oder ein Run angeboten, bleibt der irreversible
Programmtrash unabhängig von der verbleibenden Klickzahl zurückgestellt.
Eine durch einen tatsächlichen Run bereits erfüllte aktuelle Quote erzeugt
am Zugende keinen Schadensbedarf, auch bei leerem Grip. Die native Prüfung
verfolgt diesen Fall vom Runversuch bis zum schadensfreien Engine-Zugende.
Bei noch offener Quote kann auch eine bereits von Defense bewertete aktuelle
Basisziehroute den Schaden abdecken. Dafür müssen ihre unmittelbar
garantierte Nettohandänderung und ihre vollständig bezahlbaren aktuellen
Klick- und Creditkosten ohne weitere Zusatzkosten das Überleben bis zum
Zugende belegen. Ein bloß legales Ziehangebot
genügt nicht. Die native Gegenprobe bei leerem Grip erhält mit einem echten
Draw das Programm und überlebt die Quotenauflösung; der direkte Verzicht
endet dagegen tödlich. Ohne solchen Nachweis bleibt die bisherige letale
Programmaufgabe erhalten.
Das gilt auch bei verbliebenen Tags ohne
angebotene oder gebunden finanzierbare Tag-Entfernung. Die bestehende
letale Rettung bei leerem Grip ohne solche Angebote bleibt weiterhin eine
Defense-Route; ein ungebundenes Entfernungsangebot wird nicht klassifiziert.
Die native Netzpsychose-Prüfung variiert einen, zwei und vier verbleibende
Klicks und erhält den echten letalen Rettungsfall. Die begrenzten
Z17-Originalproben sichern die Fälle mit zwei und vier Klicks sowie ihre
Engine-Fortsetzung und das Replay, ohne die Engine-Regel zu ändern.

Der Defense-Owner bewertet Tag-and-Bag für den nächsten Corp-Zug aus dem
aktuellen HQ-Gedächtnis und der weiterhin bekannten obersten R&D-Karte für
den Pflichtdraw. Erkannte Operationen brauchen einen
erfüllten Trigger, sichtbares Corp-Budget und Platz im regulären
Drei-Klick-Zug. Kennt der Runner einen erreichbaren Finisher im HQ,
prüft Defense bei einem offenen HQ-Slot auch einen möglichen verdeckten
Tag-Auslöser. Zwei Runversuche oder ein Agendadiebstahl begründen diese
Prüfung. Bei einem einzelnen Run stützt eine bereits beobachtete passende
Tag-Operation die Prüfung. Ein erfüllter Run-Auslöser reicht ebenfalls, um im
letzten Klick einen bestehenden Grip-Puffer zu erhalten, wenn der bekannte
Pflichtdraw genau so viel Schaden ermöglicht, wie Karten im Grip liegen.
Defense stellt in diesem Zugendfenster auch freiwillige Runs mit ungeklärtem
Zugriffswert zurück. Die übliche Ausnahme für konkret dringende Runs gilt
weiter. P935 G29/D17 belegt die Installation und den Run auf das verdeckte
Setup! vor Chance Observation und Scorched Earth.
Die Einschätzung bleibt bedingt und rechnet mit einem finanzierten einzelnen
Finisher. Ein erfüllter einzelner Tag-Trigger
mit offenen HQ-Slots kann eine kostenlose, legale Tag-Prävention
rechtfertigen, sofern die Hand danach ausreicht oder mit einem sicheren
Draw wieder aufgefüllt werden kann.

Bei der bedingten Folge aus einem verdeckten Tag-Auslöser und einem bekannten
Schadenspayoff binden Tag und Schaden zwei Aktionen. Der dritte Klick im
gewöhnlichen Corp-Zug kann über die Basisaktion einen Credit zu derselben
Folge beitragen. Das zusätzliche Budget gilt für diesen einzelnen Treffer.
P924 G5/D127 belegt den Credit-Klick vor Audit of Call Records und Scorched
Earth. Die Schadenskarte war oben auf R&D bekannt.

Eine tatsächlich gesehene Schadensoperation darf einen bedingten Einzelhit
begründen, wenn eine bekannte Tagquelle im nächsten Corp-Zug ausgelöst und
finanziert werden kann. Die gesehene Operation bleibt ein Hinweis auf das
Schadenspotenzial. Ein noch offener HQ-Platz trägt die Annahme. Ist eine
zweite Tagquelle nötig, erfordert die Projektion auch für sie einen
beobachteten Kartentyp, einen erfüllten Auslöser, einen weiteren offenen
HQ-Platz und dieselbe finanzierte Zugfolge. Einmalige Präventionen werden
dabei nach ihrer Rolle in der Folge verrechnet. Dieser bedingte Puffer
bekommt eine Route nur bei einem vollständig erreichbaren, creditfreien
Draw. Bereits gebundene Break-, Steal- und Reaktionscredits stehen damit
weiter zur Verfügung. P747 G9/D211 und G23/D67 prüfen beide Fälle. Fehlende
Sichtung, zu geringe Corp-Bank und eine noch wirksame Tagprävention senken
die belegte Drohung.

Für bekannte Schadensfolgen und den bedingten einzelnen Treffer erhält
Defense ein erreichbares Zugendeziel in Höhe des wirksamen Schadens. Fünf
Karten überleben fünf Schaden. Defense bindet den schnellsten verlässlichen
Ziehpfad und bevorzugt bei gleichem Klickbedarf den günstigeren. Liegt das
Ziel über dem Limit, muss nach der Installation genug Grip übrig bleiben
oder ein gebundener Draw bis zum Ziel reichen. Die Prüfung berücksichtigt
Installationskosten, Grip-Verbrauch, verbleibende Klicks und sichtbare Draw
Taxes. Ist zuerst ein Zugendpuffer im Grip aufzubauen, stellt Defense die
genaue ansonsten erwogene Schutzinstallation für diesen Zustand zurück.
Paarung 917/R1/G4 D223 belegt die Reihenfolge bei der Wahl zwischen einem
Basisdraw und Armored Fridge. Nach der Installation bindet Defense den
benötigten Draw am neuen Zustand. Kann der Runner mit dem letzten Klick
durch die Basisaktion alle
Tags entfernen und liegt seine Hand bereits innerhalb des Limits, stellt
Defense eine Installation mit ausschließlich passivem Handlimitgewinn
zurück. Das höhere Limit füllt die Hand vor dem Corp-Zug erst mit einem
weiteren Draw. P862 G7/D20 prüft die Wahl bei drei Handkarten und einem Tag.
Eine sofort mögliche vollständige Tag-Entfernung
hat Vorrang, wenn sie den bekannten Gegenschlag abwendet.

Bei sofortiger optionaler Tag-Entfernung bindet die Spiel- oder
Aktivierungsaktion dieselbe gewählte Menge in `payload.removeTagAmount`,
`executionParameters.removeTagAmount` und `cardImplementationTagAmount`.
Bei einer Abweichung scheitert die Verarbeitung der Engine-Quote.
Die Semantik erhält auch eine explizite Nullauswahl als bekanntes Ergebnis.
Fehlende, negative oder gebrochene Mengen bleiben ungültig; der feste Modus
`amount` verlangt weiterhin eine positive Menge. Auswahl und Bewertung bleiben
bei `runner.defense_and_recovery` und den vorhandenen Planrouten. Es entsteht
kein nachträglicher Mengenentscheider. Bei einer
[erst nach vorausgehenden Effekten angebotenen Tagwahl](../card-rules/optional-tag-removal.md)
bindet derselbe Defense-Owner die größte aktuell angebotene kostenlose
Reduktion an `choose_tag_removal`, Action, Choice, Quelle und StateVersion.
Die Hand wird erst nach der tatsächlichen Ziehauflösung beobachtet; die
Spielaktion behauptet vorher keine gewählte Tagentfernung. Der
Payloadresolver übernimmt ausschließlich die Bindung des gewählten Steps.
Der akteursseitige DTO erhält die Mengenbindung und die unveränderte
Action-ID. Die Engine revalidiert das vollständige Angebot.

Bereits vor dem Ausspielen darf derselbe Defense-Owner eine spätere kostenlose
Tagwahl vorbereiten. Die vorhandene `RunnerDrawTaxQuote` quotiert dafür den
bezahlten geordneten Ressourcenpräfix und trägt `deferredTagRemoval` mit
Höchstmenge, Modus und Effektposition. Die Engine verwendet ihre bestehenden
Zahlungs-, Ressourcen- und Drawproduzenten. Der unterstützte Fall ist ein
abschließender optionaler On-Play-Effekt nach direkten Ressourcenwirkungen;
andere Reihenfolgen, Aufrufer und unterbrochene Zahlungen bleiben explizit
unbekannt. Der Nativeffekt und seine spätere Auswahl werden nicht simuliert.

`deferred-tag-removal.ts` lässt im bestehenden `clear_tags`-Step nur aktuelle,
bezahlbare Angebote mit vorhandenen Tags und ohne zusätzlich prognostizierte
Ziehsteuer-Tags zu. Die Vorbereitung erhält eine eigene gebundene Faktenzeile;
sie wird nicht als sofortige `tag.remove`-Semantik oder bereits vollzogene
Tagänderung verbucht. Der Step kennt nur die dazu passenden aktuellen
Aktionstypen und IDs. Nach jedem wirklichen Draw beziehungsweise jeder Antwort
bindet `choose_tag_removal` die frische Enginewahl. Ein leerer Stack schließt
die nützliche Tagwahl nicht aus. Fehlende, veraltete oder widersprüchliche
Quotes scheitern geschlossen mit strukturierter Diagnose.

`packages/ai/src/runtime/one-step-ahead.native.test.ts` beginnt für diese
Vorbereitung in der Hand und durchläuft auch den DTO-Pfad. Native Gegenfälle
prüfen mehrere Tags, leeren Stack, privaten Ziehersatz, unfinanzierte Steuern,
fehlenden Bedarf und Quote-Drift. Die gefundene sichere Präfixroute wird bis
zur wirklichen Entfernung ausgeführt. Eine zusätzliche kontrollierte
Fortsetzung prüft die bezahlten Ziehsteuern; sie beansprucht keinen frei
gewählten Spielkopf gegenüber einer günstigeren vorhandenen Tagaktion.

Eine freiwillige Informationsroute kann entfallen, wenn genau dieser Run den bekannten, mit
der Hand nicht abfangbaren Gegenschlag auslöst. Unmittelbare Siegoptionen
und konkrete Agenda- oder Scorefenster behalten ihre eigene Zuständigkeit.
Der gespeicherte Entscheidungspunkt D12 aus `match_e38d41799172088f` prüft
den Übergang zur Tag-Prävention. D61 aus `match_0d2aa0beed915b0d` prüft den
Basisdraw auf fünf Karten bei sichtbarem Finisher und verdecktem Tag-Auslöser.

Central und Remote lassen gezielte ICE-Entfernung und Bypass-Vorbereitung
erst mit derselben Grip-Zugendprüfung zu, die Defense für die aktuelle Action
verwendet. Das schließt eine optionale Vorbereitung aus, die mit dem letzten
Klick einen bereits erreichten Puffer unterschreitet. Ein bezahlbarer
Wiederaufbau und die exakt belegte Dringlichkeit einer Run-Action behalten ihre
Zulassung. Hat Defense eine Suche bereits aus Sicherheitsgründen klassifiziert,
übernimmt Coverage die Action nicht zusätzlich mit einer Suchablehnung. Ohne
aktive Sicherheitssperre bleibt die Ablehnung mangels Deckantwort bei Coverage.
Die drei nativen Zustände aus Paarung 745 prüfen ICE-Entfernung, Bypass und
Suchablehnung mit sowie ohne den aktiven letzten-Klick-Schutz.

Die Grip-Zugendprüfung zählt bei einer aktuell vom Engine-Angebot und der
kanonischen On-Play-Fähigkeit gebundenen Suche mit genau einem verpflichtenden
`search_stack_to_grip` oder `search_trash_to_grip` die zurückkehrende Karte. Das Ereignis verbraucht eine
Karte und gibt bei regulärer Choice-Auflösung eine Karte in den Grip. Die
Planbindung der konkreten Suchantwort bleibt bei Coverage. Paarung 759
G29/D50 belegt die gebundene Heap-Rückholung mit unverändert fünf Handkarten
nach der verpflichtenden Choice. Der Nachweis deckt
weder fakultative Suchen noch Installationen aus dem Stack oder unbekannte
weitere Effekte ab. Paarung 746 G31/D20 belegt die Grip-neutrale, gebundene
Suche. Im selben Zustand bleibt das Grip-verbrauchende Sabotage-Event gesperrt.

Ist bereits eine aktuelle Runroute ohne zusätzliche Vorbereitung konvertierbar,
erzeugt die Handquote einer anderen optionalen Informationsroute keinen globalen
P3-Ziehbedarf. Konkrete Agenda- und Scorebedarfe behalten ihre Vorbereitung.
Die allgemeine Schadensreserve, der Schutz flüchtiger Breaker und der bestehende
Handpuffer für einen ausführbaren Run mit hohem Risiko bleiben unabhängig davon
erhalten. Die gemeinsame aktuelle Konversionsprüfung wird vom Run-Service
geliefert; Defense eröffnet dadurch keine eigene Runwahl.
Die Konversionsprüfung zählt Archives nur bei sichtbarer Agenda oder nach der
bestehenden Zulassung für verdeckten Archives-Nutzen. Eine erreichbare
Archives-Pfadquote allein verdrängt keinen konkreten Handpufferbedarf.

Der Hint-Compiler leitet Trace-Abwehr auch aus dem typisierten Abbruch eines
erfolgreichen Traces ab (SP-765). Dieser Zweck erzeugt nur bei sichtbarer
Trace-Gefahr Installationsbedarf. Bestehende Tags oder bestätigter Net-Schaden
begründen dafür keinen Bedarf. Der aktive Handpufferpfad behält seine eigene
Bindung. Der Hint enthält keinen Linkbonus und ändert weder die Engine-Regel
noch die spätere Trace-Choice.

Die Tracequellen-Erkennung liest auch die geschlossenen exklusiven Modi der
aktuellen Engine-Subroutinenquote. Ein optionaler Trace zählt als mögliche
Quelle, nicht als sicher gewählte oder erfolgreiche Wirkung; alternative Modi
werden nicht addiert. `trace.source` und `corp_ice.trace_source` erhalten diese
Bedeutung auch im generierten Hint und Deckprofil. Aktuell deaktivierter
Kartentext erzeugt keine neue Tracequelle. Ein bereits begonnener sichtbarer
Trace bleibt dagegen erhalten, auch wenn seine Quelle durch die bezahlte
Überlastung in Wartung gelangt ist. Serverbezogener Run-Nutzen und allgemeine
Abwehrvorbereitung konsumieren dieselben Fakten.

Die persistente Funktionsprojektion trennt vier Fähigkeiten: den endgültig
erfolglosen Trace, das Aufheben eines erfolgreichen Traceeffekts, Basislink
und Linkbonus. Ein vorhandener Linkwert ersetzt keinen endgültigen
Traceabbruch. Reaktive Kosten oder Belohnungen erzeugen dabei keinen
unabhängigen Geld-, Zieh- oder Aktionsmotor. Der Funktionsgewinn ersetzt
weder den konkreten sichtbaren Abwehrbedarf noch die Finanzierungsprüfung.

Die Engine-Choice `v121.replacement.damage` kann eine ausdrücklich angebotene
Rettung aus der eigenen bekannten Grip enthalten. Der Defense-Owner bindet
sie vor der Payloadauflösung an exakte Quelle, Option, StateVersion und
LegalAction. Der Resolver validiert ausschließlich diese Bindung. Eine
unbekannte oder widersprüchliche Ersatzwirkung scheitert sichtbar; sie wird
nicht aus dem technischen Optionsnamen abgeleitet (SP-508).

Dieselbe Grip-Bindung umfasst eine von der Engine angebotene reaktive
Meat-Schadensersetzung mit Bad-Publicity-Konversion während des Corpzugs,
auch wenn der aktuelle Schaden noch nicht tödlich wäre. Die side-sichere
DTO-Projektion erhält deren semantischen Optionstyp; der Defense-Owner
verifiziert die eigene Quellinstanz und die kanonischen Präventions- und
Konversionshints, bevor er `replace_damage` materialisiert.
Der Resolver übernimmt nur diese aktuelle Bindung. Eine angebotene kostenlose
vollständige Ersatzwirkung benötigt keinen geratenen Schadenswert aus einem
technischen Choice-Namen. Unbekannte Ersatzwirkungen bleiben fail-closed.

Die gleiche Phase bindet angebotenen installierten Flatline-Schutz an die
bekannte eigene Rigquelle. Der DTO erhält dafür den semantischen Optionstyp
`flatline_replacement_installed`; das aktuelle Engine-Angebot belegt die
unmittelbare Flatline. Überleben hat Vorrang vor den dauerhaften Hand- und
Aktionsnachteilen. Gleichzeitige bekannte Grip-Ersatzwirkungen werden vor
installiertem Schutz gewählt, damit dessen dauerhafte Nachteile vermeidbar
bleiben. Der bestehende Defense-Owner bewertet und bindet die Option vor
Auswahl von Step und Route; der Payloadresolver revalidiert ausschließlich
Quelle, Optionsmenge, Action-ID und StateVersion. Native Prüfungen umfassen
auch Selbstschaden aus einem Prep, Ausführung, Replay und ungültige Quellen.

Ein angebotenes Backup für installierte, zum Trash bestimmte Programme
öffnet eine eigene Phase im bestehenden Defense-Owner. Die Engine markiert
die Ersatzwirkung mit der bekannten Hardware-Quelle. Im Folgefenster bindet
sie die geordneten Zieloptionen an dieselbe Quelle. Der Runner-DTO erhält
diese Fakten nur für den eigenen bekannten Rig. Defense bindet je Fenster
StateVersion, LegalAction, Quelle und konkrete Optionswerte. Gesicherte
Programme verlassen den Rig und können später über die Hardware auf die
Hand zurückgeholt werden. Der Payload-Resolver validiert die aktuelle Bindung
vor der Engine-Ausführung (SP-853).

Die Rückholung aus der Hardware hat einen eigenen LegalAction-Kopf. Die
Engine bindet die Instanz und Definition des obersten gehosteten Programms
mit derselben Reihenfolge wie bei der Ausführung. Der vorhandene
Entwicklungsplan für Rückholung prüft diese Quelle, den exakten Zielkopf
und die Handretention. Die Wahl bleibt an den aktuellen Stand gebunden.
Reicht der zusätzliche Handwert nicht, klassifiziert der Owner den Kopf
ausdrücklich als zurückgestellt (SP-855).

Der vertikale Owner liegt in `packages/ai/src/runner/defense-recovery/`.
`defense-signals.ts` bündelt Schutzinstallationen, Handpuffer, Tag-Clear-
Funding und Reaktionsreserve. `defense-plan-module.ts` besitzt Phasenwahl,
Funding-Revalidierung, Priorität und Materialisierung;
`runner-discard-choice-plan.ts` prüft vor der Kartenwertung die eindeutige
aktuelle Engine-Action, Choice-Version und vollständige Optionsmenge. Der
Resolver übernimmt die gebundenen Karten, sofern ihre unterschiedlichen
Optionen weiterhin auswählbar sind. `defense-dispositions.ts` priorisiert verfügbare
Schutzinstallationen gegenüber Statusbereinigung. Die Live-Runtime reicht
Funding-Suche und sofortige Run-Verwertbarkeit als zwei benannte Dienste
ein und koordiniert weiterhin die Ausschlüsse zwischen verschiedenen Plänen.
Gemeinsam benötigte Handpuffer-Fakten werden aus demselben Owner geliefert.

Hat der Überlebens-Handpuffer Vorrang vor einer nicht vollständig
finanzierbaren Tagentfernung, klassifiziert Defense auch eine grundsätzlich
geeignete, in dieser Phase aufgeschobene Schutzinstallation. Die Disposition
gehört zur aktuellen LegalAction. Eine unabhängig gebundene Route bleibt
ausführbar. Nach dem Ziehen bewertet Defense die Installation erneut.

Beschränkt die aktuelle Installationsphase ihre Köpfe auf konkret gebundenen
Tagschutz für den nächsten Korpzug, klassifiziert derselbe Owner andere
bereits bedarfsgerecht bewertete Schutzinstallationen als derzeit aufgeschoben.
Die tatsächlichen Phasenköpfe, unabhängig produktiv gebundene Angebote und
bestehende Dispositionen bleiben unverändert. Ohne diese Tagschutzbindung
werden die gewöhnlichen Schutzangebote wieder normal revalidiert.

Im eigenen Runnerzug begründet eine durch Zugriffsbeobachtungen bestätigte
Schadensstrategie mit einer öffentlich finanzierbaren tagabhängigen
Schadensoperation einen Vierkartenpuffer für die nächste Corpantwort. Unter
vier Karten wird dieser konkrete Vorbereitungsbedarf P3; bei vier Karten
bleibt er als Installationsreserve erhalten. Er behauptet weder die aktuelle
gegnerische Hand noch eine garantierte Tagquelle. Leere gegnerische Hand,
fehlende Liquidität, unbekanntes Deckpotenzial und reine Archives-Evidence
begründen diesen zusätzlichen Bedarf nicht. Stärkere aktuelle Terminal- und
Survival-Verträge bleiben erhalten.

Die gemeinsame Schadensbewertung trennt bekanntes Deckpotenzial von aktuell
installierten Quellen. Die virtuelle Rootliste von Archives enthält abgelegte
Karten; sie bleibt Deck-Evidence, erzeugt aber keine aktiven Schadens- oder
Tagquellen und keinen akuten Vierkartenpuffer. Tatsächlich vor Archives
installiertes ICE bleibt eine aktive Quelle. Ein erhaltenes Rezzustandsfeld
auf einer abgelegten Karte ändert ihre Zone nicht. Central und Defense
konsumieren diesen gemeinsamen Fact, ohne ihre Sicherheitszulassung zu umgehen.

Für den akuten Geldbedarf zur Entfernung eines Tags muss die Einnahmefolge
die vollen zwei Credits erreichen und den Entfernungsklick übrig lassen.
Ein einzelner Credit ohne ausreichende Folge begründet keinen akuten
Verteidigungsauftrag. Angebote mit null entfernten Tags ersetzen keine
wirksame Entfernung.

Vollständige aktuelle Tagentfernung berücksichtigt auch garantierte
Auszahlungen bereits installierter Banken. Die Quote reserviert einen
Entfernungsklick und zwei Credits je vorhandenem Tag; jede endliche Quelle
zählt höchstens einmal. Eine gleich schnelle gewöhnliche Einnahme bleibt
erhalten. Nur der bestehende Defense-Parent veröffentlicht diesen aktuellen
Bedarf. Er wartet mit einem exakten ResourceGap auf den ersten Bank-Support;
`runner.credit_bank` bleibt dessen einziger Auszahlungsexecutor. Nach jeder
Engine-Aktion werden Tagzahl, Geld, Klicks und Need neu gebunden. Fehlt die
vollständige Folge, bleibt die bestehende Überlebenspufferprüfung wirksam.

Ein eigener positiver persistenter Gefahrencounter hält den Defense-Parent
auch bei fehlender Bank offen (SP-335). Die kanonischen, aus
`runnerCounterEffects.removeCost` erzeugten Hints liefern eine typisierte
`counterRemoval`-Kostenquote; die KI liest keine technischen Target-Strings.
Fehlende oder widersprüchliche Quotes scheitern mit strukturierter Diagnose.
Der vorhandene Funding-Dienst bindet nur aktuelle LegalActions an diesen
Bedarf, einschließlich eines letzten Finanzierungsklicks für den folgenden
eigenen Zug. Aktive Tagentfernung und erforderlicher Handpuffer behalten
Vorrang. Discover, Assess und Materialisierung revalidieren Counter, Kosten,
Bank, StateVersion und Action-IDs. Die Entfernung selbst wird erst ausgeführt,
wenn ihre echte Engine-LegalAction vorhanden ist.

Kann der getaggte Runner vor bekanntem kritischem Schaden nicht alle Tags im
aktuellen Zug entfernen, erhält der Defense-Owner zuerst den erreichbaren
Überlebenspuffer. Er quotiert die vollständige Tagentfernung mit den wirklich
verbleibenden Klicks. Teilweise Tagentfernung darf den Puffer weder durch
Selbstschadensfinanzierung noch durch verbrauchte Draw-Klicks unterschreiten.
`requiredEndTurnHandBuffer` bindet die Finanzierungssuche an den Puffer nach
jedem tatsächlichen Zahlungsschritt. Während dieser Handpufferphase weist
Defense die legale Tagentfernung und persistente Gefahrencounter-Entfernung
ausdrücklich als zurückgestellt aus. Eine zugleich als aktueller
Handpufferschritt gebundene Mehrzweck-Action bleibt ausführbar. Nach jedem
Schritt werden Puffer und Bereinigungsphase erneut geprüft. Ein
vollständig bezahlbarer Tag-Clear bleibt ein eigener zulässiger Gegenfall;
ein Puffer oberhalb der Maxhand wird nicht als Schutz zum Zugende behauptet.

Öffentlicher Zugriffsschaden bindet seine Quelle über die tatsächlich
aufgedeckte `cardDefinitionId` des `access_card`-Ereignisses und dessen
ausdrückliches `damageResolved`. Der Runner-Actor macht den so aufgelösten
Schaden einer bekannten Corp-Karte nicht zu Selbstschaden. Eine aufgedeckte
Karte ohne Schadensauflösung oder eine Karten-ID in einer anderen Action
begründet diese Quellenbindung nicht. Vollständig verhinderter Schaden zählt
als Versuch, nicht als erlittenes Ereignis; Defense und Run-Owner konsumieren
denselben korrigierten Fact.

Vor einem terminalen Basisrun auf ein Remote kann der letzte dort beobachtete,
aufgelöste Net-Schaden einen zusätzlichen Gripplatz begründen. Die aktuelle
Root bleibt verdeckt und die physische Zugriffsroute muss vollständig
erreichbar sein. Der Puffer greift, wenn ein aktueller steuerfreier Basisdraw
genau die noch fehlende Handkarte liefert und genug Klicks für denselben Run
bleiben. Der bestehende Defense-Owner materialisiert den Draw. Der
Contest-Owner prüft die dann aktuelle Runroute erneut.

Für einen offenen Basis-Contest mit Standardrisiko reserviert derselbe Quote
eine zweite Handkarte, wenn ein Remote genau eine verdeckte, sichtbar
entwickelte Rootkarte ohne ICE hat. Die freie Route ist vollständig erreichbar
und hat keinen bekannten Pfadschaden. Der aktuelle Basisdraw muss ohne
Credit- oder Ziehsteuer eine Karte hinzufügen und den Basisrun noch im selben
Zug erlauben. Defense priorisiert diesen gebundenen Basisdraw auch unterhalb
des allgemeinen Drei-Karten-Richtwerts und erhält stärkere konkrete
Schadenspuffer. Die Identität der Rootkarte bleibt unbekannt.

Liegt ein gebundener Handpufferschritt hinter einer früheren Defense-Phase,
klassifiziert Defense seine derzeit nicht materialisierte Action ausdrücklich
als zurückgestellt. Der Handbedarf bleibt erhalten und wird nach der früheren
Phase erneut geprüft. Eine unabhängig produktiv gebundene Action desselben
IDs bleibt bei ihrem anderen Owner ausführbar; bestehende Unknown-Bewertungen
werden durch diese Phasendisposition nicht ersetzt.
Eine Mehrzweck-Action, die auch zum aktuell materialisierten Defense-Schritt
gehört, erhält keine Zurückstellung für ihren späteren Handpufferzweck. Die
Ausnahme folgt den tatsächlichen Kandidaten derselben Phase und nicht dem
Karten- oder Actionnamen.
Auch der generische Economy-Ausschluss konsumiert diese aktuelle Headbindung:
Ein zusätzlicher Creditgewinn verlangt keinen unabhängigen Geldbedarf, wenn
dieselbe Action aktuell den echten Defense-Handpuffer herstellt. Ein nur
späterer Handzweck, fehlender Stack oder bestätigte unsichere Drawroute
begründen diese Ausnahme nicht (SP-675).

Ist der gewöhnliche Basisdraw die einzige aktuelle Handpufferroute und würde
seine bereits sichtbare Steuer einen Tag erzeugen, darf Defense zuerst eine
passende Reaktionsreserve finanzieren. Die vorhandene Funding-Suche muss die
vollständige Finanzierung noch im selben Zug garantieren und einen Klick für
den Draw übrig lassen. Der Bedarf bleibt beim Defense-Parent und wird nach
jedem Schritt neu geprüft. Verdeckte Steuerquellen, nur bedingte Finanzierung,
andere unmittelbar nutzbare Handpufferrouten oder fehlende Folgekapazität
erzeugen diesen Vorbereitungsnachweis nicht. Die tatsächliche Steuerzahlung
erfolgt weiter ausschließlich über die spätere Engine-Choice. Der sichtbare
Quellenfact zählt ausschließlich bekannte gerezzte installierte Rootkarten.
Virtuelle Rootkarten in Archives sind entsorgt; ein erhaltenes Rezzustandsfeld
aktiviert dort keine Drawsteuer. Dieser Zonenfilter gilt auch für zusammengesetzte
Draw-Actions ohne eigenen Basisdraw-Steuerpayload. Der Scheduler darf einen
falschen Quellenfact nicht durch Aufheben der Unsafe-Disposition kaschieren.

Eine bei bestätigter oder kritischer Schadensgefahr tatsächlich taggefährliche
Draw-Action gehört auch dann nicht zur aktuellen Defense-Route, wenn sie zuerst
Tags entfernt. Die Zulassung jeder Defense-Phase respektiert dieselbe aktuelle
Unsafe-Menge. Eine solche Mehrzweck-Action darf die Finanzierung einer sicheren
Basis-Tagentfernung nicht als scheinbar bereits vorhandene Tag-Clear-Route
unterdrücken. Die Ausnahme für eine nur später zurückgestellte Handpufferwirkung
bleibt auf aktuell sichere Mehrzweck-Actions begrenzt; echte Draw-Tax-Gefahr wird
weder durch den Scheduler noch durch die aktuelle Phasenbindung aufgehoben.

Bei kürzlich erlittenem Corp-Schaden kann Defense einen steuerpflichtigen
Basisdraw als aktuellen Handpufferschritt zulassen. Dafür muss der Runner
bereits getaggt sein, die vollständige Tagentfernung muss im Restzug fehlen
und der Schadenpuffer muss mit den verbleibenden Klicks und Stackkarten
erreichbar sein. Bekannte aktive Schadensquellen, verfügbare Schutzinstallation
und ein unmittelbar nutzbarer sicherer Handzuwachs erhalten die Sperre.
Die Zulassung gilt für den aktuellen positiven Basisdraw. Neue Karten,
Steuerantworten und der verbleibende Bedarf werden nach jeder Aktion neu
gebunden. P731 G11 D63 belegt den Vierkartenpuffer gegen den anschließenden
Schaden. Die spätere Entscheidung über den Partieverlauf bleibt offen.
Ein Run-Reservequote mit gedeckten Credits und fehlendem Handpuffer wird als
Handbedarf ausgewiesen. Für eine konkrete erreichbare Agenda-,
Score-Threat- oder Informationsroute übernimmt der Defense-Owner den gequoteten Puffer, wenn
die nötigen Draws und der Run noch in denselben Zug passen. Nur für diese
gebundene Vorbereitung darf der temporäre Puffer über dem Cleanup-Handlimit
liegen. Fehlende Stack-Karten, Folgeaktionen oder Run-Credits lassen diese
Vorbereitung nicht entstehen; zusätzliche Credits ersetzen keinen Handbedarf.
Die wiederholte Draw-Quote begrenzt diesen gebundenen Bedarf deshalb nicht
auf das Cleanup-Handlimit. Sie quotiert die tatsächliche Handzahl vor dem
Run, ohne unbekannte Kartenidentitäten zu erzeugen. Defense verlangt weiter
eine danach zugelassene, positiv bewertete Route; unabhängige Letalität durch
zusätzlichen Core-Schaden und unvollständige Zieh-/Runhorizonte bleiben gesperrt.
Der native Zustand P701/D534 mit drei Core-Schaden, Handlimit zwei und zwölf
Stackkarten prüft den Draw statt weiterer gesättigter Liquidität sowie die
letzte-Aktion-, Leerstack-, Ziehsteuer- und veraltete-Action-Gegenfälle.

**Klasse:** `urgent_response`, `bounded_sequence` oder
`development_project`
**Rolle:** Urgent Response/Vordergrund
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Das Modul besitzt eine gemeinsame Threat-Priorisierung für:

- unmittelbare Flatline-Gefahr;
- Meat-, Net- und Core-Damage-Risiko;
- Tags und sichtbare Tag-Punish-Ketten;
- zu kleinen Handpuffer;
- relevante hostile Status-, Counter- oder Viruszustände, soweit die
  Rules Engine hierfür Runner-Aktionen anbietet;
- notwendige Damage-Prävention oder Recovery.

Der Installationsbedarf einer typgebundenen Prävention wird nur aus passenden
öffentlich belegten Schadensarten gebildet. Der allgemeine Handpuffer bleibt
gegen sämtliche belegten Schadensquellen aktiv; eine reine Net-/Core-Gefahr
erzeugt jedoch keinen Meat-Präventionsparent. Die kanonischen strukturierten
Hints liefern den Präventionsumfang, der bestehende Schadens-Fact-Service
filtert bekannte Quellen und öffentliche Schadensereignisse vor der
Bedarfsbildung. Der gemischte kanonische Scope
`prevent.meat_and_net_damage` umfasst ausschließlich Meat und Net, nicht Core.
Untypisierte Textsignale begründen keinen typgebundenen
Präventionsnutzen. Universelle Flatline- und Runprävention behalten ihren
allgemeinen Umfang; unbekannte Präventionshints scheitern sichtbar.

Erkennt derselbe Handconsumer eine passende Schadensprävention bereits als
akut, darf ihre aktuell bezahlbare Installation die allgemeine liquide
Aufbaureserve verbrauchen. Die generische Reserve erzeugt dann weder einen
zusätzlichen Finanzierungsschritt noch einen Ausschluss des Schutzkopfes.
Die Entscheidung verbleibt bei `runner.defense_and_recovery`; normale
Priorität, aktuelle LegalAction, tatsächliche Kosten, MU, Austauschverluste,
Tagbereinigung und terminale Routen werden weiterhin dort beziehungsweise
an ihren bisherigen Ownern geprüft. Ein bloßer Setupbedarf, eine unpassende
Schadensart oder fehlendes Installationsgeld erlaubt diesen Reserveverbrauch
nicht. Der Native-Gegenfall mit Wilsons gewöhnlichem Setup erhält seinen
ursprünglichen Run-Kopf und dessen Reserveprüfung.

Ein eigener, bereits zugelassener Zentralrun kann einen konkreten
Präventionsbedarf vor seinem Erfolgsfenster erzeugen. Der Central-Owner
verwendet dafür dieselben ausführbaren Routenwerte wie seine Materialisierung,
nicht nur die repräsentative Serverbewertung. Bei einem vollständig bekannten,
gerezzten Pfad und genau einem eigenen Erfolgstag vergleicht er die ganze
Installation samt tatsächlicher endlicher Präventionszahlung mit der normalen
Tagentfernung. Nur die günstigere, im selben Zug finanzierte Folge erhält
diesen Bedarf. Die erneute Runquote berücksichtigt beide verbrauchten
Handkarten, den bestehenden Handpuffer, Klicks, Pfadkosten und die Reserve vor
einem erst später ausgezahlten Ertrag. Eine bereits installierte gleich
günstige Antwort unterdrückt den zusätzlichen Aufbau.

Defense bleibt Installationsexecutor unter dem exakt gebundenen Central-Parent
und dessen aktuellem Need. StateVersion, Run, Installationsaction und eigene
Quellinstanz werden erneut geprüft. Der Scheduler erhält einen echten offenen
Präventionsbedarf; weder ein neuer Plan noch ein Prioritäts-Override entsteht.
Nach der Installation entscheidet derselbe Run-Owner aus den neuen LegalActions.
Die belegte Zulassung ist auf gewöhnliche P4-Zentralrouten begrenzt; terminale
Contests und aktuelle Überlebensarbeit werden dadurch nicht aufgeschoben.
Paarung 571 prüft zwei vollständige Originalzüge mit zwei zusätzlichen Credits
bei gleichen nachfolgenden Runs sowie die Handpuffer- und Kosten-Gegenfälle.

Die gebundene Runner-Discard-Choice erhält ihre Keep-Wertung aus demselben
Owner. Liegt fehlende Breaker-Abdeckung nachweislich nur im eigenen Stack,
erkennt die Wertung deren Suchzugang über die exakte Kartenbindung in
`ownDeckCapabilities.runner.searchAccess.tools`. Alte Rollenlabels und die
momentane Aktivierbarkeit im verpflichtenden Discard-Fenster sind dafür keine
Voraussetzung. Ohne passende Breaker-Suchfähigkeit oder bei bereits verfügbarer
Abdeckung entsteht dieser Keep-Bedarf nicht.

Hat der einzige installierte Breaker laut `breakerProfile` das Risiko
`program_trash_risk`, erhält die letzte identische Kopie im Grip den
Behaltewert eines noch fehlenden Breakers. Zusätzliche Kopien oder ein
weiterer installierter Breaker heben diesen Schutz auf. Die Abwurfwertung
berücksichtigt nur das eigene Rig und die jeweils verbleibende Hand.

Der Behaltebonus für eine aktuell unbezahlbare Economy-Karte schützt die
verbleibende Erholungskopie, nicht zugleich sämtliche gleichen Kopien in der
Hand. Überschüssige Exemplare behalten ihren gewöhnlichen Kartenwert und
Duplikatabschlag; sie verdrängen dadurch kein unmittelbar nutzbares
Pfadwerkzeug allein wegen ihrer Unbezahlbarkeit. Die projektierte Hand wird
nach jedem Abwurf erneut bewertet, sodass die letzte Kopie ihren Schutz
wieder erhält. Aktuelle Planbindungen und sofort nutzbare Liquidität bleiben
separate Erhaltungsgründe. Match 757024a15fb8ef47 D69 prüft die native
Defense-Choice einschließlich unveränderter Action-, Choice- und
StateVersion-Bindung; der Keep-Score-Gegenfall erhält die einzelne Geldkarte.

Sofort nutzbare Liquidität berücksichtigt dagegen das Einstiegskapital der
konkreten Geldkarte: Maßgeblich ist der Bestand nach ihren Kosten, nicht allein
der heutige Kontostand. Bei fünf Credits und einer spielbaren Einnahme mit
fünf Credits Kosten greift deshalb der bestehende Liquiditätsbonus. Der
historische D43 aus Match c0b46 verlor zuvor beide Kopien dieses Bonus durch
die pauschale Vier-Credit-Schwelle; der Defense-Owner behält nun die
finanzierbare Einnahme vor nachrangiger Technik. Unbezahlbare Einnahmen und
bereits ausreichende Liquidität erhalten dadurch keinen Sofortbonus.

Mögliche Phasen:

```text
assess_threats
prevent_terminal_damage
break_punish_chain
clear_tags
remove_hostile_state
restore_hand_buffer
install_prevention
return_to_preempted_plan
```

Prioritätsregeln:

1. unmittelbar terminale Gefahr verhindern;
2. eine sichtbare gegnerische Punish-Kette unterbrechen;
3. unvermeidbaren Damage durch ausreichenden Puffer überleben;
4. Tags oder hostile Zustände kosteneffizient entfernen;
5. Prävention für eine belastbar erwartete Gefahr aufbauen.

Das Modul darf auch entscheiden, nichts zu tun und dormant zu bleiben, wenn
kein materieller Threat vorliegt. „Tag vorhanden“ oder „Damage-Karte im
gegnerischen Deck möglich“ reicht nicht automatisch.

Die genaue Ordnung zwischen Tag-Clear, hostile-State-Entfernung,
Handkarten-Draw und Präventionsinstallation bleibt modulinterne
Verfeinerung.

Aktuelle Tagentfernung behält den von der Engine gelieferten Modus und Betrag
in beiden LegalAction-Projektionen des KI-DTO. Fehlende, nicht ganzzahlige oder
widersprüchliche Mengen scheitern mit einer strukturierten Semantikdiagnose.
Der Defense-Owner bewertet nur die tatsächlich vorhandenen entfernten Tags:
Eine Variante ohne tatsächliche Tagreduktion erhält keinen `clear_tags`-Step;
ihre Legalität allein belegt keinen Abwehrnutzen. Die konkrete skalare
Engine-Variante bleibt bis zur Anwendung im gemeinsamen Invocation-Vertrag
gebunden. Native Gegenfälle mit 0/1/2 Tags und umgekehrter Angebotsreihenfolge
führt `runner/defense-recovery/tag-removal-variants.native.test.ts`.
Eine Zwei-Tag-Quote zählt bei einem vorhandenen Tag einmal, bei zwei Tags
zweimal. Eine aktuell legale vollständige Bereinigung erfüllt auch den
gesamten Bereinigungshorizont; die Finanzierungsprüfung nur wiederholter
Basisaktionen darf sie nicht als unvollständig einstufen. Bestätigte
schadensgefährliche Drawsteuer bleibt ein Ausschlussgrund. Historische
Checkpoints mit damals verlorenen Mengen werden nicht still repariert;
gezielt rekonstruierte Gegenmodelle bleiben als solche bezeichnet.

Wenn eine notwendige Prävention oder Recovery nicht auf der Hand liegt, darf
das Modul planintern Draw-, Search-, Funding- und Installations-Steps
erzeugen. „Abwehr“ bezeichnet damit das Ziel, nicht nur eine aktuell
verfügbare Abwehraktion.

## 8. `runner.convert_run_window`

Eine unmittelbar auf den Run-Start folgende private Korp-Auswahl kann die
Reihenfolgeentscheidung des Runners unterbrechen. Die Fortsetzung erhält
Root und Executor nur bei passender Run-, Ereignis- und Planbindung mit
öffentlichem Zählereffekt zum Run-Start. Bei einer umgeleiteten
Agenda-Installation bindet die Speicherwahl den tatsächlichen Zugriffsserver,
die sichtbare Agenda, ihren Speicherpreis und den aktuellen Steal-Beleg.

Der stärkegebundene Rifle-Wurf verwendet ausschließlich die aktuellen
öffentlichen Engine-Fakten zu vier Erfolgsseiten und dem Verbrauch der
eigenen Stealth-Marker; der tatsächliche Wurf bleibt unbekannt. Die bestehende
Zulassung in `strength-bound-bypass-assessment.ts` wahrt bei höchstens einer
Handkarte die Reserve gegen möglichen Core-Schaden, obwohl die Engine die
bezahlbare Aktion weiterhin legal anbietet. Ein gepufferter sichtbarer
Agenda-Contest verlangt dagegen keinen pauschalen risikofreien Abbruch:
Ein sicheres End-the-Run ist kein Zugriff. Der reguläre Rifle-Test bindet
beide Handgrenzen an denselben aktuellen Run-Owner und prüft tatsächliche
Zahlung, sicheren Verzicht und im Erfolgszweig den nativen Wertungsgewinn.

Eine aktuelle kostenfreie Guthabenreservierung erfüllt keinen verpflichtenden
Installations-Run. Der vorhandene Run-Owner erkennt diese Abgrenzung nur
bei vollständig gebundener installierter Quelle, aktuellem No-click-Grant
und ausschließlich zugehörigen Pflicht-Run-Angeboten plus unverbindlichen
Zahlungsanweisungen. Freiwillige Bonus-Runs und echte Alternativaktionen
behalten ihre bisherige Bewertung. Die native Required-install-run-Regression
prüft Quellbindung, Pflichtabbau und erhaltene Klicks/Credits.

Zusätzlicher Netzwerkschaden je offener Subroutine kann auch einen Teilbruch
rechtfertigen. Die Engine kennzeichnet den gleichmäßigen Schaden eines
vollständig angebotenen Pakets mit `encounterUnbrokenNetDamageEach`.
Eine unabhängige Vollbruchpflicht bleibt unteilbar. Bei einem Bruch mit
Quellenverlust bestimmen das neu bewertete Rig, die verbleibenden
Markerbedingungen und `gripSizeAfterBreak` der tatsächlichen Projektion,
ob der Runner das Paket überlebt und weiterkommt. Die bloße Ankündigung
einer Rückgabe garantiert keine zusätzliche Handkarte.

Im letzten Encounter eines vollständig sichtbaren Forts kann eine aktuell
bezahlbare ETR-Unterbrechung Vorrang vor permanenter Schadensabwehr haben,
wenn die sichtbare Agenda das Spiel beendet, ihr gebundener Stehlpreis
gedeckt ist und die verbleibenden gedruckten Schadenspakete zusammen
überlebbar sind. Der Owner verzichtet nur in diesem belegten Fall auf die
Handreserve; er übernimmt weder unbekannte Zugriffe noch weitere ICE oder
ungerichtete Risiken. Bei einem bereits ausgelösten temporären Encounter
ist ausschließlich dessen alleinige Zusatzquelle als weiterer Root zulässig.


Beim verdeckten F&E-Schnitt vor einem Zugriff erhält der Runner nur die
zulässigen Anzahlen. Der aktuelle Runplan lässt die Reihenfolge bei
dieser verdeckten Wahl unverändert. Es gibt keine sichtbare Karte,
anhand derer er eine andere Position bevorzugen könnte. Der Owner prüft
die installierte Quelle mit `pre_access_rd_cut`, Run, Zustand, genaue
Choice und den vollständigen Bereich von null bis zur sichtbaren
Deckgröße. Maßgeblich ist das Zugriffsziel einschließlich einer
Umleitung. Die aktuelle Planfortsetzung bindet die gewählte Option
vor der Ausführung. Die getrennte private Umsortierung eines sichtbaren
Präfixes behält ihre eigene Bewertung.

Bei der verpflichtenden Ausgabenansage am Runbeginn bindet der Run-Window-Owner
den bereits begonnenen Run an die sichtbare gerezzte Quelle, die aktuelle
Engine-Action und deren vollständige Betragsoptionen. Der angesagte Betrag
deckt die quotierten Ausgaben des sichtbaren Pfads einschließlich des
angegangenen ICE. Eine bekannte Sperre oder eine mit den angebotenen Beträgen
unfinanzierbare Route führt zur Nullansage. Verdecktes ICE bleibt eine
Informationsgrenze und erhöht die Ansage nicht um hypothetische Preise.
Die Ausführung reicht die bewertete Option des Runplans weiter. Die Engine
verrechnet ausgegebene und verfallene Credits und öffnet das folgende Fenster.

Freiwillige Abwehr tragbaren Net-/Meatschadens muss die vollständige aktuelle
Begegnung und den gebundenen Restpfad finanziert lassen. Die gemeinsame
Festzahlungsquote umfasst harte End-the-Run-Routinen und gequotete
„zahlen oder Run beenden“-Routinen über alle Auflösungsgruppen. Sie
unterscheidet eine nachgewiesene Finanzierungslücke von einer nicht
zertifizierbaren Quote. Eine fehlende Unknown-ICE-Reserve bestätigt keinen
bezahlbaren bekannten Pfad. Der Owner verwirft die freiwillige Ausgabe bei
aktueller Unterfinanzierung oder verlorenem bekannten Vollpfad; bei genügend
Geld bleibt die Schadensabwehr zulässig. Normale Pump-/Breakaktionen vor
gemischten harten und zahlbaren End-the-Run-Routinen quotieren die tatsächliche
Action samt günstigster vollständiger Restzahlung; ein unnötiger Vollbruch
der zahlbaren Routine darf keine bezahlbare Fortsetzung sperren. Die
Pump-Projektion erhält die Engine-gequotete Encounter-Grenze.
Die nativen D153-Fortsetzungen prüfen Bank, Runstart, tatsächlichen Zugriff,
Handverlust, Ownerbindung und Replay am letzten ICE. Ein ausdrücklich
kontrollierter Budgetverlust nach finanziertem Runstart prüft denselben
Parent vor weiterem bekannten ICE und Replay ab diesem aktuellen Snapshot.

Die optionale Tagaufnahme gegen Credits beim ersten eigenen Runerfolg wird
über `run-window-optional-choices.ts` an den tatsächlichen Runursprung und
dessen Executor gebunden. `run-window-tag-credits.ts` prüft Quelle, beide
unabhängigen kanonischen Beträge, aktuelle Choice, Version und vollständige
Alternativen. Die side-sichere Eingabeprojektion erhält beide Beträge nur
für das aktuelle, eigene Engine-Angebot. Der vorhandene Owner bewertet die Auszahlung anhand aktuell
verfügbarer Restaktionen, öffentlicher Grundkosten der Tagbereinigung und
Schadensgefahr. Fehlende Bereinigungskapazität oder kritische Schadensgefahr
begründen einen ausdrücklichen Verzicht; mögliche spätere Zugriffsergebnisse
werden nicht als sichere Finanzierung angenommen. Der Payload-Resolver
übernimmt ausschließlich die exakt gebundene Auswahl. Die nativen Szenarien
in `packages/ai/src/runtime/an-open-tab.native.test.ts` prüfen Annahme
und Verzicht mit erfolgreicher Engine-Anwendung sowie Root-, Executor-,
Step-, Action-, Options- und Zustandsbindung.

Der Vergleich vollständiger aktueller Encounterzahlungen erhält die aktive
Breaker-Abdeckung vor weiterem unbekanntem ICE. Eine billigere Überlastung
verdrängt keinen aktuell zulässigen normalen Gesamtbruch, wenn nur dieser
die bisherige Abdeckung und den Reservevertrag desselben Runparents erhält.
Der Owner bewertet die Engine-gequotete Quellenabschaltung und das danach
verbleibende Rig; er errät keinen Typ des verdeckten Folge-ICE. Ohne eine
finanzierte erhaltende Alternative entsteht keine pauschale Sperre. Am letzten
ICE bleibt der günstigere Überlastungsbruch zulässig. Der gespeicherte
Checkpoint aus Match ebcb61d943a3c309 D101 prüft Auswahl, Root, Executor und
Route; der Gegenfall prüft die weiter zulässige letzte Überlastung.

Beim Zugriff zählt eine kanonische, bedingungsfreie und unbegrenzt wiederholbare
Korp-Hauptaktion mit genau einer Aktion als Kosten und ausschließlich
allgemeinem Creditgewinn als Aktionswirtschaft. Ihr Gewinn oberhalb eines
Basiscredits erhält einen begrenzten Trash-Impact von 900 je Netto-Credit.
Kartenverbrauch, weitere Preise, Bedingungen und Nutzungslimits begründen
diesen Wert nicht. Für diese profitable Wirtschaftsunterbrechung wird der
aktuelle Mindestkreditboden statt der allgemeinen gewünschten Aufbaureserve
verwendet; konkrete Parent-Reserven bleiben erhalten. Die native Regression
`action-economy-trash.native.test.ts` prüft Auswahl, Run-Owner, Zahlung und
Replay; `runner-access-trash-impact.test.ts` prüft Quellenverbrauch und
gebundene Reserven.

Ein bezahlter Post-Pass-Countereffekt verwendet denselben Run-Owner.
`currentPostPassCounterFacts` bindet die aktuelle Capability, Quelle, Ziel,
Run-ID, Version, Kosten und öffentliche Engine-Stärkequote nach dem
DTO-Durchlauf. Der Owner verlangt eine frische erhaltene Runreserve,
weiterhin bezahlbaren Zugriff und eine tatsächliche Stärkesenkung. Die
Counter bleiben ein bedingter Vorteil für spätere Begegnungen; die Bewertung
verspricht keinen weiteren Run oder garantierte Brecheinsparungen. Die
Kostenprojektion endet nach Zahlung an einer Engine-Fortsetzungsgrenze.
`tests/maintenance-window/cavitation/ai.native.test.ts` startet einen nativen
Runplan, wählt am wirklichen Post-Pass-Fenster und prüft Plan-, Step- und
Routenbindung sowie erfolgreiche Engine-Anwendung.

Angebot, Quote und Ausführung verwenden `availableRunnerRunCreditPool` und
`spendRunnerRunCredits` über `applyPostPassCounterTransition`. Die aktuelle
Runner-private `runnerRunActionQuote` enthält Zahlungsteilung, verbleibende
Runmittel und das nach Kosten und Effekt frisch abgeleitete
`RunnerRunContinuationBoard`. Ein offenes Zahlungsunterstützungsfenster bleibt
explizit unvollständig; Counter und Nutzungsbeleg entstehen erst nach Zahlung.
Der gemeinsame Zahlungsowner begrenzt Angebote auch auf einen vorhandenen
Run-Ausgabenbeleg. Dessen spätere Zahlungen und Fehlbetrag am Runende sind im
Continuation-Board noch nicht modelliert; `run_spend_limit` bleibt deshalb
ausdrücklich unvollständig. Die KI behauptet dafür keine erhaltene Reserve,
während die native Engine eine aktuell bezahlbare Aktion normal ausführt.
`currentPostPassCounterFacts`, die gemeinsame Kostenanalyse und die
Zugprojektion übernehmen den tatsächlichen allgemeinen Creditverbrauch.
`fundedRunContinuation` bewertet Counter und Derez im vorhandenen Run-Owner
mit dem gesamten Nachherzustand neu. Verbrauchte Bad-Publicity-, temporäre
oder gehostete Credits bezahlen den Restpfad nicht nochmals. Native Tests
prüfen reine und gemischte Zahlungen, unverbrauchte allgemeine Credits,
unzureichende Restpfadmittel, freie und abweichende mechanische Preise sowie
Route, Ausführung und Replay.

Ein kanonisch gebundener Post-Pass-Derez, der den Run fortsetzt und seine
Quelle in Wartung versetzt, wird getrennt vom Derez mit Run-Abbruch bewertet.
Der aktuelle Owner verlangt das gerade vollständig gebrochene, passierte ICE,
eine frische erhaltene Runreserve und weiterhin bezahlbaren Zugriff. Vor
weiteren ICE wird nur eine ICE-Quelle ohne Wirkung auf andere Karten
derezzed: Gedruckte Subroutinen und ausschließlich eigene Stärkemodifikatoren
verändern die verbleibenden ICE nicht. Das Entfernen der Quelle darf die übrige Pfadprojektion nicht
verändern. Andere Quellen bleiben bis zum abgeschlossenen Pfad zurückgestellt.
Nur ein sichtbarer Rezpreis
oberhalb der aktuellen Zahlung begründet bedingten Druck. Ein späterer
gegnerischer Rez wird nicht als garantiert angenommen. Die gemeinsame
Kostenprojektion konsumiert den exakt gebundenen Credit- und Wartungspreis
und endet an einer Engine-Fortsetzungsgrenze; sie verwendet die Quelle nicht
nochmals in einer erfundenen Folge. `currentContinuingPostPassDerezFacts`
bindet Capability-ID, Source, Ziel, Timing, Version und beide Kostenzeilen.

Ein gequoteter Break kann als Zusatzpreis seine installierte Quelle in
Wartung versetzen. Die aktuelle Action bindet Sourcepreis, kanonische
Capability, alle Zielindizes und Zustand. Ein einzelner Wartungsbruch kann
den Stärkenvergleich ausdrücklich auslassen; ein Gesamtbruch mit normalem
Stärkenvergleich benötigt dagegen die vollständig finanzierte Pumpfolge.
`currentMaintenancePumpFacts` bindet diese Vorbereitung an das aktuelle
Engine-Angebot und eine einzige vollständige Überlastungswirkung. Die
Pump-Vorprüfung berücksichtigt sie auch dann, wenn gewöhnliche Einzelbrüche
unbezahlbar sind. Stärkeignorierende Wirkungen rechtfertigen keinen Pump.

Die Pfadbewertung verbraucht die Quelle genau einmal, erhält ihre Rig- und
MU-Präsenz und übernimmt die Abschaltung in jede anschließende Rig-Projektion.
Ein überlasteter Breaker liefert keine weiteren Fähigkeiten. Gewöhnliche und
überlastende vollständige Zahlungen bleiben getrennte Pfadalternativen; ein
günstiger Gesamtbruch zertifiziert keinen weiteren Einsatz derselben Quelle
auf folgenden ICE. Die native Regression
`tests/maintenance-window/crowbar/ai.native.test.ts` prüft den unmittelbaren
Gesamtbruch sowie die vorgeschaltete Pumpfolge mit Plan-, Step-, Routenbindung
und tatsächlicher Engine-Anwendung.

Eine normal gewährte Hand-Programminstallation unmittelbar vor dem aktuellen
Encounter gehört diesem Run-Owner. Er bindet die installierte Wartungsquelle
getrennt vom tatsächlichen Handziel und bewertet den sichtbaren Restpfad.
Die [native Nachherprojektion](#nachherprojektion-der-vorbegegnungsinstallation)
berechnet sämtliche abhängigen ICE- und Rigfakten neu. Der
aktuelle Step-Projektor bindet Sourcepreis, Handverbrauch und Handlimitverlust
und verlangt danach einen frischen Engine-Frame. Unbelegte Installationsfolgen
oder Choices erhalten keinen erfundenen Pfadnachweis. Die Engine unterstützt
die normalen Installationsrouten unabhängig von dieser KI-Bewertungsgrenze.

Beim letzten bekannten ICE mit ausschließlich harten End-the-Run-Subroutinen
kann der Run-Owner den letzten Shell-Counter als Teil der vollständigen
Breakzahlung bewerten. Die Engine kennzeichnet dafür die aktuelle bezahlte
Action, wenn der öffentlich vorbereitete Breaker mit fester Stärke direkt ins
Rig kommt. Zusätzliche Kosten, eine Installationswahl und Installationsfolgen
sind in dieser Quote ausgeschlossen. Die KI vergleicht die vollständigen
Kosten und verbleibenden liquiden Credits mit den bereits bezahlbaren
Breakrouten. Der bestehende Runreservevertrag und das Budget eines
Informationsruns gelten auch für diese Zahlung. Paarung 898, G14 D268,
belegt denselben R&D-Zugriff für vier statt acht Credits.

Bei einem gebundenen terminalen Remote-Contest wird eine freiwillige
Breakzahlung gegen reine Tagfolgen oder eine Jack-out-Sperre aus dem
Encounter-Angebot genommen, wenn sie einen bezahlbaren, vollständig bekannten
Restpfad unfinanzierbar macht. Die aktuelle Continue-Action und die öffentliche
Encounterquote müssen die Wirkung bestätigen. Eine Bedingung zur
Zugriffssicherheit oder eine offen gebliebene Zahlung in der Restquote kann
die Einsparung nicht belegen. Paarung 898, Diagnoserunde 2 G24 D454,
belegt den Wechsel zwischen elf verfügbaren Credits und nur drei Credits
nach dem freiwilligen Break. Der bekannte Restpfad braucht dann mindestens vier.

Der Run-Owner berücksichtigt ausgelösten Folgeschaden bis zur nächsten
tatsächlichen ICE-Begegnung. Für deren Abschluss konsumiert er die
öffentlichen Felder `encounterContinue` und `passedIcePosition` aus der
AI-Projektion. Ein Passieren ohne Begegnung verbraucht den Effekt nicht.
Match ad373209 D114 belegt die Fortsetzung nach dem vollständigen Break
des Folge-ICE unter demselben Run-Parent.

Ein optionaler Post-Pass-Derez mit Run-Abbruch darf einen gebundenen
Mehrfachzugriff nicht verdrängen, solange dessen vollständiger bekannter
Pfadvertrag aktuell erhalten bleibt und der bestehende Abbruch-Owner keinen
Ausstiegsgrund feststellt. Der Run-Owner konsumiert dafür dieselbe
Risikoneubewertung wie bei der Fortsetzung. Fehlendes oder abgelehntes
Zugriffsziel, unbekannte Fortsetzungen und ein nicht finanzierter Restpfad
erhalten diesen Schutz nicht. Die native Paarung 704/D114 und ihr ausgeführter
Engine-Gegenast belegen den unnötigen erneuten Break nach einem Derez für
einen Credit Rezkosten; weder ein Karten-Sonderfall noch eine zweite
Auswahlstrategie ist erforderlich.

Bei gezielter Bypass-Vorbereitung bleibt die gegnerische Geheimwahl eine
unbeobachtete Antwort. Der Runner reserviert den kleinsten vollständigen
Creditverlust und bindet seine eigene Betrags- und ICE-Zielwahl an den
aktuellen Parent. Er leitet keine garantierte falsche Rateantwort aus der
eigenen KI-Schwierigkeit ab; eine einzige mögliche Betragshöhe eröffnet keinen
sinnvollen Bypass-Versuch. Die erfolgreiche Run-Fortsetzung entsteht erst nach
der tatsächlich beobachteten Antwort.

Der Run-Window-Owner bewertet einen kanonisch gebundenen
`private_look`-Zugriffsersatz im vorhandenen `access_start`-Fenster.
Ein kostenloser HQ-Blick ist zulässig und bevorzugt, wenn HQ nicht leer ist,
Archives vollständig bekannt und ohne Agenda sind und kein installierter
Root-Inhalt aufgegeben wird. Unbekannte Archives-Karten, bekannte Agenden
und leeres HQ behalten die reguläre Zugriffsroute. Dafür werden nur
PlayerView, aktuelle LegalAction und abgeleitete Fähigkeitseffekte verwendet.
Das anschließende reine Bestätigen des Schnappschusses besitzt keine eigene
strategische Wahl und läuft über `rules.window_resolution` mit der aktuellen
Action-, StateVersion- und Choice-Bindung. Die native Regression unter
`tests/maintenance-window/the-walls-have-ears/ai.native.test.ts` prüft beide
Entscheidungswege, die tatsächliche Engine-Anwendung und unveränderte
Entscheidungen bei abweichenden verdeckten HQ-Identitäten.

Bei einer sichtbaren Access-Umleitung bleibt der physische Run-Server im
Run-Root, in der ICE-Begegnung und in der Bewegungsbindung unverändert.
Nur im echten Engine-`access_start`-Checkpoint (Position am physischen
Server, aktuelle freie Rules-Fortsetzung auf den sichtbaren Access-Server
und exakt gebundene installierte Access-Start-Angebote) erhält der
Run-Window-Step denselben tatsächlichen Access-Zielserver wie seine
angebotenen Kandidaten. Der Engine-Pfad ohne ICE kann dabei noch
`approach_ice` melden, jedoch nicht an einer ICE-Position. Die vorhandene
Mehrfachzugriffsprüfung bewertet ihren Scope am gebundenen Access-Ziel statt
am physischen Fort. Die native Regression
`redirected-access-start.native.test.ts` prüft Archives→HQ, den gewöhnlichen
HQ-Zugriff, reale Zahlung, Verbrauch der Quelle, gelenkte Queue, Replay
sowie falsche oder veraltete Ziel-/Quellenbindung; eine echte Archives-ICE-
Annäherung bleibt physisch gebunden.

Ein erfolgreicher Vorzugriffs-Roottrash konsumiert die aktuelle Zielzahl aus
dem kanonischen Engine-Angebot. Der Produzent zählt nur die tatsächlich vom
Effekt erfassten Root-Karten; schützendes ICE ist kein zusätzliches Trashziel.
Ein Remote ohne Root-Karten bietet diese Fähigkeit nicht an. Die bestehende
Run-Window-Bewertung, Actionbindung und der erfolgreiche Runabschluss bleiben
erhalten. Paarung 667/D297 belegt einen Root und zwei verbleibende ICE; der
zugehörige ICE-only-Gegenfall darf keine nicht ausführbare Action erzeugen.

Die sichtbare Trace-Gefahrenquote konsumiert den vollständigen aktuellen
Zahlungsledger. Breaks prüfen und verbrauchen kompatible zweckgebundene Pools
und allgemeine Credits genau einmal; Trace-Gebote und Link-/Cancel-Zahlungen
verwenden ausschließlich ihren erlaubten Teilpool. Die Quote verändert den
Ledger des Aufrufers nicht. Nachfolgende ICE erhalten den tatsächlich
verbleibenden Ledger, keine erneut verfügbaren Recurring-Credits.

Bei einer optional vermeidbaren Folgegebühr vergleicht die Pfadquote beide
vollständigen Fortsetzungen. Ein nominell teurerer Break bleibt zulässig, wenn
er mit zweckgebundenen Credits den einzigen vollständig finanzierten Pfad
oder die kleinere allgemeine Finanzierungslücke erzeugt. Ein unbezahlter
Restpfad bleibt ein Fundingbedarf am bestehenden Runparent. Gebühren werden
nicht mit Breakercredits bezahlt und ein Teilbruch entfernt keine anderen
Wirkungen.

Bei reinen Programmverlust-gegen-Zahlung-Encountern quotiert derselbe
Run-Window-Owner auch die vollständige allgemeine Schutzzahlung. Wenn diese
den gebundenen Runreservevertrag verletzt, bleibt eine exakt finanzierte,
bereits zulässige vollständige Breakantwort mit erhaltener Reserve bevorzugt.
Ein offener Programmverlust ist ein sinnvoller Pumpzweck; günstige
zweckgebundene Breakercredits dürfen dadurch nicht vor der Ownerbewertung
ausgeschlossen werden. Fehlt eine solche fortsetzbare Breakantwort, bleibt der
bestehende Programmerhalt auch vor einem anschließenden sicheren Ausstieg
zulässig. Mehr Bargeld und leere zweckgebundene Pools sind getrennte Gegenfälle.
Native Paarung-691-Zustände vor und nach dem Coyote-Stärkebonus sichern Root,
Executor, Route und tatsächliche Engine-Zahlung ab.

Bei genau einer noch offenen reinen Run-Stärkefolge mit Engine-gequoteter
Post-Pass-Abwendung nimmt derselbe Run-Window-Owner auch diese vollständige
Zahlungsantwort in seinen Encounter-Kostenvergleich auf. Er budgetiert den
gebundenen Abwendungsbetrag aus allgemeinen oder zulässigen Run-Credits;
Breakercredits finanzieren diese Zahlung nicht. Aktuelle Action und Engine-
Belastung bleiben unverändert: Die nachfolgende reale Post-Pass-Action wird
beim bisherigen Owner neu validiert und gewählt. Nur eine finanzierte,
vollständig gebundene Antwort mit erhaltener Rootreserve erhält die gemeinsame
Kostenrangfolge. Fehlender Betrag, mehrere offene Wirkungen, andere
Subroutinentypen und Full-Break-Schadenspflichten liefern diesen Nachweis
nicht. Paarung 627/D329 belegt den Vergleich zwischen Break6 und Abwendung2
ohne Karten-ID-Sonderfall.

Die gemeinsame Runquote begrenzt die Reserve vor unbekanntem ICE auf das
verbleibende Ausgabenlimit der konkreten Runaktion nach dem bekannten Pfad.
Außerhalb dieses Limits liegende liquide Credits bleiben Eigentum des Runners,
sind aber keine Finanzierung für diesen Run. Ein höherer Kontostand allein
erfüllt diese Reserve daher nicht. Unbeschränkte Runs und vollständig bekannte
Pfade behalten ihre bisherigen Prüfungen. Paarung 591, G33 D271, belegt den
Unterschied zwischen zwölf verbleibenden liquiden Credits und nur einem im
Wilson-Run noch ausgebbaren Credit; die native Regression prüft die bestehende
Planbindung und Gegenfälle mit größerem Limit beziehungsweise ohne unbekanntes ICE.

Eine verpflichtende Credit-Loss-Auswahl nach einem erfolgreichen Run erhält
den bestehenden Run-Root und seinen Executor über die Zwischenresolution.
`run-window-successful-replacement-continuation.ts` validiert dafür die
unmittelbare ausgewählte Runbewegung, das lückenlose öffentliche Ereignis,
denselben erfolgreichen Run und Server sowie den exakten aktuellen
Engine-Choice-Vertrag. Erst dann wird das residente Portfolio auf dieses
Zwischenfenster fortgeschrieben. Eine anschließende Auswahl für Counter auf
vollständig gebrochenem ICE verlangt weiterhin ihren unmittelbaren gültigen
Vorgänger; alte Post-Run-Checkpoints werden nicht nachträglich legitimiert.
Die Counterziele bleiben beim vorhandenen Run-Owner, der Payload-Resolver
übernimmt nur die dort gebundenen aktuellen Optionen.

Vor einem tatsächlich unbekannten Remote-Zugriff prüft der vorhandene
Run-Abbruch-Owner bei höchstens einer Handkarte erneut die öffentlich belegte
kritische Schadensgefahr. Die nach der letzten ICE korrekt entfallende
Unknown-ICE-Reserve ist kein Nachweis eines sicheren unbekannten Zugriffs.
Nur die aktuelle legale Exit-Action darf ausgeführt werden; Parent, Executor
und StateVersion bleiben gebunden. Bekannte Agenda-/Score-Threat-Commitments,
größere Hände und bekannte Roots behalten ihre eigenen Bewertungen. Die
Prüfung identifiziert keine verdeckte Falle und ersetzt keine allgemeine
mehrzügige Handvorbereitung.

Die bereits geltende kritische Unknown-Access-Grenze wird auch vor dem
Runstart in der gemeinsamen Reservequote berücksichtigt. Ein ICE-freier Pfad
hebt diesen Zugriffspuffer nicht auf. Runstart und aktuelles Exit-Fenster
verwenden denselben Schadensfakt; Runaktionen mit Kartenverbrauch verwenden
dabei die projizierte eigene Handgröße. Bekannte Agenda-/Score-Threat-Ziele
behalten ihre bestehende Ausnahme. Die Quote führt den fehlenden Puffer an die
vorhandenen Defense-/Fundingowner zurück, statt Aktionen für einen bereits
vorher absehbaren sofortigen Abbruch zu verbrauchen. Zwei Handkarten erfüllen
diese konkrete Exit-Grenze, zertifizieren aber keine generell sichere
Zugriffsfolge. Native Paarung-578-Zustände sichern Runzulassung, Ownerbindung,
aktuellen Abbruch und Wiederfreigabe nach Handaufbau ab.

Beim aktuellen Zugriff lässt derselbe Owner einen normalen kostenlosen
Agendasteal gegenüber dem Trash derselben sichtbaren Agenda dominieren:
Beide entfernen die Agenda aus dem Zugriff der Corporation, der Steal erhält
zusätzlich den eigenen Agendaertrag und verbraucht keinen Virus-Trash.
Der Ausschluss bindet die tatsächlich angebotene Steal-Action an Quelle,
Timing und StateVersion, positive sichtbare Agendapunkte sowie fehlende
Kosten, Ziel- und Choice-Anforderungen. Bezahlte Steals und besondere
Zugriffsersetzungen erhalten diesen Dominanznachweis nicht. Es entsteht
weder ein Kartenbonus noch ein terminaler Punkteschätzer oder zweiter Chooser;
die Engine entscheidet weiterhin über Punkte, Ersatzwirkungen und den Sieg.

Engine-gequotete Counter-Zugriffsersetzungen behalten `counterSide`,
`counterType` und `counterDelta` in der positiven LegalAction-DTO-Projektion.
Die daraus erkannte Semantik `runner.access_replacement_counter` gehört zur
Run-Window-Klassifikation und zum entsprechenden Turn-Planner-Ownervertrag.
Diese Zuordnung erzeugt weder eine neue Action noch einen Aktivierungsbonus:
Solange die endliche Counter-/Purge-/Folgewirkung gegenüber dem vollständigen
verlorenen Zugriff nicht bewertet ist, weist die vorhandene lokale Assessment-
Diagnose die Ersetzung ausdrücklich als nicht zugelassen aus. Der normale
Zugriff behält seine unabhängig gebundene Route.

Die aktuellen Engine-Reaktionen zum Aufdecken oder Beenden des Ansehens einer
angefahrenen ICE sind keine neuen Runstarts. Die Runaction-Projektion grenzt
sie anhand von `approachIceExposeDecision` beziehungsweise
`approachIceExposeViewDecision` ab. Die Make-run-Hints des ursprünglichen
Events verleihen seiner späteren Reaktion keine zweite Runbewertung.

Nach dem planselektierten Aufdecken übernimmt dieser Run-Owner die unmittelbare
Engine-Continuation „Ansehen beenden“. Die KI-Eingabe erhält die skalaren
Engine-Fakten `approachIceExposeViewDecision` und `approachIceExposeJackOut`.
Der Owner prüft ausgewählte Aufdeckerinnerung, lückenlosen letzten Ereignis-
Übergang, Root, Run, Server, Quelle, ICE und aktuelle StateVersion. Ohne diese
Bindung scheitert das Fenster strukturiert. Bestehende Safety- und Reserve-
Abbruchgründe haben Vorrang vor der Fortsetzung. Die Continuation zertifiziert
keine erfundene Rez- oder Encounterquote; neue LegalActions bleiben die
Autorität für den folgenden Encounter.

Eine während des Runs angebotene Stack-Programmsuche mit normaler Installation
gehört zum gebundenen Run-Owner. Bei einer aktuellen reinen ETR-Coveragelücke
quotiert `run-window-program-search.ts` die kanonischen eigenen Stackantworten,
den Source-Trash, tatsächlich freigemachte MU sowie Installations-, Encounter-
und Restpfadkosten einschließlich zweckgebundener Credits. Eine Antwort wird
nur zugelassen, wenn sie die Lücke schließt und den aktuellen Runreservevertrag
erhält. Gehostete Quellen und notwendige weitere Opfer werden nicht als freie
MU behauptet. Fehlende Coverage-/Kostenfakten bleiben explizite Ausschlüsse.

Der gewählte Runstep bindet die konkrete Suchaction, Quelle, Zieldefinition,
Run-ID, Server und StateVersion. Die unmittelbare Engine-Suchchoice erhält
denselben Root und Executor; ihr Resolver übernimmt ausschließlich das vorher
gebundene Ziel aus den tatsächlichen privaten Optionen. Eine andere Quelle,
Version, Route oder unpassende Installationsquote scheitert fail-closed. Die
Suchchoice bildet die Informationsgrenze; Pump-, Break- und weitere Runactions
werden anschließend aus neuen LegalActions materialisiert.

Die bekannte Pfadquote erhält bereits bezahlte einzelne Subroutine-Breaks mit
ICE- und Subroutine-ID. Nachgelagerte Schadens- und Handreserveprüfungen
rechnen diese Wirkungen nicht erneut an. Unbezahlte Subroutinen derselben
ICE bleiben wirksam; ein Teilbruch bescheinigt keinen vollständigen Bruch.

Die Engine-Begegnungsquote und ihre Kostenconsumer erhalten die signierte
öffentliche Breakerstärke auch unter null. Der Pumpbedarf beginnt bei dieser
tatsächlichen Stärke; eine fehlende Zufallsstärke ist keine zusätzliche
Nullstärke. Nach einem bereits aufgelösten Zufallswurf gilt die aktuelle Stärke
einschließlich ihrer signierten Anpassung, nicht der unveränderte Würfelwert.
Nur ein noch offener Wurf verwendet weiterhin seine ausdrücklich bedingte
Erwartungsquote. Eine so erkannte Finanzierungslücke bleibt beim bestehenden
Runparent und seinen Wirtschafts- beziehungsweise Coverage-Executors.

Eine aktuell unbezahlbare bekannte Route wird zusätzlich mit genau der
fehlenden Finanzierung gequotet. Entfernt diese finanzierte Folge den Schaden
durch tatsächliche bezahlbare Breaks, veröffentlicht die aktuelle Route
einen Finanzierungsbedarf statt eines Handpufferbedarfs. Die hypothetische
Finanzierung macht den aktuellen Run nicht ausführbar; unvermeidbarer Schaden
und unabhängige Handreserven bleiben erhalten.

Die Konsequenzprüfung des aktuellen Encounters verwendet ausdrücklich noch
ungebrochene Subroutinen. Auch ein kostenloser legaler Break wurde vor seiner
Engine-Ausführung noch nicht durchgeführt. Eine notwendige aktuelle
Schadensmitigation bleibt deshalb unter dem vorhandenen Run-Owner ausführbar,
wenn der spätere Zugriffspfad blockiert ist. Die Breakauswahl prüft weiterhin
konkrete Ziele, Zahlung und die wirklich benötigte Überlebensreserve.

Bei direktem Schaden vor einer späteren Break-Sperre quotiert der Pfaddienst
beide Fortsetzungen: vollständige Mitigation mit gemeinsam bezahlter
Encounter-Stärke sowie Zugang mit ausdrücklich verbleibendem Schaden.
Aufgeschobener Schaden darf weder aus der Kostenquote noch aus dem
Handbudget verschwinden. Die Finanzierung verwendet den vollständigen Pfad
mit ihrem garantierten Budget; ein tragbarer günstigerer Schadenspfad bleibt
ohne unnötiges Darlehen zulässig.

Erzeugt erst eine ungebrochene äußere Subroutine eine innere Zugriffssperre,
bleibt die fehlende Breaker-Abdeckung an dieser Quell-ICE gebunden. Der
Pfaddienst vergleicht die bekannte Fortsetzung mit und ohne Wirkung auch dann,
wenn der Quellbreaker fehlt. Eine unabhängig unüberwindbare innere ICE behält
ihren eigenen Bedarf; ohne betroffene Folge-ICE entsteht kein künstlicher
Coveragebedarf. Ein vorhandener, aber unbezahlbarer Quellbreaker bleibt eine
Finanzierungslücke.

Die Engine projiziert bereits aktivierte Encounter-Gebühren öffentlich als
`run.encounterTaxForFutureIce`. Restpfad-, Pump-, Break- und Risikoprüfungen
erhalten diesen Wert auch durch die KI-Eingabeprojektion. Diese verwirft
negative, nichtganzzahlige oder nichtendliche Gebühren sichtbar. Die Prüfungen
übernehmen diesen Fakt und bezahlen ihn vor jedem verbleibenden bekannten
Encounter aus allgemeinen beziehungsweise Run-Credits. Der Eintritt zum
aktuellen Encounter ist bereits bezahlt; unbekannte oder umgangene ICE
erhalten dadurch keine erfundene Encounter-Quote. Zusätzliche noch
ungebrochene Gebührenquellen werden weiterhin in ihrer Pfadreihenfolge
addiert. Eine bloß vergessene Gebühr darf keine neue Reserveverschlechterung
und keinen sofortigen Run-Abbruch vortäuschen.

Die Informations-Neubewertung des laufenden Encounters konsumiert die
exakten offenen Subroutine-IDs der aktuellen Engine-Continue-Action. Die volle
Kartenquote beschreibt weiterhin das ICE; bereits gebrochene oder aufgelöste
Subroutinen dürfen aber nicht erneut als Restkosten, Schaden oder Pfadsperre
zählen. Die übrigen ICE behalten ihre vollständigen Quotes. Fehlende oder
widersprüchliche IDs scheitern am bestehenden Rules-Contract fail-closed.
Während eines Zahlungs-/Choice-Unterfensters ohne Encounter-Continue bleibt
der gebundene Parent bis zur erneuten Engine-Fortsetzung erhalten.

Im unmittelbar gebundenen Expose-Betrachtungsfenster konsumiert derselbe
Run-Owner die aktuelle Engine-Rezquote und feste Post-Rez-Runquote von
`run.approachedIce`. Ist das bekannte ICE jetzt finanzierbar und sein nicht
bezahlbar brechbarer Schaden tödlich, erhält der angebotene kostenlose
Jackout Vorrang vor `finish`. Root, Run-Executor und Zustandsbindung bleiben
erhalten. Nicht finanzierbares Rez, verkraftbarer Schaden, vorhandene
Prävention und ein finanzierter installierter Breaker erzeugen diesen
Abbruchgrund nicht. Sichtbarer Support für Rez während des Runs bleibt ein
mögliches Rez-Potenzial. Eine notwendige fehlende oder veraltete feste Quote
scheitert strukturiert; variable Rezentscheidungen bleiben beim bestehenden
Variablen-/Risikovertrag und werden hier nicht geraten.

### Vertikale Implementierung

[`runWindowModule`](../../../packages/ai/src/runner/run-window/run-window-plan-module.ts)
ist der Einstieg in `runner/run-window/`. `run-window-discovery.ts` bildet
die aktuellen Fenster aus dem gebundenen Runursprung und den bewerteten Actions.
`run-window-assessment.ts` besitzt Zulässigkeit, Risiko-Revalidierung,
Encounter- und Accessbewertung sowie die exakte Phasenroute.
`run-window-dispositions.ts` veröffentlicht planlokale Ausschlüsse unter
Erhalt bereits ausführbarer Remote-Routen.

Aktuelle positionsabhängige Breakerstärke konsumiert die öffentliche Engine-
Geometrie `iceGeometry`, keine Identitäten verdeckter ICE und keinen
erinnerten Runpfad. Die installierte Form trägt `outerIceCount`; eine
gebundene temporäre Begegnung hat keine installierte Außenbeziehung.
Fehlende Geometrie bleibt von beiden Fällen getrennt. Ein Gruppenbruch mit frei wählbarer nichtleerer Teilmenge
behält die exakten aktuellen Subroutinen-IDs; der Fähigkeitspreis fällt pro
Benutzung an, normale Zuschläge pro gebrochener Subroutine. ICE-Stärke ist
vorzeichenbehaftet und wird auch in sichtbaren Quotes nicht auf null begrenzt.
Eine angebotene reine aktuelle ICE-Stärkereduktion mit Selbsttrash erhält ihre
Quelle, Zielkarte, Run-, Zustands- und Kostenbindung sowie das tatsächliche
Rig-/ICE-Ergebnis vom bestehenden Engine-Resolver auf einer isolierten Kopie.
Der Run-Window-Owner vergleicht damit vollständige aktuelle Breakzahlungen und
erhält die bisherigen Runreserven und Fortsetzungsgrenzen. Er verbraucht die
Quelle nur bei einem konkret nachgewiesenen aktuellen Zahlungsvorteil; fehlende
Quotes oder unbekannte Folgefunktionen sind kein behaupteter Nutzen. Nach der
echten Action erzwingt die Engine-Fortsetzung neue aktuelle Angebote und Inputs.
Der bestehende Entwicklungsowner für verbrauchbare Stärkeunterstützung darf die
kanonische reine Selbsttrash-Reduktion als begrenzten Vorrat für eine spätere
Begegnung vorbereiten. Ein tatsächlicher pumpender Breaker, MU und Reserven
bleiben Voraussetzung; die Option ist kein heutiges Guthaben oder garantierter
späterer Zahlungsvorteil.

`run-window-origin.ts` erhält Root, Parent, Zugriffsreserve und
Informationsgrenzen. Die Dateien `run-window-*-continuation.ts` sowie
`run-window-selected-origin.ts` und `run-window-choice-binding.ts` binden
Runstart, Zahlungen, Breakerfolgen, Trace, Vacuum Link und die zugehörigen
Choices an die ausgewählte Action und StateVersion. Vor dem Speichern
eines Ursprungs aus einer Planroute müssen LegalAction, Timingpunkt,
StateVersion und Step-Bindung übereinstimmen. Der Owner konsumiert
eng typisierte Dienste aus `run-window-services.ts`; er importiert keinen
Runtime-Dispatcher und keine Planregistry zurück.

Ein tatsächlich gewähltes gedrucktes Run-Event mit kanonischem
`make_run_each_data_fort_sequence`-On-play-Effekt eröffnet den ersten Run
unter derselben Root-/Executor-Bindung. Der Ursprung wird bei Auswahl der
exakten Handinstanz, aktuellen LegalAction und passenden Capability
persistiert, nicht erst am späteren Encounter. Die gebundene optionale
Run-Choice verwendet wie bisher die lückenlose Engine-Ereigniskette;
fehlende oder fremde Ursprünge bleiben fail-closed. Die Auswahl der
Mehrfort-Sequenz und der konkrete Restart-/Abbruchentscheid bleiben bei
ihren bisherigen Fachownern.

Die Vacuum-Link-Fortsetzung erhält auch die bereits vom Runstart-Owner
zertifizierten obligatorischen Runstart-Choices. Deren Ereignisse liegen nach
der ausgewählten Runstartaktion und höchstens am gespeicherten
`continuedThroughStateVersion`. Der fortgesetzte Run behält dieselbe Root,
denselben Executor, Lease, Server und die lückenlose StateVersion-Kette.
Eine beliebige spätere Choice, ein fremder Actor/Server oder ein fehlendes
Runstart-Zertifikat wird dadurch nicht als Runfortsetzung zugelassen.

Die Runstart-Reihenfolge bindet auch die eng abgegrenzte Kombination aus
genau einem noch offenen kanonischen Stärkewurf und einer oder mehreren
reinen, voneinander unabhängigen Ressourcen-Selbstentsorgungen. Der Payload-Resolver gibt die exakte sichtbare
Würfelquelle zuerst zurück; die Engine führt die verbleibende Pflichtfolge
aus; weitere gleichartige Pflichtquellen behalten ihre bisherige gebundene
Reihenfolge. Keine KI-Zufallsprobe, keine neue Planwahl. Jede Ressourcenquelle muss
offen liegen, ungebunden sein, darf keine gehosteten Karten oder eigene
Leave-Play-Folge haben und muss vollständig kanonisch als bedingungsloser
Selbsttrash beschrieben sein. Abweichende Mischungen (insbesondere mehrere
noch offene Würfelquellen in einer Mischung) bleiben geschlossen.
Beide nativen Reihenfolgen sind für diesen Fall in ihren Spielfolgen geprüft;
Chronikreihenfolge und Aktionshash dürfen sich unterscheiden.

Der Adapter `runner-access-trash-impact.ts` bindet die gemeinsame fachliche
Trashbewertung unter `access/` an die angebotene Action und deren Kostenquote.
Kann eine gerezzte, entwickelbare Karte in der Hauptphase der Corporation
alle eigenen Entwicklungsmarker für Aktionen auf eine andere Karte übertragen,
bewertet der Runner auch bei leerer Karte die Möglichkeit, sie erneut zu
entwickeln. Bereits vorhandene Marker zählen separat. Die Bewertung setzt
weder eine verdeckte Agenda noch eine unmittelbar mögliche Wertung voraus.
Runpfad-Analyse und Fakten bleiben geteilte Dienste. Die Wahl des ursprünglichen
Central-/Remote-Ziels bleibt beim jeweiligen Root-Owner; Prioritäten,
Entscheidungsregeln und die 25 registrierten Module bleiben unverändert.

Ein Run mit unbekanntem verbleibendem ICE bindet die beim Start akzeptierte
side-sichere Risiko- und Reservequote an seine Root-Planinstanz. Das gebundene
`runner.convert_run_window`-Leaf quotiert denselben Vertrag an jedem
Jack-out-Fenster mit dem verbleibenden ICE, aktuellem Credit- und Handpuffer
sowie dem aktuell sichtbaren Corp-Rez-Potenzial neu. Erst eine materielle
Verschlechterung gegenüber dem akzeptierten Startvertrag begründet eine
Jack-out-Präferenz; ein unveränderter Grenzfall erzeugt weder einen neuen Plan
noch eine zweite Entscheidungsautorität.

Auch das Encounterbudget einer Informationsprobe konsumiert diese aktuelle
Reservequote. Die akzeptierte Startquote bleibt der Vergleichsmaßstab für
Risikoänderungen; ihr ursprünglicher Creditbetrag ist keine dauerhafte Sperre.
Die gemeinsame bekannte Pfadquote rechnet auch Engine-gequotete
Zahl-oder-Programmtrash-Subroutinen ein, solange tatsächlich ein installiertes
Programm geschützt werden muss. Sie vergleicht die konkrete Zahlung mit dem
vollständigen finanzierbaren Break und verbraucht dieselben zweckgebundenen
Pools und gültigen Stärkezustände über den gesamten Pfad. Ohne Programme
entsteht keine Schutzgebühr. Eine fehlende oder ungültige Zahlungsmenge
scheitert sichtbar; ein ungeplanter Programmverlust wird nicht als kostenloser
Zugang angenommen. Startreserve und Restpfad verwenden denselben Dienst.
Sinkt die gequotete Reserve nach neu aufgedecktem ICE oder ausgegebenen
Corp-Rez-Credits, darf derselbe Parent den bezahlbaren bekannten Restpfad
fortsetzen. Sichtbare Rez-Unterstützung bleibt in der aktuellen Quote erhalten.
Fehlt deren erforderliche Risikobasis, bleibt die bestehende strukturierte
Fail-closed-Bewertung des Run-Owners zuständig.

Die Restpfadquote verwendet die Engine-gequotete Stärke nach dem aktuellen
Encounter. Bei einem bereits öffentlich aufgelösten Zufallsbreaker bleibt
der beobachtete Würfelwert dabei unverändert; die signierte aktuelle
Stärkeanpassung wird auf die quotierte Encounter-Grenzstärke bezogen. Auch
ein zusätzlich finanzierter, fortgeltender Pump erhält diese Konsistenz.
Eine widersprüchliche eingehende öffentliche Stärke scheitert sichtbar,
statt durch einen Ersatzwert repariert zu werden (SP-596).
Vor Ausgaben gegen ausschließlich verbleibende ETR-Subroutinen
prüft derselbe Owner außerdem den vollständigen Pump-/Breakpreis gegen den
gebundenen Fortsetzungsvertrag. Erhält der danach verbleibende bekannte Pfad
die akzeptierte Reserve nicht mehr, lässt der Owner die reine ETR auflösen,
statt zunächst zu bezahlen und im folgenden unveränderten Fenster abzubrechen.
Bereits gebrochene Subroutinen werden nicht erneut bezahlt. Die Zahlung führt
zweckgebundene Pools und über den Encounter hinaus gültige Stärke fort.
Dieselbe Reserveprüfung gilt für den vollständigen Break eines reinen Markers,
der Schaden erst beim nächsten Encounter auslösen kann. Ohne aktuelle
Full-Break-Pflicht, Jack-out-Sperre, Ausstiegsgebühr oder zusätzliche aktuelle
Wirkung kann der Run-Owner den Marker kostenlos auflösen und im folgenden
Fenster aussteigen. Vor einem optionalen bezahlten Break quotiert er deshalb
den ganzen Break samt zweckgebundenen Pools und bekanntem Restpfad gegen den
bisherigen Rootvertrag. Paarung 661/D267 belegt den vorher bezahlten Break mit
anschließendem Abbruch sowie die günstigere echte Enginefolge. Ein größerer
finanzierter Vorrat und Jack-out-Sperren behalten den bisherigen Schutzpfad;
aktuelle Schäden und gemischte Encounter erhalten diese enge Freigabe nicht.
Die Engine projiziert dafür `run.afterEncounterJackOut` mit den öffentlichen
Sperren nach Encounter-Duration-Cleanup und dem kanonischen gesamten
Jack-out-Aufpreis, einschließlich laufender Active-ICE-Gebühr. Die Quote ist
keine Garantie einer zukünftigen Action. Der DTO kopiert sie ausdrücklich;
ohne diese vollständige Quote greift die neue optionale Markerprüfung nicht.
Historische Checkpoints bleiben unverändert und werden durch ausdrücklich
benannte Current-Engine-Companions sowie den exakten Seed-Replay ergänzt.
Bei mehreren finanzierbaren Antworten gegen reine ETR bewertet derselbe
Run-Window-Owner den vollständigen aktuellen Pump-/Breakpreis und einen
vollständig bekannten reinen ETR-Restpfad. Die gemeinsame Pfadquote erhält
zweckgebundene Pools und gültige Pumpstärke. Die Rangfolge bevorzugt danach
verbleibende liquide Credits und bei gleichem Cashverbrauch die geringeren
gesamten Nominalkosten. Ein einzelner billiger Pump zertifiziert keine
günstigere vollständige Folge. Unbekannte innere ICE, gemischte Wirkungen,
konditionale Folgen oder die Liquidation einer Zahlungsquelle liefern keine
gleichwertige reine ETR-Kostenrangfolge.
Ein bereits durch einen tatsächlichen Break gebundener Selbsttrashcheck nach
dem Passieren ist am innersten ICE dagegen eine gemeinsame Folge aller
vollständigen Antworten. Die Engine projiziert seine öffentlichen Quellen
für den aktuellen Encounter; der DTO erhält diese Bindung. Die lokale
Zahlungsquote darf dann denselben Breaker erneut zum günstigeren vollständigen
Break einsetzen, ohne einen zusätzlichen Check anzunehmen. Das zertifiziert
weder den Erhalt des Breakers noch einen sicheren inneren Folgepfad. Neue
Checks, fremde Quellen und verbleibende innere ICE behalten die bisherige
konditionale Bewertung. Der native Checkpoint aus Paarung 618/D238 und zwei
exakte Engine-Zweige belegen einen gesparten Credit bei demselben Zufallscheck.
Bei gleichen vollständigen Cash- und Nominalkosten berücksichtigt die Quote
anschließend neu entstehende Quellentrashpflichten am Runende. Die Engine
kennzeichnet diese Konsequenz am tatsächlichen Break und projiziert bereits
benutzte öffentliche Quellen durch PlayerView und DTO. Pumpen allein zählt
nicht als Verbrauch; eine gebundene Quelle bleibt innerhalb desselben Runs
nutzbar. Der bekannte Restpfad zählt dieselbe Quelle nur einmal. Eine exakt
angebotene Pay-or-ETR-Fortsetzung kann bei gleichem Preis den Verbrauch
vermeiden; geschlossene, gemischte oder unvollständig gebundene Zahlungen
erhalten diesen Vergleich nicht. Der Runner-Zugplaner erhält den begrenzten
Nachkommawert des Owners ohne Rundung, damit die aktuelle Auswahl dieselbe
Kostenrangfolge konsumiert. Eine günstigere notwendige Coverage bleibt vor
dem bloßen Erhalt einer Quelle priorisiert.
Für gemischte aktuelle Encounter darf derselbe Owner ebenfalls vollständig
finanzierbare Breakerrouten vergleichen, wenn die gewöhnliche Zulassung und
die neu gequotete Reserve desselben Run-Roots erhalten bleiben. Der lokale
Zahlungsdienst quotiert alle noch offenen Subroutinen gemeinsam: zuerst
verbleibende liquide Credits, dann gesamte Nominalkosten und bei Gleichstand
neu gebundene Quellentrashpflichten. Ein billiger erster Pump ersetzt diesen
Nachweis nicht. Stärke, die weitere ICE beeinflusst, braucht weiterhin die
vollständige Restpfadbewertung; konditionale Folgen, spätere Klickverluste,
Stealthverluste und die Liquidation einer Zahlungsquelle liefern keinen
gleichwertigen lokalen Vergleich. Ein unfinanzierbarer vollständiger Break
verdrängt keinen notwendigen Teilbreak zum Schadens-/Programmschutz oder zum
Erhalt eines späteren Ausstiegs. Native Zustände aus Paarung 512 und ihre
wirklich angewandten Engine-Folgen sichern diese Grenze in
`meta-512-pairing-causes.test.ts`.

Liegt hinter einem vollständig gebrochenen gemischten Encounter ein bekannter,
gerezzter reiner ETR-Restpfad, bewertet derselbe Owner alle vollständigen
Zahlungsantworten über diesen gesamten Restpfad. Ein lokaler Preis für einen
gewöhnlichen Breaker darf nicht mit einem vollständigen Restpfadpreis für
fortgeltende Breakerstärke konkurrieren. Der bestehende Pfaddienst erhält
Stärke, Ressourcen und Rootreserve; unbekannte oder gemischte innere ICE liefern
diesen Vergleich nicht. Native Paarung 658/D236 sichert die günstigere aktuelle
Snowball-Folge sowie den Gegenfall mit unbekanntem inneren ICE ab.

Die Continue-Quote beschreibt die nächste tatsächliche Auflösungsgruppe;
eine spätere Zahl-oder-ETR-Gruppe kann hinter dieser Informationsgrenze liegen.
Ein Break einer anderen Gruppe erhält deshalb keine vollständige Kostenquote
für die aktuelle Gruppe. Sind alle unmittelbar aufzulösenden Subroutinen durch
konkrete Engine-Breakactions als Nullschaden ohne Nebenwirkung zertifiziert,
ist die aktuelle Continue-Action kostenlos und besteht keine Full-Break-Pflicht,
verschiebt der bestehende Run-Owner bezahlte Breaks späterer Gruppen bis nach
dieser harmlosen Auflösung. Er verwendet danach neue echte LegalActions und
erhält Run, Root und Executor. Schaden, Full-Break-Pflichten, kostenpflichtige
Fortsetzungen und fehlende Zertifikate eröffnen diese Reihenfolge nicht.

Für vollständige Encounterzahlungen liefert die Engine zusätzlich
`encounterRemainingSubroutineIds` und `encounterRemainingSubroutineCount`.
Diese Menge enthält alle noch nicht gebrochenen, aufgelösten oder ignorierten
Subroutinen, auch hinter einer späteren Zahlungsgrenze. Die bisherigen
`encounterSubroutineIds` und `unbrokenSubroutineCount` behalten ihre Bedeutung
als nächste tatsächliche Auflösungsgruppe. Vollzahlungen vergleichen den
gemeinsamen Pump und alle verbleibenden Breaks mit der Summe der festen
Zahl-oder-ETR-Kosten. Der aktuelle Continue-Kopf muss dabei seine eigene
Teilzahlung exakt belegen; spätere Actions werden nach jedem Engine-Schritt
neu materialisiert. Eine bezahlbare aktuelle Maut darf auch vor einem späteren
harten Stopp aufgelöst werden: Der bestehende Pfaddienst quotiert nach dieser
exakten Kopfzahlung ausschließlich die noch offenen Subroutinen derselben ICE.
So konkurriert Maut plus notwendiger Break mit einem vollständigen Bruch aller
Subroutinen. Die Quote enthält das vollständige Ressourcenledger und die von
diesem Pfad gekaufte fortgeltende Breakerstärke; der projizierte Grenzzustand
darf weder einen temporären Pump mitnehmen noch einen dauerhaften verlieren.
Ein bezahlbarer erster Credit bescheinigt keine finanzierte Restfolge.
Ohne vollständige Mengenquote bescheinigt ein Teilfenster
keine vollständige Zahlung. Eine nächste Gruppe, die bereits alle sichtbaren
Subroutinen enthält, beweist ihre Vollständigkeit unmittelbar. Widersprüchliche
Mengen oder veraltete Bindungen scheitern strukturiert.

Auch bei unbekannter innerer ICE darf der bestehende Owner vollständig
finanzierte aktuelle Antworten nach verbleibendem Cash vergleichen, wenn
beide den gleichen neu gequoteten Rootreservevertrag erhalten und keine
Stärke über die Encountergrenze mitführen. Daraus entsteht keine behauptete
Quote für unbekannte Folge-ICE. Fortgeltende Stärke braucht weiterhin den
vollständigen Pfadvergleich. Sicherheitsmitigation, Zahlungsquellenverlust
und die bestehenden Zulassungsschranken bleiben erhalten.

Öffentlich bereits aufgelöste Brechsperren werden im gemeinsamen
`currentRunPathContext` an die konkrete ICE-Instanz gebunden. Die aktuelle
Sperre gilt nur im laufenden Encounter; die vorgemerkte Sperre gilt für den
nächsten tatsächlichen Encounter, auch nach einem Auto-Pass. Die Pfadquote
darf dort keine Breaker-Zahlung oder Schadens-/Programmschutz durch einen
verbotenen Break erfinden. Unbekannte beziehungsweise ungerezzte ICE und eine
mögliche zufällige Auto-Passage zertifizieren keinen Encounter-Verbrauch.
Die vorgemerkte Sperre bindet daher die möglichen nächsten Instanzen bis zum
ersten öffentlich gesicherten Encounter. Eine bekannte harmlose gesperrte ICE
sperrt nicht zusätzlich die danach folgende ICE. Der bestehende Run-Owner entscheidet
weiterhin über die legale Fortsetzung beziehungsweise den Ausstieg.

Noch nicht aufgelöste Folgewirkungen erhalten ihre Encounter-Dauer aus dem
Engine-Subroutinentyp. Die gemeinsame Pfadquote setzt sie erst nach dem
Quellencounter ein und verbraucht eine Next-Encounter-Wirkung nach dem
nächsten tatsächlich gequoteten Encounter. Unbekannte ICE und eine mögliche
zufällige Auto-Passage zertifizieren diesen Verbrauch nicht. Runweite
Stärke-, Breakkosten- und Encountersteuern bleiben danach erhalten.
Die aktuelle Restwirkungsbewertung konsumiert dieselbe Pfadquote statt eine
zweite globale ICE-Projektion. Ihr Pflichtbedarf umfasst ausschließlich die
noch offenen Subroutinen-IDs der aktuellen Engine-Continuation; bereits
gebrochene oder aufgelöste Wirkungen werden nicht erneut als Breakpflicht
verwendet. Fehlende oder widersprüchliche Bindungen scheitern strukturiert.

Harte ETR mit einem erst am Zugende wirksamen Selbsttrash zählt in der
Pumpzulassung und der aktuellen Zahlungsquote ebenfalls als Zugriffsbarriere.
Der Run-Owner darf eine bloße allgemeine Zugreserve zurückstellen, wenn die
vollständige Pump-/Breakzahlung den aktuell neu gequoteten, gebundenen
Runvertrag erhält. Unbezahlbare Pflichtbreaks, verschlechterte unbekannte
ICE-Reserven und fehlende Rootbindung behalten ihre Sperren. Eine anfängliche
Probe benötigt dafür keine nachträglich erfundene Vollpfadzusage.

Die Zulassung von Run-Ereignissen quotiert Route und Handreserve mit der
bereits vorhandenen Projektion nach dem Verbrauch der Startkarte. Credit-
und Klickkosten stammen weiterhin aus der aktuellen LegalAction; dieselbe
projizierte Handgröße gilt für bekannte Schadensfolgen und unbekannte
ICE-Risiken. Ein Basisrun verbraucht keine Ereigniskarte. Der erwartete
Kartenverbrauch darf im Folgefenster keine neue Handpuffer-Verschlechterung
vortäuschen. Bewusst zugelassene Informationsproben behalten ihren ausdrücklich
knappen Startvertrag; echte zusätzliche Schäden oder neue Gefahren bleiben
Gründe für die bestehende Abbruchbewertung. Central-/Remote-Owner, Run-Leaf
und ihre Action-/Step-Bindungen bleiben unverändert.

Die Run-Action-Projektion erhält auch positive Selbsttags aus der konkret
gebundenen Successful-Run-Fähigkeit. Der bestehende Ziel-Owner bewertet diese
mit seiner Run-Risikokomponente; ein Kartenkontext darf den Tag weder verlieren
noch auf einen unabhängigen Basisrun übertragen. Dieses Risikosignal ist keine
garantierte Ressourcenverlustquote und ersetzt keine gesonderte Vorbereitung
gegen den Tag.

Die gemeinsame bekannte Pfadquote enthält auch die kanonischen Passgebühren
bekannter gerezzter Root-Karten. Jede verbleibende Passage zählt, einschließlich
unbekannter und für die Encounter-Projektion umgangener ICE. Gebühren werden
nach dem jeweiligen Encounter aus allgemeinen beziehungsweise Run-Credits
bezahlt; Breaker-Pools finanzieren sie nicht. Die Reihenfolge bleibt gegenüber
Creditverlusten erhalten. Rekursive Suffixvergleiche übernehmen die noch
unbezahlte Passage ihres Quell-Encounter genau einmal. Im aktuellen
Fort-Pass-Fenster zieht das Budget die bereits fällige Gebühr ab; die
Restpfadquote berechnet anschließend nur die zukünftigen Passagen.

Ein exakt auf null gequoteter direkter Schaden erzeugt auch in der
langfristigen Pfadprojektion keinen zusätzlichen Breakbedarf. Nur sein
Schadensmarker entfällt; unabhängige Run-Effekte und vollständige
Break-Verpflichtungen bleiben wirksam. Positive oder unbekannte Schadensmengen
behalten ihre bisherige Bewertung.

Die Restpfadprüfung vor einem freiwilligen Run-Abbruch unterscheidet eine
reine Schadensmarkierung von einer tatsächlichen Zugangssperre. Zertifiziert
der gemeinsame Pfad alle unabhängigen Barrieren als überwindbar, prüft der
bestehende Damage-Owner den kumulativen Schaden mit dem verbleibenden Budget
nach den notwendigen Breaks und dem bestätigten Handboden. Überlebbarer
Schaden darf dann nicht nach einem zulässigen Runstart denselben unveränderten
Pfad als unpassierbar erklären. Echte Letalität, fehlende Handreserve und
unabhängige unüberwindbare ICE bleiben Abbruchgründe.

Dieselbe Zusammenführung von Pfad- und Schadensbudget gilt bei der Zulassung
eines aktuellen Breaks. Ein bezahlbarer ETR-Break darf nicht als zwecklos
entfallen, weil allein der sichere Schaden des inneren Pfads keine
vollständige Breakquote besitzt. Die Prüfung reserviert zunächst die
aktuellen Pflicht-Breaks und alle Folgekosten. Danach bewertet sie verbleibende
aktuelle und spätere Schadenssubroutinen gemeinsam mit dem bestätigten
Handboden. Sie verwendet den bestehenden Damage-Owner und denselben
Pfadbefund wie die Zielbewertung; Plan-, Executor- und Actionbindung bleiben
beim laufenden Run.

Hat der gebundene terminale `runner.contest_remote` mit `score_threat` und
Run-Risikovertrag die nicht tödliche Unterschreitung der Handreserve bereits
akzeptiert, übergibt der Run-Window-Owner diesen Handboden ausdrücklich auch
an die Break- und Pump-Restpfadprüfung. Der gemeinsame Bewertungsdienst
entscheidet diese Ausnahme nicht selbst. Er prüft weiterhin den kumulativen
Schaden nach Zahlung gegen die tatsächlich verbleibende Hand; Letalität und
unabhängige Zugangssperren werden dadurch nicht freigegeben. Die
Alternativendiagnose verwendet dasselbe gebundene Budget.

Diese Prüfung gilt bereits vor den vorbereitenden Pumps. Nach vollständigen
Pump- und Breakkosten werden verbleibender aktueller Schaden und innere
Schadensquellen gemeinsam bewertet. Die Pumpquote reserviert außerdem alle
aktuellen Pflichtsubroutinen, einschließlich unabhängig notwendiger
Run-Locks. Deren Notwendigkeit stammt aus demselben Run-Remainder-Dienst wie
die spätere Breakentscheidung; es entsteht weder eine erfundene LegalAction
noch ein eigener Chooser. Eine tragbare Schadensfolge allein macht keinen
zusätzlichen Pflichtbreak erforderlich.

Nach dem Aufdecken des letzten unbekannten ICE verwendet auch die
Informationsgrenzenprüfung diese Zusammenführung. Ein vollständig bekannter,
finanzierter Pfad mit tragbarem Schaden kann damit vom Informationszweck zu
Zugriff wechseln. Die bestehenden Anforderungen an Payoff, unbekanntes ICE,
unvermeidbare Gefahren und gebundene Reserven gelten weiter.

Bei einem optionalen Remote-Probe mit gebundenem Trashziel kalkuliert
`runner.convert_run_window` im Aufdecken-Fenster den vollständigen Restpfad
mit der aktuellen Engine-Projektion für das betrachtete ICE. Ist der Rez
regulär bezahlbar und bleiben nach der sicheren Passage weniger allgemeine
Credits als für das bekannte Ziel gebunden sind, erhält der exakte kostenlose
Jack-out Vorrang. Ein sichtbarer Ertrag allein durch den erfolgreichen Run
schließt diese Regel aus. Paarung 926, Spiel 3, D464 belegt den Fall mit zwei
verbleibenden Credits bei einem Trashpreis von vier.

**Klasse:** `urgent_response` oder gebundener Kindplan
**Rolle:** Urgent Response
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Verantwortung:

- freiwillige Run-Fortsetzung und Jack-out;
- Breaker-Pump und Subroutine-Break im aktuellen Encounter;
- Successful-Run-Trigger;
- Access-Modifikationen;
- Multiaccess-Aktivierungen;
- Credit-, Trash- oder Folge-Run-Payoffs;
- Ziel- und Choice-Auflösung innerhalb des begonnenen Runplans.

Beim Deaktivieren eines gerade passierten
ICE gegen Runende muss das sichtbare Ziel einen positiven erneuten Rezpreis
haben, damit diese Option einen Rez-Verweigerungswert erhält. Ein kostenlos
erneut aktivierbares ICE begründet keinen solchen Bonus zulasten des Zugriffs.
Die Bewertung erfolgt im bestehenden Run-Window-Owner.

Die Nutzenprüfung für Pump, Break und verbleibende Run-Effekte verwendet
denselben aktuellen Zielnachweis. Ausschließlich auf das nächste Encounter
wirkende Locks oder Breakverbote besitzen am innersten ICE ohne Redirect
oder Rewind keinen Nutzen. Dafür werden bereits die vorbereitenden Pumps
abgelehnt. Aktueller Schaden und bestehende Full-Break-Pflichten bleiben
wirksam; ein tatsächlich folgendes ICE bleibt ein gültiges Effektziel.

Bereits beim Runstart verwendet die bestätigte Schadensreserve die Handgröße nach dem
Verbrauch der konkreten Run-Karte. Die Risikostufe und der verbleibende
Handpuffer dürfen dabei nicht aus unterschiedlichen Handgrößen stammen.

Die aktuelle Kostenprojektion für Pump und Break trennt liquide Credits von
den tatsächlich verwendbaren sichtbaren Run-/Breaker-Pools. Sie verwendet
dieselbe zweckgebundene Zahlungsprojektion wie die Encounterbewertung;
separate Bankaktivierungen erzeugen dabei kein vorweggenommenes Guthaben.
Die Restzugplanung erhält nur den liquiden Zahlungsanteil als Cash-Bedarf.
Action-ID, Ziel, Kosten der Engine und Run-Owner bleiben unverändert. Nach
der Aktion endet die Projektion an der Engine-Fortsetzungsgrenze, sodass
ein verbrauchter Pool nicht erneut aus dem alten Zustand ausgegeben wird.
Auch ein kostenloser Subtypewechsel im Encounter prüft seinen anschließenden
Break gegen das aktuelle Runbudget einschließlich verfügbarer
Bad-Publicity-Credits und passend gebundener Breaker-Pools. Nur Bargeld zu
prüfen würde eine vom Run-Owner bereits finanzierte Route wieder sperren.

Auch ein Pump zur optionalen Schadensminderung muss nach allen nötigen
Pump-Schritten mindestens einen verbleibenden Break finanzieren. Der
Run-Window verwendet dazu die effektive Breaker-Quote und die zusätzlichen
Breakgebühren des aktuellen ICE. Eine gedruckte Fähigkeitszusammenfassung
oder ein Ersatzpreis ist kein Kostennachweis.

Besteht die aktuelle Restmenge ausschließlich aus Trace-Subroutinen, vergleicht
die Pump-Zulassung die vollständige Breakfolge mit der bestehenden sichtbaren
Trace-Abwehrquote. Eine gegen die gesamte sichtbare Corp-Zahlungskapazität
sichere, günstigere Zahlung darf nicht durch vorbereitende Pumps entwertet
werden. Der Vergleich verlangt eine aktuelle Trace-Supportquote und erhält
Full-Break-Pflichten, Stärke über mehrere Encounters, Break-Folgeeffekte sowie
beschränkte Zahlungspools und verbrauchbare Trace-Quellen. Er ändert nur die
Zulassung beim bestehenden Run-Window-Owner; die konkrete Trace-Choice bleibt
an ihre spätere Engine-Action gebunden.

Alle Quotes des aktiven Restpfads übernehmen die aktuelle Runner-private
`runnerTraceSupportQuote` aus der Engine über `currentRunPathContext`.
Das gilt auch ohne Encounter-Gebühr und für die Neuprüfung der beim Runstart
zugelassenen Creditreserve. Eine bezahlbare Trace-Abwehr darf beim Wechsel
vom Runstart zum Run-Window nicht aus der Kostenquote verschwinden.
Encounter-Gebühren und bereits bezahlte ICE bleiben daneben erhalten;
verbrauchte Trace-Quellen und gesunkene Credits werden aus dem aktuellen
Sichtzustand erneut bewertet. Root, Executor und spätere Trace-Choices
behalten ihre bestehenden Owner und exakten Engine-Bindungen.

Die Engine kennzeichnet bei installierten Runner-Programmen eine vom aktuellen
Wert abweichende Stärke nach dem Encounter mit `strengthAfterEncounter`.
Fehlt dieses Feld, bleibt die Stärke unverändert. Der Wert entfernt nur den
beim Encounter-Ende zurückgesetzten Anteil; Run-, Zug-, Host- und Counter-Boni
bleiben erhalten. Das DTO bewahrt diesen Fakt. Projektionen des inneren Pfads
und der nächsten Encounters verwenden ihn, während aktuelle LegalActions
weiter mit der aktuellen Stärke arbeiten. Ein optionaler Break reserviert
außerdem die aktuell legal gequoteten, noch nötigen Breaks desselben ICE und
den inneren Pfad aus denselben Zahlungspools. Eine bereits gezahlte oder
gebrochene Subroutine wird dabei nicht erneut angesetzt. Auch am innersten ICE
ohne weiteren Pfad müssen sämtliche verbleibenden Pflicht-Breaks gemeinsam
finanziert sein. Die Bezahlbarkeit nur eines weiteren Breaks erlaubt keine
optionale Schadensabwehr, die eine zweite verbleibende ETR-Sperre offenließe.

Beim gebundenen Run gilt dieselbe Prüfung auch für die Reserve vor unbekanntem
inneren ICE. Der Run-Window quotiert einen freiwilligen direkten Netz- oder
Fleischschaden-Break gemeinsam mit sämtlichen aktuellen ETR-Pflichtbreaks aus
den angebotenen Engine-Actions und denselben Zahlungspools. Nur wenn jede
vollständig zertifizierte Zahlungsroute danach den bestehenden Risikovertrag
zum Abbruch zwingt, wird die freiwillige Ausgabe ausgeschlossen. Die konkrete
Breakwahl bleibt beim bisherigen Owner; verdeckte ICE-Kosten werden nicht
angenommen. Aktuelle Schadensmitigation, gebundener Handpuffer, Hirnschaden,
Full-Break-Pflichten und unabhängige Folgeeffekte behalten ihre Abwehrpriorität.
Der native Checkpoint `cp-meta-500-r2-g22-d397` sichert Pflichtbreak,
Runreserve, Owner und Route sowie die finanzierten Gegenfälle ab.

Die Pump-Zulassung projiziert zusätzlich die bereits im aktuellen Angebot
finanzierten, aber noch nicht ausgeführten Pumps über diese Grenze. Ihre
Gültigkeitsdauer stammt aus dem kanonischen Engine-Breaker-Quote: Nur Run-
und Zug-Pumps erhöhen auch die Stärke im inneren Pfad. Encounter-Pumps
verfallen dort, ebenso bereits bestehende Encounter-Boni. Der zukünftige
Zahlungspfad verwendet diese projizierte Stärke und das um Pump und Break
verminderte Budget zusammen; andernfalls würde er fortbestehende Stärke ein
zweites Mal berechnen. Ein uneindeutiger Quote-Horizont scheitert sichtbar
mit `runner_projected_pump_horizon_unresolved`.

Öffentlich aufgelöster Corp-Schaden wird nach seiner Quelle zugeordnet.
Der Runner als Actor einer `continue_run`-Action macht die darin aufgelösten
Corp-ICE-Subroutinen nicht zu Runner-Selbstschaden. Erst ein tatsächlicher
Schadensfakt bestätigt die Gefahr; eine Corp-Quelle oder ein reines Run-Ende
allein genügen nicht. Die bestehenden Defense- und Run-Owner verwenden die
korrigierte Schadenshistorie für ihren Handpuffer.

Eine von der Engine markierte Zahlungsfortsetzung gehört dagegen zur bereits
gewählten Pumpaktion. Ihr eigener Continuation-Owner prüft die gespeicherte
Actionbindung; die Pump-Zulassung verlangt in diesem unterbrochenen Fenster
keine neue Encounter-Restquote.

Eine bereits zugelassene Fähigkeit für zusätzliche Breakerstärke bis zum
Run-Ende bleibt auch in einer zielerhaltenden Deflektor-Bruchroute enthalten.
`run-window-strength-preparation.ts` beziffert beim Run-Window-Owner die im
aktuellen Encounter nachweislich ersetzten Pumpkosten anhand aktueller
Stärke, kanonischer Verstärkung und legaler Zahlungsquotes. Verschiedene
Pumpgrößen ohne gemeinsame Sequenzquote begründen keine solche Ersparnis.
Die Bewertung bleibt unter der Priorität eines unmittelbar möglichen
Pflicht-Breaks; sie ist kein Deckbonus und begründet keine neue Zulassung.
Die Planübergabe erhält explizite Actionbewertungen auch bei einem gebundenen
Informationszugriff. Der exakte Checkpoint `cp-meta-467-r1-g2-d257` sichert
Aktivierung, Owner, Route und unveränderte StateVersion ab.

Ein optionaler Stealthverlust aus einem nach aktueller Zahlung leeren
Stealthledger verändert den aktuellen Break nicht. Die vollständige
Encounterquote bleibt dann erhalten, einschließlich der Prüfung des
gebundenen Run-Risikovertrags. Die bloße Existenz einer solchen Fähigkeit
darf die tatsächlichen Breakkosten nicht aus dieser Prüfung entfernen.
Vorhandene Stealthbeträge und verpflichtende Verluste behalten ihre
gesonderte Fortsetzungsbindung; die Nullwirkung ist keine allgemeine
Zertifizierung dieser Nebenwirkungen.

Das Modul besitzt kein unabhängiges langfristiges Ziel. Es gehört logisch zum
auslösenden Run-/Contest-Plan und kehrt anschließend dorthin zurück.

Auch nach einer Informations-Neuquote ohne bezahlbaren vollständigen Zugriff
bleibt die Abwehr aktueller sichtbarer Schäden beim Run-Window. Der Verlust
des Accesspfads darf eine bezahlbare Pump-/Teilbruchfolge zur Vermeidung von
Flatline oder gebundenem Handpufferverlust nicht ausschließen. Dafür werden
nur die aktuellen, über Engine-IDs gebundenen ungebrochenen Subroutinen
bewertet. Bereits gebrochener Schaden begründet keine weiteren Ausgaben;
fehlende Restbindungen scheitern strukturiert statt Schaden zu erfinden.

Der gemeinsame Konsequenzfakt in `runtime/current-encounter-damage.ts`
verwendet die bestehende sichtbare Schadensprojektion auch für die lokale
Pump-Zulassung. Mehrere Schadenssubroutinen teilen sich denselben Handpuffer
und dieselbe Prävention. Die bloße Einzelprüfung jeder Subroutine darf eine
kumulative Flatline nicht als überlebbar einstufen. Das Prädikat für rein
nicht tödliches Continue prüft die Letalitätsgrenze; zusätzliche bestätigte
oder im Run gebundene Handreserven bleiben beim Run-Owner.

Bedingter Schaden im nächsten Encounter wird gemeinsam mit der vollständig
bezahlbaren Folgelösung bewertet. Wählt die bekannte Pfadprojektion den
vollständigen Break des nächsten ICE, darf die Encounter-Auflösung nicht
zusätzlich den teureren Break der Quelle erzwingen. Unbekannte Ziele,
fehlende Engine-Quotes, aktive Break-Verbote und unfinanzierbare oder
bedingte Folgerouten liefern keine solche Zusage.
Auch der Bewegungs-Guard verwendet für diese vollständige Folgebrechung den
aktuellen zweckgefilterten Breaker-Zahlungsledger statt nur Bankguthaben und
Bad Publicity. Verfügbare Run-Pools zählen nur für den konkret gebundenen
Breaker und seinen erlaubten Zweck. Bereits ausgegebene Bits, ein erst im
nächsten Zug möglicher Refill und unpassende Link-, Killer- oder
Hosted-Pools finanzieren diese Zusage nicht. Eine aktuelle Fort-Pass-Maut
wird vor der Breakprojektion reserviert.
Im Ziel-Encounter liefert die Engine auf der aktuellen `continue_run`-Action
`encounterFullBreakDamage`: den noch drohenden Schaden bei unvollständigem
Break, beziehungsweise null nach Erfüllung oder ohne aktive Verpflichtung.
Der DTO erhält diese öffentliche Regeltatsache und die exakten verbleibenden
Subroutine-IDs. Der vorhandene Run-Owner berücksichtigt dadurch auch einen
sonst wirkungslosen letzten Break als notwendige Schadensvermeidung; bereits
gebrochene Subroutinen werden nicht erneut budgetiert. Action-Version,
Planinstanz, Executor und Route bleiben weiterhin bindend.

Der Run-Window bewertet außerdem vollständig finanzierte Teilabwehr gegen
aktuell gequoteten direkten Schaden und Programmtrash. Der gemeinsame Dienst
`runtime/runner-encounter-mitigation.ts` bindet verbleibende Engine-Subroutine-IDs,
Breaker, aktuelle Action und StateVersion. Er quotiert sämtliche nötigen Pumps,
zusätzliche Breakgebühren und wirksame Breakmengen mit den bestehenden
Breaker-/Zahlungsdiensten. Pump-Zulassung, Breakziel und Plan-Evidence verwenden
dieselbe Bewertung; nach jedem Engine-Schritt werden Restmenge und tatsächlich
verfügbare Pools neu geprüft. Ein verlorener Zugriffspfad oder fehlender
Remote-Ertrag verwirft diese aktuelle Schadensabwehr nicht.

Auch die planlokalen Informations-Neuquoten-, Ausgabenlimit- und
Known-no-payoff-Guards erhalten eine an die aktuelle Action gebundene,
vollständig finanzierte Teilabwehr. Das gilt insbesondere für vermeidbaren
Hirnschaden vor einem ohnehin endenden Run, auch wenn noch kein Handfloor
verletzt wird. Die bestehende Mitigationsquote liefert dafür exakte Restziele,
Pump- und Breakkosten sowie vermiedenen Verlust. Fehlendes Geld, bereits
verhinderter Schaden und andere Breakziele begründen keine Ausnahme.

Die Bewertung vergleicht verbleibende Flatline-Gefahr, Hirnschaden,
Programmverluste und Handschaden. Präventionspools werden in Effektfolge
einmalig verbraucht; Programmverluste sind auf die tatsächlich installierten
Programme begrenzt. Zwei von drei Trash-Subroutinen zu brechen rettet daher
bei nur einem installierten Programm noch nichts. Gleich wirksame Folgen
bevorzugen geringere Kosten. Bereits gebrochene oder exakt wirkungslose
Subroutinen rechtfertigen keine weiteren Ausgaben. Full-Break-Pflichten bleiben
vollständig zu finanzieren. Unaufgelöste Zufalls-/Selbsttrash- und weitere
Breaker-Nebenkosten werden nicht als garantierte Teilabwehr zertifiziert und
bleiben bei ihren bestehenden Risiko-/Zahlungsverträgen. Die Trace-Evidence
nennt Gesamtkosten, Ziele, verhinderte und verbleibende Verluste.

Auch der vorgelagerte Immediate-Safety-Breakguard konsumiert diese exakte
finanzierte Teilabwehr. Eine unabhängige Trace-Subroutine darf den gequoteten
Schadens- oder Programm-Break nicht verwerfen, nachdem derselbe Owner dessen
Pumps zugelassen hat. Andere Breakziele behalten die bestehenden Safety- und
Pfadprüfungen. Der echte Checkpoint `cp-meta-475-r14-g19-d354-mitigation`
prüft die Schadens-Breakroute unter unverändertem Root, Executor und
StateVersion; ein separater Engine-Fall belegt vollständige Zahlung, erhaltene
Hand und Programme sowie deterministisches Replay. Dieser Mechanikfall ist
kein Replay des historischen Matches und keine Zusage eines Gesamtsiegs.

Der fokussierte Nachweis liegt in
`evaluation/decision-checkpoints/match-d0f6-partial-break.test.ts`:
Die side-sicheren Maintenance-Checkpoints D77/D156 wählten auf dem aktuellen
Ausgangsstand `12f5e5e66` jeweils `continue_run`. Mit der Teilabwehr wählen sie
den Pump im bestehenden Owner. Separat konstruierte regelgleiche Engine-Fälle
prüfen die vollständigen KI-Folgen: vier Pumps und zwei Breaks für sechs Credits
verhindern zwei Hirnschäden; sechs Pumps und zwei Breaks für acht Credits lassen
bei drei Trash-Subroutinen zwei Programme überleben, auch bei ungünstigem
legalem Corp-Ziel. Beide Runs enden anschließend. Engine-Replay und StateHash
stimmen überein. Diese Mechanikfälle sind kein Replay des historischen Matches.

Auch die allgemeine Zugriffspfadprüfung nach einem Break verwendet diese
Engine-Restliste. Sie zieht nur das aktuelle Breakziel von den noch offenen
Subroutinen ab; bereits gebrochene ETR- oder Zahlungssubroutinen erzeugen weder
einen weiteren Breakbedarf noch zusätzliche Restkosten. Eine fehlende oder
widersprüchliche Restliste scheitert sichtbar am vorhandenen Faktenvertrag.
Bereits gebundene Zahlungsfortsetzungen eröffnen diese strategische Prüfung
nicht erneut: Ihr Zahlungsfenster bietet keine normale Encounter-Continue-
Action. Der bestehende Cost-Continuation-Owner validiert weiterhin Original-
Action, Fenster, Root und Executor vor der Ausführung.
Auch die optionale Vollzahlungsquote für reine nächste-Encounter-Schadensmarker
wertet eine markierte Kostenfortsetzung nicht als neue Breakentscheidung aus.
Das gilt unabhängig davon, ob das aktuelle ICE selbst einen solchen Marker
besitzt. Paarung 666/D109 belegt die gewöhnliche Quandary-Pumpzahlung mit
Chiba-Angebot; fehlende Restmengen in einem normalen Encounter bleiben ein
sichtbarer Faktenfehler.

Im aktuellen Fort-Pass-Fenster unterscheiden sich die beiden angebotenen
`continue_run`-Actions fachlich: `decision:pay` erhält den Run, `decision:end_run`
beendet ihn. Der DTO erhält dazu `fortRunWindowAbility`, Entscheidung und
Zahlbetrag; interne IDs oder Definitionen des möglicherweise unrezzten
passierten ICE werden dafür nicht zusätzlich durchgereicht. Der bestehende
Run-Owner bindet die exakte Phase an aktuelle Action-Version, Server,
Bewegungsposition und übereinstimmende Kosten. Die laufende Passagegebühr
stammt aus dem aktuellen Angebot der Engine. Der öffentliche Beleg
`hasPassedIce` bleibt gültig, wenn die Corp das passierte ICE vor der
Gebührenwahl ins HQ zurücknimmt. Die Position bezeichnet das nächste ICE
oder das Fort. Sie erlaubt keinen Rückschluss auf den heutigen Standort
des passierten ICE. Bei einem ICE als nächstem Ziel muss dessen Position
im angegriffenen Fort gültig sein. Die [native Gegenprobe](../../../packages/ai/src/runtime/runner-pass-toll-real-engine.test.ts)
prüft *Marionette* und *Rasmin Bridger* mit und ohne weiteres ICE sowie
fehlenden Passagebeleg und ungültige Position. Vor einer bezahlten Fortsetzung
bewertet er den verbleibenden sichtbaren Breakerpfad und die Schadensreserve
nach dieser Gebühr. Seine vorhandenen Sicherheitsabbrüche gelten auch für
die angebotene Fort-Exit-Action. Bad-Publicity-/temporäre Run-Credits und
gebundene Zahlungshilfen bleiben von zweckgebundenen Breaker-Pools getrennt;
eine quotierte Zahlungshilfe muss weiterhin im echten Engine-Fenster ausgeführt
werden. Öffnet die gewählte Mautzahlung ein Bankfenster, übernimmt der
Zahlungspfad die an diese Aktion gebundene Fortsetzung. Die auf der
Fortsetzung mitgeführten Mautdaten eröffnen keine weitere Wahl zwischen
Zahlen und Run-Ende. Die Engine revalidiert beim Anwenden das passierte ICE.
Es entstehen weder ein zweiter Chooser noch ein allgemeiner Zahlungsbonus.

Bei einem bedingten Encounter-ETR darf der freie Run-Abbruch nur gegenüber
einer tatsächlich zugelassenen bezahlten Fortsetzung zurückgestellt werden.
Eine bloß vorhandene LegalAction genügt nicht: Wenn der bestehende
Run-Window-Owner ihren Restpfad oder ihre Reserve ablehnt, bleibt der eigene
legale Abbruch als expliziter Run-Step ausführbar.

Die bekannte Remote-Vorprojektion und die aktuelle Access-Konversion nutzen
dieselbe kanonische Trash-Impact-Bewertung. Die Vorprojektion erhält die
aktuelle Economy-Reserve; endliche Kreditpools, tatsächlich vorhandene
transferierbare Advancement-Counter und kanonische Schadens-/Tag-Effekte
bleiben getrennte Wertquellen. Ein leerer bereits gerezzter Kreditpool erzeugt
kein weiteres Einkommen. Bei einer bekannten ungerezzten Quelle zählt eine
kanonisch belegte `on_rez`-Initialisierung separat als zukünftiger Poolwert,
abzüglich der kanonischen Rezkosten. Dafür müssen Initialisierung, Menge und
Ziel `source` belegt sein; fehlender Rezzustand erzeugt keinen Zukunftspool.
Fehlende kanonische Kartendaten scheitern strukturiert.

Die bekannte Zugriffsbewertung trennt einen aktuell aktiven Effekt von einem
möglichen Effekt nach einer späteren Rezaktivierung. Vor einem angebotenen
Basisrun und am letzten Abbruchfenster darf sie bei einem tatsächlich
beobachteten ungerezzten Asset oder Upgrade die kanonische Rezvariante mit
dem öffentlichen Basiskreditpreis als Risiko bewerten. Eine zusätzliche
optionale Effektzahlung wird erst aus dem verbleibenden Corp-Pool bewertet.
Das ist kein zukünftiges LegalAction- oder Kostenquote-Zertifikat; die
Engine revalidiert jede tatsächliche Rezaktivierung. Aktuelle Effektconsumer
erhalten weiterhin ausschließlich die im jetzigen Rezzustand aktive Variante.

Ein bekannter Nicht-Agenda-Trash-Ertrag rechtfertigt dabei keinen Zugriff,
der eine gesamte vorhandene Breaker-Abdeckung zerstören kann. Der gemeinsame
Effektproducer leitet die bedrohten Klassen aus den tatsächlich installierten
kanonischen Breakern und der legalen Effektzielmenge ab. Zwei unabhängige
Provider gegen einen einzelnen Programmtrash sind kein vollständiger
Coverageverlust. Unbeobachtete Root-Identitäten werden nicht geraten; eine
echte Rootersetzung invalidiert weiterhin das Positionsgedächtnis. Auswahl
und Ablehnung bleiben beim bestehenden Remote-Owner, nicht beim Choiceresolver.

Die reine Trash-Bewertung liegt unter `access/`; der Runtime-Adapter bindet
sie an die tatsächlich angebotene Trash-Action und deren zweckgebundene
Credit-Quote.

Bei mehreren Zahlungswegen für dieselbe Karte bewertet
`runner.convert_run_window` jeden aktuell zugelassenen Weg einmal. Für
Budget und Verzicht gilt derselbe Vergleich. Vorrang haben Wege mit
Trash-Empfehlung, dann die höhere Marge, der geringere Bedarf an freien
Credits, das kleinere zusätzliche Reservedefizit und der geringere Gesamtpreis.
Bei Gleichstand entscheidet die Aktions-ID nur über den Nachweis zum
Verzicht. Dessen Wert vor dem Planbonus ist die negative Marge des besten
Wegs. Das Budget umfasst nur freie Credits nach Abzug der zweckgebundenen
Zahlung. Die Zugprojektion verwendet für das aktuelle Asset oder Upgrade
dieselbe zweckgebundene Quote der Engine. Sie prüft nur den tatsächlich aus
dem freien Guthaben zu zahlenden Rest und endet an der Engine-Fortsetzung.
Die einzelnen Wege bleiben mit eigener Marge und eigener Quellenbindung im
Angebot des Moduls. Ohne zugelassenen Weg bleibt die Absicht des
übergeordneten Plans erhalten.

Beim laufenden Zugriff bewertet der Runner auch, ob ein Trash weitere
RIP-Marker bei späteren Zugriffen auf dieselbe Installation verhindern kann.
Die sichtbare Quelle muss in diesem Fort aktiv sein und mindestens einen
offenen Icebreaker des Runners treffen können. Beim Grabwächter genügt
dafür ein Entwicklungsmarker in beiden Rez-Zuständen. Die RIP-Datenbank muss
gerezzt sein. Bereits vergebene Marker bleiben erhalten. Die Gefahr allein
begründet keinen neuen Run. Der tatsächliche Trashpreis und die gebundenen
Reserven bleiben Teil des Vergleichs.

Wiederkehrende Draw-Tag-Effekte werden über die kanonische
Capability `runner_draw_tax_tag` als Schadens-/Tag-Gefahr erkannt. Dadurch
kann deren Beseitigung einen vorübergehenden Reservefehlbetrag rechtfertigen,
ohne den Reservebedarf zu senken. Die Liquiditätskosten erfassen nur die durch
die neue Ausgabe zusätzlich entstehende Reservelücke; ein bereits vorher
bestehender Fehlbetrag gilt für beide Alternativen und wird nicht nochmals
als Kosten des Trash-Schritts berechnet. Economy- und Parentreserven bleiben
unverändert gebunden. Nach dem
Run bleibt der endliche Auffüllbedarf beim Economy-Owner verfügbar; eine
stärkere aktuelle Run-Gelegenheit kann weiterhin vorgehen.
Bei abgelehntem Access-Trash bezeichnet die Reservebegründung ausschließlich
das durch diese Zahlung zusätzlich entstehende Reservedefizit. Eine bereits
zu niedrige Bank macht eine kostenlose Aktion nicht unbezahlbar. Ohne
zusätzliches Defizit bleibt die aktuelle Nutzenbewertung als Ablehnungsgrund
sichtbar. Die Bewertung selbst wird dadurch nicht verändert. Paarung 522,
G5 D123, und native kostenlose sowie kostenpflichtige Gegenfälle sichern
diese Trennung ab.

Beim Zugriff auf installierte Upgrades vergleicht der Run-Window-Owner
Agenda-Folgen anhand der Engine-Quote `runner-access-agenda-impact-v1`.
Diese ist an Run, Fort, StateVersion und das aktuelle Trash-Angebot gebunden.
Sie prüft bezahlbare Kombinationen bekannter Kopien und die im Fort
verbleibende Entwicklungskapazität nach einer normalen Agenda-Installation.
Zusatzmarker bei der ersten normalen Entwicklung und bezahlte lokale
Markerplatzierungen mit Kartenopfer werden gemeinsam finanziert. Jedes
Opfer und jede Rez-Zahlung gehen einmal in die Rechnung ein. Aus bereits beobachteten Agenden
ermittelt der Owner mögliche Wertungsschwellen. Er priorisiert verhinderte
Sofortsiege und bevorzugt den günstigsten Satz mit gleichem Ergebnis.
Unbekannte Zugriffe beenden den bekannten Präfix. Neue Zugriffe werden mit
den dann sichtbaren Kopien erneut bewertet. Der Vergleich setzt vorhandene
Quellen und Guthaben voraus. Unbekannte HQ-Inhalte, neue Quellen und weitere
Wertungswege bleiben außerhalb seiner Aussage.

Bei einem bekannten Entwicklungsbonus vergleicht der Runner vor dem Run
und beim Zugriff dieselben Wertungsschwellen. Die Engine berechnet die
möglichen Entwicklungsmarker nach einer normalen Agenda-Installation für
jede bekannte Kombination. Nach jeder angenommenen Entfernung zählt die
Engine die verbliebenen aktiven Kopien je Kartendefinition neu. Ein
zusätzlicher Rez vor der Grundaktion kann alle gewählten Zusatzmarker
verteuern. Umgekehrt kann der Trash einer einzelnen Kopie der Korp mehr
bezahlbare Marker ermöglichen. Die KI gewichtet verhinderte Sofortsiege am
höchsten, danach andere beobachtete Wertungsschwellen. Bei gleichem Nutzen
entscheidet der geringere Preis. Das gilt auch vor der Matchpoint-Phase.
Unbekannte Karten in HQ und im Fort bleiben offen.

Beim Zugriff auf eine Karte aus HQ oder F&E bewertet die KI zusätzliche
Entwicklungsmarker durch `normalAdvanceReward` als künftige Wertungsgefahr.
Dasselbe gilt bei der Runplanung für bereits bekannte HQ-Karten. Die KI
setzt keine Agenda in HQ voraus. Installierte Upgrades im Zentralfort
bewertet sie getrennt von den Karten aus HQ und F&E.

Der Runner berücksichtigt den tatsächlichen Trashpreis und den zusätzlichen
Fehlbetrag gegenüber seiner gewünschten Reserve. Fehlen der Korp höchstens
zwei Punkte zum Sieg, gewichtet er den Entwicklungsbonus höher und darf
seine gewöhnliche Kreditreserve unterschreiten. Die Mindestreserve und
gebundene Mittel bleiben beim Entfernen einer solchen noch nicht
installierten Karte geschützt.

Ein aktives Upgrade kann auch dann ein eigenes Runziel sein, wenn der Korp
momentan das Geld zur Wertung fehlt. Dafür muss ein öffentlicher
Entwicklungsvorgang im selben Fort den Bonus dieser Kartenart belegen.
Eine weitere aktive Bonusquelle verhindert die Einzelbewertung. Beim
Zugriff haben die konkrete Kombination und die Kosten eines möglichen
Agenda-Diebstahls Vorrang.

Nach Bezahlung des bekannten Wegs muss der erforderliche Trashbetrag übrig
bleiben. Sind mehrere Quellen gemeinsam zu entfernen, kann der Nutzen
einer einzelnen Karte zu gering sein, um den Break zu rechtfertigen.
Der Run-Owner prüft deshalb am selben Fort, ob eine bekannte Quelle zum
gebundenen Ziel passt und ob nach vollständiger Bezahlung des Wegs noch
die gesamte Reserve für die Kombination verfügbar ist. Beim Zugriff
entscheidet die aktuelle Engine-Quote über jede Entfernung. Die Diagnose
verwendet die endgültige Zulassung des Plans. Wenn eine Aktion den Run
beendet, meldet sie den Zugriff nicht als gesichert.

Bei genau einem unbekannten ICE und vorhandener Abdeckung durch
passende Breakertypen oder einen stabilen universellen Breaker schützt die
KI bei einem solchen Vorhaben den höheren Betrag aus dem allgemeinen
Risikopuffer und dem teuersten installierten Programm. Der Trashpreis kommt
hinzu. Bekannte Kosten und der Handpuffer bleiben verbindlich. Eine mit dem
letzten Klick verfügbare Steal-Chance bleibt zulässig.

Bei bekannten gerezzten ICE berücksichtigt die Run-Bewertung öffentliche
optionale Begegnungsverstärkungen. Die Engine quotiert die jeweilige
Entscheidung aus dem aktuellen Karten- und Markerzustand. Die KI prüft den
unveränderten Pfad, Einzelreaktionen sowie die gemeinsame Reaktion der
betroffenen ICE. Sie berücksichtigt denselben verbleibenden Pfad auch vor
einer Zahlung im Run. Hat ein Erkundungsrun seine Route aufgedeckt und macht
eine quotierte Corp-Reaktion den vorher noch bezahlbaren Restpfad für eine
Zugriffszahlung zu teuer, verwirft der Run-Window-Owner diese Zahlung. An
Schadens- und Programmschutz gebundene Breaks behalten ihre eigene Prüfung.
Ist die einzige Folge eines legalen Encounter-Endes
ein Creditverlust mit anschließendem Run-Ende, verwirft der Run-Window-Owner
einen gleich teuren oder teureren Zahlungsschritt ohne finanzierbaren
Fortsetzungspfad. Der Vergleich gilt für dieses konkrete Encounter-Angebot.
Bei einer nativ quotierten Quellenzahlung verwendet auch dieser Vergleich
das gebundene Folgeinput für die inneren ICE, den Fort und die Pfadfakten sowie
das danach verbleibende Rig. Vorherige bedingte Stärkebindungen dürfen nicht
mit einem bereits verbrauchten Receiver im Folge-Rig kombiniert werden.

Für den sicheren Stärkebonus einer installierten Quelle stellt die Engine
dem Runner im aktuellen Rig `runnerEncounterStrength` bereit. Die Angabe
bindet Quelle, aktive Ziele, Betrag, Zustandsversion und gegebenenfalls Run.
Sie setzt einen kostenlosen, garantierten Bonus für genau eine Begegnung
voraus. Eine Würfelalternative zählt nicht zum gesicherten Betrag. Nach
der Aktivierung entfällt die Quelle im laufenden Run auch bei einem
erfolglosen Wurf. Eine zweite installierte Kopie bleibt separat verfügbar.

Die gemeinsame Pfadprüfung vergleicht pro Quelle und sichtbarer Begegnung
das Aufheben mit dem Einsatz auf einem passenden Icebreaker. Jeder Zweig
bezahlt anschließend den gesamten Weg mit den regulären Zahlungsregeln.
Nur der Begegnungswert des Ziels steigt. Die Kopie des Rigs im gewählten
Zweig führt den Verbrauch auf dem Restweg fort. Das gilt auch beim Prüfen
einer Zahlung vor einem weiteren ICE. Die aktuelle Begegnung bleibt an
ihre wirklichen Aktionsangebote gebunden. Die Vorschau erzeugt weder eine
Aktions-ID noch eine Vorentscheidung für einen späteren Zug.

`runner-encounter-strength-path.native.test.ts` prüft den Angriff mit zwei
Credits über zwei Mauern bis zum Diebstahl und Replay. Bei zwei nötigen
Verstärkungen reicht eine Quelle nicht. Zwei Quellen finanzieren den Weg
mit jeweils einer tatsächlichen Aktivierung.

Öffentliche Upgrade-Aufpreise für Agenda-Diebstahl bewertet der Owner für
den aktuellen Zugriff und für einen späteren Run getrennt. Quelleffekte,
die nach dem Trash bis zum Ende des Runs weitergelten, bleiben in der
aktuellen Kostenquote enthalten. Würde der Trash das verfügbare Guthaben
unter den noch nötigen Preis eines bevorstehenden Diebstahls drücken,
hat die Zugriffszahlung Vorrang vor späteren Einsparungen. Eine belegte
Öffnung eines zuvor unbezahlbaren bekannten Diebstahls zählt unmittelbar.

Trash-Impact ist ausschließlich an eine vorhandene `trash_accessed_card`-
LegalAction gebunden. `decline_trash` bei einem Agenda-Steal ist keine
Trash-Alternative und erhält keinen daraus abgeleiteten Verzichtswert.

Ein fehlender Steal-/Trash-Ertrag allein rechtfertigt keinen Abbruch nach dem
letzten ICE: Eine aus der eigenen sichtbaren CardSpec belegte Belohnung am
Ende eines erfolgreichen Runs bleibt ein eigenständiger Ertrag. Die aktuelle
Fortsetzungsprüfung berücksichtigt diesen nur bei kostenloser Fortsetzung,
vollständig bekannten Root-Karten und ohne projizierte Zugriffsgefahr; sie
hebt weder Pfad- noch Risikosperren auf.

Jede aktuell legale Run-/Access-/Jack-out-/Pump-/Break-Action erhält eine
planlokale `RunnerRunWindowActionAssessment`. Nur
`admissible === true` darf materialisiert werden. Eine fehlende Assessment
ist kein implizites Allow, sondern `Default-Deny`. Access-Fenster können auch
ohne noch vorhandenen `playerView.run`-Snapshot planbezogen aufgelöst werden,
wenn LegalAction, Fenstersemantik und auslösender Planursprung vollständig
gebunden sind.

Bei optionaler Restricted-Run-Kapazität ohne aktiven Run ist eine lokale
Reserve-/Wertablehnung dieses Moduls keine globale Action-Sperre, wenn
`runner.contest_remote` dieselbe exakte Start-Run-Action bereits als
`executable` zertifiziert hat. Die Routen-, Kosten- und Schadensprüfung bleibt
beim Remote-Owner; dessen Planinstanz und Executor bleiben erhalten. Andere
Actions, nicht ausführbare Remote-Routen und aktive Run-Fortsetzungen erhalten
dadurch keine Freigabe. Das Run-Window materialisiert weiterhin nur seine
eigenen ausdrücklich zugelassenen Actions.

Aktuelle, für den Actor sichtbare Zustände flexibler Breaker gehören zur
Runpfad-Evidence. Ein gewählter ICE-Typ muss deshalb durch den AI-DTO bis zur
planlokalen Encounterbewertung erhalten bleiben; private oder gegnerisch
verdeckte Auswahlwerte dürfen daraus nicht abgeleitet werden.

Eine Engine-Choice, die erst nach mehreren Run-, Rez- oder Pass-Ereignissen
entsteht, bleibt nur dann beim ursprünglichen Runplan, wenn die Ereigniskette
vom gespeicherten Planstand bis zur aktuellen StateVersion vollständig,
lückenlos und typgeprüft ist. Eine feste maximale Anzahl von
Zwischenschritten ist kein fachlicher Herkunftsnachweis. Zusätzliche
Ereignistypen, Lücken oder ein abweichendes Quell-ICE invalidieren die
Fortsetzung weiterhin fail-closed.

Die verpflichtende örtliche Zahlung-oder-Tag-Wahl nach Runerfolg bleibt beim
bereits gewählten Run-Owner. `run-window-optional-choices.ts` erhält Root,
Executor, Step und die zusammenhängende Engine-Fortsetzung. Der fachliche
Helfer `successful-run-tag-toll.ts` bindet Quelle, Run, aktuelle Optionswerte
und die unabhängigen CardSpec-Beträge. Der DTO erhält diese öffentlichen
Beträge und das Fort ausdrücklich; verdeckte Zugriffskarten sind keine
Bewertungsquelle.

Der Owner bezahlt die angebotene Zahlung, sofern keine günstigere
installierte Tagvermeidung vollständig gequotet ist. Eine ausschließlich
zur Tagvermeidung dienende Wegwerfquelle trägt dabei einen Ersatzwert von
einem Credit; Quellen mit weiteren Fähigkeiten werden nicht auf diesen Wert
reduziert. Ohne angebotene Zahlung bleibt die verpflichtende Tagalternative.
Die Choice-Ausführung übernimmt nur diese gebundene Auswahl. Die nativen
Szenarien in `packages/ai/src/runtime/maintenance-window-identification-please.native.test.ts`
belegen Zahlung und Verzicht trotz Guthaben mit anschließend erfolgreicher
Engine-Vermeidung; sie behaupten keine umfassende Tagstrategie.

### Freiwilliger Tagempfang gegen Credit-Ertrag

`optional_tags_for_credits` behält Capability, unabhängige Tag-/Creditbeträge
und den ersten erfolgreichen Run des eigenen Zugs als typisierten
`tagCreditExchange`-Effekt. Er ist ein bedingter wiederholbarer
Erfolgs-Engine-Ertrag, kein Selbsttag beim Installieren und kein sofortiges
Einkommen. Zusätzliche Kopien sind kumulative Quellen.

Die gemeinsame private `RunnerTagCreditExchangeQuote` bindet eine bezahlte
Installation, einen aktuellen einfachen Run oder die tatsächliche
Erfolgs-Choice. Installation und ihre Checkpoints laufen nativ auf einem
Clone. Der gemeinsame Receipt-Quoter verwendet wirkliche Tagvermeidung und
die eingefrorenen Erstempfangspakete; die count-only Schadensquote verbraucht
Prävention über deren Kostenowner. Erst eine überlebte vollständige Receipt
ruft denselben Credit-Gain-Owner wie die Ausführung auf. Automatische
Vermeidung bedeutet null Ertrag; neue Tagantworten und Schadensersatz bleiben
explizit unvollständig. Kein Abwurfseed und keine künftige Kartenidentität
werden vorausgesagt. Version, Quelle, Capability, Choice und Zahlen werden im
positiven DTO-Vertrag gebunden; nummerierte Angebote enthalten diese Quotes
nicht.

Run-Choice und Development teilen `assessTagCreditExchange`. Es berücksichtigt
wirkliche Nachher-Credits, verbleibende Hand und bezahlbare Bereinigung. Der
Development-Owner benötigt einen bekannten, finanzierten nützlichen
Zentralrun nach der Installation. Verschleiß-, Trash- und neue Gefahrenpfade
werden dabei nicht stillschweigend mit der alten Receipt-Quote bewertet.
Die Quote umfasst das aktuelle Guthaben und höchstens 32 kleinere
Nachherbudgets; ein fehlendes Budget ist keine behauptete sichere Zahlung.
Der begrenzte Horizont umfasst höchstens vier eigene Züge mit höchstens einer
Zahlung pro Quelle und Zug, einschließlich Installations- und
Tagbereinigungsgelegenheiten. Diese Amortisation ist kein heutiges Guthaben.
Die vorhandene Reserve-/Fundingzulassung und höherwertige Konkurrenzrouten
bleiben entscheidungswirksam.

Der einfache Run-Payoff liest dieselben installierten Quellenquotes als
Untergrenze eines unabhängig finanzierbaren optionalen Ertrags. Kopien werden
nicht blind summiert. Nach jedem echten Empfang wird die nächste Choice mit
dem aktuellen Erstempfang, Guthaben und verbleibenden Aktionen neu bewertet.
`runtime/an-open-tab.native.test.ts` belegt freie native Run-/Choice-Köpfe,
rechtzeitigen Verzicht bei tödlichem Erstempfang, sichere Gegenfälle,
registrierte Aufbau-/Fundingpläne und eine separat als kontrolliert benannte
bezahlte Installationsfortsetzung. Die gemessene normale Handstellung
bevorzugt den höherwertigen direkten Zugriff; sie ist kein Nachweis einer
allgemein bevorzugten Installation.

### Örtliche Tagzahlung und erster Tag-Erhalt

Der funktionale Compiler erhält `runner_pay_or_take_tags` als `run_tax` mit
Capability, Creditpreis und unabhängiger Tagmenge. Corp-Defense konsumiert
diese Mechanik über die vorhandene funktionale Root-Installations-/Rezquote;
es entsteht kein weiterer Aufbauplan. HQ-Installation und spätere Rez müssen
finanziert und im konkreten Fort sinnvoll sein. Bereits ausreichende
Bad-Publicity-Mittel mindern den belegten Zahlungsdruck.

Am aktuellen Toll-Fenster liefert `runnerRunPaymentQuote` die tatsächliche
Zahlung durch den bestehenden Engine-Runzahlungsowner: normale, gehostete,
darunter wiederkehrende, Bad-Publicity- und temporäre Runmittel sowie die
Nachherfakten. Der Run-Owner vergleicht den bleibenden Ressourcenverbrauch mit
der vollständig gequoteten installierten Vermeidung. Verfallende Mittel
rechtfertigen kein Opfer einer Schutzkarte. Quelle, unabhängige Beträge,
StateVersion, Run, Choice und Option sind gebunden; fehlende oder abweichende
Fakten scheitern sichtbar.

Eine Zahlung mit Unterstützungsfenster hat noch keinen bezahlten Split.
Der Run-Owner verwendet eine bereits vollständig gequotete Schutzalternative
oder öffnet den wirklich angebotenen Zahlungszweig. Das erhaltene ursprüngliche
Choice-Fenster darf die aktuellen Funding-Actions nicht erneut beanspruchen.
Die bestehende Zahlungsfortsetzung erhält Root, Executor und genau die gewählte
Option bis zur Wiederaufnahme; sie erfindet keine zukünftige Zahlung. Mehrere
aktuelle Unterstützungsquellen werden vom vorhandenen Run-Owner bewertet.
Der Engine-Credittarget belegt die noch offene Verpflichtung auch dann, wenn
deren ursprüngliche Action vor der Finanzierung noch nicht angeboten wird.
Eine gleichzeitig angebotene Rückkehr-Action bleibt in derselben Phase
klassifiziert, wenn zunächst Finanzierung gewählt wird.

Ein temporärer Funding-Executor ersetzt nicht den gespeicherten Owner der
suspendierten Choice. Die bezahlbare aktuelle Engine-Fortsetzung belegt deren
Readiness; die fehlende erneute Start-Run-Action ist dafür kein Blocker. Bei
Wiederaufnahme werden dessen ursprünglicher Executor und Optionsbindung
wiederhergestellt. Eine nachfolgende Maut darf an den wirklich abgeschlossenen
Choice-Step und die lückenlose Ereigniskette desselben Runs anschließen.

Vor Runstart reserviert `run-analysis/successful-run-tag-toll.ts` die sichtbaren
Erfolgsverpflichtungen auf dem gemeinsamen Restpfad-Ledger. Die Engine liefert
actor-private, an aktuelle Rig und Zug gebundene Erstempfangspakete mit
Präventionsgrenzen. Bereits im Pfad verbrauchte Schutzquellen oder zusätzliche
Antworten bleiben eine ausdrückliche Projektionsgrenze. Wenn sich das Rig
auf dem Weg ändert, belegt die bisherige Schadensprognose keine sichere
Tagannahme. Für die unabhängige Zahlung bleibt der sichtbare Mautpreis
bekannt. Die Planung reserviert ihn einschließlich eines möglichen
Fehlbetrags. Überlastete Quellen stehen zur Vermeidung nicht mehr bereit.
Mehrere Mautquellen,
Selbsttags und anschließender Schaden dürfen denselben Erstempfang und dieselben
Mittel nicht mehrfach verwenden. Der normale Funding-Need und die bestehende
Runzulassung konsumieren diese Nachherfakten; die allgemeine Hand- und
Economy-Policy wird dadurch nicht übergangen.

Kann der Runner eine Maut mit tödlicher Tag-Alternative nicht bezahlen,
endet die nachgewiesene sichere Linie vor der unbezahlten Maut. Die
Finanzierungslücke bleibt als eigener Bedarf erhalten; das Ledger enthält
nur den vollständig bezahlten Präfix, keinen negativen Kreditstand.
Nach einer Rigänderung ohne belegte sichere Tagannahme bleibt das
verfügbare Geld für die unabhängige Zahlung reserviert. Diese Reserve
senkt das verfügbare Zugriffsgeld, ohne den bezahlten Präfix zu ändern.
Ist die offene Maut die letzte Erfolgsverpflichtung ohne anschließenden
Selbsttag, kann die Routenauskunft den vollständigen Finanzierungsbedarf
weitergeben. Das ist keine Runfreigabe: Der gegenwärtige Pfad bleibt blockiert,
unbekanntes ICE bleibt bedingt und für den konkreten Reparatur-/Einkommensplan
gilt weiterhin die gebundene Engine-Projektion. Die offene Maut zählt weder
als Zahlung noch als belegtes Sonderguthaben, und spätere Zugriffskosten
benötigen nach der Zahlung eigenes Geld.
Die Bewertung eines bekannten Forts bestätigt in diesem Fall keinen
finanzierbaren Zugriff oder Trash. Mit bezahlter Maut greift weiterhin
derselbe exakte Restkreditnachweis.

Unmittelbare Selbsttag-Actions erhalten zusätzlich die echte Engine-Projektion
nach ihren Quellkosten und vor neuen Informationen. Der vorhandene Defense-Owner
verwirft einen in allen gequoteten Antworten tödlichen Kopf. Fehlende aktuelle
Quotes sind unbekannt, keine Freigabe. Die Scored-Reaktion allein ist keine
unbedingte Schadenszustellung im nächsten Korp-Zug.

`runtime/maintenance-window-identification-please.native.test.ts` prüft die
gebundene normale Zahlung, Schutzverzicht trotz Guthaben, reine und gemischte
verfallende Mittel sowie native Unterstützungsfortsetzungen mit einer oder
zwei Quellen und aufeinanderfolgenden Mautquellen. Die
Bad-Publicity-Gegenfälle sind kontrollierte aktuelle Choices, keine Behauptung
über deren anfängliche Targetwahl.
`runtime/successful-run-tag-planning.native.test.ts` beginnt für Corp-Aufbau,
Run-Funding und Selbsttag-Sicherheit vor dem Aktionskopf mit sämtlichen legalen
Konkurrenten. Replay und StateHash sichern die ausgeführten Fortsetzungen.
Die zuständige Corp-Punishstrecke steht im
[Corp-Vertrag](corp-plan-contracts.md#schaden-beim-ersten-tatsächlichen-tag-erhalt).

Bei einem gemeinsamen Bruch mehrerer Subroutinen zählt die Zahl der nötigen
Aktivierungen. Eine Überlastung kann Run-Ende und Kreditverlust zusammen
brechen. Ein so genutzter Breaker steht für das nächste ICE nicht mehr zur
Verfügung. Die Wegberechnung vergleicht deshalb auch die Variante, die
Quelle am äußeren ICE zu erhalten.

Ein angebotener einfacher Break einer harten End-the-Run-Subroutine wird vor
verbleibendem reinen allgemeinem Kreditverlust bezahlt. Der Verlust ist auf
die danach vorhandenen allgemeinen Credits begrenzt; er ist keine weitere
Zahlungspflicht und verbraucht keine Run- oder Breakerpools. Das gilt auch für
wiederverwendbare Breaker. Wartung, weitere Break-Effekte, unbekannte Folge-ICE
und echte Vollbreakpflichten benötigen weiterhin ihre eigenen vollständigen
Nachweise. `maintenance-window-tollkeeper.native.test.ts` prüft den letzten
Credit, die finanzierte Alternative, den aktuellen Plan und die echte
Engine-Auflösung einschließlich Replay.

## 9. `runner.expose_information`

Installiert der Konzern vor dem endgültigen Runerfolg ein weiteres ICE,
kann die neue Smarteye-Entscheidung beim laufenden Run verbleiben. Der
aktive Ausführungsplan muss die letzte Bewegung und die lückenlose
öffentliche Folge bis zur Installation am selben Fort tragen. Eröffnung
und Bestätigung müssen dieselbe sichtbare aktive Reservequelle mit dem
passenden Installationsfenster belegen. Beide Angebote müssen auf die
erste, noch nicht aktivierte Installation zeigen. Eine verdeckte Auswahl
wird dafür nicht gelesen. Fehlt diese Bindung, begründet die Installation
keine Zuständigkeit.

Eine aktuell gebundene Installation kann einen unabhängigen Informations-
und Verteidigungszweck haben. Fehlender Informationsgewinn sperrt keine
der Verteidigung zugebundene Ausführung; fehlender Verteidigungsbedarf
sperrt keine konkret angebotene Informationsvorbereitung. Wenn beide den
identischen Installationskopf verwerfen, bleibt dies genau eine
Nichtausführbarkeits-Disposition beim Informationsowner. Der Scheduler
prüft doppelte und widersprüchliche Klassifizierungen weiterhin streng.
Aktivierungen, Optionen und Fortsetzungen behalten ihre eigenen Owner.
Die native Jayne-Prüfung variiert unbekanntes ICE am selben legalen
Installationsangebot und prüft die tatsächliche Entscheidung und Replay.

Eine Installation für den privaten HQ-Einblick nach einem Archiv-Run
verlangt unbekannte HQ-Karten und eine nutzbare Gelegenheit für den
Zugriffsersatz. Unbekanntes ICE zählt für diese Fähigkeit nicht als Ziel.
Die Installation, der Archiv-Run und die Entscheidung über den Verzicht auf
den normalen Zugriff bleiben getrennte Entscheidungen.

[Vorbereitete ICE-Begegnungen](../card-rules/prepared-ice-encounters.md)
verbinden eine aktuelle Aufdeckung mit einem bedingten späteren Stärkeeffekt.
Bei bezahlten Messungen bindet jeder Informationsplan genau eine Quelle
und eine öffentliche ICE-Position. Verschiedene Ziele derselben Quelle
bleiben dadurch im Vergleich des Zugplaners unterscheidbar.
Der Informationsowner führt die Installation und die kanonisch gebundene
Aktivierung samt Betrachtungsfortsetzung aus. Betrag und Aufdeckmerkmal
bleiben durch Hint, Semantikprofil und aktuelle LegalAction erhalten.
Der aktuelle Informationswert begründet die Zahlung; bekannte Information
allein tut dies nicht. Die spätere Runbewertung erhält neu abgeleitete,
quellen- und versionsgebundene Engine-Stärkefakten, keine lokale Formel.
`prepared-ice.native.test.ts` prüft den tatsächlichen Installations- und
Aktivierungskopf, native Choice, Replay sowie den Gegenfall mit genügend Geld.

Informationsereignisse werden anhand der Mechanik ihrer genau gebundenen
CardSpec-Fähigkeit erkannt. Der bestehende Informationsowner besitzt auch
bei _Ice and Data Special Report_ die optionale Fortwahl und die anschließende
Zielkartenwahl. Beide Stufen binden denselben Root, die aktuelle Enginechoice,
Quelle, StateVersion und vorige Ausführungs-Lease. Der Owner vergleicht den
sichtbaren Informationswert der angebotenen Forts und wählt bis zur aktuellen
Obergrenze alle nützlichen Zielpositionen. Bei fehlendem Informationsgewinn
bleibt der ausdrückliche Verzicht zulässig. Der Payloadresolver übernimmt
nur die bereits gebundenen Options-IDs. Ein fehlender Ursprungsplan oder eine
widersprüchliche Quelle scheitert vor der Payload strukturiert. Bereits bekannte
Choice-Ziele binden über ihre vorhandene native Kartenprojektion; die
Positions-ID der Option bleibt auch nach einer Aufdeckung unverändert.
`expose-information-audit.native.test.ts` prüft Handaktion, Fortwahl,
Mehrfach-Aufdeckung, erhaltenen Root und fehlenden Ursprung nativ.

Mehrfach-Aufdeckungen liefern aus der Engine gleich lange, gleich geordnete
`publicRevealDefinitionIds`, `exposedServerIds` und `exposedPositionKeys`.
Informationsowner und bestehende Belief-Projektion konsumieren diese tatsächlichen
öffentlichen Beobachtungen. Anzeigetexte ersetzen keine Positionsbindung.
Mehrere Server und ICE-/Root-Positionen bleiben getrennt; installierte R&D-Karten
erzeugen kein Wissen über die verdeckte R&D-Spitze. Fehlende, widersprüchliche
oder doppelte Bindungen scheitern mit strukturierter Diagnose. Null ausgewählte
Ziele erzeugen keine Beobachtung; der AI-DTO erhält dafür das öffentliche
`revealedCount` einschließlich der Null. Die Erinnerung ist kein zusätzlicher Chooser.

Ein Event-Run mit vorgezogener ICE-Aufdeckung erhält sein statisches Merkmal
`eventApproachIceExposeBeforeRez` durch den produktiven LegalAction-DTO bis zur
Runquote. Die generische CardSpec-Übersetzung erhält den Aufdeckeffekt; der
gemeinsame Run-Nutzenvergleich verlangt dafür eine tatsächlich unbekannte,
unrezzte ICE am Ziel. Bekannte ICE und leere Forts erzeugen keinen solchen
Zusatznutzen. Die Remote-Vorbereitung klassifiziert ausschließlich Aktionen
vor einem Run und weist die aktuelle Aufdeckfolge keinem konkurrierenden
Vorbereitungsplan zu.

Die Betrachtungsfortsetzung bindet dieselbe Engine-Quelle und ausgewählte
Aufdeckerinnerung: entweder eine installierte Quelle oder die bekannte eigene
Eventkarte im Heap bei aktivem Event-Aufdeckmerkmal. Run, Ziel, Parent,
Ereignisfolge und StateVersion bleiben exakt gebunden. Diese Quellvarianten
ändern die Zuständigkeit des bestehenden Informations- und Runfenster-Owners
nicht.

Der Hint-Compiler erhält außerdem den typisierten, periodischen
Bad-Publicity-Wurf eines Virus als dynamische und zufallsabhängige Wirkung.
Das ist kein garantierter Ertrag und kein Aufbau- oder Siegplan. Fehlt nach
dieser Datenkorrektur weiterhin eine Entwicklungsrolle samt begrenztem
Parentbedarf für den späteren HQ-Ertrag, bleibt diese Strategieanbindung
ausdrücklich offen.

**Klasse:** `bounded_sequence`
**Rolle:** enger Informations-Child des aktiven Runplans
**Status:** registrierter produktiver Owner; Fähigkeitsgrenzen siehe Einstieg.

Das Modul entscheidet im Approach-ICE-Fenster ausschließlich zwischen dem
exakten Smarteye-Aufdecken und dem exakten Verzicht. Es übernimmt weder die
Serverwahl noch die Runentscheidung: Root und Parent bleiben der bereits
gewählte Pressure-/Contest- beziehungsweise Run-Window-Plan.

Die Strategie lautet:

- unbekanntes, unrezztes ICE genau einmal aufdecken;
- eine bereits bekannte oder durch dieses Modul früher aufgedeckte exakte
  ICE-Instanz nicht erneut aufdecken;
- die Erinnerung nur aus einer tatsächlich planselektierten privaten
  LegalAction aufbauen und erst ab einer späteren `stateVersion` verwenden;
- die Erinnerung an Server und Karteninstanz binden, damit verdeckte
  Identitäten nicht über andere Server hinweg geraten;
- bei fehlendem exakten Runursprung, uneindeutigem Fenster oder unvollständiger
  Bindung fail-closed abbrechen.

Die lückenlose Ereigniskette eines aktuellen Turn-Plan-Lease darf zwischen
Run-Fortsetzung und Approach-ICE-Fenster auch Corp-Root-Rez-Ereignisse im
angegriffenen Server enthalten. Diese ändern den Runursprung nicht. Actor,
Root-Platzierung, Server und alle StateVersion-Übergänge bleiben exakt
geprüft; ein fremder Server oder eine Lücke zertifiziert diese Fortsetzung
nicht. Die native Regression aus Paarung 489, Spiel 27, D112 erhält den
HQ-Pressure-Root und dessen Run-Window-Parent über zwei solche Ereignisse.
Auch genau eine native Corp-Runstartantwort darf zwischen dem gebundenen
normalen Runstart und dem ersten Approach liegen. Ihre öffentliche oder
redigierte Choice-Quittung, aktive Lease, lückenlose Versionsfolge, Run-ID,
Server, Runde und äußerste ICE-Position müssen zusammenpassen. Verdeckte
Choice-Identitäten und gewählte private Optionen werden dafür nicht gelesen.
Die Herkunftsprüfung bleibt für andere Übergänge unverändert streng.

Wird nach dem gebundenen Verzicht auf bekanntes ICE genau dieses ICE im
angegriffenen Fort rezzed, kann sein einziges aktuelles
Subroutinen-Fortsetzungsangebot eine Trace eröffnen. Die automatische
Rules-Einzelaktion darf den erledigten Informations-Child dann nicht als
späteren Trace-Executor zurücklassen. Nur bei exakt passender Root-/Child-
Bindung, aktiver Ausführungs-Lease, gleicher Run-/ICE-/Quellenidentität,
lückenloser Verzicht-/Rez-Quittung und aktueller sichtbarer Trace-Subroutine
ermittelt der vorhandene Run-Window-Owner die unveränderte LegalAction und
bindet seinen eigenen Executor unter demselben Root. Die anschließende
Trace-Choice verwendet unverändert die vorhandene Base-Link-/Kostenquote.
Andere Rules-Einzelaktionen, fehlende oder fremde Quittungen sowie
Informationsgrenzen bleiben unverändert. Die native Regression
`run-window-expose-trace-handoff.native.test.ts` prüft den realen
Folgeschritt, Zahlung, Replay und ablehnende Gegenfälle.

Das plan-eigene Informationsgedächtnis ist privilegierter lokaler
KI-Zustand. Es erweitert weder PlayerViews noch PublicEvents und darf nicht
als allgemeine Hidden-Info-Quelle verwendet werden. Im TurnPlanner wird der
Informationswert in der vorhandenen Flexibilitätsdimension bewertet; eine
neue globale Bewertungsautorität entsteht nicht.

### Vertikale Implementierung der Informationsentscheidung

[`createRunnerExposeInformationModule`](../../../packages/ai/src/runner/expose-information/expose-information-plan-module.ts)
ist der Einstieg in `runner/expose-information/`. Der Owner bündelt:

- `expose-information-signals.ts`: den konkreten Approach-ICE-Entscheid,
  die Revalidierung des Runursprungs und die proaktiven Informationsfenster.
- `expose-information-plan-module.ts`: Discovery als Run-Child beziehungsweise
  eigener Informationsplan, P3-Assessment und aktuelle Action-/Quellenbindung.
- `expose-information-dispositions.ts`: den begründeten Verzicht auf wiederholte
  Information beziehungsweise die Ablehnung des Verzichts bei unbekanntem ICE.
- `expose-information-memory.ts`: Erinnerung ausschließlich an eine tatsächlich
  ausgewählte, aktuelle Aufdeckaction dieses Owners.
- `expose-information-types.ts`: Signale, Planstatus und Erinnerungsdatensatz.
- `expose-installed-card-choice.ts`: bewertet die aktuellen Fort- und
  Kartenoptionen anhand von `PlayerView` und dem gemeinsamen Positionswissen
  aus `BeliefState`. Das Positionswissen unterscheidet weiterhin bekannte
  Installationen von nachgerückten oder ersetzten Karten. Öffentliche
  Bewegungs- und Tauschangaben entwerten die betroffenen ICE-Positionen.

Die Zielauswahl verwendet dasselbe Positionsgedächtnis wie die Bewertung
von Remote-Zugriffen. Nach dem Werten einer aufgedeckten Agenda ist ein
nachgerücktes verdecktes Upgrade ein neues Aufdeckziel. Eine zusätzliche
Installation erhält das Wissen über unveränderte Positionen. Die Engine
projiziert die für den Runner bekannten installierten Karten im
`PlayerView`. Die Erinnerung an eine bereits gewählte Aufdeckaktion bleibt
beim Planportfolio.

Der Owner erhält side-sicheren Input, aktuelle Kandidaten und das vorherige
Planportfolio. Er benötigt keinen injizierten Runtime-Dienst. Run-Root,
Parent, Executor, Quelle, ICE und StateVersion werden wie bisher exakt
gebunden. Proaktive Signale berücksichtigen unbekannte installierte Karten,
passende Informationswerkzeuge und bereits vorhandene Duplikate.
Proaktive Informationspläne übernehmen die aktuellen Action-Dispositionen in
Discovery, Assessment und Materialisierung. Sperrt Defense eine angebotene
Aktion wegen der Handreserve für den nächsten Corp-Zug, bleibt die konkrete
Informationsroute bis zur Neubewertung zurückgestellt. Die gebundenen
Aufdecken- und Verzichtsfenster laufender Runs behalten ihre eigene Prüfung.
Nach einem ausgeführten Verzicht kann ein weiteres Approach-Fenster desselben
Runs den vorhandenen Run-Parent übernehmen. Der Owner prüft die ursprüngliche
Lease, die lückenlose Folge von Rez und weiterlaufenden Run-Fenstern am selben
Fort sowie die aktuelle Quelle und das neue ICE in den Engine-LegalActions.
Die Engine kann einen Rez-Verzicht am angeflogenen ICE ohne Serverkennung
publizieren. Die gebundene Run-Kette hält diesen Regelschritt im selben Run.

Die Live-Runtime ruft die Signalbildung, Dispositionen und den Erinnerungsschreiber
auf. Der zentrale Choice-Einstieg delegiert an die bestehende Ownerfunktion.
Das gemeinsame Portfolio persistiert und validiert das Erinnerungsschema;
fachliches Schreiben und Lesen der Erinnerung liegen beim Informationsowner.
Die taktischen Planstandards kommen aus `runner-tactical-module-support.ts`.
Die Extraktion verändert keine Bewertung, keine Optionsauswahl und keine
Informationsberechtigung. Ihr Nutzen liegt darin, dieselbe fachliche
Entscheidung von der Aufnahme der Fakten bis zum späteren Wiedererkennen
einer aufgedeckten Instanz an einer Stelle verfolgen zu können.

## 10. Kein Runner-Fallbackplan

Der Runner-Scheduler erzeugt keinen „do something“-Plan. Economy,
Handpuffer oder anderer generischer Support handeln nur mit eigener positiver
Admission, endlichem Ziel und Abschlussbedingung. Ein Probe-Run benötigt
einen ausführbaren Pressure-/Informationsplan mit Target, Risiko und
erwarteter Konversion. Fehlt eine solche Planroute, wird die Lücke sichtbar
fail-closed behandelt.

Nach einer Informationsgrenze quotiert der bestehende Run-Parent den
verbleibenden sichtbaren Pfad erneut. Neben der deterministischen
Breaker-Abdeckung berücksichtigt er dieselbe kanonische
Random-Break-/Damage-Risikobewertung wie Run-Start und Abbruchprüfung.
Bei einer reinen Zahlung gegen das Runende vergleicht das Runfenster
zuerst die zugelassenen, vollständig finanzierten Wege zum Zugriff.
Ist der restliche Weg mit der Zahlung sicher, zählt ein Zufallsbruch
mit möglichem Eigenschaden nicht zu diesen sicheren Wegen. Ohne eine
solche Zahlungsroute bleibt die bisherige Risikoprüfung maßgeblich.

Die bedingte Zufallsbruchroute wird als Erfolgszweig im gemeinsamen sichtbaren
Pfadprüfer gequotet. Dieselben Engine-Quotes prüfen Stärke, Subroutinen,
Zahlungen und alle bekannten Folge-Encounters; bloß vorhandene Subroutinen
sind kein Coverage-Nachweis. Die Quote markiert tatsächlich verwendete
Zufallsbreaks ausdrücklich als bedingt. Der Risk-Owner prüft anschließend
Handpuffer und Fehlschaden; ein Score-Threat hebt keine physische Sperre auf.
Wenn die bedingte Route genau ein bekanntes, bereits rezztes ICE bewertet
und dessen äußerster Encounter einen Run-Stopp enthält, übernimmt der
Run-Start den direkten Schaden aus derselben Engine-Quote. Der Mindestpuffer
deckt einen maximalen Fehlschaden und den dabei noch offenen direkten
Schaden. Defense kann die Lücke mit einem legalen Draw schließen, wenn die
erneute Quote denselben Run im verbleibenden Klickfenster erlaubt.
In Paarung 932/R1/G4 startet der Runner mit vier Handkarten. Ein Fehlwurf
mit Blink kann bis zu drei Net-Schaden verursachen. Die offene Subroutine
von Shotgun Wire verursacht zwei weitere.

Hat der bedingte Pfad genau ein bekanntes ICE mit einer einzelnen
Break-/Jack-out-Sperre, prüft dieselbe Projektion auch den Fehlschlag. Kann
die Corp die unmittelbar folgende unbekannte Schicht rezzen, muss nach dem
möglichen Fehlschaden deren bestehender Handpuffer ohne Breaker-Abdeckung
reichen. Sichtbare Rez-Unterstützung zählt zum Rez-Potenzial. Der Encounter-Owner
verwendet denselben Puffer, sobald ein Rez die einzelne Sperre aufdeckt.
Dazu bindet er die konkrete Breakaktion und den noch offenen Lock an die
aktuelle Engine-Quote und entnimmt das nächste ICE dem verbleibenden Pfad.
Paarung 915/R2/G32 zeigt die legale Fortsetzung ohne Wurf. Mit fünf Handkarten
überlebt der Runner das zweite ICE. Ein Fehlschlag senkt die Hand auf zwei
Karten und führt zur Flatline. Paarung 915/R1/G29 belegt den legalen Ausstieg
vor der Sperre und die anschließende
erzwungene Begegnung im gespielten Zweig. Die Erfolgsfolge mit bezahlten
Breaks verbleibt in der normalen Pfadquote.

Ein ausreichend gepufferter probabilistischer Pfad darf deshalb nach dem
letzten unbekannten ICE zu Zugriff konvertieren; fehlende sichere Coverage
allein beweist keine unerreichbare Route. Die Diagnose kennzeichnet diese
bedingte Erreichbarkeit ausdrücklich. Aktueller Handpuffer, Funding,
unvermeidbare Gefahren und konkrete Engine-LegalActions bleiben bindend;
eine tödliche oder bereits verbrauchte Break-Option wird dadurch nicht
freigegeben. Parent, Executor und Action-ID bleiben beim aktuellen Runplan.
Die Zweckänderung zu Zugriff erzwingt allein keinen Break: Die konkrete
Engine-Fortsetzung muss den Run beenden oder eine andere separat bewertete
Gefahr muss den Break verlangen. Ein Break gegen ausschließlich auf das
nächste Encounter wirkende Subroutinen besitzt am innersten ICE keinen
Zweck, sofern dessen Quote keine Umleitung oder Rückversetzung enthält.
Diese Zielprüfung gehört zur Encounter-Action-Admission und bleibt von der
Wahl eines bestimmten Breakers unabhängig.

Dasselbe Modul lehnt einen Break ab, wenn die aktuelle Engine-LegalAction
`breakSubroutinePurpose: zero_damage_no_secondary_effect` zertifiziert.
Die Engine prüft dafür die tatsächlich abgeleitete Nullschadensmenge aller
gebrochenen Subroutinen sowie aktive Vollbruch-Schadenspflichten, eigene
Vollbruch-Payoffs und Spezial-/Erfolgseffekte der Breakerfähigkeit. Ein
gemischter Break mit wirksamer ETR, positive oder unbekannte Schadensmengen
und eigenständige Vollbruchwirkungen erhalten dieses Zertifikat nicht.
Legalität, Quelle, Subroutinen und StateVersion bleiben unverändert gebunden;
ein bestehendes Run-Commitment überstimmt die fehlende Wirkung nicht.
Die ausschließlich schädliche Pflicht, den benutzten Breaker nach Runende
zu trashen, begründet dabei keinen eigenständigen Nutzen eines Nullschadens-
Breaks. Ebenso erzeugt reiner zufälliger Eigenschaden beim Break keinen
positiven Zweck für das Verhindern von null Schaden. Die Engine klassifiziert
diese mechanischen Effektarten generisch;
positive Erfolgs-/Counter-/Folgebreakeffekte und aktive Vollbruchpflichten
bleiben ausgeschlossen. Paarung530 G33/D190 reproduziert den ursprünglichen
Null-Core-Break mit allen 189 Präfixhashes und neun Checkpointbindungen.
Das aktuelle Engine-Zertifikat erhält dort die legale ETR-Breakauswahl beim
bisherigen Run-Executor; eine direkte ursprüngliche Fortsetzung spart gegenüber
Nullbreak plus ungebrochenem ETR einen Credit und erhält die Breakerinstanz.
Die allgemeine Safety-Einordnung berücksichtigt ebenfalls die aktuelle
Engine-Schadensmenge: ausdrücklich null direkter Schaden ist keine
unmittelbare Gefahr, auch bei Core-Schaden. Positive und unbekannte Mengen
bleiben Gefahren; eigenständige Vollbruchpflichten und Breakerwirkungen
bleiben beim bestehenden Encounter-Owner. Ein wirkungsloser Schadensbreak
darf dadurch keinen bezahlbaren ETR-Break ausschließen.

Die konkrete Break-Zulassung und die Pump-Vorbereitung verwenden denselben
kumulativen Schadens-/Handreservennachweis. Ein Break positiver aktueller
Schadenssubroutinen darf diese Reserve auch schützen, wenn der spätere
Zugriffspfad nicht mehr bezahlbar ist. Das entlastet weder einen alleinigen
Folge-ICE-Lock noch einen Schadensbreak oberhalb der gebundenen Reserve.

Bei einem nachweislich nicht mehr konvertierbaren bekannten Run darf derselbe
Encounter-Owner zusätzlich bezahlbaren aktuellen Core-Schaden begrenzen,
auch wenn der gebundene Handboden bereits eingehalten wird. Dazu quotiert er
die erforderlichen Pump-Schritte und bezahlbaren Schadensbreaks gemeinsam,
vergleicht die tatsächlich verbleibenden Verluste bis zum ETR und wählt bei
gleicher Wirkung die günstigere Folge. Eine unbezahlbare Vorbereitung wird
nicht begonnen. Eine finanzierte Zugriffsroute, unbekannte Zahlungsalternativen
und eigenständige Vollbruchpflichten erhalten diese Ausnahme nicht. Reale
Engine-Folgen aus dem D161-Kontext von `match_28287bd1967ac166` prüfen volle,
teilweise und unbezahlbare Mitigation sowie den finanzierten Gegenfall.

Die öffentliche exakte `pendingAutoPassIceId`-Bindung bleibt durch die AI-DTO
erhalten. Access- und Pump-Restpfade verwenden die gemeinsame verbleibende
ICE-Projektion und quotieren diese bereits gebundene Auto-Pass-Schicht nicht
erneut. Eine fehlende Bindung oder eine andere ICE entfernt keine innere
Schicht. D102 desselben Matches und die entsprechenden Gegenfälle prüfen
den Übergang beim bestehenden Run-Owner.

Blockiert die zunächst günstigere aktuelle ETR-Antwort den bekannten
Restpfad durch kumulierten Schaden, quotiert derselbe Pump-Owner zusätzlich
den vollständigen aktuellen Bruch. Nur ein vollständig bezahlbarer
Pump-/Breakpreis mit danach überlebbarem bekannten Restpfad macht diese
Vorbereitung zulässig. Unbekannte innere ICE oder ein nicht bezahlbarer
Vollbruch zertifizieren keine solche Alternative.

Die bekannte Pfadquote unterscheidet einen nicht bezahlbaren Quell-Break von
fehlender Breaker-Abdeckung. Würde ein Zukunftseffekt den sonst passierbaren
bekannten Restpfad sperren, bleibt die exakte unbezahlte Breakquote als
Finanzierungsbedarf erhalten. Sie darf nicht verworfen und dadurch die
Folgeschicht fälschlich als physisch unbrechbar eingeordnet werden.
Auch die nachgelagerte kumulative Schadensprüfung erhält diese Einordnung:
Ein aktuell nicht finanzierter, strukturell gequoteter Pfad bleibt
`blocked_unpayable`, selbst wenn sein ungeblockter Schaden tödlich wäre.
Der Run bleibt gesperrt; daraus entsteht jedoch kein Bedarf für einen
zweiten gleichwertigen Breaker. Tatsächlich fehlende Abdeckung und ein
unabhängiger Handpuffermangel behalten ihre eigenen Blocker.
Eine zusätzliche Encounter-Gebühr bleibt dagegen ein Creditbedarf. Macht sie
den Restpfad mit dem aktuellen Budget unbezahlbar, entsteht daraus keine
physische Zugangssperre und keine Pflicht, ihre Quelle teurer zu brechen.
Die Pfadquote erhält die günstigere zulässige Zahlung für die Finanzierung.

Eine optionale Verhinderung eines einzelnen Programmverlusts durch ICE
mindert die Reserve vor verdecktem ICE nicht pauschal. Mögliche Ziele,
Selbstschutz, verbleibende Subroutinen und die Kosten einer Abschaltung
stehen erst in der konkreten Begegnung fest. Der Run-Owner vergleicht dann
über `runnerTrashPreventionQuote` die verfügbaren Zahlungen und den Verzicht
mit dem jeweils verbleibenden Pfad. Das Brechen der bedrohlichen Subroutine
und ein späterer Schutz desselben Programms sind alternative Verläufe.

Der bestehende Run-Risiko-Owner bewertet vor dem Start und in jedem gebundenen
Fortsetzungsfenster das aktuelle Programm-Investment neu. Bei unbekanntem ICE
und aktiver Rez-Möglichkeit beträgt dessen zusätzlicher Creditpuffer höchstens
die aktuellen Corp-Credits und höchstens die Summe der sichtbaren
Installationskosten der eigenen Programme. Maßgeblich ist das Maximum aus
diesem Wert und dem bestehenden Risikopuffer; beide werden nicht addiert.
Ein Informations-Probe darf einen Fehlbetrag dieses Investmentpuffers nicht
übergehen. Ebenso wenig darf seine begrenzte Credit-Ausnahme einen
bereits gequoteten fehlenden Handpuffer freigeben. Bei gedeckten Run-Credits
übergibt die aktuelle erreichbare Route den noch im selben Zug herstellbaren
Puffer an Defense; nach dem Draw wird neu quotiert. Die nativen Zustände
506/G21/D105, G31/D104 und G32/D59 beginnen sonst mit Hand drei vor einer
unbekannten ICE. Tatsächliche Engine-Gegenfolgen zeigen unmittelbares
Überleben mit mindestens vier Handkarten vor dem später aufgedeckten Net4;
der reparierte G21-Owner wählt Bargain with Viacox für sieben Handkarten,
G31 und G32 den Basisdraw für vier. Die Identität der
verdeckten ICE ist kein KI-Input und ein anderer ganzer Spielgewinn wird nicht
behauptet. Fehlende Programmkosten belegen keinen sicheren Pfad. Die explizite
Ausnahme für Matchpoint-Zugriffe mit stabiler universeller Coverage bleibt.
Die Reserve ist eine Risikopolicy, keine Vorhersage der verdeckten ICE-Identität,
keine garantierte Breakquote und kein Nachweis, dass verlorene Karten erneut
verfügbar wären. Historisch sichere Zugriffe ersetzen die aktuelle Prüfung
nicht. D96 des Matches e553 startet mit drei Credits und fünf Credits sichtbarem
Programm-Investment bei 17 Corp-Credits nun eine Funding-Aktion für die
Remote-Coverage statt des ursprünglichen R&D-Runs. Leeres Rig, fehlende
Rez-Liquidität und ein Pfad ohne unbekanntes ICE erzeugen keinen solchen
Zusatzpuffer. Verschlechterte Reserven bleiben beim bestehenden Run-Executor
und führen am legalen Abbruchfenster zur Neubewertung des Jack-out.
Die vorab gebundene Reserve für unbekanntes ICE gilt auch vor dessen
Informationsgrenze: Bekannter Schaden darf den reservierten Handpuffer nicht
verbrauchen; seine Vermeidung darf nur aus Credits außerhalb derselben
Reserve finanziert werden. Im laufenden Informations-Encounter schützt der
bestehende Schadens-Break-Owner diesen Handpuffer auch dann, wenn der Schaden
allein noch nicht tödlich wäre. Eine bereits gequotete einmalige Zahlungsquelle
wird im exakten Kostenfenster verwendet, wenn sie die nach der Zahlung fehlende
Creditreserve für den weiterhin unbekannten Restpfad vollständig finanziert.
Plan, Quelle, ursprüngliche Action und Engine-Fenster bleiben dabei gebunden.
Ein durch Zahlungsunterstützung unterbrochenes Encounter ist keine neue
Entscheidung über ungeblockten Schaden. Während die Engine ausschließlich
die markierte Kostenfortsetzung und ihre Zahlungshilfen anbietet, verlangt
weder die Schadensbewertung noch die vollständige Pump-Kostenprognose
des Informationsplans eine dort nicht angebotene Encounter-Continue-Quote.
Der bestehende Continuation-Owner validiert und erhält die ursprüngliche
Action-, Plan- und Step-Bindung. Im regulären Encounter bleiben fehlende
Restquoten ein strukturierter Fehler.

Die unbekannte Zugriffskarte behält denselben Mindestpuffer auch nach bereits
bekanntem ICE-Schaden. Die gemeinsame Schadensprojektion zählt nur aktuell
gequotete ungebrochene Subroutinen nach bezahlten Breaks und Prävention; die
Zugriffsreserve verwendet die verbleibende Hand. Vorhersehbar eintretender
Schaden berücksichtigt dabei den bestehenden kritischen Zustand bei höchstens
einer verbleibenden Karte, ohne zukünftige Ereignisse oder Karten zu erfinden.
Defense leitet aus dem konkreten Fehlbetrag die benötigte Starthand ab. Eine
endliche Folge aktueller unbesteuerter Einzel-Draws muss dieselbe Run-Action
mit positivem Nutzen, erfüllter Reserve und verbleibendem Runklick erreichen.
Nach jedem Draw gelten erneut die aktuellen LegalActions. Native Zustände aus
Paarung 578/G35 belegen Draw–Draw–Run, drei bekannte Data-Darts-Schaden und
zwei verbleibende Karten vor unbekanntem Zugriff; volle Hand und reale
Prävention eröffnen die Route, fehlende Klicks und Drawtax keine freie Folge.
Die Gegenfolge ist bis zu den ausdrücklich bedingten Corp-Rezpässen
deterministisch geprüft; sie garantiert weder die verdeckte Karte noch den
Matchsieg.

Das gilt bereits im reinen Finanzierungsfenster vor der ursprünglichen
Kostenfortsetzung. Side, Timingpunkt, StateVersion, Zahlungsfenster und
ursprüngliche Action bleiben gebunden. Bei kombinierten Subroutinen ist
`traceStarted` der kanonische Startfakt: Derselbe Event kann wegen eines
vorangehenden Schadenseffekts `effectKind: damage` tragen. Der bestehende
Run-Owner erhält dennoch die exakte Trace-Choice und ihre Finanzierung;
Run-/Serverbindung und lückenlose Ereigniskette bleiben erforderlich.
Paarung 529/G19/D205–207 prüft Gebot sieben, die einmalige Swiss-Zahlung
und das exakt fortgesetzte Gebot nativ. Der ursprüngliche Abbruch erhält
dadurch keinen nachträglich erfundenen Endstand.

Auch ausschließlich verpflichtende Encounter-Fortsetzungen erhalten den
bestehenden Run-Executor nach einer lückenlosen Movement-/Rez-Folge und nach
dem exakt gewählten, abgeschlossenen Trace-Gebot. Mehrere Trace-Subroutinen
derselben Begegnung verlieren dadurch ihre aktuelle Zahlungsbindung nicht.
Ein allgemeiner Corp-Rez-Pass hat dabei fachlich keinen Zielserver. In dieser
bereits lückenlos an Run, Root und Executor gebundenen Ereigniskette darf
`decline_rez` ohne `serverId` vorkommen. Ein explizit anderer Server, ein
anderer Akteur, eine fehlende Rez-Zielbindung oder eine Ereignislücke erhält
keine solche Fortsetzung. Paarung 592/Runde 3/G10 prüft die originale
Hunter-Trace- und Swiss-Zahlungskette ohne erfundenen Ersatzserver (SP-168).
Die KI-DTO-Projektion erhält dazu die bereits side-sicheren öffentlichen
`traceId`, `traceSuccessful` und `choiceId`; sie ergänzt keine verdeckten
Fakten. Fremde Runs, Server, Executor, Choices oder Ereignislücken erlauben
keine Ursprungsübernahme. Paarung 570/R3/G38 prüft zwei Gebote sechs und
die Chiba-Auszahlung erst vor der zweiten Zahlung samt Engine-Replay.

Bei einem offenen Trace mit festem Tag-Effekt vergleicht die bestehende
Gebotsbewertung Nullgebot und kleinstes wirksames Schutzgebot. Die Engine
projiziert beide bis zum selben erzwungenen Run-Ende und führt die bezahlbare
Standardentfernung der erhaltenen Tags im Nullzweig aus. Ein fortsetzbarer
Run, eine offene Reaktion oder eine relevante Zustandsänderung endet als
unvollständige Gegenprobe. Die Bewertung tauscht das Schutzgebot nur gegen
das Nullgebot, wenn die Ersparnis nach der Tag-Entfernung deren Klickaufwand
überwiegt und keine sichtbare Tag-Bestrafung Vorrang hat.

Die klassische Blind-Trace-Bewertung verwendet nur auswählbare Gebote
der aktuellen Engine-Choice. Die Engine projiziert den Subroutinenindex
für die sichtbare, tatsächlich auslösende Begegnungsquelle. Bei direktem
Schaden stimmen Priorität und Mindest-Link auf dieselbe Flatline-Grenze
ab. Der Schaden muss die Anzahl der Handkarten überschreiten.

Die gewöhnliche Creditbelastung eines Runnergebots verwendet den aktuellen
`runnerTraceSupportQuote.traceCreditPool`. Die Differenz zwischen höchstem
angebotenem Gebot und normalem Guthaben ist dafür kein Ersatz: Eine
Run-Ausgabengrenze kann die Gebotsmenge verkleinern; optionale Bankunterstützung
kann sie vergrößern. Beide ändern den vorhandenen Link-Vorrat nicht.
`actions/runner-trace-bid-cost.ts` liefert diesen gemeinsamen Ressourcenbedarf
für Blind-Utility und die offene Runbudget-/Tagabwägung. Fehlende Fakten
scheitern mit einer strukturierten Diagnose. Die Engine behält Quellenwahl,
Zahlung und Zufall. Die native Regression
`runtime/trace-bid-restricted-credits.native.test.ts` prüft begrenzte Gebote
mit null, einem und zwei verbleibenden Credits, den aktuellen Plan-Step,
Engine-Zufallsauswahl, echte Quellenzahlung und Replay.

Zweckgebundene Link-Vorräte bilden die eigenständige Funktion
`trace_credit_support`; sie sind weder Basis-Link noch freies Einkommen.
Der Hint-Compiler erhält die Einschränkung bereits beim Laden des Vorrats
über Lifecycle-Effekte. Die gemeinsame Funktionsprojektion erhält gleichzeitig
vorhandene MU und andere unabhängige Ausgaben. Bei sichtbarem Tracebedarf
und ohne akuten MU-Bedarf bewertet der bestehende Defense-Owner eine solche
gemischte Speicher-/Linkquelle als defensive Vorbereitung. Ohne sichtbaren
Tracezweck bleibt die Speicherrolle erhalten; eine akute Speicherlücke behält
ihren bisherigen Owner. Das garantiert keinen späteren Traceerfolg und
verändert keine Legalität. Der reguläre native Installationstest in
`runner/hand-development/trace-defense-functional-coverage.native.test.ts`
beginnt mit der Handkarte und erhält konkurrierende legale Aktionen. Nach
echter Zahlung stehen sowohl zusätzliche MU als auch der reale Link-Vorrat
in den aktuellen Engine-Fakten.

Eine Trace außerhalb eines Runs erhält bei ihrer verpflichtenden Gebotswahl
den Ursprung `rules` / `rules.window_resolution`. Die exakt gebundene
Choice, ihre angebotenen Optionen, die Trace-ID und die aktuelle StateVersion
werden vor einem möglichen Engine-Zahlungsfenster gesichert. Bankauszahlung
und Fortsetzung behalten diesen Ursprung; sie übernehmen keinen ruhenden
freiwilligen Runner-Plan. Ein fehlender oder fremder Ursprung wird auch dann
nicht rekonstruiert, wenn nur eine Bankaktivierung legal ist. Bei mehreren
Auszahlungen derselben zu opfernden Quelle wählt der Owner den eindeutig
höchsten Nettoertrag, der das aktuelle Zahlungsziel deckt. Die Angebote
müssen an dasselbe Fenster und dieselbe Verpflichtung gebunden sein. Paarung 561
prüft die vollständige native Folge Gebot sieben → Swiss-Auszahlung →
derselbe bezahlte Gebotskopf sowie fremde Trace-/Optionsbindungen.

Das gemeinsame [Trace-Startfenster](../card-rules/reactive-trace-final-failure-prototype.md)
bindet endgültiges Scheitern und Linkzahlungen vor beiden Geboten an den
bestehenden Run-Executor beziehungsweise außerhalb eines Runs an Rules.
Endgültiges Scheitern behält seine begrenzte Bewertung gegen mindestens zwei
automatisch erfolgreiche feste Tags; kostenlose Vermeidung bleibt erhalten.

Linkzahlungen stammen aus vollständigen nativen Quellenübergängen samt
Checkpoint. Höchstens sechs aktuelle Quellen werden in ihren nichtleeren
Teilmengen gequotet; weitere Quellen oder neue Antworten sind explizit
unvollständig. Die Engine liefert das frische Rig, abhängige Fortfakten und
das verbleibende aktuelle Subroutinenpaket. Der Run-Owner reserviert den
nötigen gewöhnlichen Gebotsanteil, prüft die gemeinsam benötigten Beiträge
und erhält einen noch benötigten Breaker. Ein aufgegebener fester Trace wird
separat mit demselben Receipt-/Schadensowner quotiert: unmittelbares Überleben
geht vor weiterem Zugriff. Neue Informationen bleiben Grenzen der Projektion.

Fachentscheidung und Resolver behalten Root, Executor, aktuelle Action,
Choice, Quelle und Version. Die lesende Quote-Erzeugung liegt getrennt von
Trace-Mutationen; sie schafft keine zweite Ausführungsautorität. Die
öffentlichen Ergebnisse nennen Tracequelle, bezahlten Selbsttrash oder
Wartung und tatsächliche Folge in DE/EN/FR. Native Regressionen in
`runtime/ventriloquist.native.test.ts` prüfen erhaltenen Restpfad, einen
nützlichen Ersatzdecoder, Gebotsreserve und Überleben; die kontrollierte
HQ-Invocation behauptet keine freie Wahl dieses Runstarts. Die allgemeinen
Trace-/Replay-/DTO-Gegenfälle bleiben separat abgesichert.

Im Regelfenster zum Beginn des Runner-Zugs kann neben Effekten des Rigs
eine zuvor im Zugriff verzögerte Agenda-Wertung fällig sein. Die Engine
quotiert ihre Punkte ausschließlich an der angebotenen Option des Runners,
solange die bereits zugegriffene Agenda im gebundenen Remote noch fällig ist.
`rules.window_resolution` ordnet diese Option vor den übrigen profilierten
Starteffekten ein. Action, Choice, Options-ID und StateVersion bleiben
gebunden. Ein unvollständiges Quellenprofil bleibt ein strukturierter
Auflösungsfehler. Paarung 934/G37/D513 belegt den Pfad (SP-935).

Eine angebotene Tag-Vermeidung kann eine installierte Quelle für
Meat-Schadensprävention opfern. Die Engine kennzeichnet die konkrete Option,
wenn die Prävention gerade nutzbar ist und die Tag-Reaktion den Runner
sicher getaggt lässt. Weitere Quellen, die die restlichen Tags noch
vermeiden könnten, verhindern dieses Zertifikat. Das gebundene Regelfenster
`rules.window_resolution` lässt auf einem Corp-Zug mit verbleibender Aktion
diese Option aus und wählt eine geeignete angebotene Tag-Reaktion oder
`pass`. Action, Choice und StateVersion bleiben an die bestehende
Auflösung gebunden. Die Einschätzung verwendet keine verdeckte Corp-Hand.
Paarung 899/Runde 1/G15 prüft sechs Tags und den danach verhinderten
Meat-Schaden (SP-899).

Die Effizienzprüfung einer gebundenen offenen Trace-Choice vergleicht den
vollständigen sichtbaren Effekt. Bei dem von der Engine quotierten Effekt
`add_tags_by_trace_margin_over_runner_link` sind zwei verlorene Gebote nur
bei gleicher verbleibender Differenz gleichwertig. Ein bereits bestimmtes
Gebot darf deshalb nicht allein wegen des unveränderten binären Trace-Erfolgs
auf null gekürzt werden. Die Quelle bleibt die typisierte öffentliche
Engine-Quote; feste Effekte werden weiterhin auf das günstigste gleichwertige
Gebot reduziert. Action, Choice, StateVersion und Rules-Ursprung bleiben
unverändert (Paarung 699).

Das Informationsbudget darf ebenso einen bereits zugelassenen bezahlbaren
Break gegen die unmittelbare Zerstörung eines installierten Programms nicht
sperren. Der bestehende Run-Executor bindet diese Schutzroute an die exakten
verbleibenden Subroutinen der Engine-Continue-Action. Bereits gebrochene
Programmzerstörung begründet keine weitere Ausgabe gegen bloßes End-the-run;
fehlende oder widersprüchliche Restquoten scheitern strukturiert.

Eine Same-Turn-Zugriffsvorbereitung erbt den vollständigen bereits zugelassenen
Central-Run-Vertrag, insbesondere Zugriffszweck und Risikoreserve. Wechselt
ein gebundener Restzug nach der Vorbereitung zum Run, darf eine neu entdeckte
weitere Vorbereitung diese Fakten nicht aus dem residenten Owner entfernen.
Die Fortsetzungsvalidierung bleibt unverändert streng.

Eine spätere Vacuum-Link-Choice darf ebenso aus einer exakt gebundenen
Run-Executor-Phase hervorgehen, deren Root ein übergeordneter Restricted-Run-
Plan ist. Der bestehende Continuation-Owner prüft Commitment, Source-Plan,
Phase, Node, Lease, Parent und die lückenlose Run-/Rez-Ereigniskette. Die
letzte freiwillige Entscheidung muss dabei nicht unmittelbar vor dem
auslösenden Subroutinenfenster liegen; verpflichtende Engine-Fenster eröffnen
keinen neuen strategischen Owner.

Bei Vacuum Link kann ein unmittelbar zusammenhängendes, öffentlich
bezeugtes Delayed-Success-Interventionspaar am selben angegriffenen Fort die
bestehende Bewegungs-Lease erhalten: Die Runner-Fortsetzung eröffnet die
kanonische Choice, der Corp-Auflösungsbeleg weist dieselbe sichtbare rezzed
Quelle und den tatsächlich öffentlich offenbarten temporären ICE-Typ nach.
Die aktuelle Encounter-Quote und das offene Set-Aside müssen exakt dieselbe
ICE-Instanz bezeichnen. Eine alleinige, ältere, fremde oder nicht gebundene
Choice ist keine Runfortsetzung. Die Engine besitzt unverändert die
Auflösung und den Rewind; der KI-Owner wird nicht neu gewählt.

Die Herkunftskette beginnt am Zustand der zuletzt ausgeführten Lease-Aktion,
nicht am späteren Beobachtungszustand des Portfolios. Der bestehende Owner
prüft weiterhin Commitment, Source-Plan, Phase, Node, Lease-Zustand, aktuelle
Run-ID, Quellkarte und vollständigen Choicevertrag. Native verpflichtende
Corp-Decline-Fenster dürfen in dieser lückenlosen Run-Kette ohne eigenes
Serverfeld vorkommen; sie ändern keinen Run. Jedes vorhandene Serverfeld muss
zum behaltenen Run passen. Lücken, fremde Aktionen oder widersprüchliche
Lease-Bindungen eröffnen keine Fortsetzung.

Die Zufallsbruchquote addiert zum Fehlschaden den direkten Schaden aller
noch offenen Encounter-Subroutinen. Maßgeblich sind die exakten
`encounterSubroutineIds` der Engine-Continue-Action, die das AI-DTO erhält.
Bereits gebrochene oder aufgelöste Subroutinen werden nicht erneut gezählt;
eine fehlende oder widersprüchliche Restquote scheitert strukturiert.
`unbrokenEncounterDamageLikely` beschreibt diese gesamte Restmenge, nicht
nur den gewählten Break-Target.
Ausdrücklich null direkter Schaden bleibt auch in dieser Summe und der
Pfadquote null.

Eine begrenzte Ausnahme erhält im aktuellen Encounter eine echte
Überlebenschance: Wenn nur Breaks und die zwangsläufig runbeendende
Schadensfortsetzung angeboten sind, der offene direkte Schaden sicher sofort
oder wegen eines negativen Core-Handlimits beim Cleanup verliert und der
Erfolgszweig des exakt gewählten Schadensbreaks überlebt, darf dessen
Fehlschadenrisiko den Rettungsversuch nicht sperren. Die bestehende kumulierte
Schadensprojektion prüft beide Zweige einschließlich Prävention. Sichere
Alternativen, unabhängige Vollbruchpflichten und weitere Effekte schließen
diesen Nachweis aus. Die typisierte Tatsache `certainLossRescue` gilt nur für
diese Encounterbewertung; sie autorisiert keinen neuen Run. Ein ETR-Break, der
den tödlichen Schaden offenlässt, erhält keine Ausnahme. Root und Executor
bleiben beim aktiven Runplan; der mögliche Fehlschlag bleibt sichtbar.

Die Engine quotiert den unmittelbaren Kartenbezug von Basisdraw,
Runner-Draw-Event und direkter installierter Ziehfähigkeit aus demselben
aktuellen Stackbestand. Die Quote trennt Bruttobezug, verpflichtende
nachfolgende Abgabe und behaltenen Handzuwachs; auch Nullwerte bleiben
ausdrücklich erhalten. Die Action-Economy-Projektion zieht den Verbrauch der
Eventkarte zusätzlich vom Handdelta ab. Defense lässt zur Handpufferreparatur
nur positiven tatsächlichen Handzuwachs oder gebundene Heap-Recovery zu.
Ein Ziehen der letzten Karte mit anschließender Pflichtabgabe repariert die
Hand nicht. Ein zusätzlicher Credit einer Mehrzweckfähigkeit ändert das nicht;
ein eigener aktueller Economy-Consumer bleibt eine getrennte Zulassung.
`runner.develop_board_and_hand` erzeugt für ein Draw-Event mit Nullbezug
keinen Entwicklungsbedarf. Dasselbe gilt für den generischen Antwort-/
Entwicklungszweck bei null behaltenen neuen Karten, auch wenn eine Karte
zwischenzeitlich gezogen und danach zwingend abgegeben wird. Generischer
Basisdraw verlangt dafür positiven Handzuwachs; Coverage-Draw-Routen schließen
eine native Draw-Quote mit null behaltenen neuen Karten ebenfalls aus. Andere
Search-/Recovery-Wirkungsfamilien behalten ihre eigenen Nachweise. Ein Event,
das seine Quelle verbraucht und eine neue Karte behält, bleibt als mögliche
Handrotation gesondert zu bewerten. Die Handprognose gilt nach der gebundenen
Pflichtauswahl; die zwischenzeitliche zusätzliche private Karte ist noch kein
behaltener Handzuwachs.

Generische Heap-Recovery bewertet die nach der Aktion tatsächlich behaltene
Hand mit dem bestehenden Discard-Vertrag. Bei vollem Handlimit muss das Ziel
die schwächste behaltene Karte strikt verbessern; eine bloß gleichwertige
Rücknahme eröffnet keinen Entwicklungsplan. Gespielte Recovery-Events werden
vor dieser Projektion aus der Hand entfernt.

Der endliche P6-Restkapazitätsvertrag von `runner.economy` lässt nach
erreichter Reserve weiterhin exakt gequotete, kostenfreie Kreditaktionen
installierter Werkzeuge zu. Sie dürfen außer dem Klick weder Handkarten noch
weitere Ressourcen verbrauchen. Die vorhandene Funding-Auswahl vergleicht
ihren Ertrag mit der Basisaktion; der Quellenname schließt stärkere Routen
nicht aus. Höhere Parent-Needs, Zuggrenze und Abschlussbedingung bleiben
bindend.

Auch die allgemeine Reservefinanzierung erhält den bereits erreichten
Handboden des vorhandenen Defense-Owners. Economy reicht ihn an die
exakte Funding-Suche weiter; unmittelbare Cash-Aktionen des
Hand-Development-Owners prüfen denselben Netto-Handverbrauch. Liegt die
Hand schon unter diesem Boden, dürfen handneutrale Kreditaktionen weiter
handeln. Zusätzliche Handkarten oberhalb des Bodens bleiben konvertierbar;
es entsteht weder ein Kartenname-Verbot noch ein neuer Safety-Owner.

## 11. `runner.credit_bank` und `runner.recurring_economy`

Beim öffentlichen gegnerischen Matchpoint rechtfertigt ein bloß späterer
Ertrag keine neue freiwillige Bankinvestition. Eine manuelle Quelle mit
gemeinsamem Einmal-pro-Zug-Limit wird dann nicht geladen; automatische
Auszahlungen erhalten keinen unterstellten weiteren eigenen Zug. Eine neue
Bankinstallation benötigt zumindest ein im Restzug mögliches Auszahlungsfenster
aus ihren kanonischen Lade-, Auszahlungs- und Aktionskosten. Dies ist eine
bedingte Projektion, keine zukünftige LegalAction. Bereits gebundene konkrete
Auszahlungen bleiben verfügbar. D65/D68 aus Match 1364 prüfen aktuelle
Liquidität statt verzögertem Broker-Aufbau; vorgefüllte manuelle Quellen mit
passendem Restfenster bleiben von dieser Zurückstellung getrennt.

Die aktuelle Bankinstallation verwendet die Kosten und die Quellen-/Versionsbindung
genau ihres angebotenen Engine-Installationskopfs. Die Engine berücksichtigt dabei
auch Kostenunterstützung; ein zu kleiner liquider Creditpool widerlegt ein
solches Angebot nicht. Reine CardSpec-Vorschau, aktuelles Angebot und bereits
installierte Quelle sind explizite Projektionskontexte. Eine installierte Bank
verbraucht in ihrer Aufbauprojektion keine zweite Installation.

Eine mit dem höchsten aktuellen Auszahlungsbetrag bewertete Finanzierung
darf bei freier Mengenwahl nur Angebote verwenden, die diesen Betrag liefern.
Ein gebundener Run behält die konkrete erste Aktion seiner geprüften Route.
Die übrigen Mengen bleiben für den Spieler legal. Der native Entwicklungstest
in `workers-fund.native.test.ts` prüft die tatsächliche Auszahlung, die
anschließende Installation und den verbleibenden Aktionsvorrat in beiden
Angebotsreihenfolgen.

Gewöhnliche nützliche Handentwicklung erhält für ihre Bankfinanzierung P4.
P2 bleibt einer akut gebundenen Defense-/Breakerantwort vorbehalten.
Auch der Ersatz mehrerer Basiscreditaktionen durch eine reife Bank prüft
die gemeinsamen typisierten Zielbedingungen, einschließlich blockiertem
strategischem Fit und persistentem Installationsfit. Diagnosezeichenfolgen
wie `duplicate_installed:false` begründen keinen Zahlungsbedarf.
Selbstständige Bankziele führen ihren gesamten Nutzen einmal im Assessment;
ein Funding-Schritt addiert nicht erneut den Wert seines Parents. Ein
festes Zwölf-Credit-Ziel liefert auch keinen Ersatzwert für automatische Banken.
Die aktuelle Einkommensalternative wird einmal pro Frame ermittelt.
Nutzungshistorie wird nur für kanonisch gemeinsam limitierte Quellen benötigt
und dabei einmal je Frame zusammengeführt.
Die Regressionen in `credit-bank-audit.test.ts` prüfen diese Grenzen.

Die Bankinstallation verwendet den wirksamen Handpuffer des Defense-Owners,
einschließlich eines für den nächsten Corp-Zug ermittelten Puffers. Verbraucht
eine Bankinstallation mit der letzten Aktion eine dafür nötige Handkarte,
hält der Bank-Owner die Karte zurück und dispositioniert die genaue
Installationsaction. Eine Auszahlung oder Ladung ohne Handverbrauch bleibt
nach ihren eigenen Bedingungen prüfbar. Paarung 743, G37 D132 belegt den
Fünf-Karten-Fall mit einer legalen Broker-Ladung. Die native Vier-Karten-Probe
aus Paarung 514 lässt eine Installation mit ausreichendem Puffer weiter zu.

Ein bereits vorhandener P6-`develop_liquidity`-Bedarf darf die garantierte
Auszahlung einer endlichen, bei Installation vorgefüllten Quelle verwenden,
wenn sie pro gleicher Aktion mehr frei verfügbare Credits als sämtliche
aktuellen gewöhnlichen Routen liefert. Der kanonische Effektvertrag verlangt
genau eine manuelle Auszahlung ohne weitere Kosten oder Handverbrauch und
ausschließlich initiale Befüllung; nachladbare Banken, automatische
Lifecycle-Auszahlungen und gemischte Kartenfunktionen bleiben ausgeschlossen.
`credit-bank-turn-liquidity.ts` bindet Need, Bank, LegalAction und StateVersion
und revalidiert den residenten Economy-Parent. Der Bank-Owner bleibt Executor.
Da der Parent bereits gewöhnliche ausführbare Routen besitzt, ist dies ein
Kind mit `parentInstanceId`, kein fehlender Ressourcenprovider mit
`parentNeedId` oder erfundenem `ResourceGap`. Der gemeinsame TurnPlanner
vergleicht die tatsächlichen Alternativen auf derselben P6-Wertbasis;
höhere Run-, Coverage- und Defense-Prioritäten bleiben vorrangig. Fehlende
Income-Projektionen des gebundenen Bedarfs scheitern strukturiert.
Der native D270-Gegenfall der Paarung 662 bewahrt den realen P4-Run.

Eine bloß unterschrittene Wunschreserve erzeugt für eine vorgefüllte endliche
Quelle keinen eigenständigen P4-Auszahlungsplan. Ohne konkreten Run- oder
Development-Verbraucher bleibt sie beim gebundenen P6-Liquiditätsbedarf.
Die Auszahlung erhält ihren Wert aus diesem Bedarf; ihr höherer Credit-Ertrag
allein verdrängt keinen bereits ausführbaren Run mit der letzten Aktion.
Match 757024a15fb8ef47 D44 prüft diese Rückgabe an den Central-Owner bei
ausreichenden Credits und vollständigem Handpuffer.

Die effiziente Auszahlung einer bereits gefüllten Bank für eine gewöhnliche
Development-Finanzierung bleibt P4. Ihr Vorteil gegenüber mehreren
Kreditaktionen begründet allein keine akute P2-Verpflichtung und verdrängt
keine gebundene terminale Coverage-Suche. Exakte Run-Finanzierung übernimmt
weiterhin die Priorität ihres aktuellen Parents; akute Defense-Finanzierung
behält ihre eigene bestätigte Bindung. Der native G6/D186-Gegenfall in
`meta-513-pairing-causes.native.test.ts` prüft sowohl den Vorrang der Suche
als auch die weiterhin ausführbare Bank-Auszahlung als P4-Kandidat.

Für kanonisch einfache manuell geladene Gesamtauszahlungsbanken leitet
`runner.credit_bank` den verbleibenden Aufbau aus dem aktuellen
`desiredCreditReserve`-Ausgabenbudget ab. Eine feste Zahl an Ladungen oder
ein zwölf Credits großer Pflichtvorrat existiert für diesen Pfad nicht.
Die Rechnung in `plans/credit-bank-investment.ts` berücksichtigt eigene liquide
Credits, den Vorrat aller eigenen Bankinstanzen und den verbleibenden
Lade-/Auszahlungsaufwand gegenüber aktuell angebotenem Einkommen. Das Ziel
wird nach jeder Aktion und jedem Zugwechsel neu geprüft; gespeichertes Geld
bleibt bis zur tatsächlich legalen Auszahlung gebunden.

Eine bloß unterschrittene Wunschreserve löst bei diesen Banken keine
Auszahlung mehr aus. Konkrete, weiterhin exakt zugelassene Run- und
Development-Finanzierung, ein unterschrittener Liquiditätsboden oder eine
durch öffentliche Tags und Corpcredits gefährdete Ressourcenbank können
auch kleine Auszahlungen rechtfertigen. Ein bereits ausreichender Vorrat
wird gehalten und nicht weiter aufgeladen. Das Ausgabenbudget gilt auch vor
einer weiteren Bankinstallation: Decken liquide
Credits und bereits gespeichertes Bankguthaben das Ziel, wird eine zusätzliche
manuelle Bank mit ausdrücklich begründetem Hold abgewiesen. Ein realer
Restbedarf kann eine weitere Instanz weiterhin zulassen; es gibt kein
pauschales Kopienlimit. Native und budgetabhängige Gegenproben liegen in
`meta-541-bank-budget.test.ts` und `runner-credit-bank-source-cadence.test.ts`.
Bei einer bereits gefüllten Bank mit gemeinsamem Einmal-pro-Zug-Limit darf
der Owner einen bloß unterschrittenen Liquiditätsboden zunächst durch eine
weitere profitable Ladung und noch im selben Zug mögliche Basiscredits
behandeln. Die Quote verlangt die aktuelle legale Ladeaktion, garantiertes
unbeschränktes Basis-Einkommen und genug Restaktionen für den ganzen Boden.
Sie ersetzt weder aktuelle Credits noch eine künftige LegalAction. Konkrete
Run- und Development-Finanzierung, akute Handentwicklung, sichtbare
Scorefristen, Matchpointnähe, Tags, bestätigte Schadensgefahr, fehlender
Handpuffer und kurze Deckreste schließen dieses Investitionsfenster aus.
Nach jeder Aktion werden Reserve und Verbraucher neu bewertet. P581/R3/G6
D128 belegt mit normalen Entscheidungen beider Seiten dieselbe nächste
R&D-Runfolge bei elf Credits und zwei zusätzlichen Runneraktionen; der
Bank-Executor bleibt beim aktuellen Central-Parent. Die native Regression
`meta-581-floor-cashout.native.test.ts` prüft Ownership, Engine-Legalität,
deterministisches Replay und die unmittelbaren Reservegegenfälle.
Die Regelautorität über das
gemeinsame Einmal-pro-Zug-Limit liegt weiterhin bei den Engine-LegalActions;
der bestehende quellgebundene Cadence-Nachweis bleibt erhalten. Automatische
Lifecycle-Banken werden getrennt bewertet: Der Bank-Owner vergleicht die durch genau
eine aktuelle Ladung zusätzlich erreichbaren Auszahlungen mit dem aktuell
angebotenen Einkommen. Bereits wartende Credits zählen nicht noch einmal als
Ladeertrag. Der bedingte Horizont beträgt höchstens drei kommende eigene Züge,
verkürzt durch den öffentlichen Corp-Deckrest; das aktuelle Ausgabenbudget
begrenzt den nutzbaren Betrag zusätzlich. Höhe und Anzahl der möglichen
Ladungen folgen aus Ladebetrag, Auszahlungsrate, Warteschlange und Bedarf,
nicht aus einem festen Guthaben- oder Ladungsziel. Eine fehlende exakte
Quell-/Fähigkeitsbindung oder ungültige Projektion erhält eine begründete
Ablehnung. Künftige Auszahlungen sind keine heutigen Zahlungscredits.
Native Queue-, Leerbank- und Marginalwertgegenfälle liegen in
`meta553-streetware-payout-horizon.native.test.ts` und
`credit-bank-investment.test.ts`. Native Routen,
Quellbindung, mehrzügiger Aufbau, größere bedingte Budgets und rechtzeitiger
Cashout sind in `runner-credit-bank-source-cadence.test.ts` geprüft.

**Status:** separate registrierte Core-Owner innerhalb der Economy-Domäne.
`credit_bank` besitzt Laden und Auszahlung einer konkreten Bank, einschließlich
endlichem Ziel, Reserve und Cadence. `recurring_economy` bewertet die aktuelle
wiederkehrende Einkommensquelle. `runnerContext` verdrahtet beide Owner;
Finanzierung eines fremden Ziels bleibt an dessen Bedarf gebunden.
Die Beschreibung von Economy als gemeinsamer Fachaufgabe in
Abschnitt 6 hebt diese tatsächlichen Modulidentitäten nicht auf.

Ein aktueller Coverage-Bedarf darf eine bereits gefüllte Bank als genau einen
Provider binden, wenn eine garantierte Auszahlung eine längere, aktuell
angebotene Basiscreditfolge für die gehaltene Breakerantwort ersetzt. Der
Coverage-Owner veröffentlicht den exakten Bedarf; der Bank-Owner behält die
Auszahlung. Gap, Definition, Bankinstanz, aktuelle Action-ID und StateVersion
werden gemeinsam gebunden und beim Assessment gegen die residente
Coverage-Instanz revalidiert. Ein fehlender oder zurückgezogener Bedarf
entzieht dem Provider seine Route. Die bisherige P4-/P5-Stufe bleibt erhalten;
eine gleich schnelle gewöhnliche Einnahme, eine nötige Vorbereitung oder ein
bereits zugelassener dringlicher Bankpfad wird nicht verdrängt. Genau eine
ausreichende Bank wird gewählt; die anderen Bestände bleiben resident.
Beim Wechsel aus einer produktiven Ladephase in die gebundene Auszahlung
bleiben die bisherigen Ladeaktionen ausdrücklich abgelehnt und im Bank-Owner.
Ein Phasenwechsel darf keine native Action aus der strengen Zuordnung verlieren.

Der Entwicklungs-Owner berechnet das Breakerbudget einschließlich seines
aktuellen geschützten Creditbodens bereits vor der ersten bezahlbaren
Installationsaction. Der Bank-Owner konsumiert diesen typisierten Bedarf und
wählt die kleinste Bank, die das vollständige Budget in einer Auszahlung deckt.
Ein bloß ausreichender Installationspreis rechtfertigt keine Teilfinanzierung,
die unmittelbar eine zweite Auszahlung erfordert. Aktuelle Ausgabenreserve,
Phase und höher priorisierte Run-/Defense-Bindungen bleiben zuständig.

Diese begrenzte Route ersetzt mindestens zwei Basiscreditaktionen und lässt
noch eine Installationsaktion im Restzug übrig. Sie zertifiziert nur die
aktuelle Auszahlung, keine zukünftige Installations- oder Run-Action. Nach
Engine-Anwendung werden alle Bedarfe und höher priorisierten Antworten erneut
bewertet. Die native Ressourcenfolge erreicht dieselbe explizit gewählte
Installation mit zwei zusätzlichen Aktionen; eine andere normale Fortsetzung
oder ein besserer Gesamtsieger folgt daraus nicht automatisch.

### Vertikale Implementierung der Bank

Allgemeine wiederkehrende Breaker-Credits tragen im kanonischen Factsproducer
den Qualifier `using_icebreaker_during_run`. Sie dürfen auch noisy Breaker
finanzieren; non-noisy- und Killer-Pools behalten ihre Einschränkungen.
Development und Rigprojektion verlangen einen wirklichen installierten oder
gebundenen Folge-Breaker. Ein positiver Economyhint allein erzeugt keinen
ausführbaren parentlosen Installationsbedarf. Gehostete Breaker-Pools bleiben
im separaten Hostinvestment, Event-only-Pools außerhalb der Breakerfacts.
Der Datenvertrag bescheinigt weder sichere Core-Amortisierung noch einen
vollständigen Leaveplayhorizont. Kanonische Qualifier, Parentgegenfälle und
der reale noisy Break mit allgemeinen Bits sind fokussiert geprüft.

Die produktive Bankentscheidung liegt unter `packages/ai/src/runner/credit-bank/`:

| Quelle                                                                                                                 | Verantwortung                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [credit-bank-types.ts](../../../packages/ai/src/runner/credit-bank/credit-bank-types.ts)                               | Bankinstanz, Phase, aktuelle Action-IDs, abgelehnte Alternativen und privater Modulzustand                                  |
| [credit-bank-signals.ts](../../../packages/ai/src/runner/credit-bank/credit-bank-signals.ts)                           | Installieren, Laden, Auszahlen oder Halten; instanzgebundene Cadence, endliches Bankziel und Prüfung konkreter Finanzierung |
| [credit-bank-plan-module.ts](../../../packages/ai/src/runner/credit-bank/credit-bank-plan-module.ts)                   | Discovery, Assessment, exakte Phasenrouten und Fortsetzung nach der Installation                                            |
| [credit-bank-dispositions.ts](../../../packages/ai/src/runner/credit-bank/credit-bank-dispositions.ts)                 | Begründete Ablehnung konkreter Bankalternativen; aktive Actions anderer Economy-Owner bleiben erhalten                      |
| [credit-bank-prospective-planning.ts](../../../packages/ai/src/runner/credit-bank/credit-bank-prospective-planning.ts) | Side-sichere CardSpec-Projektion von Installation, Aufbau und Auszahlung; keine zukünftigen LegalAction-IDs                 |
| [credit-bank-defense-funding.ts](../../../packages/ai/src/runner/credit-bank/credit-bank-defense-funding.ts)           | Revalidierung des vollständigen aktuellen Tag-Clear-Bedarfs und genau eines Bankproviders für dessen ersten Schritt         |

Die Core-Registry registriert `createRunnerCreditBankModule`. Die Live-Runtime
ruft Signalerzeugung und Disposition auf und aggregiert deren Action-IDs für
die übrigen Owner. Sie entscheidet keine Bankphase. Der Owner importiert weder
die Core-Registry noch die zentrale Runtime oder deren Composition-Factories.
Diese Grenze wird durch `runner/vertical-owner-boundaries.test.ts` und das
allgemeine Importzyklus-Gate geschützt.

Eine Bankinstallation auf der letzten Aktion darf die bereits vom
Defense-Owner gelieferte Mindesthandreserve nicht durch den Verbrauch ihrer
Handkarte unterschreiten. Der Bank-Owner hält die Quelle dann mit
`runner_credit_bank_last_action_install_hand_floor` zurück und dispositioniert
ihre echten Installations-IDs. Eine Installation, die die Reserve erhält,
bleibt auch ohne selben Turn verfügbaren Ladeklick zugelassen. Der Schutz
betrifft die Installations-Admission; bestehende Lade-, Auszahlungs- und
gebundene Finanzierungsrouten behalten ihre jeweiligen Verträge.

### Benannte gemeinsame Dienste

`RunnerCreditBankServices` erhält acht Funktionen, die im selben
`runnerContext` an aktuellen Input, Kandidaten und Economy-Facts gebunden werden:

- `hasExactRunUrgency`: belegte Dringlichkeit des konkreten Runziels;
- `requiredPostRunReserve`: notwendige Reserve nach diesem Run;
- `terminalVisibleHazardFundingGap`: konkrete Finanzierungslücke eines
  terminalen Remote-Contests;
- `isDirectlyMandatoryRun`: bereits direkt konvertierbare Pflichtlinie;
- `terminalKnownPathFundingGap`: Lücke eines vollständig bekannten
  terminalen Pfads;
- `quoteRunAfterCashout`: vollständige Runquote nach einer garantierten
  Auszahlung;
- `quoteRunAfterCashoutRoute`: dieselbe Runquote nach einer endlichen Folge
  verschiedener garantierter Bankauszahlungen;
- `developmentFundingRoute`: aktuelle Action-IDs einer vollständig
  finanzierbaren Same-Turn-Kartenentwicklung.

Die Implementierungen dieser bereits geteilten Run-/Development-Funktionen
stehen weiterhin in der
[Live-Runtime](../../../packages/ai/src/runtime/plan-first-live-runtime.ts).
Die Schnittstelle überträgt Fakten und Routen; sie trifft keine Bankentscheidung.
Run-Admission, Development-Cashout-Admission, kanonische Kartenfunktionen,
`CreditDemand` und `searchFundingRoutes` bleiben explizit importierte Dienste.
Die unveränderten Runner-Defaults für Proposal, Assessment und vorhandenen
Domainkontext liegen in
[runner-plan-module-support.ts](../../../packages/ai/src/plans/runner-plan-module-support.ts).
Dieser Helfer besitzt keine bankabhängigen Schwellen, Phasen oder Routen.

### Bindungen und Grenzen

Installationssignale binden die sichtbare Karteninstanz und aktuelle Action-IDs.
Laden und Auszahlen verlangen zusätzlich die passende `planOwnerBinding`-Route.
Die Installationsfortsetzung bleibt an Bankziel und Capability gebunden;
nach Engine-Anwendung werden die aktuellen Kandidaten erneut materialisiert.
Eine prognostizierte spätere Fähigkeit ist keine bereits legale Action.
Die statische Ladeprojektion unterscheidet eine tatsächlich unbegrenzte
Fähigkeit von `once_per_turn_per_source`. Das Fehlen eines mechanischen Limits
verhindert keine Installation und erzeugt kein erfundenes Limit. Unterstützt
sind ausschließlich die vollständig geprüften Kosten und der einzelne
`add_hosted_credits`-Effekt auf der Quelle; unbekannte Kombinationen bleiben
ohne Projektion. Die strategische Ladetaktung bleibt Entscheidung des Bank-Owners.
Finanzierungsentscheidungen verwenden die bestehenden exakten Demand- und
Route-Suchen; der Schnitt ergänzt keine neue Parentkante im Scheduler.

Eine reife manuelle Bank darf auch einen nicht dringlichen, bereits vom Central-Owner
zugelassenen Runbedarf unterstützen, wenn ihre garantierte Auszahlung eine
Folge mehrerer Basiscreditaktionen strikt verkürzt oder nur die Bankauszahlung
die vollständige Finanzierung samt Run noch im Restzug ermöglicht. Eine im
Restzug unmögliche Basisfolge ist keine Voraussetzung für die Zulassung einer
vollständig geprüften Bankroute. Der Vergleich umfasst auch andere aktuelle garantierte Einnahmerouten;
eine gleich schnelle Alternative wird nicht allein wegen des Bankguthabens
verdrängt. Rohe Darlehens- oder Selbstschadensangebote, die einen eigenen
gebundenen Parent benötigen, gelten dabei nicht als gewöhnliche sichere
Einnahmealternative. Ihr tatsächlicher Parent konkurriert weiterhin regulär;
der Bankvergleich erteilt ihm keine Ausführungsfreigabe.
Die erneute Quote desselben Runs nach Auszahlung muss die bestehenden
Hand-, Vorlauf- und Nachlaufreserven erhalten. Die Bank bindet den exakten
Central-Parent, `supportNeedId`, Run und StateVersion und behält dessen P4-Stufe;
sie erhält dadurch keinen dringlichen P2-Vorrang. Der bestehende Parent-Abgleich
zieht die Auszahlung zurück, sobald der konkrete Bedarf entfällt.

Bei einem dringlichen Remote darf der negative Wert des noch unterfinanzierten
Runs eine tatsächlich ausführbare Bankroute nicht verwerfen. Der Bank-Owner
prüft die komplette Route nach den garantierten, endlichen Auszahlungen neu:
derselbe Run und Server, bekannte vollständige Zugangskosten, nutzbarer Payoff,
erhaltener Run-Klick und erfüllte bestehende Zugangs-/Reservepolitik. Unbekannte
ICE, bedingte Restpfade, unbezahlte Kosten und nicht gedeckte Gefahren ergeben
keinen Nachweis. Die Auszahlung bindet den bestehenden Remote-Parent und
Funding-Bedarf; die Bank bleibt ihr Executor. Die beiden D153-Fortsetzungen
prüfen Auszahlung und anschließenden Run mit jeweils frischen Engine-Aktionen,
einschließlich Brokers einer Nutzung je Quellkarte und Zug.

Eine prospektiv vollständig finanzierbare Runroute ist noch kein aktuell
offener Bedarf des Run-Owners. Nach dessen konkreter Routenaufnahme prüft
`credit-bank-funding-revalidation.ts` StateVersion, exakte Parentinstanz,
`supportNeedId` und positiven materiellen Wert erneut. Wechselt der Parent
beispielsweise zu vorbereitender ICE-Entfernung und veröffentlicht keinen
Run-Funding-Bedarf mehr, hält die Bank ihren Vorrat und weist ihre zuvor
vorgesehene Auszahlung mit konkreter Ursachenangabe zurück. Auch der
komponierte Run-Funding-Bedarf wird dann nicht mehr veröffentlicht. Erst nach
der Engine-Anwendung entsteht gegebenenfalls ein neuer, vollständig geprüfter
Bedarf. Der strenge Assessment-Validator und der vorbereitende Remote-Owner
bleiben unverändert. Der native Zustand 475/R5/G4/D325 und die positive
Bank-Remote-Gegenprobe sichern diese Grenze.

Der separate Vorlaufreservepfad darf auch einen bereits zugelassenen,
dringlichen Remote-Scoringbedarf finanzieren, der noch keine terminale
Pflichtlinie ist. Die neue Quote nach garantierter Bankauszahlung muss
denselben Run und Server, die erfüllte Vorlaufreserve, erreichbaren bekannten
Pfad, nutzbaren Zugriff und die bestehende Nachlaufreserve bestätigen.
Bestätigte unvermeidbare Trace-/Tag- oder ICE-Gefahren eröffnen diesen
zusätzlichen Pfad nicht; vorhandene vollständig gebundene terminale
Ausnahmen bleiben gesondert zuständig. Noch unbekannte ICE bleiben
ausdrücklich unsicher: Zertifiziert wird die aktuelle Finanzierung des
offenen Parentbedarfs, kein vollständiger Zugriff oder Steal. Eine zusätzliche
terminale Bedingung darf den aktuellen Bankprovider nicht gegenüber mehreren
Basiscreditaktionen aussperren. P719/R1 G35 D371 und G37 D305 sichern die
Bank-Auszahlung mit unverändertem Remote-Root, Need, Step und aktueller
Actionbindung; G35 D372 hält die Bank bei bereits erfülltem Bedarf.

Bei einem terminalen Remote mit bekannter ICE-Strecke kann Coverage die
Kosten für den normalen Einbau des sichtbaren Breakers und den folgenden Run
in einem Zug quotieren. Wenn normale Einnahmen diese Summe rechtzeitig nicht
decken, darf eine aktuell legale, garantierte Auszahlung aus genau einer
installierten Bank die Finanzierung liefern. Der Bank-Executor bindet diese
Auszahlung an die bestehende Coverage-Instanz und deren Remote-Parent. Der
Central-Owner nimmt die letzte Ausweichlinie erst nach der Bindung des
Bank-Executors aus der terminalen Priorität. Nach der Auszahlung wählen die
jeweiligen Owner den Einbau und den Run aus den neu angebotenen LegalActions.
Der native Zustand P922/R1/G17/D311 belegt die Route bei genau drei offenen
Klicks und ohne verbleibende liquide Credits nach dem Run (SP-681).

Für den heutigen Bankpfad existiert kein eigener strategischer Choice-Resolver.
Die gebundene generische Ausführung bleibt zuständig. CardSpec-Installchoices
mit `requires_engine_quote` behalten ihre bisherige Projektionsgrenze; daraus
folgt keine neue Choice-Unterstützung durch das Verschieben der Dateien.

Die Bankphasen und ihre Finanzierungssignale liegen im Credit-Bank-Owner.
Die Simulation übernimmt dieselben Plan-first-Entscheidungen für ihre
Auswertung.

### Bewertung und Anwendung auf weitere Owner

Der Schnitt entfernt rund 660 Zeilen Banklogik aus der zentralen Runtime und
bündelt den Plan mit seinen Signalen und Fortsetzungen. Die fachlichen
Schwellen und Prioritäten bleiben unverändert. Die vorhandenen Cadence-,
Prospective- und Finanzierungsregressionen prüfen weiterhin denselben Pfad.
Ein Strukturgewinn ist damit erreichbar, ohne zuerst den Scheduler oder alle
Owner umzubauen; ein Laufzeit- oder Spielstärkegewinn wird nicht behauptet.

Der wesentliche Aufwand liegt in der Abgrenzung wirklich geteilter Fakten und
der Prüfung der Bindungen. Fünf explizite Fact-/Routendienste sind hier
überschaubar. Für weitere Owner empfiehlt sich derselbe Schnitt einzeln,
wenn ihre fachlichen Entscheidungen ähnlich abgrenzbar sind. Wächst die
Abhängigkeitsschnittstelle dagegen mit jeder internen Hilfsfunktion, müssen
zuerst die gemeinsamen Fachverantwortlichkeiten geklärt werden. Eine große
Callback-Sammlung würde die Verteilung nur verstecken.

Das Muster ist für weitere überschaubare Owner sinnvoll. Es ist keine Abnahme
einer vollständigen Migration aller Owner. Eine allgemeine Modul-Framework-API,
ein Umbau aller Modulzustände oder die Bereinigung der übrigen Runtime-
Compositions ist dafür keine Voraussetzung.

### Vertikale Implementierung der wiederkehrenden Economy

`runner.recurring_economy` liegt unter
`packages/ai/src/runner/recurring-economy/`. Einstieg ist
[createRunnerRecurringEconomyModule](../../../packages/ai/src/runner/recurring-economy/recurring-economy-plan-module.ts).
`recurring-economy-signals.ts` besitzt die Installations-/Halteentscheidung,
sichtbare Auszahlungshistorie und Bindung geeigneter wiederkehrender
Breaker-Credits an Deckdoktrin und installierte Breaker. Die bereits vorhandene
Investitions- und Runhorizontbewertung liegt daneben in
`recurring-economy-investment.ts`; Zustand und Signale in
`recurring-economy-types.ts`.

Bei gebundenen Brechercredits unterscheidet der Hint-Compiler zwischen
einmaligem Startguthaben, Auffüllen bis zur Kapazität und einem Zuwachs
bei jedem Run. Nur der belegte Zuwachs ist wiederkehrender Ertrag.
Die Deckanalyse prüft, ob mindestens ein Brecher die externe Quelle
verwenden kann. Eigen- und Hostguthaben stehen anderen Brechern nicht
frei zur Verfügung.

Für die Amortisation einer ansammelnden Quelle wird das Startguthaben
einmal berücksichtigt. Fehlt bei einem noch unzugänglichen Ziel schon die
erste notwendige Zahlung, darf die passende Quelle auch bei längerer
Amortisationszeit zum Aufbau dienen. Akute Runs, Kosten, Mindestreserve
und die aktuelle Installationsprüfung bleiben maßgeblich. Den Nachweis
eines sofortigen bezahlbaren Zugriffs führt weiterhin die Handentwicklung
mit der nativen Installationsquote.

Eine Quelle mit automatischer Auszahlung zu Zugbeginn darf auch mit dem
letzten Klick zur Wahl stehen. Die erste Auszahlung muss die Kosten
übersteigen und der aktuelle Runhorizont muss das Warten zulassen.
Ein dringender Run hat weiterhin Vorrang. Der Planer vergleicht eine
zulässige Installation mit den anderen ausführbaren Wegen.

Der Installationskopf bindet dieselbe aktuelle Karteninstanz, Definition und
Engine-StateVersion. Installations- und Auszahlungshistorie teilen den
vorhandenen zusammengeführten Faktenframe.

`recurring-economy-run-deferral.ts` entscheidet aus den aktuellen Signalen,
ob ein aktives Investment Runs bis zur Auszahlung zurückstellt. Der Run-Owner
wendet diese Zurückstellung auf seine eigenen aktuellen Routen an. Halten
übernimmt keine unabhängigen Draw-, Entwicklungs- oder Economy-Actions.
Eine technisch finanzierte Informationsprobe und ihre positive Runquote
beweisen deshalb noch keinen aktuell ausführbaren TurnPlanner-Kopf. Tests
trennen die Run-Zulassung vom laufenden Einkommens-Commitment und prüfen den
positiven Gegenfall ohne diese Quelle auf einem neu gequoteten nativen Brett.
Die bestehende Ressourcenquelle wird dabei über den normalen Zonen-Owner
entfernt; alte Current-Quotes oder Planköpfe werden nicht weiterverwendet.
`recurring-economy-dispositions.ts` weist unproduktive Installationsalternativen
zurück; bereits aktive Installationsrouten, exakte Coverage-Zwecke und zuvor
dispositionierte Actions bleiben geschützt.

Der endliche Investitionshorizont berücksichtigt zusätzlich die aktuell
gequotete Vorbereitung eines Run-Owners: Eine bezahlte Run-Sperre kann alle
`start_run`-Actions entfernen, obwohl ihre native Freigabe samt finanziertem
Folgerun bereits bereitsteht. `runnerContext` erzeugt diese bestehenden
Run-Lock-Routen vor den Economy-Signalen und übergibt sie als typisierte
Fakten. Der Economy-Owner validiert Action-ID, Seite, Zustand, Fähigkeit,
Finanzierung und Parentbindung. Eine behauptete bereite Route mit fehlender
oder veralteter Bindung scheitert strukturiert; blockierte Routen begründen
keinen verfügbaren Run.

Ein finanzierter vorbereiteter Run beendet das Halten nach tatsächlich
realisierten Einnahmen von Installationskosten plus zwei weiteren Auszahlungen.
Ein terminaler vorbereiteter Pfad oder erreichbarer Run bei gegnerischem
Matchpoint darf früher vorgehen. Die statische Priorität der Vorbereitung ist
kein erfundener Runertrag: Der sichtbare Run-Payoff stammt weiterhin nur aus
aktuellen Runbewertungen. Unrealisierte Investments, Finanzierungslücken,
fehlende Folgeklicks und blockierte bekannte Pfade bleiben geschützt. Die
Economy hebt ausschließlich ihre eigene Zurückstellung auf; Run-Admission,
Actionausschlüsse, Planwahl und Engine-Ausführung behalten ihre Owner.

Als einzige Rückfrage wird die exakte Dringlichkeit eines Runziels an denselben
aktuellen Entscheidungsinput gebunden übergeben. Kanonische Kartenprofile,
Rollen, nichtnegative LegalAction-Kosten und gemeinsame Planstandards bleiben
explizite Dienste. Es gibt keinen Rückimport zur zentralen Runtime und keinen
eigenen strategischen Choice-Resolver. Die Runtime verdrahtet Signale und
Dispositionen; der Scheduler besitzt weiter Auswahl und Planlebenszyklus.

Der Schnitt ist kleiner als bei der Bank: Die Fachentscheidung benötigt nur
einen Hostdienst und lässt sich mit den vorhandenen Investment-, Run- und
Coverage-Regressionen prüfen. Schwellen, Prioritäten und bisherige Grenzen
der historischen Quellenzuordnung bleiben unverändert. Der Nutzen liegt in
lokal nachvollziehbarer Einkommensplanung, nicht in zusätzlicher Spielstärke.

Bei einer Unique-Einkommensquelle gleicht Handentwicklung die einfache
Installation einer weiteren Kopie mit der aktuell angebotenen Reparatur der
installierten Kopie ab. Stellt die Reparatur dieselbe wiederkehrende Funktion
mit höchstens denselben Klick- und Creditkosten wieder her, entfällt der
Installationszweck. Unabhängige Installationseffekte behalten ihren eigenen
Nutzen. Der Economy-Owner prüft die Dringlichkeit der Reparatur weiterhin,
auch am Matchpoint.

## 12. `runner.resource_lifecycle`

**Status:** registrierter Core-Owner. Er besitzt instanzgebundenes Halten,
Verlassen und verpflichtende Folgezustände einer eigenen Ressource, etwa
eine Engine-gequotete End-of-turn-Zahlung. Erwerb und anfängliche Finanzierung
bleiben beim jeweiligen Entwicklungs-/Economy-Parent. Eine Folgewirkung
berechtigt den Choice-Resolver nicht zur unabhängigen Ressourcenwahl.

Die positive AI-DTO-Allowlist erhält die Engine-Felder
`cardImplementationLifecycleAction`,
`cardImplementationLifecycleLeavePlayPaymentAmount` und
`cardImplementationLifecycleLeavePlayPaymentStatus` auch bei wiederholter
Projektion. Die Capability-, Quellen-, Action- und StateVersion-Bindung bleibt
unverändert. Der Owner entscheidet weiterhin anhand der tatsächlich gequoteten
Zahlbarkeit und des sichtbaren Restzughorizonts über Halten oder Verlassen;
fehlende Quotes werden nicht aus dem Kartennamen ergänzt. Ein ursprünglicher
Entscheidungszustand mit wiederhergestellten, im historischen Engine-Angebot
belegten DTO-Feldern prüft die Plan-/Step-/Routenbindung bei ausreichendem und
unmittelbar zu knappem Budget sowie beim wirtschaftlich zu kurzen Horizont.

Bei einer zahlbaren Entfernung am Zugende übernimmt die Zugprojektion
die am aktuellen Angebot geprüfte Zahlung genau einmal. Das Verlassen
der Ressource und der normale Zugabschluss sind getrennte Schritte.
Der Wert der künftig vermiedenen Verpflichtung ändert den aktuellen
Kontostand nicht.

### Vertikale Implementierung des Ressourcenlebenszyklus

Der produktive Einstieg ist
[`createRunnerResourceLifecycleModule`](../../../packages/ai/src/runner/resource-lifecycle/resource-lifecycle-plan-module.ts).
Im Verzeichnis `packages/ai/src/runner/resource-lifecycle/` liegen:

- `resource-lifecycle-signals.ts`: Quellen- und Versionsprüfung der LegalAction,
  konsistente Engine-Zahlungsquotes, sichtbarer Wirtschaftlichkeitshorizont,
  Halten/Verlassen und Behandlung freiwilligen Selbsttrashs.
- `resource-lifecycle-trace-facts.ts`: aktuelle öffentliche Run- und
  Corp-Zug-Quellen; ICE verwenden ihre gebundenen Engine-Subroutinenpakete.
- `resource-lifecycle-types.ts`: Signal, Planstatus und der schmale Vertrag
  für eine gemeinsame Finanzierungssuche.
- `resource-lifecycle-funding-needs.ts`: Projektion des belegten Zahlungsbedarfs
  auf die konkrete Ressourceninstanz und ihren Elternplan.
- `resource-lifecycle-plan-module.ts`: Discovery, Assessment, genaue
  Parent-/Need-Revalidierung und quellengebundene Materialisierung.
- `resource-lifecycle-dispositions.ts`: begründete Ablehnung der aktuell
  nicht produktiven Leave-play-Actions einer gehaltenen Ressource.

Freiwilliger Selbsttrash bindet die kanonische Capability, Quelleninstanz,
StateVersion, Timingpunkt und den tatsächlichen Aktionspreis. Ein vollständiges
reines Lebenszyklusprofil liefert Startzug-Einkommen, Leave-play-Verlust und
eine etwaige automatische Trace-Erfolgs-/Tag-Haftung. Die öffentliche
Quellenprüfung unterscheidet zwei Zeitpunkte:

- Run-gebundene Quellen sind bekannte, gerezzte ICE mit einem Trace im
  aktuellen Engine-Subroutinenpaket, einschließlich angebotener Modi, sowie
  bekannte, gerezzte Zugriffsquellen. Ein ausdrücklich leeres Paket bleibt
  leer. Fehlende oder instanzfremde ICE-Pakete scheitern mit einer
  strukturierten Diagnose; gedruckte Subroutinen ersetzen sie nicht.
- Corp-Main-Trace-Fähigkeiten bekannter, gerezzter Root-Karten und bekannter
  Agenden im gegnerischen Punktebereich können im folgenden Corp-Zug wirken.
  Die kanonische Fähigkeit liefert ihren Zeitpunkt. Eine solche Quelle
  benötigt keinen anschließenden Runner-Run. Archives-Abwürfe, verdeckte
  und ungerezzte Karten werden nicht als aktive Quellen behandelt.

Ohne sichtbare Quelle bleibt das Einkommen erhalten. Bei einer Haftung
bietet der Owner ihre Entfernung als P5-Route an, wenn nach dem exakten
Kreditverlust ein Startzuggewinn als Geldreserve verbleibt. Für reine
Run-Gefahren muss zusätzlich noch ein aktuell legaler Run-Klick finanzierbar
sein; vor einer Corp-Main-Gefahr genügt die Kapazität der aktuellen
Trash-Aktion. Diese begrenzte Reserve ist eine Owner-Bewertung, kein
garantierter künftiger Run, Trace oder gegnerischer Aktivierungsplan.
Fehlt die passende Kapazität, hält der Owner die Ressource mit konkreter
Begründung. Unvollständige Quellen-, Capability- oder Kostenbindungen bleiben
unbekannt. Die ausführbare Fähigkeit braucht zusätzlich ihre kanonische
`runner.resource_lifecycle`-Plan-Zuständigkeit; ein Lebenszyklussignal ersetzt
diese Bindung nicht.

Die Signalbildung indiziert aktuelle Actions und eigene Quellen einmal.
Erst ein passend gebundener Selbsttrash-Kandidat löst die Brettprüfung aus;
ihre Fakten werden nur im selben Entscheidungsframe geteilt. Das Assessment
führt den gesamten Lebenszyklusnutzen, der materialisierte Schritt addiert
ihn nicht erneut. Native Regressionen prüfen die tatsächliche Ownerwahl,
vollständige Trace-Folgen, Verzicht bei harmlosen Quellen und Replay.

Die Signalbildung erhält **einen injizierten Dienst** für die bestehende exakte
Finanzierungssuche. Der Owner liefert Bedarf, Elternplan-ID, Zielbetrag,
Priorität, Frist, verfügbare Klicks und Belege. Zurück kommen Route-Action-IDs
und eine Bewertung mit StateVersion, Deckung, Zuverlässigkeit, Horizont und
Restlücke. Nur eine vollständig garantierte Route im aktuellen Zug begründet
den unterstützbaren Zahlungsbedarf. Der gemeinsame Economy-Owner führt die
Finanzierungsactions aus; das Ressourcenmodul entscheidet über das spätere
Verlassen der Ressource.

Die bereits bestehende gemeinsame Validierung und ihre Datentypen stehen in
[`runner-funding-contracts.ts`](../../../packages/ai/src/plans/runner-funding-contracts.ts).
Dadurch benötigen Ressourcen- und Economy-Owner keinen gegenseitigen Import.
Kanonische Kartenfakten und `planInstanceIdForProposal` bleiben gemeinsame
Fakten beziehungsweise Identitätsfunktionen. Live-Runtime und Core-Registry
verdrahten den Owner und konsumieren seine Ergebnisse. Die Regelautorität
und das Erstellen gültiger Actions bleiben bei der Engine.

Der Schnitt erhält Priorität P5, die vorhandenen Phasen, Bewertungsformeln
und Actionbindungen. Er ist eine begrenzte Strukturmaßnahme: Änderungen an
Ressourcenfolgekosten betreffen nun einen zusammenhängenden Owner, ohne eine
zweite Finanzierungssuche oder neue Abstraktionsschicht einzuführen.
Owner-Grenztests sowie Tests gegen vertauschte Elternpläne, veraltete
Finanzierungsquotes und fehlende Routen sichern diese Trennung ab.

## 13. `runner.shell_traders_pipeline`

Shell-Signale binden den Grund einer zurückgestellten Aktion direkt an deren
Action-ID. Pro Aktion liefert der Owner eine Disposition. Bei überlappenden
Signalen hat die konkret gebundene Coverage-Substitution Vorrang.

Speichervorbereitung konsumiert den endgültigen Hand-/Rig-Bedarfsbefund.
`memory_support` mit `none` ohne konkret gebundene Coverage-Anforderung hält
das Ziel beim Pipeline-Owner zurück. Statischer Rollenwert und Handentlastung
dürfen diesen Befund nicht überstimmen. Ein verzögert günstiger Breakeraufbau
und bereits gebundene Fortschritts-/Installationsfenster behalten ihre eigenen
Nachweise; fehlender unmittelbarer Installationsbedarf verbietet sie nicht.

Passt dasselbe vorbereitete Programm zu mehreren Bedarfen, prüft der
Owner sie in Prioritätsreihenfolge bis zum ersten ausführbaren Zweck.
Ein nicht finanzierbarer oder speicherschädlicher Weg sperrt keinen
anderen Server. Der Planer erhält dieselbe native Aktion einmal mit
ihrer tragfähigen Bindung.

In der Runner-Hauptphase benötigt bezahlte Coverage-Beschleunigung einen
vollständigen aktuell finanzierten Zugriffsnachweis aus
`shell-traders-access.ts`. Er bindet Quelle, vorbereitete Karten, Server,
StateVersion und aktuellen Run. Die begrenzte Kombination vorbereiteter
Breaker berücksichtigt sämtliche verbleibenden Counterkosten, zulässige
Speicherverdrängung, den bekannten Engine-gequoteten ICE-Pfad und den
Run-Klick. Unbekannter Schutz, bedingte Pfade und fehlende Quotes bleiben
ausdrücklich unbekannt; sie erhalten keinen sicheren Rettungsclaim.

Verlangt der Breaker bei der Installation einen Untertyp, berücksichtigt
der Zugriffsnachweis die kostenlose Erstwahl nach Abzug der Counterkosten.
Die Zielwahl und die Vorschau bewerten denselben sichtbaren ICE-Pfad.
Eine laufende Begegnung hat Vorrang. Sonst zählen erreichbare Ziele mit
Entwicklungsmarken vor günstigeren Wegen und der Zahl passender sichtbarer
Sperren. Der Zugriffsnachweis enthält den gewählten Typ im Cache-Schlüssel.
Er darf keine spätere kostenpflichtige Umstellung vorwegnehmen.
Die tatsächliche Wahl bindet Quelle, Ziel, Typ und Installationsort an die
aktuelle Engine-Option. Drei Counter und ein Bruch von Scramble benötigen
fünf Credits und einen Run-Klick. Vier Credits genügen nicht.

Die Kombinationensuche prüft pro Ziel höchstens 64 Konfigurationen in
aufsteigender Reihenfolge ihrer Abschlusskosten. Sie endet am ersten
finanzierten Zugriffsnachweis; ein globales Kostenminimum wird nicht behauptet.
Ein ausgeschöpftes Suchbudget bleibt explizit `unknown`. Die bloße Zahl
vorbereiteter Karten sperrt die Suche nicht mehr. Ein Cache innerhalb
desselben Entscheidungsframes teilt identische Pfadquoten zwischen Quellen
und Zielen; er lebt nicht über diesen Frame hinaus.

Eine engere Entwicklungsalternative braucht keinen sicheren Zugriffsclaim:
Hat Coverage eine aktuelle P4-Handinstallation zugelassen, darf Shell den
letzten Counter eines eigenen sichtbaren definitiongleichen Programms
entfernen. Die native Quote muss liquide bezahlbar sein, den Installklick
sparen und ohne Rigopfer in den freien Speicher passen. Quelle, Ziel,
Handalternative, Kosten und StateVersion bleiben exakt gebunden. Shell
meldet nur diese dominierten direkten Installationen über seine bestehenden
Dispositionen; die TurnPlanner-Zuständigkeit umfasst dafür `install.card`.
Dringende P2-Bedarfe, Coverage-Upgrades, redundante Programme und unbekannte
Zugriffswege erben daraus keinen Rettungsnachweis. Paarung 529/G9/D424
prüft diese Substitution und die endliche spätere Zugriff-/Scoregegenlinie.

Ein einzelner dringender Coverage-Bedarf vererbt P2 erst mit diesem
vollständigen Nachweis. Nicht finanzierbare bezahlte Beschleunigung bleibt
beim Shell-Owner zurückgestellt; reguläre Vorbereitung erhält weiterhin
ihren Entwicklungswert. Die Abnahme umfasst aktuell liquide Finanzierung,
keine neue mehrzügige Funding-Suche oder zukünftige Action-Queue. Nach jedem
realen Schritt wird neu gequotet. Encounter- und verpflichtende
Installationsfenster behalten ihre bestehenden Verträge. D147 aus Match
e553 sowie finanzierte, unterfinanzierte und unbekannte Gegenfälle prüfen
diese Grenze; eine nachträglich garantierte Rettung des Matches ist nicht
belegt.

**Status:** registrierter Core-Owner. Ein Pipeline-Signal bindet die konkrete
Quelle, das vorbereitete Programm-/Hardwareziel und die Phase
`prepare`, `progress` oder `hold`. Discovery hält diese Identität resident;
Assessment und Materialisierung verlangen die aktuelle passende Route.
Fortschritt darf kein wertvolleres Rig opfern; eine nicht gebundene Karte
wird nicht als Ersatz installiert. Die aktuelle Installation reserviert nur
ihren eigenen Speicher. Weitere vorbereitete Programme verbrauchen MU erst
in der tatsächlich gewählten Folge. Eindeutige Breakerfunktionen bleiben
auch im gemeinsamen Verlustvergleich geschützt. Das Assessment führt den
Pipeline-Nutzen einmal; der Schritt fügt denselben Wert nicht erneut hinzu.

Die vertikale Implementierung liegt in `runner/shell-traders/`, mit
[`createRunnerShellTradersPipelineModule`](../../../packages/ai/src/runner/shell-traders/shell-traders-plan-module.ts)
als Einstieg. Signalbildung, Rig-Ersatzbewertung, Zielwert, Start-of-turn-Choice,
Planstatus und Dispositionen liegen beim Owner. Die Registry registriert nur
die Factory; Runtime und Choice-Einstieg konsumieren die Ownerfunktionen.
Coverage-Anforderungen und Rollenabgleich kommen aus dem gemeinsam verwendeten
`plans/runner-coverage-contracts.ts`. Prioritäten, Zielidentitäten und
Wirtschaftlichkeitsformeln bleiben unverändert. Damit lässt sich die gesamte
Installationspipeline verfolgen, ohne ihre Regeln über Registry und Runtime
verteilt zu bearbeiten; ein zusätzlicher Runtime-Dienst ist nicht nötig.

Die verpflichtende Installationszielwahl besitzt den Step
`resolve_destination` desselben Pipeline-Owners. Die Engine quotiert je
Option `delayedInstallRequiresProgramTrash`; der KI-Input erhält diesen
Fakt unverändert. Der Plan bevorzugt Ziele ohne Programmverdrängung und bei
gleicher Verdrängung das Rig, um freie Hostkapazität zu erhalten. Quelle,
vorbereitete Zielinstanz, Choice, Action und StateVersion bleiben exakt
gebunden. Der Payload-Resolver führt ausschließlich diese residente Auswahl
aus; fehlende Quotes oder Bindungen scheitern sichtbar. Eine notwendige
anschließende MU-Auswahl verbleibt bei der bestehenden Programmersatzlogik.

Die kostenlose Zugbeginnwahl besitzt die Phase `resolve_start_turn` desselben
Pipeline-Owners. Sie verwendet denselben Rig-Verlustvergleich wie bezahlter
Fortschritt. Gemeinsame allgemeine Rollen wie `program` ersetzen keinen
Nachweis gleicher Breakerabdeckung. Der Plan bindet Quelle, Zielinstanz,
Action, Choice, Options-ID und StateVersion vor der Payload-Auflösung.

Vorbereitete Karten erhalten ihre aktuelle Verwendungsbewertung vom
gemeinsamen Kartenbedarfs-Owner der Handentwicklung. Eine Karte in der
Vorbereitungszone braucht dafür keinen erfundenen Handeintrag.

Bei einem finalen Hardware-Counter quotiert die Engine die bezahlte
beziehungsweise kostenlose Installation über den nativen Transition- und
Checkpoint-Pfad auf einer Kopie. Die Runner-private Quote führt die exakte
Action-/Optionsbindung und die danach bekannte Speicherkapazität. An neuer
Information oder einer weiteren Choice endet der Nachweis. Ein konkretes
Defizit vorbereiteter Programme kann so den bezahlten Speicherabschluss
begründen. Ohne solches Defizit entsteht kein MU-Zusatznutzen. Die Quote
gehört nur zum KI-Input. PlayerViews und öffentliche Ereignisse erhalten sie
nicht.

Die MU-Ausführung der verzögerten Installation verwendet dieselben effektiven
Instanz-MU wie die gewöhnliche Installation. Als Programme installierte
Agenden wie Theorembeweis behalten ihren tatsächlichen Speicherbedarf auch
bei Zulassung, Opferwahl und Freigabe. Die nativen Regressionen prüfen den
kompletten Abschluss und deterministisches Replay.

## 14. `runner.score_installed_agenda` und `runner.secure_terminal_win`

Terminalsignale benennen die genaue aktuelle Actionmenge und die terminale
Bedingung ausdrücklich. Die Materialisierung prüft den jeweiligen Beleg
für Pflichtzug, Lizenz, Agendapunkte oder Publicity erneut. Fehlende IDs
ergeben keinen EndTurn-Ersatzpfad. Normaler Zugabschluss bindet die eigene Seite und
die aktuellen nativen Angebote. Sein Framecache verfällt bei geänderter
Angebotsliste oder Timingbindung.

Bedingte direkte Runner-Agendapunkte erhalten zusätzlich zur strukturierten
Wirkung eine private Engine-Quote für den aktuellen Zustand, die konkrete
Quellinstanz und Capability. Die Engine entscheidet die Black-Ops-Bedingung
aus den realen Turnflags. Quote null eröffnet keinen Punkteplan; Quote eins
erreicht je nach Siegschwelle den bestehenden Development- oder Terminal-Owner.
Fehlende, veraltete oder fremd gebundene Quotes scheitern sichtbar (SP-512).

**Status:** registrierte Core- beziehungsweise Tactical-Owner.
`score_installed_agenda` besitzt die legale Score-Konversion einer
Runner-kontrollierten installierten Agenda. `secure_terminal_win` besitzt die
aktuell belegte
terminale Route mit validiertem Prioritätsanspruch. Beide verlangen genaue
Quellen-/Ziel-/Kostenbindung; ein Terminalsignal übernimmt keine fremde
Run- oder Entwicklungsentscheidung. Der Systemowner `runner.complete_turn`
folgt ausschließlich dem [EndTurn-Vertrag](planning-architecture.md#17-endturn-vertrag).

Beim Runner beendet ausschließlich der regelbasierte Zugabschluss die
verfügbare Aktionskapazität in der Zugprojektion. Das gilt auch bei
einem belegten vorzeitigen Abschluss vor dem Pflichtzug der Corporation.
Die Engine kann während der Abwurfauswahl noch Klicks anzeigen. Die
Zugplanung berechnet den Abwurf beim Abschluss und übernimmt im
Auswahlfenster die gebundenen Karten des Verteidigungsplans aus der
Hand in den Heap. Kartenaktionen mit dem Aktionstyp `end_turn` wie
eine Kreditrückzahlung bleiben eigene Schritte. Danach prüft der
Planer erneut die verfügbaren Aktionen.

### Vertikale Implementierung der installierten Agenda-Konversion

[`createRunnerInstalledAgendaScoreModule`](../../../packages/ai/src/runner/installed-agenda/installed-agenda-plan-module.ts)
ist der Einstieg im Verzeichnis `runner/installed-agenda/`. Die Signaldatei
bindet die Engine-markierte Score-Konversion an Aktionsseite, Timing,
StateVersion und dieselbe sichtbare, Runner-kontrollierte installierte Quelle.
Die Runner-private Engine-Quote bindet den effektiven Punktwert der Instanz
und eine gegebenenfalls siegreiche Folge verschiedener sichtbarer Quellen an
das aktuelle Angebot. Für die Folge bezahlt die Engine jede reine Klick-Wertung
auf einer Kopie, prüft den Spielausgang und ermittelt die Folgeangebote frisch.
Neue private Information, Zufall, eine offene Auswahl oder ein Seitenwechsel
begrenzen die Projektion. Der Owner prüft die Quelle im eigenen Rig und bindet
bei jeder echten Entscheidung nur die aktuelle Action-ID.

Eigentum und Kontrolle bleiben getrennt: Eine Corp-eigene, vom Runner als
Programm kontrollierte Agenda verwendet in Quelle, Ability und Siegbeleg
dieselbe aktuelle öffentliche Installationsreferenz wie das Spielerangebot.
Der Engine-Quoteowner bindet diese über die gemeinsame Sichtprojektion an
das native Angebot; der Plan erhält keine fremde physische Kartenkennung.
Die Quellen bleiben verschieden, und die Engine bezahlt und revalidiert jede
tatsächliche Wertung. Native Quote-Regressionen liegen unter
`packages/engine/src/game/view/runner-installed-agenda-score-quote.native.test.ts`.

Der erste Schritt einer belegten Siegfolge erhält P1, auch wenn erst eine
weitere Wertung im selben Zug die Siegschwelle erreicht. Eine einzelne
positive Wertung unter der Schwelle erhält P3 und zählt einmal als
Agendafortschritt. Die Zugplanung führt die Wertung im aktuellen Zug.
Beendet der aktuelle Schritt das Spiel, endet dort auch die Zuglinie und
eine spätere Handbereinigung geht nicht in die Bewertung ein.

### Vertikale Implementierung der unmittelbaren Siegkonversion

[`createRunnerTerminalWinModule`](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts)
registriert `runner.secure_terminal_win`. Im Verzeichnis `runner/terminal-win/`
liegen Signalbildung, Signal-/Zustandstypen und Planmodul zusammen.
Bisherige Nachweise sind das sichtbar leere gegnerische Deck mit möglichem
EndTurn, die beiden Lizenzfälle (letzte F&E-Karte und Begegnungssieg)
und die legale sofortige Konversion bis zur Agenda-Siegschwelle.

Bei einem unmittelbar siegbringenden Agendapunkt endet die Projektion
mit der Aktion. Eine nachfolgende Handbereinigung entfällt. Der Sieg
über einen leeren Stapel erfordert dagegen noch den Pflichtzug der
Corporation. Der Ausführer prüft bei jedem Aufruf dieselbe aktuelle
Regelaktion wie der normale Zugabschluss. Die Zugplanung bewertet
belegte terminale Ziele auch für Run-Owner als `terminal_outcome`.
Ob bereits der erste Schritt das Spiel beendet, wird getrennt davon
über `endsGame` bestimmt.

Der Modus `runner_immediate_bad_publicity` bindet genau eine aktuell aus
der Hand spielbare Vorbereitung mit festen Kosten, direkter öffentlicher
Publicity und anschließendem unverhinderbarem Hirnschaden. Die Engine
belegt aus Runner-Sicht den siebten Punkt vor der gleichzeitigen Flatline.
Nur bei ausgeschlossener Prävention erhält diese Aktion P1 mit
`rules_proven`. Unbekannte Wurzelkarten und bereits die Möglichkeit,
eine bekannte Abwehr zu rezzen, sperren den Beleg. Die
[aktuelle Projektion](../deck-library/first-blood/nachweise.md#sofortsieg-mit-faked-hit)
verlangt ein nichtnegatives Handlimit nach dem Schaden. Die Revalidierung bindet Aktion,
Zustandsversion, Quelle, Fähigkeit, Kosten und Wirkung erneut. Nur dieser
Abschluss darf die sonst erforderliche Bindung des Selbstschadens ersetzen.
Kampagnen, Folgezüge und die Agenda-Schwelle gehören nicht zu diesem Modus.

Ein im öffentlichen Korp-Wertungsbereich
nachgewiesener Ersatz für den Pflichtzug mit verfügbarem Zähler verhindert
den sicheren Siegbeleg. Das gilt auch bei der Revalidierung eines aktiven
Plans; die reguläre EndTurn-Aktion bleibt davon unberührt. Der Plan besitzt P1, die genaue Route und die
EndTurn-Begründung für den erzwungenen Pflichtzug. Ein Karteneffekt-EndTurn
wird dadurch weiterhin nicht zum normalen EndTurn umgedeutet.

Der Owner braucht keinen injizierten Runtime-Dienst. Der gemeinsame Fakt
[`runnerImmediateAgendaPointGain`](../../../packages/ai/src/actions/runner-agenda-point-effect.ts)
wird auch von der nichtterminalen Entwicklung konsumiert. Die unveränderten
taktischen Proposal-/Assessment-Defaults einschließlich Domainprüfung liegen
in [`runner-tactical-module-support.ts`](../../../packages/ai/src/plans/runner-tactical-module-support.ts).
Die Live-Runtime verbindet diese Ergebnisse mit den übrigen Plänen; sie
enthält die terminale Entscheidungsformel nicht mehr. Das erleichtert spätere
Änderungen an unmittelbaren Siegkonversionen, ohne einen zweiten Scheduler
oder eine neue Regelautorität einzuführen.

Die Engine kennzeichnet auch einen freiwilligen Zusatzrun nach erfolgreichem
Run mit `optionalBonusRun`. Der bestehende Run-Window-Owner verlangt dafür
einen aktuellen Zugriffsnutzen und darf den Bonus ausdrücklich ablehnen.
Verpflichtende Mehrserverfolgen erhalten diese Kennzeichnung nicht.

Der freiwillige eingeschränkte Zusatzrun übernimmt auch die bestehende
Bewertung einer einzelnen öffentlich bekannten gerezzten Zugriffsschadensfalle.
Ein kostenloser Runstart hebt diese konkrete Ablehnung nicht auf. Der
Run-Window-Owner bietet dann weiterhin die exakt legale Bonusrun-Ablehnung an;
verdeckte Roots, Agendaangebote, produktive andere Server und verpflichtende
Mehrserverfolgen erhalten dadurch keine zusätzliche Sperre. Der Nachweis
verwendet dieselben nativen Zustände und die ganze verbleibende Runnerzugfolge.

Eine vom Central-Owner exakt zugelassene optionale Runroute behält ihre
Zuständigkeit auch dann, wenn die lokale Run-Window-Nutzenprüfung sie ablehnt.
Die Disposition prüft dieselbe Action-ID, Erreichbarkeit, positiven Nutzen,
fehlende Routenausschlüsse und die Ausführungsphase; eine Vorbereitung oder
bloß gleichnamiger Server genügt nicht. Vollständig bekannte agendalose
Archives erzeugen dadurch keinen neuen Runzweck.

Die Erhaltung eines Remote-Coverage-Bedarfs im exklusiven Engine-Zahlungsfenster projiziert ausschließlich den bereits gewählten aktuellen Fortsetzungskopf in die Action-Felder. Historische Suchalternativen, Ablehnungen und frühere Vorbereitungsquotes sind keine aktuellen Angebote. Rollen-, Ziel-, Parent-Need- und gewählte Suchzielbindung bleiben erhalten; die Scheduler-Prüfung unbekannter Action-IDs bleibt unverändert fail-closed. Der native Gideon-/Temple-Gegenfall aus Paarung 563 sichert diese Grenze zusätzlich zur Sneak-Fortsetzung ab.

Die exakte `prepare_coverage`-Aktion behält ihre Coverage-Bindung ebenfalls über das aktuelle Engine-Zahlungsfenster. Der bereits gewählte `:prepare:<requiredRole>`-Schritt und seine konkrete `preparationActionIds`-Mitgliedschaft müssen zusammenpassen; fremde Schritte, Phasen, Ziele oder Rootketten werden nicht erzeugt.

Bei bereits zahlbarem Einkommen vor einer gebundenen Brecherinstallation
gehört der wieder angebotene Event weiterhin zum ursprünglichen
Coverage-Schritt, nicht einem neu entdeckten Wirtschaftsplan. Der exakte
Engine-Zahlungsursprung, Event in der Hand, das noch vorhandene
Brecherziel und die ursprüngliche Rollenbindung müssen übereinstimmen.
Nur die Zustandsversion der gebundenen Fortsetzung wird weitergeführt;
optionale, aktuell angebotene Zahlungshilfen bleiben getrennt bewertbar.

Öffnet ein Economy-Supportkind für einen konkreten Zentral- oder Remote-Run
oder einen gebundenen Entwicklungsschritt das Zahlungsfenster, darf eine separat gewählte Zahlungsquelle dessen
residente Bindung nicht löschen. Erhalten wird nur das zuvor gewählte
Economy-Kind unter dem noch vorhandenen ursprünglichen Fachplan: Bedarf,
Zahlungsfenster, Action-ID und erster ausgewählter Funding-Schritt bleiben
gebunden. Die Zahlungsquelle übernimmt nicht die Autorität für den
ursprünglichen Zweck.



Kann eine mehrfortige Run-Sequenz ihren nächsten Pflicht-Run nicht beginnen,
gehört der ausschließlich von der Engine angebotene Sequenzabschluss zum
Regelfenster. Der AI-Resolver darf nur die einzige aktuelle, kosten-,
ziel- und choice-freie Aktion mit exakter Sequenzfehler-Kennung und der
nativen Folgeschuld von einem Klick weiterreichen. Ein noch angebotener
Sequenz-Run, eine gemischte Auswahl oder ein veraltetes Angebot wird dadurch
nicht ersetzt. Nur die Engine beendet die Sequenz und verbucht die Schuld.

Ein ausgewählter Run-Schritt darf sein genaues Eintrittskostenfenster auch
über die öffentliche temporäre ICE-Intervention erreichen. Die lückenlose
Runner-Bewegung und genau eine Corp-Choice müssen denselben Run, Server,
Interventionsursprung und öffentlich enthüllten ICE-Typ belegen. Erst diese
Engine-Folge bindet das Zahlungsfenster an den ursprünglichen Root und
Executor. Beliebige Choices, Ereignislücken oder fremde Quellen ersetzen
diesen Nachweis nicht; die eigentliche Optionswahl bleibt beim Corp-Owner.

Die gemeinsame Runquote erhält erfolgreiche Self-Tag-Mengen aus der konkreten
kanonischen Fähigkeit. Bei belegtem gegnerischem Schadenspayoff berücksichtigt
sie den Handverbrauch des Events und den verbleibenden Aktionshorizont: Ein
gewöhnlicher Run ohne Agenda-Konversion darf im letzten Klick keinen
unabwendbaren Self-Tag unterhalb des bestätigten Handpuffers erzeugen. Aktuelle
installierte Tagvermeidung und deren allgemeines Geld bleiben anrechenbar;
ein gehaltenes Schutzmittel gilt nicht als bereits installiert. Bekannte
Agenda-/Score-Threat-Zugriffe sowie mögliche Matchpunktzugriffe behalten ihre
bestehende Abwägung. Der aktive Run-Owner beendet nach öffentlich eingetretenem
kritischem Schaden auch einen ungebundenen zentralen Zugriff mit einer
verbleibenden Handkarte, sofern die Engine jetzt einen Abbruch anbietet.
Gebundene Agenda-/Score-Threat-Ziele bleiben erhalten.

Die vollständige Prüfung einer aktuellen Runner-Finanzierungsroute unterscheidet
allgemeine Liquidität vor dem Run von einer exakt gebundenen späteren Zahlung.
Ein kompiliertes Einbau-/Zahlungspaar darf den Run finanzieren, wenn Quelle,
Fähigkeit, unmittelbarer Einbau, Kosten, Einmalverbrauch und derselbe Run
vollständig belegt sind. Die spätere Zahlung bezahlt keine vorherige
Handpuffer-Reparatur. Die vollständige Pfadquote berücksichtigt ihren Betrag
erst im Run und entfernt die eingebaute Karte aus der projizierten Hand.
Fremde, doppelte, ungebundene oder abweichend bepreiste Projektionen bleiben
unzulässig. Die Ausführung verwendet in jedem Folgezustand neue LegalActions.

### Gebundene Coverage-Suche im exklusiven Zahlungsfenster

Ein exklusives Engine-Zahlungsfenster bietet vorübergehend keine normalen Run- und Suchköpfe an. Diese eingeschränkte Angebotsmenge erfüllt oder ersetzt die bereits gewählte Coverage-Suche nicht. Bei der vorhandenen, exakt verifizierten Zahlungsabstammung erhält der Coverage-Bindungsowner deshalb die ursprüngliche Suchphase, Suchzielbindung und Ausführungsbereitschaft. Eine abweichende Rolle, fehlende Ursprungsbindung oder zerstörte Parent-/Need-Kette bleibt ein sichtbarer Fehler; es werden keine fehlenden Pläne oder Suchziele erfunden.

Temporäre Suchantworten für einen Remote-Informationszugriff verwenden außerdem die vorhandene Zweck- und Known-Path-Zulassung dieses Remote-Owners. Bloße Finanzierbarkeit ersetzt diese Abwägung nicht. Ein zu teurer reiner Informationspfad wird daher schon vor den Suchkosten abgelehnt; die bestehende terminale Rettungszulassung und zugelassene Informationspfade bleiben erhalten.

### Coverage-Suche mit separater Installation

Eine aktuell gebundene Programmsuche oder Top-Heap-Rückholung auf die Hand ist noch keine Installation. Bei den kanonischen Effekten `search_stack_to_grip`, `search_trash_to_grip` und `move_top_trash_to_grip` rechnet der Coverage-Owner daher den zusätzlichen normalen Installationsklick und die exakten Installationskosten in die bereits bestehende Runfolge ein. Die konkrete Quelle, Suchzielinstanz beziehungsweise Deckdefinition, StateVersion, MU-Freigabe, Handvorbereitung und vollständige Finanzierung müssen weiterhin zusammenpassen. Die Rückholung wird dadurch weder zu einer kostenlosen Installation noch zu einer unabhängig zugelassenen Runroute.

Für den bereits gebundenen terminalen Remote-Bedarf darf Coverage außerdem
eine kanonische begrenzte Programmsuche an der Stack-Spitze versuchen. Die
Projektion prüft den Erwerbspreis eines passenden Treffers, Einbau, MU,
Restklicks, Handpuffer und den konkret gebundenen Run. Sie kennzeichnet den
Treffer als bedingt. Erst die tatsächliche Engine-Choice zeigt die Karten.
Ohne passenden Treffer bleibt der Run-Bedarf offen.

### Direkter Run-Root zwischen aufeinanderfolgenden Traces

Ist der Central- oder Remote-Root selbst Executor, erhält er die Kostenfortsetzung auch zwischen zwei Traces desselben ICE. Die abgeschlossene erste Trace, der exakt gewählte Continue-Schritt und der anschließende Tracebeginn müssen über StateVersion, Run, Server, ICE-Instanz, Quelle, öffentliche Ereignisfolge und dieselbe Root-/Executor-Kette zusammenpassen. Erst dieser Nachweis aktualisiert den Ursprung für ein nachfolgendes Engine-Zahlungsfenster. Eine fremde Choice, Ereignislücke oder abweichende Zuständigkeit bleibt gesperrt.

### Handreserve der konkret gebundenen Suchroute

Die Vorbereitung einer temporären Coverage-Suche quotiert den Handpuffer für den konkret gebundenen Zielrun. Ungewählte andere Runs dürfen keine zusätzlichen Ziehklicks verlangen. Der gemeinsame Service berücksichtigt weiterhin den bestätigten globalen Corp-Schadensbedarf und den Verbrauch eines flüchtigen Breakers; ein tatsächlich fehlender Handpuffer bleibt auch bei leerem Stack ein Ablehnungsgrund.

### Fortweiter ICE-Abriss statt Zugriff

Der Start-Owner bindet einen verpflichtenden ICE-Abriss mit eigenen Tags an
die exakte angebotene Run-Aktion und den gewöhnlichen Nutzen einer späteren
Route auf demselben Fort. Er berücksichtigt den bekannten Runpreis, die
Eventkosten und die Kosten der Tagbereinigung. Eine leere Remote-Root,
unzureichende Liquidität oder ein bereits als wertlos bekannter späterer
Zugriff begründet keine Abrissinvestition. Unbekannte Schichten bleiben ein
Risiko der aktuellen und späteren Route.

Die Engine liefert der Runner-Sicht die aktive Ersatzwirkung mit Run,
StateVersion, Fort, Kartenquelle, öffentlicher Rezzahl und Tagmenge. Der
residente Run-Owner bindet diese Quelle an das gewählte Ersatzziel. Bei
Pumpen und Breaks zählt die wirksame ICE-Entfernung als konkreter
Fortsetzungszweck. Die gewöhnliche Remote-Root-Prüfung und die übrigen
Sicherheits- und Zahlungsgrenzen behalten ihre eigenen Zuständigkeiten.

## Eingeschränkte Programmsuche und Quellenentfernung

Der bestehende Development-Owner darf eine Nicht-Icebreaker-Suche für einen
konkret fehlenden Strategiebaustein binden. Eine bereits kohärent belegte
Recurring-Engine genügt dabei auch ohne eigenen starken Siegstrategieanker;
die konkrete kompatible Breakernachfrage und das fehlende Suchziel bleiben
Pflicht. Der Suchfilter bleibt bis zur
aktuellen Choice erhalten; er erzeugt keine Breaker-Suchfähigkeit und keine
Coverage-Antwort. Eine freiwillige Suche darf den zuvor gebundenen nützlichen
Zielbaustein wählen. Heap-Rückholung mit `faceup_program` verwendet ausschließlich
die aktuelle Zielinstanzliste des Engine-Angebots; verdeckte Programme werden
nicht aus einer allgemeinen Recovery-Kartenrolle abgeleitet. Entfernen der
Quelle ist endlich und wird nicht als Trash- oder Heap-Erzeugung projiziert.

Eine kanonisch vollständig beschriebene reine Suche, gegebenenfalls mit
Selbst-Trash als Kosten, erhält die Suchrolle. Credit- und Aktionswörter in
ihren Kosten begründen keine unabhängige Geld- oder Aktionswirtschaft.
Handrolle und persistente Funktionsdeckung verwenden dieselbe Abgrenzung;
Karten mit zusätzlichen kanonischen Ausgaben behalten ihre getrennte Prüfung.
Paarung 1006 belegt Ariadnes falsche Wirtschaftsrolle trotz reiner Suchfunktion.

Vorinstallation erkennt die Suchfunktion aus den gemeinsamen kanonischen
`cardContextFunctionalEffects`, getrennt vom ausführbaren Fähigkeitenkopf.
Mehrfachzugriffs-Runs auf wählbare Zentralserver erhalten für jeden erlaubten
Server ihren eigenen Scope; aktivierte Programme behalten die entsprechenden
HQ-/F&E-Deckrollen. Eine solche Rolle erfindet keinen Strategieanker.

Reine verbrauchbare Suchquellen benötigen vor ihrer Installation einen vom
bestehenden Development-Owner gebundenen fehlenden Strategiebaustein.
`runnerProgramSearchPreparationQuote` projiziert die tatsächlichen
Quelleninstallations- und Aktivierungskosten sowie den normalen Einbau des
bezeichneten Ziels. Die bedingte Annahme benennt den gewählten Transfer auf die
Hand vor dem reinen Stack-Shuffle; dessen Reihenfolge wird nicht vorhergesagt.
Der bestehende native Suchmutationsowner führt den Transfer aus. Zieldefinition,
Quelle, Capability, Action und StateVersion bleiben gebunden. Alle wählbaren
Kopien derselben Definition müssen dieselben Kosten-/Kapazitätsfakten liefern;
sonst bleibt die Definition ausdrücklich unbekannt. Die Quote liefert weder
Stack-Reihenfolge noch Zielinstanzen oder künftige Actions und wird aus
nummerierten Spielerangeboten entfernt. Der positive Validator wird im DTO und
im Fachowner geteilt.

Die Zulassung prüft vollständig verbleibende Credits, Klicks, MU und den
Handfit nach Zielinstallation einschließlich der von Defense gebundenen
Mindesthandreserve. Wiederverwendbare Suchquellen teilen vor einem Aufbau
mit dem letzten Klick dieselbe `runnerLastClickInstallPreservesHandBuffer`-
Prüfung wie die übrige Handentwicklung; fehlende gebundene Installationsfakten
begründen keinen sicheren Kopf. Eine volle Grip ist bei vorherigem Einbau der
Suchquelle kein pauschales Hindernis. Ohne konkreten Verbraucher entsteht
weiterhin kein spekulativer Suchaufbau. Diese gebundene Linie darf die sonst
korrekte allgemeine `no_current_need`-Ablehnung des verbrauchbaren Tutors
durchbrechen; andere Karten behalten ihre bestehende Handbewertung.
Nach Quelleninstallation wird das vorhandene Ziel bevorzugt und mit frischen
Engine-Fakten erneut geprüft. Suchausführung und Choice verwenden das
vorhandene `programSearchCommitment` und denselben Continuation-Owner.

`consumable-program-search.native.test.ts` prüft die freie Planwahl mit allen
aktuellen LegalActions in einer ausdrücklich vorbereiteten Suchstrategiestellung
mit aktiven nativen Runverboten: Installation, Quellenopfer, gebundene Suche,
Zieleinbau, tatsächliche Ressourcen und Replay/StateHash. Gegenfälle erhalten
Geld-/Klickmangel, MU-Grenze, bereits gehaltenes Ziel, volle/übervolle Grip,
DTO-Drift, Versions-/Quellen-/Capability-Bindung und private Angebotsgrenzen.
Dies ist eine native Stellungsregression und keine neue vollständige Partie.

## Öffentliche Ersatzteilentnahme im Run

Bei MW-R74 erhält der Runner nach einem erfolgreichen Run vor dem ersten
Zugriff zwei Credits. Er darf ein offenes Ersatzteil einer der beiden Seiten
verwerten, auch an einem anderen Fort oder in einer Punktezone. Die Engine
legt es offen ins Archiv oder in die Ablage des Eigentümers und zahlt einen
weiteren Credit. Das Teil gilt dabei nicht als getrasht. Ein Verzicht lässt
die zwei Credits bestehen. Diese Erträge finanzieren keine früheren Kosten.

Der Runplan bindet die Wahl über die Fähigkeit, den aktuellen Run, die
Quelle, die angebotenen Ziele und die Zustandsversion. Der übersetzbare
Anzeigeschlüssel ist dafür unerheblich. Die KI bevorzugt den Entzug einer
Korp-Reserve und behält eigene Teile. Den gedruckten Rezpreis verwendet sie
zur Auswahl unter mehreren Korp-Teilen. Eine Änderung am installierten ICE
oder am Verlauf des laufenden Runs folgt daraus nicht.

`runtime/spare-part-return.native.test.ts` beginnt vor dem frei gewählten
Eventkopf und erreicht die echte Engine-Choice über denselben Root/Executor.
Vertauschte Ziel-IDs prüfen die fachliche Auswahl unabhängig von Optionsreihenfolge,
anschließend tatsächliche offene Ablage, erhaltenen Host und Replay.

## Materialprobe, Fremdwartung und Hardwarebedarf

Beim Vergleich von Materialprobe mit einem normalen Run zählt bei einem
nicht leeren Stack die Chance auf einen kostenlosen Einbau. Das Ziel darf
ein zentrales Fort oder ein Nebenfort sein. Erst nach dem Erfolg am gewählten
Fort entscheidet der Runner über die Suche. Der laufende Runplan bewertet
dann die privaten Einbauangebote. Bei Bedarf bevorzugt er Brecherguthaben
und berücksichtigt Effekte beim Einbau, vorhandene Kopien und den Verlust
eines installierten Decks. Öffnet der Einbau eine private Prüfung der
obersten Stackkarten, bindet der Runplan die Auswahl und Reihenfolge an
dieselbe installierte Karte. Für den Kartenwert verwendet er die Bewertung
der Handentwicklung. Erst danach beginnt der Zugriff.
`runtime/spare-part-return.native.test.ts` prüft diese Folge einschließlich Pico.

Bei Fremdwartung verwenden Vorbereitung und Ausführung dieselbe Prüfung
für die normale Wartung im eigenen Zug und den Verbrauch über alle Kopien.
Das Installationsziel der Ressource ist bereits an die Handkarte gebunden.
Die KI verlangt einen jetzt erreichbaren und nach Installation finanzierbaren
Run. Die spätere Stärkeänderung bezahlt den aktuellen Durchbruch nicht.
Die Engine prüft vollständiges Brechen und Passieren am tatsächlichen ICE.

Für Aster B-3 zählt nur der auf einem bekannten Weg nach HQ oder F&E
verbrauchbare Teil des einmaligen Brecherguthabens. Bestehende Vorräte
haben Vorrang. Zusätzlich braucht es Speicherbedarf oder eine bekannte
Verkaufsoption. Beim Verkauf einer leeren Aster schützt die KI die belegten
MU, zurückgelegte Programme und noch fehlende Programmtypen auf der Hand.
Der Zustand nach der Zahlung stammt aus dem Angebot der Engine.

Der Ersatzteilkatalog prüft Suchpreis und plausible Restkopien anhand des
eigenen Decks und bekannter Zonen. Neben dem Brecherguthaben kommt eine
Sortierkartusche mit weiterer Hardware und Verkaufsoption infrage.
Bei einer Suche nach verschiedenen Hardwaretiteln bewertet der Plan
`runner.develop_board_and_hand` vor dem Ausspielen auch einen zweiten
möglichen Fund. `strategic-program-search-targets` berücksichtigt fehlende
Titel, freien Handplatz, Suchpreis, beide Einbaupreise und die Creditreserve.
Ein zweiter Bedarf oder eine fehlende Hardware auf der Hand kann den Wert
der Suche um eine Handkarte erhöhen. Ohne vorrangiges Suchziel kommt die
Beschaffung eines Paars bei fehlendem Verkaufsmaterial oder einer
Sortierkartusche mit weiterer plausibler Hardware im Stack infrage.

Erst die private Suchauswahl bestätigt die Funde. Sie bewertet die Titel nach
Bezahlung der Suche neu. Der Plan setzt weder einen weiteren Fund durch die
Sortierkartusche noch zwei Soforteinbauten voraus. Er bewertet den optionalen
Einbau anhand der angebotenen Kosten und des aktuellen Brecherguthabenbedarfs.
`runner/hand-development/spare-parts-catalogue.native.test.ts` prüft die freie
Aktionswahl, gleiche Titel, Handlimit, Reserve und Folgeentscheidungen.
`runtime/maintenance-strategy.native.test.ts` prüft diese Entscheidungen
an einzelnen aktuellen Engine-Angeboten.

## ICE-Information und optionale Run-Choices

Reine ICE-Aufklärung wird als `expose_info` mit Bereich `ice` projiziert und
gehört dem vorhandenen Informationsplan. Die Remote-Vorbereitung verlangt
weiterhin einen verdeckten Root-Zweck und verwirft keine ICE-Aufklärung.
Aktuelle aktivierte Angebote binden nur öffentliche Fortpositionen. Derselbe
Informationsowner darf eine normale Reparatur eines kanonischen
ICE-Aufklärungstools bei weiterhin unbekannten ICE übernehmen. Der aktuelle
Engine-Reparaturpreis und die installierte gewartete Quelle müssen passen;
andere Reparaturfamilien erhalten daraus keine allgemeine Freigabe.

Optionale Runstart-Aufklärung und der Credit-Ersatz vor Zugriff behalten den
tatsächlich gewählten Run-Parent und Executor. Der Runwindow-Owner bindet die
aktuellen Optionswerte und StateVersion vor der Payload-Vervollständigung.
Die Aufklärung wählt ausschließlich bislang unbekannte öffentliche Positionen
am angegriffenen Fort. Der Credit-Ersatz verwendet die bestehende zentrale
Zugriffsbewertung und erhält bekannte Agenda- oder bezahlbare Root-Zwecke.
Zugriff und Ersatzgewinn werden als Alternativen bewertet. Resolver eröffnen
keine zweite Planentscheidung. Fehlende Preis-, Quellen-, Positions- oder
Runbindungen scheitern sichtbar.

Ein negativer Begegnungsstärkebeitrag eines reinen Run-Events wird nur aus
seiner aktuellen Engine-Metadatenquote und identischer kanonischer Fähigkeit,
Quelleninstanz und Regelprojektion übernommen. Die bekannte Pfadprojektion
verändert ausschließlich die Begegnungsquote dieser Route; sie erzeugt
weder einen Spielzustand noch künftige Actions. Nach Runbeginn verwendet der
Runwindow-Owner die tatsächlichen aktuellen Engine-Stärkewerte.

Der Run-Event-Pfad erhält `runEncounterProjectionQuote` für die konkrete
aktuelle Action, Capability, Quelle, Version und den angegriffenen Server.
Die Quote gilt bedingt auf dem aktuellen Brett vor Runstart-Effekten,
Bewegung und Corp-Reaktionen. Der gemeinsame Engine-Stärkeowner akzeptiert
diesen expliziten Runbeitrag sowohl für reale Begegnungen als auch für
bedingte sichtbare Begegnungsquotes. Er berücksichtigt andere Beiträge,
Schutz und Untergrenzen unverändert. Die KI übernimmt fertige Quotes; sie
führt keine zweite Stärkeaddition oder Nullbegrenzung. Ungerezzte und
verdeckte ICE behalten ihre Rez-/Informationsgrenze; diese Quote behauptet
keinen späteren Corp-Zug. Nach tatsächlichem Rez liefert der aktuelle
Begegnungsowner die neue vollständige Quote. Die nativen Gegenfälle
in `packages/ai/src/runner/run-window/crosswire-encounter-quotes.native.test.ts`
prüfen Querverdrahtung 680 mit Beiträgen minus eins und minus zwei,
vorzeichenbehaftete Nullstärke, weitere Beiträge, Schutz und Quellenbindung.

Die Runbeginn-Aufklärung verwendet Expose-, Verhinderungs- und Betrachtungsowner
weiter. `min: 1` und `max: 2` sind im CardSpec-Vertrag geschlossen; der positive
Creditpreis ist frei. Der feste Quelltyp `RUNNER_RUN_START_EXPOSURE_SOURCE`
kennzeichnet die Auswahl. Der DTO-Leser prüft Run und Fort gegen die aktuelle
Spielersicht. `runnerRunStartExposure` bindet tatsächliche Capability,
Quelle, Run, Server, Version, Preis und aktuelle Zielzahl. Diese strukturierten
Fakten versorgen die native und nummerierte Auswahl, DE/EN/FR-Präsentation
und das öffentliche Angebot in der Chronik.

Der bestehende Owner `runner.convert_run_window` bewertet die Auswahl in
`run-window-start-exposure.ts`. Unbekannte ICE-Positionen auf dem angegriffenen
Server liefern den Informationszweck; Zahlung muss die gemeinsame minimale
Kredit- und Breakerreserve erhalten. Bezahlen und bewusster Verzicht werden als
aktueller Plan-Step gebunden. Die Zugprojektion verwendet die ausgewählte
Zahlung und endet an der folgenden Betrachtungs-/Engine-Grenze. Der
Choice-Resolver überträgt nur die bereits bewerteten Optionen. Der reale
Runparent bleibt durch beide Betrachtungen und die folgende Bewegung erhalten.
Die Betrachtung liest die vollständig gebundene öffentliche Quelle mit dem
gemeinsamen Parser, einschließlich des Doppelpunktformats installierter Ziele.
Ziel, eigene Quelle, Definition, Scope und aktuelle Version müssen exakt zum
gewählten Step passen; zusätzliche oder fremde Bindungen scheitern sichtbar.
Die nativen Run-Event-Tests prüfen Lichtbogenlampe 679 im Front-Money-Run mit
Preis eins (bezahlen), Preis vier bei vier Credits (verzichten), bekannter
Information (verzichten), tatsächlicher teurer Engine-Zahlung und Replay.

### Nachherprojektion der Vorbegegnungsinstallation

`runner.convert_run_window` besitzt die taktische Hand-Programminstallation
von Wechselschacht 650. Die Engine verwendet den normalen Installer mit
Wartungszahlung, MU, Hosting und gegebenenfalls Zahlungsfortsetzungen.
Der private `runnerPreEncounterInstallQuote` führt die angebotene aktuelle
Installation auf einem isolierten Zustand durch denselben Übergangs- und
Nachaktionsowner wie `applyAction` aus. Die gemeinsame Brettprojektion
berechnet anschließend alle Forts, ICE, Rigempfänger und Ressourcen neu.
[`runnerPreEncounterInstallAssessment`](../../../packages/ai/src/runner/run-window/run-window-grip-install.ts)
bewertet diesen vollständigen Nachherzustand mit dem vorhandenen Runpfadowner.
Es gibt keinen lokal nachgebauten Rigzustand und keine Übernahme alter
ICE-Fakten als Nachherbeweis. Die aktuelle Step-Projektion bindet tatsächlichen
Geldverbrauch und Handlimitänderung und endet an der Engine-Fortsetzung.
Die Reserveprüfung übernimmt auch den tatsächlichen Handabgang und das frische
Brett. Sie erhält das Budget vor dem schon bewerteten Gesamtpfad sowie dessen
Ergebnis; der Restpfad wird nicht erneut vom bereits verbrauchten Geld bezahlt.

Der kontrollierte native Gegenfall installiert Codecracker 226, Cyfermaster
228 und Wizard’s Book 285 und öffnet das echte Wechselschachtfenster vor
Tausendfüßler 670. Die Installation des vierten offenen Programms erhöht die
ICE-Stärke von eins auf zwei. Bei fünf Runnercredits lehnt die KI die
weiterhin legale Raptor-Installation ab, weil vier Restcredits den Brechpfad
nicht finanzieren. Mit zwei installierten Programmen und fünf Credits oder
mit drei Programmen und sechs Credits installiert sie dagegen und führt den
finanzierten Brechpfad nativ aus. Ein weiterer Fortempfänger wird ebenfalls
neu berechnet. Die Regression liegt in
`packages/ai/src/runner/run-window/hot-plug-bay.native.test.ts`.

Die gemeinsame Engine-Projektion folgt vollständiger Quellen- und
Creditbezahlung. Run, Quelle, Handziel, Hosting,
Capability, Action und StateVersion bleiben gebunden. Offene MU-, Zahlungs-
oder Lifecycle-Fenster behaupten keine fertigen Nachherwerte. Neue private
Informationen, Zufall und veränderte Fortgeometrie begrenzen diese Quote
ausdrücklich. Die Quote publiziert keine zukünftigen Angebote oder neu
aufgedeckten Identitäten; nummerierte Spielerangebote entfernen sie.
Deterministische bekannte Installationsfolgen werden über die gemeinsamen
Owner unterstützt, statt Karten wegen eines Lifecycle-Tags auszuschließen.

### Zugriffsbewertung der privaten F&E-Neuordnung

In dieser Reihenfolge 685 verwendet den parametrisierten Make-Run-Vertrag
`successfulRunRdTopReorderCount`. Die Engine öffnet vor der Breach-Queue eine
private vollständige Präfixpermutation und erhält danach normale Zusatz-
und Root-Zugriffe. Runursprung, Root, Executor und aktuelle Choice sind
gebunden. Der Run-Window-Owner bewertet die legitim bekannten Optionen in
[`runnerRdReorderWindow`](../../../packages/ai/src/runner/run-window/run-window-rd-reorder-choice.ts).
Gemeinsame Choice-Helfer lesen Fakten; der Binder kopiert ausschließlich die
bereits im tatsächlichen Planexecutor bewertete vollständige Ordnung.

Der kontrollierte native Gegenfall spielt das Event aus einer Hand mit nur
dieser Karte und erreicht die private Choice über den gebundenen Zentral-
Run-Owner. Der bekannte Präfix enthält Embryonale KI / Fetal AI 62 mit drei
Punkten und zwei Netzschaden sowie Feindliche Übernahme / Hostile Takeover
415 mit einem Punkt. Bei leerer Runnerhand ordnet die KI die sichere Agenda
zuerst ein. Mit tatsächlich installierter ausreichender Prävention wählt sie
die höherwertige Agenda. Native Varianten unter
`packages/ai/src/runner/run-window/private-rd-order.native.test.ts` prüfen
zusätzlich Selbst-Stealpreise einschließlich null, verbrauchte Prävention,
gemeinsames Mehrzugriffsbudget und Präfixgrößen eins, zwei und vier.

`runnerPrivateRdOrderQuote` projiziert die tatsächliche Breach-Queue,
Zugriffswirkungen, Steals, Preise und Präventionschoices durch denselben
nativen Übergangsowner. Runnerchoices bleiben steuerbare Äste; zufällige
Schadensabwürfe bleiben sämtliche möglichen Chanceäste, ohne den Seed
vorherzusagen. Der Fachowner bewertet Überleben, Sieg, gesicherte Punkte,
Zugriffsreihenfolge und Restressourcen; er behält den schlechtesten möglichen
Chanceausgang bei. Eine einzelne mögliche Permutation benötigt keine
Zukunftsbewertung. Die Pflichtwahl bindet nur ihre aktuelle kostenfreie
Ausführung, keine hypothetischen Stealzahlungen.

Die bedingte Quote endet vor unbekannten Zugriffen, neuer Information oder
einem nicht aufgelösten Antwortfenster. Sie veröffentlicht weder verdeckte
Folgekarten noch hypothetische Action-IDs. Ein Budget von 4096 nativen
Übergängen begrenzt die Enumeration; bei Erschöpfung entsteht kein teilweise
optimierter oder scheinbar vollständiger Preis. Enden sämtliche vollständigen
Permutationen am selben unbekannten Root-Zugriff, ordnet der Runplan die
sichtbaren F&E-Karten nach absteigenden Agendapunkten. Ein sichtbarer
Root-Zugriff kann davor legale Trash-/Verzicht-Äste öffnen. Diese
deterministischen Runnerchoices ändern die Einordnung nur dann nicht, wenn
jeder Ast an einem unbekannten Zugriff endet, ohne behaupteten Ausgang und
ohne eine dazwischenliegende Zufalls- oder Antwortgrenze.
Bei Gleichstand bleibt die Reihenfolge der angebotenen Permutationen
maßgeblich. Dieser Vergleich sagt weder Überleben noch einen bezahlbaren
Diebstahl voraus.

Öffnet sich bereits vor der Zugriffsfolge eine Reaktion
(`response_before_known_access`), sortiert der Run-Owner die vollständig
sichtbaren Optionen nach absteigenden Agendapunkten. Bei Gleichstand
bleibt die angebotene Reihenfolge erhalten. Die Wahl bindet die komplette
Permutation und endet vor der Reaktion. Erst nach der tatsächlichen
Entscheidung der Korp bewertet der Runner den Zugriff mit den dann
verfügbaren Mitteln. Eine erschöpfte Projektion erlaubt diese Wertung nicht.

In allen übrigen Fällen ohne bewertbaren Ausgang
mehrerer Ordnungen scheitert der Planpfad mit strukturierter Diagnose.
Quellen-, Options-, Preis- und Versionsdrift werden zurückgewiesen;
nummerierte Angebote enthalten die private Quote nicht. Alle nativen
Regressionen halten Root/Step/Route, Sichtbarkeit und Replay fest.

## Gebundene Wartungsreparatur und reaktive Verhinderung

Die normale Reparatur eines wiederverwendbaren Zentral-Mehrzugriffstools
gehört als Vorbereitung zum bestehenden Development-Owner. Sie verlangt
einen vollständig finanzierten, bekannten aktuellen HQ-/R&D-Pfad samt
Reparatur, Aktivierung und geschützter Reserve. Der spätere Run bleibt eine
frisch zu bindende Aktion des Zentraldruck-Owners. Alternative aktuelle
Wartungszahlungen erhalten ebenfalls eine begründete Disposition; eine
günstigste Route darf ihre Geschwister nicht aus der Aktionsabdeckung entfernen.
Dasselbe gilt beim Economy-Owner für normale Einkommensreparaturen.

Bedingte installierte Breakerstärke ist eine begrenzte Entwicklungsinvestition.
Ein aktiver installierter Pump-Verbraucher und bekanntes gerezztes ICE mit
passendem öffentlichem Counter und tatsächlichem Stärkebedarf müssen vorhanden
sein. MU, Liquidität, Reserve und unmittelbar dringliche Zugriffe bleiben
maßgeblich. Dieser Zweck unterstützt auch die normale MU-Vorbereitung; er
erzeugt weder garantierte künftige Einsparungen noch eine pauschale ICE-Senkung
in der Pfadquote. Die Engine liefert im tatsächlichen Encounter die Stärke.

Der sichtbare ICE-Pfad liest exklusive gedruckte Modi aus derselben
Faktenquelle wie Defense. Seine konservative Auswahl erhält die ursprüngliche
Subroutinenidentität für den tatsächlichen Breakerpreis. Ein vollständiger
Break verhindert damit sämtliche Alternativen. Eine kostenlose,
quellenerhaltende Traceantwort beseitigt bei der Kreditverlust-/Tracefamilie
nicht den gegnerischen Grundmodus: Der Pfad berücksichtigt dessen begrenzten
allgemeinen Kreditverlust als eigene exklusive Alternative. Er addiert ihn
nicht zum Traceverlust und bezahlt keine Tracequelle dieses Grundmodus.
Der native Gegenfall `runner-mode-floor.native.test.ts` prüft einen verdeckten
Trace ohne verfügbares Korp-Gebot. Die bestehende bedingte Risikomarkierung
bleibt erhalten; sie ist keine Vorhersage der tatsächlich gewählten Corp-Option.

Der bestehende Coverage-Owner darf eine echte normale Breakerreparatur oder
die vollständige gedruckt bezahlte Mehrzielreparatur als Vorbereitung eines
konkreten aktuell finanzierten bekannten Runpfads oder des oben begrenzten
bekannten Remote-Teilpfads binden. Seine Projektion
restauriert genau die Ziele und deaktiviert eine als Kosten gewartete Quelle.
Nicht gebundene reine Breakerreparaturangebote bleiben beim Coverage-Owner
mit Diagnose des fehlenden vollständigen aktuellen Runzwecks; daraus folgt
keine pauschale Wertlosigkeit anderer Reparaturfunktionen.

Neue bezahlte Verhinderungsoptionen mit Quellwartung oder anschließender
Tagvermeidungs-Ziehfolge gehören während des eigenen Runs zum vorhandenen
`runner.convert_run_window`. Der Owner bindet aktuelle Quelle, Modus,
StateVersion, Options-ID und vollständigen Creditpreis vor der Ausführung.
Ohne vorangehenden KI-Run-Root kann er das bereits tatsächlich laufende
Enginefenster als eigenen aktuellen Plan übernehmen. Schadens- und
Tagverhinderung vergleicht alle angebotenen Quellen und Verzicht mit ihrem
verbleibenden Runbudget und den bekannten unmittelbaren Folgen; den Vertrag
führt der Abschnitt zur Verhinderungsbewertung weiter unten. Sie optimiert
keine beliebigen Kombinationen zukünftiger Verhinderungsfenster.
Der Payloadtransfer darf diese Wahl nicht erneut bewerten. Überlastungsprävention außerhalb eines eigenen Runs gehört zu
`runner.defense_and_recovery`, auch im Korpzug. Dessen Phase `prevent_damage`
verwendet dieselben Engine-Quotes und die gemeinsame Bewertung. Sie bindet
Quelle, Modus, Menge, Creditpreis, Choice, Action und StateVersion vor dem
Payloadtransfer. Der generische Pflichtfensterresolver übernimmt diese
freiwillige Abschaltung nicht. Die native Regression führt
`packages/ai/src/runtime/fragment-catcher.native.test.ts`.
Tagvermeidung mit gebundener Ziehfolge verwendet außerhalb des eigenen Runs
ebenfalls diesen Defense-Step und denselben Folgenvergleich. Die Engine liefert
dafür ihre aktuelle Quellenzahlungs-/Ziehquote auch ohne Run; der Faktenleser
erhält Choice, Option, Quelle und Version unverändert. Verzicht bei nachteiligen
Ziehsteuern sowie native Installation und Reaktion prüft
`packages/ai/src/runtime/not-my-address.native.test.ts`.
Normale Prävention ohne Abschaltungspreis oder Ziehfolge behält außerhalb des
Runs ihren bisherigen Owner.

Die zweistufige ICE-Trashverhinderung verwendet denselben Run-Owner und
dieselbe aktuelle Planinstanz für Quellen- und Zielwahl. Der Owner bindet nur
Engine-angebotene eigene installierte Programme. Der unten beschriebene
Kosten-/Pfadvergleich priorisiert den erhaltenen Runpfad vor Kartenwert und
Quellenpreis. Er erfindet keine zukünftige Schutzwirkung. Der vollständige Creditpreis und der aktuell
quotierte Poolverbrauch bleiben getrennt: Quellenwahl kostet noch nichts,
zweckgebundene Credits und ein zuerst geöffnetes Zahlungsfenster werden nicht
als sofortiger Poolabzug verrechnet. Die gewählte Zieloption erhält die normale
Zahlungsfortsetzung; ihr Owner aktualisiert dort nur StateVersion und
Engine-Poolquote, ohne Quelle oder Ziel neu auszuwählen. Native Nachweise mit anschließendem
`applyAction` liegen unter `tests/maintenance-window/bodyguard/`.

Bei einer Mehrzielreparatur ohne aktuelle Coverage-Route werden zusätzliche
Nicht-Breaker-Funktionen nicht als kostenloser Nutzen angenommen. Solche
Routen tragen beim bestehenden Development-Owner sichtbar
`assessment_unknown`; normale bereits Engine-quotierte Einkommensreparatur
behält ihren Economy-Owner. Eine allgemeine Optimierung gemischter Reparaturen
ist damit ausdrücklich nicht nachgewiesen.

### Kosten- und Pfadbewertung bezahlter Trashverhinderung

Der bestehende Run-Owner bewertet Schutz und den angebotenen Verzicht vor der
Invocation. Die Engine projiziert beide über dieselben nativen Choice-,
Zahlungs-, Wartungs- und Trashübergänge wie die Ausführung. Beim zweistufigen
Schutz werden die aktuell angebotenen Ziele einzeln betrachtet; Bank-Support
verwendet seine echten Aktionen und die gebundene Wiederaufnahme. Die Quote
enthält keine zukünftigen Action-IDs. Neue Informationen, weitere unaufgelöste
Reaktionen und erschöpfte Projektionsgrenzen bleiben ausdrücklich unbekannt.

Nach vollständiger Zahlung werden Rig, Kapazität, alle sichtbaren ICE und das
verbleibende Begegnungspaket frisch abgeleitet. Bereits verbrauchte gehostete,
Bad-Publicity- und temporäre Runmittel stehen im Folgepfad nicht nochmals zur
Verfügung. Ein nachweislich erreichbarer Runpfad hat Vorrang vor dem Erhalt
installierten Kartenwerts. Bei gleichem Pfadstatus vergleicht der Run-Owner
Kartenverlust, Quellenwartung und bezahlte Poolcredits. Der Current Step und
der Payloadresolver übertragen nur die bereits gebundene Quellen-/Zielwahl;
Bank-Fortsetzungen eröffnen keine erneute Auswahl.

Der native Leibwächter-/Narkose-/Maultier-Gegenfall verzichtet trotz reichlich
Geld auf Schutz, wenn sonst der einzige Sentry-Breaker überlastet würde, und
bricht danach die Runende-Subroutine bis zur Bewegung. Ein zweiter Breaker
macht Schutz sinnvoll. Weitere Fälle prüfen Pool-, gehostete und Bankzahlung,
Owner-/Options-/Versionsbindung, DTO, öffentlichen Angebotsausschluss,
Replay/StateHash und den knappen Vorrat nach Schutzkosten.

[Engine-Quote](../../../packages/engine/src/game/view/runner-trash-prevention-quote.ts)
· [Runbewertung](../../../packages/ai/src/runner/run-window/trash-prevention-assessment.ts)
· [Native Regressionen](../../../packages/ai/src/runner/run-window/trash-prevention.native.test.ts)

### Bewertung von Verzicht und Verhinderungsfolgen

Alle angebotenen Schadens- und Tagverhinderungen im eigenen Run gehören zum
bestehenden `runner.convert_run_window`, einschließlich normaler Quellen und
Verzicht. Die Engine liefert `runnerPreventionQuote` pro aktueller Option.
`game/view/runner-prevention-option-quote.ts` bezahlt die Quelle auf einem
isolierten Zustand durch dieselben Kostenowner wie die Ausführung. Danach
leitet er Rig, Handkapazität, Trace-Unterstützung und sichtbare ICE-Fakten neu
ab. Die bereits gebrochenen oder aufgelösten Subroutinen fehlen im aktuellen
Restencounter. Verdecktes ICE erhält weiterhin keine Identität oder Laufquote.

Die Quote bindet Choice, Option, Quelle, Modus, den vollständigen aktuellen
Quellenzustand vor Zahlung und StateVersion unter der
Annahme `current_board_sources_only`. Sie enthält das verbleibende Paket und
den geordneten Brutto-/Nettoziehbedarf samt bekannten Steuerquellen. Sie
führt weder zufällige Schadensabwürfe noch zukünftige Ziehidentitäten,
weitere Verhinderungsfenster oder neue Corp-Antworten aus. Unterbrochene
Quellenzahlungen bleiben ausdrücklich unvollständig. Die actor-private Quote
erscheint nicht im nummerierten Spielerangebot, gegnerischen View oder Event.

`prevention-choice-facts.ts` normalisiert alle angebotenen Alternativen samt
Pass. DTO und Owner verwenden denselben positiven Quote-Validator; fehlende,
veraltete oder widersprüchliche Bindungen scheitern sichtbar. Der fachliche
Vergleich in `prevention-choice-assessment.ts` priorisiert das Überleben des
aktuellen Pakets, den finanzierbaren bekannten Runpfad und die tatsächlichen
Tags nach bekannten Ziehsteuern. Danach konkurrieren verbleibende Handkarten
bis zur aktuellen Kapazität, Credits und verlorene Quellen. Ein Credit und
eine abgeschaltete/verlorene Quelle kosten in diesem begrenzten Vergleich
je eine halbe Handkarteneinheit. Unbekannte Pfade bleiben von belegter
Erreichbarkeit und belegter Blockade getrennt; dies zertifiziert keinen
vollständigen Run gegen unbekannte Antworten.

Der Owner bindet die gewählte Option vor der Ausführung. Der Payloadresolver
und `boundMaintenancePreventionOption` für den aktuellen Zugschritt übernehmen
nur diese Invocation; sie bewerten nicht erneut. Ein Draw endet an der
Beobachtungsgrenze. Die anschließend tatsächlich angebotenen Steuer- und
Ziehchoices bleiben normale Engine-Fortsetzungen.

Öffnet das tatsächlich gewählte Tag-Annehmen eines erfolgreichen Runs eine
Tag-Vermeidung, trägt deren ausgewählter Executor die nachgewiesene frühere
Toll-Bindung mit. Nur eine unmittelbar folgende, andere Toll-Choice
desselben Runs darf sie nach der genau gebundenen Engine-Auflösung
weiterverwenden. Eine fehlende oder fremde Ereigniskette bleibt ein Fehler.

`packages/ai/src/runner/run-window/prevention-outcomes.native.test.ts` belegt
Notfallwagen 676 bei einem und zwei Credits bis zum echten verbleibenden
Runende-Bruch, tödlichen Schaden trotz verlorenen Runs, eine normale
konkurrierende Quelle sowie Du warst nie hier 678 mit und ohne finanzierte
Ziehsteuer. Sichtbarkeit, unveränderter Ausgangszustand, fehlende/veraltete
Bindings, echte Plan-/Step-/Routenwahl und Replay/StateHash gehören dazu.
Die zweistufige Trashverhinderung verwendet den oben beschriebenen separaten
Kosten-/Pfadvergleich ihres Run-Owners.

### Bedingter aktueller Zweck eines Rezaufschlag-Runs

Die normale Runprojektion erhält den Engine-Aufschlagtyp und seinen festen
Parameter unverändert durch das DTO. Der Runowner unterscheidet einen
Aufschlag nach gedrucktem Preis, einen Aufschlag je anderem Fort mit gerezztem
ICE und einen [festen Creditaufschlag](../card-rules/run-rez-surcharges.md).
Nur ein gegenwärtig unrezztes ICE auf dem Zielpfad begründet dessen aktuellen
Zweck; die zweite Familie benötigt zusätzlich ein tatsächlich anderes Fort
mit gerezztem ICE, der feste Aufschlag einen positiven Betrag. Vollständig
gerezzte Zielpfade, ein fester Betrag null und fehlende benötigte andere
Quellenforts erhalten daraus keinen Nutzen. Der bestehende bedingte
Corp-Tax-Entwicklungswert darf als Zukunftspotential konkurrieren. Er ist weder
zugesicherte Corpzahlung noch Runnergeld oder garantierter Zugang; die üblichen
Run-, Hand-, Credit- und Kartenopportunitätsprüfungen bleiben bestehen.

## Zielgebundene Begegnungsstärke und geordnete Ziehsteuer

`conditionalIcebreakerStrength` ergänzt die sichtbare ICE-Runquote um
numerische Beiträge der aktuellen öffentlichen Rigquellen gegen genau dieses
bekannte ICE. Der Engine-Producer verwendet `icebreakerStrengthContributions`
wie die Ausführung. Quelle, Empfänger, Ziel, Annahme und StateVersion bleiben
gebunden. Verdecktes ICE erhält keine identifizierende Quote; deaktivierte
Quellen oder Empfänger begründen keinen Bonus.

Die sichtbare `conditionalEncounterStrength` trennt den aktuellen bedingten
Beitrag von der übrigen Stärke. `strengthAfterEncounter` entfernt ihn zusammen
mit ablaufenden Pumps und erhält unabhängige Host-, Counter-, Zug- und Runwerte.
Die gemeinsame Pfadanalyse setzt pro ICE den jeweils gequoteten Beitrag auf
die dauernde Basis. `runnerRigAfterEncounter` setzt den alten Beitrag auf null.
Die Corp-Schutzbewertung verwendet dieselben Fakten mit dem vollständigen
öffentlichen Rig, auch wenn nur ein Teil davon zum konkreten Bruch beiträgt.
Die bestehenden Run-Window- und Defense-Owner bleiben verantwortlich.

Bei hypothetischem Rigwechsel muss auch die native alternative Begegnungsquote
`runnerFutureEncounterAugmentation` an dasselbe Rig gebunden sein. Die
Engine-Projektion `projectVisibleConditionalStrengthForRig` übernimmt für
nachweislich abgegangene Quellen keinen Beitrag. Bei unveränderter, gleichmäßig
auf alle aktiven Brecher wirkender Quelle wird der im nativen Alternativangebot
belegte Betrag auf die neu gebundenen aktiven Empfänger übertragen; nicht aus
dem Counterstand der gewöhnlichen Begegnung abgeleitet. Unbelegte neue Quellen,
fehlende gleichartige Empfängerbelege oder veränderte gequotete Programmzielzahl
bleiben `unknown`. Die alternative Subroutine und ihre übrigen nativen Fakten
werden weder unterdrückt noch überschrieben. Die Bindungsprüfung bleibt streng.

`runnerDrawTaxQuote` beschreibt die gebundene aktuelle Geld-/Ziehaktion nach
ihren echten Kosten in deklarierter Effektreihenfolge. Der gemeinsame
Engine-Producer für Events und aktivierte Fähigkeiten verwendet die
Ausführungsowner für Zahlung und Creditgewinn, einschließlich bereits
abgefangener Gewinne. Ein Gewinn vor dem Draw kann die sichtbare direkte
Steuer finanzieren, ein Gewinn danach nicht. Die Annahme ist Zahlung mit den
jeweils verfügbaren Credits; zukünftige Corp-Rez- und Tagantworten sind nicht
enthalten. Offene Gewinnersatzfenster oder nicht unterstützte Folgen liefern
`complete: false` mit Ursache und ohne behauptete Ergebniszahlen.

Die Preise sichtbarer Ziehsteuerquellen stammen aus der öffentlichen
Engine-Ableitung `visibleRunnerDrawTaxSourceCosts`. Sie liest nur bekannte,
gerezzte installierte Korp-Rootkarten in der nativen Quellenreihenfolge und
verwendet deren CardSpec-Parameter. Der normale Archives-Inhalt ist keine
installierte Quelle; dafür gilt `archivesInstalledRoot`, auch in der
Präventionsprojektion und ihrem positiven DTO-Leser. Die Quellenidentitäten
kommen bereits aus der aktuellen Spielersicht beziehungsweise dem vollständig
projizierten Nachherbrett. Es ist kein zusätzliches historisches Payloadformat
und kein Zugriff auf den privaten Enginezustand erforderlich.

Finanzierungs-, Handentwicklungs- und Belohnungsowner verwenden
`runnerDrawTaxCreditsRequired` für die volle Zahlung. Prävention und
Tagfolgekosten verwenden `projectRunnerDrawTaxes` mit den nach Kosten noch
verfügbaren Credits. Eine nicht bezahlbare Quelle kostet einen Tag; ein Rest
unterhalb ihres Preises ist keine Teilzahlung. Freie Quellen bleiben frei.
Die Zahl sichtbarer Quellen ist weiterhin ein Zählfakt, kein Creditpreis.
Native Gegenfälle variieren den Preis bei gleicher Liquidität zwischen 0, 1
und 2 und verfolgen die gebundene Run-Window-Entscheidung bis zum Ergebnis.

Coverage und Survival konsumieren dieselbe Quote. Die liquide Veränderung
umfasst Ressourceneffekte und Steuer; selbstfinanzierte Draws werden dadurch
nicht vor ihrem Gewinn belastet. Unbekannte Folgen beweisen keinen sicheren
Vorbereitungskopf. Eine aktuelle Quote wird weder nach hypothetischer
Installation noch mit verändertem Projektionsguthaben wiederverwendet.
Aktions-, Quellen-, Kosten-, Versions- und Zielabweichungen scheitern sichtbar.
Es entstehen weder kartenspezifische Bewertung noch ein zusätzlicher Chooser.

Die nativen Regressionen unter
`tests/maintenance-window/dr-keens-diagnosis/path-quotes.native.test.ts` und
`packages/ai/src/runtime/maintenance-window-ordered-draw-tax.native.test.ts`
prüfen gemischte ICE-Pfade in beiden Richtungen, Parameter und Abschaltung,
Hostbeiträge, tatsächliche Run-Window-/Coverage-Köpfe, Gewinn vor/nach Draw,
mehrere Steuerquellen, abgefangenen Gewinn und aktivierte Aufrufer. Sie
verfolgen verschachtelte Drawchoices bis zur genau einmaligen Fortsetzung,
mit Replay, StateHash und Sichtbarkeitsgrenzen. Der Brechstangen-Gegenfall
wechselt nativ zwischen zwei echten ICE und weist die alte Zielaktion ohne
weitere Zahlung zurück.

### Vorbereitung bedingter Wartungs-Ziehbelohnungen

Bedingte Ziehbelohnungen nach normaler Wartung bleiben im funktionalen Profil
von allgemeinem `search_support` getrennt. Rollenwörter wie „ziehen“ ersetzen
keinen verfügbaren Auslöser. Der bestehende Development-Owner bewertet vor
der Installation eine aktuelle `runnerNormalMaintenancePreparationQuote` und
übernimmt ihren gebundenen Reparaturkopf anschließend als Development-Step.
Eine verbrauchte erste Wartung, fehlende oder nicht finanzierbare normale
Reparatur, fehlende Aktionen, leerer Stack, unfinanzierte sichtbare Ziehsteuer
oder fehlende Handkapazität begründen keinen Ziehaufbau.

Die Engine projiziert die tatsächliche Installation über den gemeinsamen
Action-Übergang. Auf deren Zustand erzeugt und bezahlt der normale Wartungsowner
die verfügbaren Reparaturen. Die dabei wirklich registrierten Belohnungen
liefern Quelle und Betrag; derselbe Ziehproduzent wie bei der Ausführung
ermittelt Bruttozahl, Pflichtdisposition, Handzuwachs und sichtbare Steuern.
Reparaturpreis und verbleibende normale Credits sind getrennt, damit
gebundene Wartungsmittel nicht zu frei verfügbaren Mitteln werden. Die
Quote bindet aktuelle Action, Version, Ziel und bekannte Belohnungsquelle.
Unterbrochene Installation bleibt ausdrücklich unbekannt.

Die Zählgrenze ist eine freiwillige Belohnung nach normaler Reparatur unter
der ausdrücklichen Annahme, andere freiwillige Belohnungen abzulehnen. Sie
verspricht weder eine kumulative Mehrkopienlinie noch künftige Karten oder
Action-IDs. Ein bestehender redundanter Aufbau wird dadurch nicht automatisch
aufgewertet. Nach der realen Reparatur bewertet der bestehende Choice-Owner
jede tatsächlich angebotene Belohnung erneut. Aktuell ausführbare unabhängige
Kartenfunktionen behalten ihre eigenen Bewertungen.

Die aktive Karte Wieder am Netz bietet nach der ersten normalen
Wartung einen optionalen Run. `normal-maintenance-preparation.native.test.ts`
prüft, dass ihre Installation auch bei vorhandenen Ziehersetzungen keine
Ziehbelohnung verspricht. Die anschließende native Entscheidung führt zum
Run oder zum Verzicht. `normal-maintenance-draw.native.test.ts` prüft die
Zielbindung der Verschleißentscheidung von Fremdwartung. Die generische
Vorbereitung von Ziehbelohnungen ist von diesen Karten getrennt.

## Programm-Schutz und Eigen-Schaden als Finanzierung

`runner.convert_run_window` bewertet eine reine noch offene
`trash_installed_program_unless_runner_pays`-Folge über die aktuelle
`runnerProgramPreservationQuote`. Die Engine führt den angebotenen Kopf und
jede zulässige gegnerische Programmwahl auf isolierten Zuständen aus. Jede
Folge enthält das neu abgeleitete gesamte Brett einschließlich Rig, Kapazität,
relativen ICE und Zugriffspreisen. `runAfter` erhält zusätzlich die tatsächliche
Movement-Phase und Position nach dem abgeschlossenen Quell-ICE-Pass, den
Zeitpunkt `run.jack_out_window` und die verbleibenden Run-Guthaben. Der Run-Owner verwendet diese
nativen Fortsetzungsfakten ohne die veralteten Continue-Angebote des
Ausgangszustands. Der bestehende Remote-Payoff-Dienst berücksichtigt dadurch
auch die noch mögliche Rez-Gelegenheit für Access-Effekte bekannter Root-Karten
und bewertet nur den verbleibenden Pfad; bereits bezahlte Subroutinen und verbrauchte Run-Guthaben
werden nicht erneut angesetzt. Öffnet die Passage des gerade abgearbeiteten
ICE einen verpflichtenden Fort-Pass-Preis für den Weiterlauf, quotiert die Engine
auch dessen tatsächliche Zahlung. Nach gegnerischem Programmtrash führt sie
den real angebotenen kostenlosen Pass mit leerem Restpacket auf dem isolierten
Zustand aus. Neue Antwort- oder Privatgrenzen, ausstehende Post-Pass-Trash-Wahlen
und fehlende bezahlbare Passangebote bleiben unvollständig; zukünftige
Action-IDs werden nicht veröffentlicht. Eine Zahlung, die einen anders erreichbar bleibenden bekannten Zielerfolg verliert,
ist unzulässig; bleibt derselbe Erfolg erhalten, darf der Programmschutz
Vorrang vor einem verlustreichen Verzicht erhalten. Die normale vollständige
Begegnungskostenbewertung und die gebundene Runreserve bleiben maßgeblich;
ein fester Schutzbonus oder eine Gewichtung nach bloßer Programmzahl entfällt.

Geordneter Eigen-Schaden vor unbedingtem Einkommen erhält eine aktuelle
`runnerSelfDamageEconomyQuote` aus derselben kanonischen On-play-Fähigkeit
und denselben Engine-Übergängen wie die Ausführung. Sie enthält alle
unterstützten eigenen Präventionsfolgen mit tatsächlichem Preis, Creditgewinn,
Handrest, Schaden, Flatline und neuem Brett. Der bereits als Quellkosten
verbrauchte Handkopf gehört nicht zu den möglichen Schadensabwürfen. Die
Engine zertifiziert jeden Ressourcenbefund gegen sämtliche möglichen
Abwürfe; keine konkrete Überlebendenidentität wird angenommen. Verschiedene
Ressourcenbretter, weitere Reaktionen, verdeckte Ziehfolgen und ausgeschöpfte
Projektionsgrenzen liefern ausdrücklich `complete: false` ohne Ergebniszahlen.

Der bestehende Funding-Owner prüft diese Varianten einzeln mit derselben
vollständigen Elternpfad-Zulassung. Gewöhnliche ausreichende Finanzierung
bleibt vorrangig. Unter vollständig nachgewiesenen Schadensrouten bevorzugt
er weniger tatsächlichen Schaden, weniger Klicks und weniger Antwortschritte;
verbleibende Liquidität und Hand unterscheiden danach gleichwertige Routen.
Der ausgewählte aktuelle Quellenkopf behält die konkrete Ergebnisvariante im
`RunnerFundingRouteAssessment`. `runner.economy` materialisiert genau deren
Kosten und Handdelta. Die gemeinsame Zugrestsuche übernimmt den bereits
materialisierten Kandidaten der Ownerroute einschließlich ihrer Bindungen;
ein erneuter Lookup im allgemeinen Rohangebot würde diese Fakten verlieren.
Fehlt eine erforderliche Ergebnisbindung, scheitert der Pfad strukturiert.
Der Zugplan projiziert nur bis zur Beobachtungsgrenze;
nach zufälligem Schaden behauptet er weder benannte Handkarten noch deren
zukünftige Aktionen. Ein aktueller Schadenspräfix darf nur an erster Stelle
der Ressourcenroute stehen. Spätere Einnahmen zahlen keine früheren Kosten.

Eine unterfinanzierte bekannte Agenda darf eine prospektive Fundingprüfung
beginnen, wenn der übrige Pfad bereits genau bekannt ist. Diese Zulassung
behauptet keinen jetzt ausführbaren Zugriff. Der Fundingdienst muss die
vollständige Route einschließlich Run-Klick, Handpuffer und Zusatzpreis
nachweisen und den nachfinanzierten Pfad erneut gegen die gewöhnliche aktuelle
Known-Agenda-Zertifizierung prüfen, bevor Remote-Parent und Finanzierungskopf
materialisierbar sind. Unbekannte ICE und unvollständige Einkommen bleiben
gesperrt.

Öffnet der wirklich gespielte Finanzierungskopf eine Präventionschoice,
behält sie denselben Remote-Root und Economy-Executor. Quelle und Definition
stammen aus dem tatsächlichen bevorstehenden Schadensereignis. Die
Fortsetzung bindet die aktuelle Action, Choice, StateVersion und genau die
vorher bewertete Quellen-/Mengenfolge; der Payloadresolver trifft keine neue
Ressourcenentscheidung. Diese Fortsetzung gilt wie ihre Quellenquote nur vor
einem Run; ein gespeicherter Finanzierungsnachweis beansprucht keine spätere
Run-Prävention. Dort bleibt der bestehende Run-Owner zuständig. Fehlende oder widersprüchliche Bindungen scheitern
mit `window_origin_missing`. Beide neuen Quoteformen verwenden im DTO und
Fachleser denselben positiven Validator mit vollständiger Feldliste und
verlassen weder die berechtigte KI-Sicht noch den privaten Quotevertrag.

Reguläre Regressionen führen
`packages/ai/src/runtime/maintenance-window-final-two.native.test.ts`,
`packages/ai/src/actions/runner-native-outcome-quotes.test.ts` sowie die
Engine-Tests `game/view/program-preservation.native.test.ts` und
`game/view/self-damage-economy.native.test.ts`. Die Mungo-Gegenfälle beginnen
kontrolliert im echten Encounter und beweisen keine freie Runstartwahl.
Die Stresstest-Gegenfälle behalten alle legalen Konkurrenzaktionen und wählen
den Finanzierungskopf frei: ohne Schutz, mit freiem Schutz und mit vorher
bezahlbarer Prävention bis zum echten Agendasieg und identischem Replayhash.
Ein tödlicher Gegenfall, verbrauchter Schutz, unabhängige Schadens-/Gewinnwerte,
alle gegnerischen Programmziele und veränderte Bindungen sichern die Grenzen.

### Exakter Stärkevergleich und signierte Anpassungen

Der Run-Window-Owner erhält sämtliche Pump-Optionen und den Vergleich jeder
Brechfähigkeit aus der Engine. Bei exakter Gleichheit kann eine Senkung nötig
sein; höhere Stärke ist kein Ersatz. Er bewertet nur Anpassungen in Richtung
des Zielwerts und den vollständig finanzierten anschließenden Bruch. Signierte
Runbeiträge bleiben im Restpfad erhalten. Ein eigener Stealth-Vorrat ist
exemplargebunden; normale Poolcredits füllen seine Lücke nicht. Der generische
[Stärke-/Zahlungsvertrag](../card-rules/icebreaker-strength-payment.md)
führt Owner und Nachweise. Native Senkung, Erhöhung mit gemischter Zahlung
sowie ein trotz ausreichender Poolcredits unfundierter Gegenfall liegen in
`runtime/looking-glass.native.test.ts`. Ein künftiger Ersatzbeleg wird nur im
ausdrücklich nächsten Runnerzug verrechnet und übersteht die positive DTO-Projektion.

### Feste Begegnungszahlungen und Quellenverbrauch

Die Projektion einer bereits angebotenen Break-Aktion erhält die Folgen ihrer
exakt gebundenen kanonischen Fähigkeit. Entfernte Subroutinen aus der restlichen
Begegnungsquote entfernen keinen bereits ausgelösten Quellenverbrauch. Der
vollständige Zahlungs- und Restpfad vereinigt diese Quellen; bereits für das
Run-Ende gebundene Quellen zählen bei der marginalen Bewertung genau einmal.
Eine Pump-Aktion löst den ausschließlich an Brechen gebundenen Verbrauch nicht
aus. Fehlende aktuelle Fähigkeitsbindungen scheitern sichtbar. Die Regression
`meta-509-run-end-consumption.test.ts` vergleicht native gleich teure Zahlwege,
neue und bereits gebundene Quellen sowie den bekannten Restpfad.

Eine nativ gebundene stärkeabhängige Tarnkartenopferung bleibt beim eigenen
Run-Window-Assessment. Ihr Vorbereitungspump ist kein gewöhnlicher Bruch und
wird deshalb nicht über den normalen Pump-Horizont für feste ETR-Zahlungen
projiziert. Im gemeinsamen Entscheidungsfenster bleiben sowohl die reguläre
bezahlbare ETR-Auflösung als auch die separat bewertete Opferungsroute
gebunden. `stealth-trash-pay-or-end-run.native.test.ts` prüft die tatsächliche
Zahlalternative, den Erhalt der Ausrüstung und den Replay-Hash.

Kehrt ein Breaker nach dem Bruch auf die Hand zurück, prüft die Engine
markerabhängige Runende-Bedingungen am tatsächlichen Folgezustand erneut.
Die private `runnerRunActionQuote` bindet Zahlung, verbleibende Subroutinen
und die sichtbare Ausrüstung an das aktuelle Angebot. Für temporäres ICE
enthält `encounterAfter.temporaryIceRunQuote` die sichtbare Begegnung.
Das ICE bleibt ungerezzt und außerhalb des Forts. Bei temporärem ICE belegt
diese Projektion die Passage nur bei leerem oder nachweislich wirkungslosem
Rest. Offene Reaktionen und private Zonenänderungen außer der bekannten
Rückgabe lassen die Projektion unvollständig. Der Runplan behält den Breaker,
wenn bereits alle übrigen Markerbedingungen unwirksam sind und kein
Gesamtbruch nötig ist. `rip-labyrinth-icepick.native.test.ts` prüft beide
Begegnungsarten mit und ohne weiteren markierten Breaker bis zur Wertung
oder zum Runende.

### Genaue Bindung bei Reihenfolge- und Zahlungsfenstern

Gleichartige öffentliche Run-Start-Guthabenablagen sind nur bei vollständig
gebundenem kanonischem Effekt und gleicher Definition reihenfolgenequivalent.
Das gilt für einen einzelnen festen öffentlichen Effekt auf die eigene Quelle
ohne Bedingung ebenso wie für die vorhandene Leer-Guthaben-Bedingung.
Die aktuelle Engine-Choice bindet jede physische Instanz einzeln.
Beim wechselseitigen Zugbeginn-Guthaben wird ein aktueller Guthabenabfluss
als Einnahme, eine Ablage nicht als frei verfügbares Geld bewertet. Die
Engine führt die angeforderten Optionen einzeln aus.

Gibt die Engine in einem offenen Zahlungsfenster der zuvor ausgewählten
Wirtschaftsaktion wieder exakt dieselbe bezahlbare Action frei, darf die
Handentwicklung sie nicht als neue, ungebundene Aktion beanspruchen. Der
aktuelle Fensterbeleg und die ursprüngliche Root-/Executor-Bindung bleiben
Pflicht. Eigenständige Zahlungsunterstützung bleibt als Alternative erhalten.
