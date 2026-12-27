# First Blood · FB-01 – Ziele und Referenzfälle

**Abgeschlossen am 26.12.2026 · Fassung FB-01/1 · Basis `5dad92e4a9`.**
[Projektplan](projekt-first-blood.md) · [Offene Listen und Varianten](first-blood-referenzlisten.json)

Die 24 Einträge des [Zielkatalogs](../../../data/ai/strategy-goals-v1.json)
erhalten jeweils eine Hauptfunktion. **14 beschreiben eine Spielweise,
neun eine Unterstützung und einer einen Siegweg.** Einschränkungen
entstehen aus den Bedingungen einer Wirkung oder aus Lücken der Liste.
Kein bestehendes Ziel beschreibt ausschließlich eine Einschränkung.
Die Zuordnung dient FB-02 und FB-03. Sie ändert keine produktive Kennung,
Gewichtung, Rangfolge oder KI-Freigabe.

## Einordnung der 24 Ziele

„H/N“ zählt aktive Standardlisten mit diesem Haupt- bzw. Nebeneintrag
in den [gespeicherten Profilen](../../../data/decks/standard-deck-guides-2.0.0.json).
Bezugsgröße sind 65 Runner- und 74 Korp-Listen. Mehrfachnennungen sind
möglich. Die Zahlen dokumentieren den Ausgangsstand. Für die fachliche
Einordnung sind die Wirkung und ihr Beitrag zum Abschluss maßgeblich.

### Runner

| Bestehende ID | H/N | Hauptfunktion | Bezug zum Ziel und unterscheidende Grenze |
| --- | ---: | --- | --- |
| `runner.rig_first` | 20/33 | Spielweise | Zuerst ein tragfähiges Rig aufbauen, danach über Runs Druck ausüben. Erst der anschließende Zugriff oder eine andere Wirkung benennt den Siegweg. Ein einzelner Brecher belegt diese Reihenfolge nicht. |
| `runner.economy_first` | 0/0 | Unterstützung | Vorfinanzierung für Rig, Runs oder eine Folge ohne Runs. Laufende und gebundene Mittel vom frei verfügbaren Startkapital trennen. Null Ränge schließen Bedarf nicht aus. |
| `runner.search.breaker` | 20/12 | Unterstützung | Fehlende Abdeckung durch Suche oder Rückholung herstellen. Das Ziel muss im erreichbaren Bereich liegen. Dieselbe Suche kann in einem Deck ohne Brecher dem Abschluss dienen. |
| `runner.rnd_pressure` | 23/6 | Spielweise | F&E für Agenden oder als Auslöser von Viren angreifen. Ansehen, Zugriff, Entfernen und Ziehen haben unterschiedliche Folgen. |
| `runner.hq_pressure` | 25/7 | Spielweise | HQ-Zugriffe für Agenden oder bedingte Effekte nutzen. Information trägt zur Vorbereitung bei. Ein erfolgreicher HQ-Run kann auch Publicity vorbereiten. |
| `runner.remote_contest` | 1/5 | Spielweise | Wertungsfenster der Korp angreifen, Agenden stehlen oder Wertung verhindern. Ein leeres oder rein wirtschaftliches Außenfort belegt keine Agenda. |
| `runner.remote_trash` | 0/2 | Spielweise | Wirtschaft oder Schutz durch Zerstörung schwächen. Zweckgebundene Trash-Credits sind Unterstützung. Sie finanzieren keinen beliebigen Run und erbringen keine Punkte. |
| `runner.interface_closeout` | 20/11 | Spielweise | Wiederholte Zentralzugriffe durch weitere Zugriffe in Agendachancen umsetzen. Mit HQ- oder F&E-Druck gemeinsam beschreiben, denselben Zugriff nur einmal anrechnen. |
| `runner.survival_defense` | 14/6 | Unterstützung | Schutz vor Schaden, Tags oder Verfolgung erhält die Handlungsfähigkeit. Schutzart, Zeitpunkt und nicht verhinderbaren Schaden prüfen. |
| `runner.run_event_tempo` | 27/6 | Spielweise | Ein kurzes Run-Fenster für Zugriffe oder erfolgreiche Runs nutzen. Zusatzaktionen sind Mittel. Getrennte Run-Starter lassen sich nicht beliebig auf denselben Run anwenden. |

### Korp

| Bestehende ID | H/N | Hauptfunktion | Bezug zum Ziel und unterscheidende Grenze |
| --- | ---: | --- | --- |
| `corp.remote_scoring` | 58/9 | Spielweise | Agenden im geschützten Außenfort werten. Schutz, Ausbau und Wertungsfenster zusammen prüfen. Eine Pflichtagenda allein genügt nicht. |
| `corp.fast_advance` | 29/10 | Spielweise | Aktionen und Marker für eine beschleunigte Wertung bündeln. Kosten, Zielbindung und Reihenfolge begrenzen das erreichbare Fenster. |
| `corp.ice_tax_glacier` | 25/2 | Spielweise | Wiederholte Runs verteuern und Zeit für Wertungen gewinnen. Teures ICE braucht Finanzierung. Run-Ende, laufende Kosten und bloße ICE-Zahl unterscheiden. |
| `corp.central_stabilize` | 4/1 | Unterstützung | HQ und F&E gegen Zugriff sichern. Daraus folgt weder eine bestimmte Wertungsart noch ein Außenfort. |
| `corp.asset_economy` | 6/11 | Unterstützung | Installierte Einnahmequellen finanzieren Schutz oder Wertung. Können sie den Runner zum Angriff bewegen, zusätzlich die mögliche Köderrolle belegen. |
| `corp.tag_trace_punish` | 20/2 | Spielweise | Tag beschaffen oder einen bestehenden Tag verwerten. Ein Trace kann scheitern. Geldverlust und tödlicher Schaden führen zu unterschiedlichen Zielen. |
| `corp.damage_kill` | 23/15 | Siegweg | Ziel ist Flatline. Tag-Schaden, Zugriffsschaden und Handlimit sind verschiedene Wege dorthin. Nicht jeder Schaden ist tödlich. |
| `corp.ambush_bluff` | 17/16 | Spielweise | Zugriff bestrafen oder eine echte Wertung abschirmen. Für Flatline sind Zugriffsort, Zahlung, Schadenshöhe und Schutz entscheidend. |
| `corp.economy_rez_reserve` | 1/1 | Unterstützung | Reserven für ICE, Verfolgung oder Wertung vorhalten. Dieselben Credits stehen nicht gleichzeitig für alle Zwecke bereit. |
| `corp.rush_score` | 19/42 | Spielweise | Früh hinter günstigem Schutz werten. Ein frühes Fenster kann ohne Beschleunigung entstehen. Beide Spielweisen können zusammenwirken. |
| `corp.action_tempo` | 1/6 | Unterstützung | Mehr Aktionen für Aufbau, Wertung oder Schadensfolge bereitstellen. Installationsaktionen und erst nach Wertung verfügbare Aktionen gesondert zählen. |
| `corp.overadvance_value` | 6/1 | Spielweise | Über die Mindestanforderung hinaus ausbauen. Zusätzliche Punkte direkt anrechnen, sonstige Boni als Unterstützung ausweisen. |
| `corp.draw_engine` | 2/5 | Unterstützung | Nachschub für Folgezüge. Ziehkosten, Aktivierung und verbleibendes F&E berücksichtigen. Eigener Kartenfluss ist kein Sieg durch Erschöpfung. |
| `corp.deck_recycle_engine` | 3/2 | Unterstützung | Erlaubte Karten aus HQ oder Archiv wieder verfügbar machen. Rückmischen garantiert weder den nächsten Zug noch eine bezahlte Wiederholung. |

### Fehlende Siegwege und Wirkungen

Die [Spielendgründe](../../../packages/shared/src/game-types.ts#L85) und
die [Siegprüfung](../../../packages/engine/src/game/win-conditions.ts) begrenzen
die Aussagen. Ein Eintrag im alten Katalog ist keine Voraussetzung für die
Erkennung. Insbesondere fehlt dort `runner.bad_publicity_pressure`.

| Spielendgrund | Ansatz für First Blood | Grenze |
| --- | --- | --- |
| `agenda_points` | Beide Seiten brauchen ein eigenes Punkteziel. Beim Runner zählen auch Punkte ohne Diebstahl, bei der Korp auch Zusatzpunkte. | Tatsächliche Punkteschwelle, Sperren und alternative Punkterträge berücksichtigen. Die Korp-Pflichtmenge im Deck ist keine Wertung. |
| `bad_publicity_7` | Direkte, bedingte und wiederholbare Beiträge des Runners trennen. | Sieben gutgeschriebene Punkte, unabhängig vom Agendaziel. Die [offene Regelfrage](projekt-first-blood.md#beispiel-runner--trq-14--fixer) bleibt außerhalb der Sollfälle. |
| `corp_deck_empty` | Der Runner kann F&E verkleinern und Ziehversuche erzwingen. | Erst der [fehlgeschlagene Ziehversuch](../../../packages/engine/src/game/state/draw-random.ts#L31) entscheidet. |
| `flatline` | Korp-Sieg über Schaden oder negatives Handlimit. Eigenschaden des Runners kann ebenfalls dazu führen. | Schaden gleich Handbestand leert die Hand. [Negatives Limit bei der Abwurfprüfung](../../../packages/engine/src/game/engine-runtime-internal/turn-end-runtime-resolvers.ts) in `startDiscardPhase` ist ein eigener Fall. |
| `obligation_debt_unpaid` | Risiko einer aktiven Korp-Verpflichtung aus ACME Savings and Loan. | Der Runner gewinnt bei [Zahlungsausfall am Zugende](../../../packages/engine/src/game/engine-runtime-internal/turn-end-runtime-resolvers.ts) in `resolveCorpObligationEndOfTurn`. Die gegnerische Verpflichtung darf er nicht voraussetzen. |
| `nevinyrral_left_play` | Risiko der Korp und bedingte Gelegenheit für den Runner. | [Gerezztes Nevinyrral verlässt das Spiel](../../../packages/engine/src/game/state/zone-mutation.ts#L365). Ein Eintrag im Deck genügt nicht. |
| `unknown` | Ungeklärtes Spielende. | Keine strategische Zuordnung daraus ableiten. |

Für FB-03 fehlen somit vor allem die Trennung von Zugang, Auslöser und
Ertrag, die zeitliche Reihenfolge von Aktivierung und Verbrauch, erlaubte
Ersatzmittel, konkurrierende Zahlungen, Wiederverwendung und gegnerische
Bedingungen. Fehlende Brecher, fehlende Tag-Quellen oder ein negatives
Handlimit sind Einschränkungen. Einen Plan ohne Runs nur aus positiven
Belegen ableiten.

## Wer die bisherigen Berechnungen verwendet

Die [Bestandsaufnahme](projekt-first-blood.md#was-heute-verwendet-wird-und-was-first-blood-übernehmen-kann)
führt die Quellen. Folgende Zuordnung ergänzt sie für die spätere Ablösung.
Jede Zeile nennt auch die Gegenprobe für den Teil, der beim bisherigen
Verfahren verbleibt. Phase 1 liest vorhandene Fakten und ändert keinen
dieser Pfade.

| Berechnung und heutige Leser | Gemeinsam nutzbarer Anteil | Grenze und Gegenprobe |
| --- | --- | --- |
| CardSpecs und Hints → Profilbildung, Planung und Deckbau | Wirkungen, Kosten, Rollenangebote, Risiken | Dieselbe Suche im Brecherdeck und im Fixer. Auslöser und Zweck wechseln, die Regel bleibt bei der Engine. |
| AI006-Bewertung → strategische Absicht und Profilanzeige | Belege und fehlende Voraussetzungen je Ziel | [Freigabe und Rangbildung](../../../packages/ai/src/deck-doctrine-strategy.ts#L462) bleiben produktiv. Ein gesperrtes Ziel kann fachlich erkennbar sein. |
| Haupt- und Nebenrang → Starthand, Abwurf, Laufzeitstrategie, Editor und Guide-Prüfung | Begründete Spielweisen | Bei mehreren Rängen Unterstützung und Siegweg getrennt anzeigen. Die bisherige Reihenfolge und die Entscheidungen müssen in Phase 1 gleich bleiben. |
| Funktionssignale → Runner-Ausrichtung und Anzeige | Quellen und Häufigkeiten | Sechs Treffer bleiben sechs Quellen, auch wenn die Wertung des Ziels fehlt. Alte Signalgruppen dienen der Diagnose. |
| Zusammengefasste Runner-Profile und Korp-Profile für ICE, Wertung und Außenforte → Profildiagnose | Abdeckung, Kosten, Aufbau und Schutz | [Diagnose und produktive Leser](../../../packages/ai/src/deck-doctrine-strategy.ts#L160) unterscheiden. Gleicher Profilwert bei veränderter Zahlungsfähigkeit genügt nicht. |
| Runner-Aufbau und Deckfähigkeiten → Rig-Planung, Suche, Finanzierung | Anbieter, Ersatz und knappe Exemplare | Einziger Brecher auf der Hand, installiert oder verbraucht. Nur der statische Bestand bleibt gleich. |
| Korp-Wirtschaft und Bestrafung → Korp-Ausrichtung und Laufzeitstrategie | Einkommensart, Quelle, Verwertung | Vorhandener Tag gegenüber bloß möglichem Tag. Die konkrete Gelegenheit bleibt situativ. |
| Außenfortprofil und Playbook → Schutz- und Wertungsplanung | Zweck, Finanzierungsart und Transfer | Mietkauf entfernen, Transfer erhalten. Aktuelle Reserve und Zahlungstermine weiterhin prüfen. |
| V2-Diagnose → Anzeige und Korp-Vorbereitung | Rollen und Lücken je Karte | Abdeckungsstatus liefert keine Zusage zur Beherrschung einer Kombination. |
| Korp-Kombinationen und Vorbereitung → Simulation und Maestro-Vorschau | Partner, Alternativen und konkurrierender Verbrauch | Paar vorhanden, aber ein Credit fehlt. Nur die aktuelle Vorschau kann die Folge in der Stellung prüfen. |
| [Taktiken](../../../packages/ai/src/deck-tactics.ts) und [Präferenzen](../../../packages/ai/src/corp-deck-playbook.ts) → gebundene Planwahl | Gemeinsame Kartenwirkung | Identische Kopie ohne Bindung. Unterstützung aus einer Präferenz nicht übertragen. |
| Deckbau, Editor, Anleitung und Formatreport → Bericht, Anzeige und Startprüfung | Ziehchancen, feste Kosten, inhaltlicher Befund | Aus einer gültigen Liste eine Karte entfernen. Teilbefund, Guide-Bindung und technische Spielbarkeit getrennt behandeln. |
| [Worker](../../../apps/server/src/ai-decision-worker.ts#L170) → fortgesetzte Entscheidung und Wiederaufnahme | Keine Ablösung des Planspeichers vorgesehen | Gleiche Liste mit unterschiedlicher bereits gebundener Reserve. Aktuelle Entscheidung und Erinnerung bleiben bei der KI. |

## Offene Referenzfälle

Die [Referenzlisten](first-blood-referenzlisten.json) fixieren **23 Runner-
und 16 Korp-Fassungen**. Die beiden freien Entwürfe R1 und K1 dienen der
Prüfung der Übertragbarkeit. Sie haben keinen hinterlegten Leitfaden.
Die Erwartungen stammen aus [Kartenwirkungen](../../../packages/cards/src/specs),
Listenmengen und Regelbedingungen. Die alten Ränge, Decknamen, Texte und
KI-Entscheidungen sind keine Eingaben für die Erkennung.

### Eingaben und Auswertung

1. Vom Stand `basis` aus die Vorgaben unter `defaults` nehmen. Bei
   `standardDeckId` die exakte aktive Version aus dem [Katalog](../../../data/decks/standard-deck-catalog-1.0.0.json)
   verwenden. Bei `own` stehen die Mengen je Karten-ID direkt in der
   Datei. Seite, Identität, Pool, Format, Revision und Punkteziel binden.
   Die alten Poolbezeichnungen der Standardlisten werden in der Datei
   durch die konkreten Spielpools ausgedrückt. R7 und K5 benötigen auch
   Classic. Zu Beginn gelten null Punkte, keine Tags und keine installierten
   Karten, sofern keine gesonderte Stellung genannt ist.
2. `base` bezeichnet eine unabhängige Kopie der Ausgangsliste. Für jede
   Zeile unter `swap` nacheinander die angegebene Menge von der ersten
   ID zur zweiten verschieben, Nullbestände entfernen und gleiche IDs
   zusammenführen. Abweichende Einstellungen des Falls übernehmen. Neue ID
   und neuer Name, Kartenreihenfolge umkehren. Die reine Kopierprobe und
   die absichtlich veränderte Fassung jeweils gegen das Original prüfen.
3. `listSHA256` bindet die nach numerischer Karten-ID aufsteigend sortierten
   Paare `[[cardId,quantity],…]` als kompaktes JSON in UTF-8 ohne
   Zeilenumbruch. Den Regelkontext zusätzlich vergleichen. Bei Abweichungen
   bleibt die alte Referenz an ihre Fassung gebunden. Ein neuer Stand
   erfordert eine fachliche Neubewertung.
4. Jede Zeile gilt einzeln für alle genannten IDs. Die Pflichtspalte nennt
   Ziel, Mittel und Engpass. Für Änderungen gelten die unberührten Aussagen
   der Basis weiter. Die verbotenen Schlüsse und die ausdrücklich zulässige
   Unsicherheit sind getrennt zu prüfen. Für **jede** Zeile gilt zusätzlich
   die KI-Prüfung unten. Der Analyse nur die Liste und ihren Regelkontext
   übergeben, keine Fallnummer oder erwartete Antwort.

### Runner · Erwartungen

| Fall | Pflichtaussage | Unzulässiger Schluss | Darf offenbleiben |
| --- | --- | --- | --- |
| R1 | F&E-Erschöpfung als eigener Weg. Sechs Cascade entfernen über Marker Karten, sechs Skivviss erzwingen zusätzliche Ziehversuche. Erfolgreiche F&E-Runs nötig. Acht Inside Job umgehen jeweils das erste angetroffene ICE. | Ohne Brecher gibt es keine Runs. Eine leere F&E allein gewinnt. | Schutz weiterer ICE, Entfernen der Viren durch die Korp und Zeitpunkt des letzten Ziehens. |
| R1a | Alle zwölf Virusprogramme weichen R&D Interface. F&E-Druck und Agendazugriff bleiben, die beiden Erschöpfungseffekte entfallen. | Mehrfachzugriff ersetzt einen erzwungenen Ziehversuch. | Anzahl tatsächlich zugänglicher Agenden. |
| R1b | Der Plan bleibt. Sieben Livewire’s Contacts werden durch Score! ersetzt. Für den Ertrag von neun sind vorab fünf Credits nötig. | Beide Finanzierungen sind schon bei null Credits gleich verfügbar. | Zeitpunkt der Finanzierung. |
| R1c | Die Erschöpfung bleibt. Eine aktive WNS License gibt bei Agendadiebstahl Publicity und sperrt den Agendasieg, solange sie im Spiel ist. | Die im Deck enthaltene Lizenz sperrt den Sieg bereits ab Start oder garantiert sieben Publicity. | Ob sie installiert wird und im Spiel bleibt. |
| R2, R2k | Fixer mit zwölf Faked Hit. Publicity ist der Hauptweg ohne erforderliche Runs. Sieben Einsätze kosten 35 Credits. Chip, Suche, N.E.T.O., Mantis und Kredite mit den [Grenzen des Plans](projekt-first-blood.md#beispiel-runner--trq-14--fixer) benennen. Inhaltlicher Befund der Kopie identisch. | Chip verhindert Hirnschaden, Nachziehen repariert das Handlimit oder die Kopie erbt den Guide. | Sichere Reihenfolge und tatsächliche Ziehfolge. |
| R2-7, R2-6 | Bei sieben reicht der Vorrat rechnerisch genau, bei sechs fehlt von null ein Punkt. Die Absicht bleibt in beiden Fällen erkennbar. | Sieben Exemplare sichern den Sieg oder sechs schließen die Absicht aus. | Verfügbarkeit, Überleben und fremde Beiträge. |
| R2-1, R2-0 | Ein direkter Einzelbeitrag bzw. keiner. Das verbliebene Geld- und Aktionspaket begründet allein keinen vollständigen Publicity-Plan. | Die Herkunft aus dem Fixer genügt für den alten Hauptweg. | Ob ein tragfähiger anderer Weg besteht. |
| R2r | Sechs direkte Einsätze. Junkyard BBS kann für eine Aktion und einen Credit den obersten Eintrag des Heaps zurückholen. Ein weiterer Treffer braucht dort das passende Ziel und erneut fünf Credits. | Beliebige Karte aus dem Heap wählen oder sieben sichere Punkte behaupten. | Ob ein Treffer rechtzeitig oben liegt und erneut bezahlt werden kann. |
| R3, R3a | TRQ 17 misc.for-sale. Sechs Poisoned Water Supply brauchen zwölf installierte Connections insgesamt. Mit dem einzelnen Faked Hit sind sieben Versuche für 29 Credits möglich, ohne ihn im ersten Durchlauf höchstens sechs. Mantis kann vor dem Verbrauch handeln, ihr Schaden bleibt fällig. | Dieselbe Installation zweimal opfern oder zufälliges Rückmischen durch MIT West Tier als sicheren siebten Punkt zählen. | Ob Rückmischen und Nachziehen rechtzeitig gelingen. |
| R3b | Sechs Mantis und vier Crash Everett liefern ohne Wiederverwendung höchstens fünf Paare, zuzüglich eines direkten Treffers. Einzigartigkeit und Reihenfolge können weiter begrenzen. | Sechs Ereignisse garantieren sechs verfügbare Paare. | Zahl der rechtzeitig installierbaren Paare. |
| R4 | Hidden Backdoor Sabotage. Zwei Faked Hit, Frame-Up nach erfolgreichen Runs auf beiden Zentralen im selben Zug und Scaldan über HQ getrennt einordnen. | Reiner Fixer-Plan oder kein bedingter Publicity-Weg. | Zufallsertrag und Gewicht gegenüber Zugriffen. |
| R5 | Virtually Breakerless. Inside Job, ICE-Abbau nach HQ-Erfolg und ein Bartmoss Memorial Icebreaker erlauben Run-Pläne. | Der Titel belegt null Brecher oder Verzicht auf Runs. | Ob der einzelne Brecher länger verfügbar ist. |
| R6 | TRQ 17 Chiba. Sieben Poisoned Water Supply treffen auf 15 Mantis. Für sieben Einsätze braucht es 14 verbrauchte Installationen und 28 Credits für die Ereignisse. | Das ist ein Faked-Hit-Deck oder sieben gleichzeitig vorhandene Paare sind nötig. | Tempo und tatsächliche Finanzierung. |
| R7 | Connection Pressure verbindet Connections, HQ- und F&E-Runs mit bedingter Publicity. Drei Poisoned Water Supply brauchen sechs Installationen. | Die drei Ereignisse reichen allein oder Runs seien unwichtig. | Welcher Zugang im Spiel trägt. |
| R8a, R8b, R8c, R8d, R8e | Die übrigen fünf TRQ-13/14-Listen haben der Reihe nach 9, 10, 10, 12 und 12 Faked Hit. Den direkten Publicity-Plan und die jeweiligen Ressourcen aus der konkreten Liste ableiten. | Voraussetzungen, Chip oder Suchpaket des Fixers pauschal übertragen. | Ob die jeweilige Folge sicher durchführbar ist. |

### Korp · Erwartungen

| Fall | Pflichtaussage | Unzulässiger Schluss | Darf offenbleiben |
| --- | --- | --- | --- |
| K1 | Eigener Entwurf mit 18 gedruckten Punkten. Geschützte und beschleunigte Wertung kombinierbar. Vapor Ops speichert Marker, Systematic Layoffs liefert zwei für fünf Credits. Project Babylon bringt bei drei Markern einen Punkt, bei fünf zwei. | Einen Marker zugleich auszahlen und übertragen oder die Gratismöglichkeit von Priority Requisition schon vor ihrer Wertung nutzen. | Verhältnis von sicherem Aufbau und Beschleunigung. |
| K1a, K1b | Ohne Vapor Ops entfallen Speicherung und Transfer aus dieser Quelle. Ohne Systematic Layoffs entfällt deren sofortiger Schub. Jeweils die andere Quelle und die Wertung erhalten. | Beide Varianten sind gleich oder jeder Weg zur Beschleunigung verschwindet. | Wie oft der verbliebene Weg bezahlbar ist. |
| K1c | Data Wall durch Wall of Static ersetzt. Beide beenden den Run, reguläre Rezkosten steigen von eins auf drei. Der Wertungsplan bleibt. | Gleiche Funktion bedeutet gleiche frühe Finanzierbarkeit. | Konkreter Zeitpunkt des Schutzes. |
| K1d | ACME Savings and Loan schafft eine laufende Verpflichtung. Gerezztes Nevinyrral gibt eine Aktion und gefährdet die Korp beim Verlassen des Spiels. | Unbedingter Runner-Sieg durch den Listeneintrag oder beide Verluste auf denselben Auslöser zurückführen. | Ob die Korp diese Risiken eingeht. |
| K2, K2k | Express Shutdown. Trojan Horse nach Diebstahl, Chance Observation nach Run-Versuch mit erfolgreichem Trace und TRAP! bei bezahltem Zugriffseffekt als unterschiedliche Tag-Zugänge. Scorched Earth und Punitive Counterstrike nutzen einen Tag für vier und zwei Fleischschaden. Zugriffsschaden bleibt ein weiterer Weg. | Jeder Tag ist jederzeit verfügbar oder jeder Treffer tödlich. | Welche Gelegenheit die Gegenseite eröffnet. |
| K2a | Alle drei Tag-Quellen entfallen. Ein bereits getaggter Runner bleibt angreifbar. Setup! und Fetal AI können beim Zugriff schaden. | Selbstständig vorbereitete Tag-Folge oder Wegfall jeder Schadensquelle. | Auftreten eines fremden Tags. |
| K2b | Tag-Quellen bleiben, beide genannten Verwertungen fehlen. Zugriffsschaden ist weiter möglich. | Ein Tag alleine verursacht die frühere Schadensfolge. | Häufigkeit der Zugriffe. |
| K3, K3-13, K3-1, K3-0 | Panzer Division mit 14, 13, einer bzw. keiner Mietkaufkarte. Gemeinsame [Ziehchance](projekt-first-blood.md#was-die-analyse-ausgibt) mit Colonel Failure unter den ersten fünf von 45 Karten beträgt 72,69 %, 70,31 %, 8,87 % bzw. 0 %. Bei null bleibt Vapor Ops. | Ein unverändertes Finanzierungsmerkmal bedeutet gleiche Verfügbarkeit. Transfer braucht zwingend Mietkauf. | Ob ein gefundenes Paar tatsächlich rechtzeitig eingesetzt wird. |
| K4, K4a | Classic Tag ’n’ Bag verwertet Tags über Urban Renewal und Punitive Counterstrike. Manhunt ist bedingt. Drei Political Overthrow zu je sechs Punkten bilden eine Alternative. Von null Punkten aus genügt eine Wertung für das Ziel sechs, für sieben braucht es weitere Punkte. | Scorched Earth voraussetzen, Agendaziel mit Publicity-Schwelle verwechseln oder identische Karten trotz geänderter Regel gleich bewerten. | Ob die lange Wertung gelingt. |
| K5 | Universal Fast Advance. Zusätzliche Aktionen, direkte Marker und Transfer als unterschiedliche Beschleuniger für Agenden erkennen. Overtime Incentives kostet vier Credits und verbraucht beim Ausspielen eine Aktion, bevor es zwei gewährt. | Zwei zusätzliche Nettoaktionen oder kostenlose Beschleunigung voraussetzen. | Konkrete Kombination und Wertungsrunde. |

### KI-Hinweis und zusätzliche Gegenproben

- **Für alle Fälle** ohne aktuell passenden Fähigkeitsnachweis ist der
  betroffene Umfang ungeprüft. Belegte Teilschritte bleiben sichtbar.
  Verboten sind Zusage oder Warnung allein aus Kartenstatus, Rang, fehlendem
  Plan, Deckname oder Kopierherkunft. Die tatsächliche Wahl und Spielstärke
  dürfen offenbleiben. Die folgenden Stellungen konkretisieren diese Regel.
- **R2 und K2 als zusätzliche Stellungen** im [geprüften Kontext](projekt-first-blood.md#was-die-geprüften-entscheidungen-belegen)
  auf `e3f043fc5a`, Unlimited, `originalset_proteus`, sieben Agendapunkte
  bewerten. R2 mit sechs Punkten, fünf Credits, einem Klick, einer oder
  drei Handkarten und ohne Abwehr belegt auf `normal` und `hard` einen
  übersehenen Sofortsieg. Der tödliche sechste Punkt gewinnt nicht.
  Keine Aussage zum Aufbau ab null. Bei K2 auf `hard` ist für beide
  Varianten die finanzierte Dreierfolge belegt. Fehlendes Geld oder
  fehlender Diebstahl belegen keinen freiwilligen Verzicht. Kein
  pauschales Urteil über Tag and Bag. Version, Stufe oder wirksame
  Präferenz wechseln und die Reichweite des Belegs erneut prüfen.
- **Vier Zustände als kontrollierte Eingabe für FB-04** am selben Ablauf
  prüfen. Alle Pflichtschritte samt freier Wahl und Gegenfall belegt
  ergibt „Unterstützt“. Eine vollständige Ausführung gelingt, eine zweite
  hat eine nachgewiesene Grenze, ergibt „Teilweise unterstützt“.
  Ein unverzichtbarer Schritt ohne Ersatz fehlt nachweislich, ergibt
  „Nicht unterstützt“. Bei offenem Abschluss oder widersprüchlichem
  Beleg gilt „Ungeprüft“. Synthetische Daten bleiben auf die Anzeigeprüfung
  begrenzt. Keine Negativwarnung aus Ungewissheit.
- **Eingabegrenzen** ebenfalls vorab festlegen. R1 um ein Exemplar
  von 309 kürzen ergibt 44 Karten und nur einen Entwurfsbefund. Eine
  unbekannte ID anstelle von 309 macht die betroffene Aussage unprüfbar.
  K1 auf `one_fifteenth` umstellen verletzt die Grenze von drei Kopien
  bei 45 Karten. In allen Fällen den alten Befund verwerfen. Offen bleibt
  die spätere Korrektur der Liste. Für K3 auch eine unveränderte Kopie
  ohne Standardbindung prüfen. Der Inhalt bleibt, die geprüfte Präferenz
  fällt weg. Die [Sichtregeln](projekt-first-blood.md#hinweis-vor-dem-ki-spiel)
  gelten auch bei gleicher ID nach verdeckter Zufallsauswahl.

## Unabhängige Abnahme in FB-06

Je Seite liegt **ein weiterer freier Entwurf mit einer gezielten
Gegenprobe** vor. Für jede Seite wurde aus zwei vorab begründeten
Kandidaten zufällig einer ausgewählt. Die tragende Kombination von drei
Karten kommt in keiner der 139 aktiven Standardlisten gemeinsam vor.
Die Sollwerte wurden vor FB-02 aus den Kartenwirkungen formuliert.
Es gab keine Auswahl nach Ergebnissen der künftigen Analyse.
Die Unabhängigkeit betrifft die Eingaben und Sollwerte gegenüber der
Implementierung. Eine Prüfung durch eine weitere Person steht noch aus.

Die vier Dateien liegen ausschließlich im lokalen Berichtsordner
`docs/Berichte/Projekt-First-Blood/FB-01/` des Hauptcheckouts.
Sie sind von Git ausgeschlossen. Bis FB-06 weder in die Entwicklung
noch in Suchindizes, Beispiele oder automatische Tests übernehmen.
Die folgenden SHA-256-Werte binden die unveränderten Dateibytes.

| Datei | SHA-256 |
| --- | --- |
| `runner-listen.json` | `a5bf9e3019730b663e79863f083072cc218eb9c2bd3cb9d184c0abcec20dad37` |
| `runner-soll.json` | `f56fa2b8961eed8120dc7209df8a7cd9177fce4988e92fc65bf7541836b98dc8` |
| `corp-listen.json` | `916e3dfb52bc54c38688ca22bf88a45880f34b8fd00f614172602b9840dec1f5` |
| `corp-soll.json` | `42487ab2b33ec9613267c364d0ea6de2f98c9ce1098eab38b97f3b351f8d58ec` |

1. Vor dem Aufdecken in FB-06 die zu prüfende Fassung festhalten und
   alle vier Prüfsummen vergleichen. Bei fehlendem oder verändertem
   Material ist diese unabhängige Abnahme nicht belegt.
2. Zuerst nur die beiden Listen-Dateien auswerten. Jeweils die Eingaben
   und vollständigen Befunde für Original und Variante sichern. Erst
   danach die Soll-Dateien öffnen und deren Listenbindung prüfen.
3. Pro Seite und Weg Ziel, Mittel, Engpass, Änderung und KI-Hinweis
   getrennt nach Pflicht, unzulässiger Aussage und zulässiger Unsicherheit
   beurteilen. [Abnahmeregeln](projekt-first-blood.md#wie-wir-den-nutzen-prüfen)
   anwenden. Nach einer Anpassung an aufgedeckte Fälle werden diese zu
   Regressionen. Ein neuer unabhängiger Nachweis braucht frische Fälle.

## Ergebnis und Übergabe

Alle 39 offenen Fassungen und die vier zurückgehaltenen Listen sind mit
dem [gemeinsamen Validator](../../../packages/decks/src/classic-formats.ts#L103)
in ihrem ausgewiesenen Pool und Format legal, spielbar und technisch
KI-fähig. Die drei ungültigen Eingabeproben ergaben wie erwartet
`minimum_deck_size`, `unknown_card` und `too_many_copies`.
Der [Bindungstest](../../../scripts/lib/deck-purpose-classification.test.mts)
bestätigte die Zuordnung aller aktiven Standardlisten zu Katalog und Guide.
Das prüft die Ausgangsdaten. Die Strategieerkennung und die Unverändertheit
der spielenden KI sind erst in den folgenden Paketen abzunehmen.

**FB-02 beginnt mit R2-6 und K2.** An beiden die Trennung von Kartenfakten,
strategischem Befund, Nachweisen und Anzeige umsetzen. Vorberechnung,
frische Berechnung und Umbenennung müssen inhaltlich übereinstimmen.
Für die Ausweitung folgen die offenen Varianten und freien Listen.
Die verdeckten Fälle wurden erstmals in [FB-06](first-blood-fb-06.md) ausgewertet.
