# Damage Runtime Architecture

Status: Current State seit E11 des Engine Architecture Refresh 2026-07-18

## Zweck

Die Damage-Domäne trennt unmittelbare Zustandsmutation von den vorgelagerten
Replacement- und Prevention-Fenstern. Diese Trennung ist fachlich relevant:
Zufall für Damage darf erst gezogen werden, nachdem alle anwendbaren Fenster
abgeschlossen sind. Die Modulaufteilung ändert keine Spielregel.

## Module

| Modul                        | Verantwortung                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| `damage-core.ts`             | Kleine öffentliche Fassade und Orchestrierung der Fensterreihenfolge                         |
| `damage-runtime-context.ts`  | Typisierter Hostvertrag, Zustandszugriffe und gemeinsame Payload-/Sortierhilfen              |
| `damage-event-resolution.ts` | Finale Damage-, Tag- und Trash-Auflösung einschließlich RandomDrawRecords und PDCA-Folgepfad |
| `prevention-sources.ts`      | Ermittlung, Zahlungsprüfung, Revalidierung und Kosten von Prevention-/Boost-Quellen          |
| `prevention-window.ts`       | Persistierte Event-Modification-Zustandsmaschine und Choice-Auflösung                        |
| `damage-replacement.ts`      | Replacement-Kandidaten, Fenster und Replacement-Ausgänge                                     |
| `tag-receipt.ts`             | Tatsächlicher erster Tag-Erhalt und Bindung gewerteter Reaktionsquellen                      |
| `damage-packet-quote.ts`     | Count-only-Paketfolge mit gemeinsamem Präventionsverbrauch und expliziten Antwortgrenzen     |
| `tag-damage-reactions.ts`    | Persistierte einzelne Schadenspakete vor Fortsetzung des Tag-Effekts                         |

## Abhängigkeitsrichtung

```text
damage-runtime-context
        |
        v
damage-event-resolution
        |             \
        v              v
prevention-sources   damage-replacement
        |
        v
prevention-window
        \             /
         v           v
          damage-core
```

Die Richtung ist azyklisch. Produktive Aufrufer importieren weiterhin nur die
Fassade `damage-core.ts`; die Unterdomänen verwenden ihre jeweils tieferen
Verträge direkt.

## Nicht offensichtliche Verträge

- `openDamageResolutionWindow` prüft vollständige Replacements vor
  Event-Modification/Prevention und PDCA zuletzt. Die Reihenfolge darf nicht
  beiläufig umgestellt werden.
- Eine gewertete Agenda bindet ihren Schaden an Karteninstanz und
  Definition des drohenden Ereignisses. Für
  `tagged_runner_meat_damage_reduce_hand_size_on_success` wertet
  `resolveDamageImminentEvent` das endgültige Paket aus. Ein oder mehrere
  tatsächliche Abwürfe ohne Flatline senken das Handlimit genau einmal.
  Bei vollständigem Ersatz oder vollständiger Prävention entfällt die
  Senkung. Eine offene Reaktion verbraucht keinen weiteren Klick und
  veröffentlicht noch kein `damageResolved`. Der endgültige Beleg nennt
  die Agenda, die tatsächliche Senkung und das wirksame Handlimit.
- `doDamage` ist ein Finalresolver. Sein erster Zufallszug darf erst nach allen
  Fenstern stattfinden; dadurch bleiben Seed, `RandomCounter`,
  `RandomDrawRecords`, Replay und StateHash deterministisch.
- Eine unterbrochene On-Play-Schadensfolge speichert die ursprüngliche
  `LegalAction` mit ihrer Capability- und Modusbindung in
  `executionStack` als `on_play_damage`. Nach Prevention und einer möglichen
  Erstschadens-Ziehfolge revalidiert sie diese Bindung und setzt genau deren
  nächste Effekte fort. In das aktuelle Choice-Ereignis gelangen nur neue
  Ergebnisse; ursprüngliche Kosten, Effekte und Projektionen werden nicht
  erneut veröffentlicht. Die reguläre Engine-Regression für
  Außendienstbudget prüft Teil-/Vollprävention, Replay und einen unzulässigen
  Moduswechsel während der Fortsetzung.
- Für jeden Treffer zählt die Handgröße vor dem Abwurf. Übersteigt der
  unverhinderte Schaden diese Größe, wandern alle vorhandenen Handkarten in
  zufälliger Reihenfolge offen in den Heap. Unmittelbar danach gewinnt die
  Korp durch Flatline. Bei Gleichstand überlebt der Runner mit leerer Hand.
  `damageAmount` gibt den vollen unverhinderten Schaden an, `cardsTrashed`
  die Zahl der abgelegten Karten. `runnerGripBefore` und `runnerGripAfter`
  geben die tatsächlichen Handgrößen vor und nach dem Treffer an.
- `doDamage` erfasst bei überlebten Treffern die tatsächlich ausgewählten
  Kartendefinitionen in Abwurfreihenfolge. `buildEvent` bindet sie ausschließlich
  an `privatePayload.runner.runnerDamageLosses`. Die Runner-Sicht ordnet sie
  in der Reihenfolge der [Schadensmeldungen](../ui/ui-structure-guide.md)
  zu. Der öffentliche Verlauf, die Korp und Zuschauer erhalten diese Zuordnung
  nicht. Weitere Hand- oder Heap-Bewegungen ändern sie nicht.
- Kandidaten werden vor dem Öffnen eines Fensters stabil sortiert und im
  Fensterzustand gespeichert. Choice-Auflösung revalidiert Quelle und Kosten,
  leitet aber die Reihenfolge nicht aus veränderlicher Registry-Iteration neu
  ab.
- Die öffentliche Kennung eines anstehenden Schadenspakets verwendet die
  Eröffnungsversion. Pro Übergang kann nur ein Paket auf eine Antwort
  warten. Die Kennung bleibt von der Ersatzfrage bis zur Prävention gleich.
  Die interne `damageId` bindet weiterhin den Regelvorgang und kann die
  physische Kennung eines ICE enthalten. Sie gehört nicht in den Beleg.
- Die Zahl der Ersatzmöglichkeiten und die Kandidatenzahl privater
  Runner-Entscheidungen bleiben intern. An einer Korp-Entscheidung zählen
  nur die bereits offenen Karten der aktuellen Stufe. Die Reihenfolge
  weiterer Quellen und die Kosten der aktuellen Wahl bleiben erhalten.
  Der [persönliche Fensterhalt](hidden-information-architecture.md#persönlicher-fensterhalt)
  erlaubt bei einem öffentlichen Anlass auch einen reinen Verzicht auf
  Ersatz, bevor eine mögliche Prävention beginnt.
- Bei einer Erhöhung durch die Cybertech-Denkfabrik entscheidet zuerst die
  Korp. Nach Erhöhung oder Verzicht wird automatischer Schutz einmal
  verrechnet. Für jeden verbleibenden verhinderbaren Schaden bestimmt die
  [Prävention](../../../packages/engine/src/game/damage/prevention-sources.ts)
  die manuellen Antworten des Runners, auch wenn kein automatischer Schutz
  gegriffen hat. Eine Teilabwehr darf ab derselben Stufe erneut angeboten
  werden. Bereits abgeschlossene Erhöhungen, frühere Passentscheidungen
  und Zahlungen für Vollkörper-Konversion bleiben abgeschlossen. Erst nach
  der letzten Antwort folgen gegebenenfalls PDCA und die Schadensauflösung.
- Der [Ablauf der Stufen](../../../packages/engine/src/game/damage/prevention-stages.ts)
  unterscheidet verfügbare Fähigkeiten von geschützten Zeitpunkten.
  Bei verstärktem Runner-Halt und einer verdeckt installierten Ressource
  legt die Engine die zu Schaden oder Tag passenden Prioritäten aus den
  öffentlichen Kartenspezifikationen fest. Die tatsächliche Karte bestimmt
  nur, welche konkreten Antworten verfügbar sind. Der Stand des Fensters
  hält die verbleibenden Prioritäten in `protectedRunnerPriorities` fest.
  Beim Pass entfällt die aktuelle Stufe. Die nächste Korp-Zahlung oder
  spätere Runner-Prävention bleibt verfügbar. Die Engine wertet die
  Prioritäten beim Nutzen einer Fähigkeit für das verbleibende Paket neu
  aus, beginnend mit der aktuellen Stufe. Der Beleg für einen Pass nennt
  ausschließlich sichtbare Quellen, die in dieser Stufe zur Wahl standen.
  Ohne persönlichen Halt bleibt nur die reguläre Kandidatenfolge.
- Öffnet eine fortgesetzte Effektfolge im selben Aktionsschritt ein weiteres
  Prevention-Fenster, behält der öffentliche Choice-Payload die Identität,
  Art und Menge der gerade aufgelösten Modification. Das neue Fenster liegt
  mit seiner eigenen Bindung im aktuellen Zustand und PlayerView. So bleibt
  etwa vollständig verhinderter TRAP-Schaden seinem Damage-Ereignis
  zugeordnet, auch wenn anschließend die Tag-Vermeidung offen ist.
  Der [Zugriff](access-runtime-architecture.md) wartet auf demselben
  [Stapel](execution-stack.md) wie eine bezahlte On-Play-Folge. Ein
  Ersatz führt zu einem Ersatzbeleg. Bei vollständiger Prävention beträgt
  der tatsächliche Schaden null. Beide Ergebnisse lassen zugehörige
  Folgeeffekte zu, solange die Partie weiterläuft.
- Direkte Tag-Erhöhungen bleiben ausschließlich in den finalen Tag- und
  Replacement-Resolvern. Der ausführbare Boundary-Test schützt diese Autorität.
- Hidden Runner Resources werden erst über den gemeinsamen Reveal-Payload
  veröffentlicht, wenn ihre Kosten tatsächlich bezahlt werden.
- Jeder aufgelöste Damage-Replacement-Ausgang behält `originalEventId`,
  `originalEventType`, `damageType` und die ursprüngliche Menge. Der gemeinsame
  Dispatcher setzt diese Herkunft vor den speziellen Grip- und installierten
  Resolvern; die PublicContext-Projektion erhält die nicht privaten Damagefacts.
  Ein ersetzter Schaden darf in Auswertungen nicht als fehlendes Ereignis oder
  null verhinderter Schaden verschwinden.
- Eine kartenbasierte Replacement-Option bindet ihre tatsächliche Quellinstanz
  über `metadata.sourceCardInstanceId`. Diese Bindung bleibt in der privaten
  Actor-Choice und der privilegierten historischen Analyse. Andere PlayerViews
  erhalten die private Choice nicht; das öffentliche Öffnungsereignis verrät
  keine Gripquelle. Die Quellkarte wird erst durch ihre wirkliche Verwendung
  öffentlich.
  Der KI-DTO erhält die Bindung nur gegen eine tatsächlich bekannte eigene
  Grip- oder Rigquelle; eine fremde oder fehlende Instanz wird abgewiesen.

## Automatische Einmal-Tagvermeidung

Der bestehende `avoid_next_tag`-Effekt delegiert mit tatsächlicher
Quellinstanz, kanonischer Capability und absolutem Effektindex an die
[gemeinsame Zustandsmutation](../../../packages/engine/src/game/damage/runner-tag-avoidance.ts).
Die Gewährung bleibt bis zum tatsächlichen Verbrauch über Ortswechsel und
Reaktionsfenster erhalten. Der FIFO-Bestand ist ausschließlich die Liste
offener Einheiten; eine monotone Ordinalzahl ist nur öffentliche
Quittungsidentität, kein zweiter Mengenzähler. Positive ungebundene
Altzähler und inkonsistente Quellen-/Versions-/Ordinalbindungen werden vor
Fensteröffnung oder automatischer Schildzahlung diagnostisch abgelehnt.
Nach den [Errata 1.70 zu Total Genetic Retrofit](../../source/Netrunner%20Errata%201.70.md#L2589-L2593)
wirken mehrere Gutschriften auch bei gleichzeitiger Vergabe mehrerer Tags.
Direkte Vergabe und Fortsetzung nach der Schildwahl verwenden denselben
Verbrauchspfad. Er verbraucht für jeden noch anstehenden Tag höchstens
eine Gutschrift, beginnend mit der ältesten, und liefert die verbrauchte
Anzahl zurück. Bleibt nach der Schildwahl kein Tag übrig, bleibt der
Vorrat unverändert. Jede verbrauchte Einheit erzeugt eine öffentliche
`tag_prevention`-Quittung mit Restbestand, Schutzquelle und, soweit
gebunden, öffentlicher Tagursache. Private Instanz-IDs bleiben verborgen.

Die Engine prüft die Herkunft bei der Gewährung und bindet den geprüften
Vorrat vor Fensteröffnung oder automatischer Zahlung der Korp. Der
synchrone Verbrauch nutzt diese Bindung ohne erneute Prüfung pro Einheit.
Trace- und Programmtauschvorschauen lesen nur die Listenlänge in O(1).
Die Trace-Antwortvorschau unterstützt keinen vorhandenen Einmalvorrat.
Die Reinstallationsvorschau betrifft genau einen Tag. Die Abnahme prüft
JSON und Replay auf dem aktuellen Stand. Historische Hashes werden
nicht rekonstruiert.

## Schaden nach dem ersten tatsächlichen Tag-Erhalt

Der deklarative `scoredAgenda`-Effekt `first_runner_tag_each_turn_damage`
bindet einen positiven Netzschadenswert an eine gewertete Korp-Agenda.
`tag-receipt.ts` erfasst im finalen Tag- beziehungsweise Replacement-Resolver
den ersten tatsächlichen positiven Tag-Erhalt je `turnSerial`, auch ohne
gewertete Quelle. Vorhandene Tags sind unerheblich. Vollständig vermiedene
Tags verbrauchen den Auslöser nicht; mehrere gleichzeitig erhaltene Tags sind
ein Ereignis. Tag-Entfernung, vollständige Schadensverhinderung und spätere
Wertung eröffnen im selben Seitenzug keinen weiteren Auslöser.

Die zum Empfangszeitpunkt gewerteten Exemplare werden mit Instanz,
Definition und Menge in `pendingTagDamageReactions` gebunden.
`tag-damage-reactions.ts` verarbeitet jedes Exemplar als eigenes normales
Schadensereignis, einschließlich Replacement, Prevention, PDCA und
deterministischer Abwürfe. Die Fassade `damage-core.ts` und der bestehende
Choice-Dispatcher setzen diese persistierte Folge fort, bevor die ursprüngliche
Tag-Fortsetzung weiterläuft. Kartenkosten werden nicht erneut bezahlt.
Tödlicher Schaden beendet die Folge; ausstehende Credits oder Trace-Folgen
dürfen danach nicht mehr ausgeführt werden. Fenster- und Zug-Invarianten prüfen
die Quellenbindung und den Empfangszeitpunkt auch nach Snapshot/Replay.

Verdient ein Treffer eine [Erstschadenreaktion](../card-rules/first-damage-draw.md),
parkt `pendingFirstDamageRewards.tagReturn` die Restquellen, den äußeren
Tag-Auftrag und gegebenenfalls die zugehörige Ziehung und Tag-Entfernung.
Nur das auslösende Schadensereignis darf diese Rückkehr binden. Bei einer
bereits laufenden Apothekenziehung nach einem Marker gehört die Reaktion
weiterhin dem Marker. Jede neue Apothekenziehung belegt die aktiven
Ziehfelder selbst. Erst nach allen Kopien folgen weitere Agenda-Treffer
und danach die restlichen Karten der äußeren Ziehung. Auch eine aktivierte
Mehrfachziehung hält vor der nächsten Karte.

Die geparkte Tag-Reaktion schließt eine zusätzliche Rückkehr über
`resumeTurn` aus. Bei PDCA über einem Agenda-Treffer bleiben Phase und
Timingpunkt des Aufrufers erhalten. Dies gilt auch innerhalb einer
Markerfolge. Die Zugrückkehr und die PDCA-Rückkehr werden beim Import
und vor der Antwort geprüft. Die Kennung eines älteren Fensters allein
entscheidet nicht über diesen Rückweg.

Bei offenem Treffer hält `pendingTagDamageReactions.resolving.amount`
den Restbetrag nach Schutz auch beim Übergang zur Korp-Wahl. Für die
noch ausstehenden Quellen gilt jeweils der volle Betrag der gewerteten
Agenda. Beim Laden und vor der Antwort müssen offener Treffer und Auftrag
einander mit denselben Quellen, Schadensart und Restbetrag zugeordnet sein.

Die Ziehsteuer verbucht den tatsächlichen Tag beim Empfang. Dieser Beleg
bindet bereits gezogene Karten, Steuerquellen und Restmenge. Bei der
Rückkehr bleibt eine innere Steuerentscheidung im Ereignis erhalten.
Ein späterer Tag aus einer anderen Ziehung erhöht den früheren Beleg nicht.
[Native Gegenproben](../../../tests/project-lion/tag-priority.test.ts)
prüfen Steuer, Zugbeginn, Lizenz und beschädigte Bindungen.

Öffnungsereignisse verwenden `damage_pending`, tatsächliche Ergebnisse
`damage` mit der wirklich aufgelösten Menge. Die öffentliche gewertete Quelle,
Runner als Empfänger, Schadensart und Folge bleiben auch bei verdeckter
Tag-Ursache sichtbar; private Handkarten gehören nicht in diesen Payload.
Die Chronik unterscheidet Öffnung, vollständige Verhinderung, Replacement und
Treffer in DE/EN/FR. Eine öffentliche Trace-Antwortprojektion, die die ausgelöste
Schadensfolge nicht modelliert, meldet ihren Frontier ausdrücklich als
unvollständig statt einen vollständigen Ausgang ohne Schaden zu behaupten.

`firstTagReceiptDamageReactions` teilt die Auslöser- und Quellenableitung
zwischen Ausführung und Quote. Der native Action-Präfix kann auf einem isolierten
Klon genau vor dieser gebundenen Schadensfolge anhalten. Die Quote-Scope-Markierung
liegt außerhalb des GameState und erzeugt weder Replayzustände noch zukünftige
Events oder Actions. Die count-only Paketprojektion bezahlt Prävention über
`payDamagePreventionCandidate` und erhält pro Zug verbrauchte Quellen über alle
Pakete. Sie liest keine Abwurfidentität und keinen künftigen Zufallszug.
Replacements, neue Information, zusätzliche Corp-Antworten und Budgetgrenzen
bleiben ausdrücklich unbekannt.

Die Corp-Punishquote konsumiert den tatsächlichen Tag-/Trace-Präfix einschließlich
Vermeidung. Runnerprivate Projektionen binden aktuellen Zug, Rig, öffentliche
gewertete Quellen und das betrachtete Creditbudget; unmittelbare Selbsttag-Actions
binden zusätzlich Quelle, aktuelle Action und Quellkosten. Sie bleiben aus der
gegnerischen Sicht, PublicEvents und nummerierten Angeboten entfernt.

Native Szenarien liegen in
`packages/engine/src/index-tests/mechanics/maintenance-window-emergency-mandate*.test.ts`,
`packages/engine/src/game/view/first-tag-receipt-quotes.test.ts` sowie den
`first-tag-receipt-damage`-/`successful-run-tag-planning`-AI-Pakettests. Sichtbare
Chronik aus beiden Spielersichten:
`apps/web/app/emergency-mandate-chronicle.test.tsx`.

## Netzschaden als zusätzlicher Spielpreis

Der deklarative On-Play-Kostenvertrag führt
`additionalUnpreventableNetDamage` unabhängig von `additionalClicks`.
Der normale Spielowner bezahlt zuerst Spielaktion und Credits und bewegt
die gespielte Karte aus der Hand. Anschließend bezahlt
`ability-engine/on-play-damage-cost.ts` den Netzschaden über den bestehenden
unverhinderbaren Schadensresolver, vor sämtlichen Karteneffekten.
Die LegalAction projiziert Menge, Schadensart und Unverhinderbarkeit aus
derselben Kostendeklaration; sie setzt keine Mindesthandgröße voraus.

Die gespielte Karte kann kein Schadensopfer sein. Bei genau ausreichender
Resthand überlebt der Runner; bei kleinerer Resthand endet das Spiel, ohne
Runstart oder weitere Karteneffekte. Prävention und Schadensersatz öffnen
für diesen Preis kein Fenster. Der gemeinsame Finalresolver führt Zufall,
öffentlichen Schadensnachweis und reguläre Schadenshistorie. Eine Fortsetzung
der On-Play-Effekte bezahlt den Preis nicht erneut. Runziel, Runlebensdauer,
Zugriffsmodifikatoren und Root-Zugriffe bleiben bei den normalen Run- und
Access-Ownern. Ein Runstart ohne tatsächlichen Zählerschaden überschreibt
einen bereits aufgelösten Schadenspreis nicht mit einem leeren Aggregat.
Die Chronik zeigt den Preis als eigenen aufgelösten Effekt neben dem
Runbeginn, einschließlich der Quelle und tatsächlichen Schadensfolge.

## Geordnete On-Play-Effekte

Schaden als zusätzliche Ausspielkosten liegt vor dem ersten Effekt.
Öffnet der bezahlte Schaden eine Belohnung, wartet derselbe Eintrag
`on_play_damage` mit `damageEffectIndex: -1`, `nextEffectIndex: 0` und
`step: "continue_effects"`. Der Rückweg prüft die bezahlte Fähigkeit
und das Schadenspaket. Er führt die gebundene Aktion vom ersten Effekt
an aus. Die Kosten, der Schaden und die Schadensziehung bleiben im
ursprünglichen Ereignis. [Through the Sparks](../../../tests/maintenance-window/through-the-sparks/engine.test.ts)
prüft HQ und R&D mit Ziehen, Verzicht und Spielende.

Ein verhinderbarer Schadenseffekt unterbricht die deklarative Folge beim
Ausspielen. Die [Auflösung nach einem möglichen Ersatz](../../../packages/engine/src/game/damage/after-replacement.ts)
prüft auch bei einem Verzicht die reguläre Prävention, danach PDCA. Solange
eine Entscheidung offen ist, wartet `on_play_damage` auf dem
[Ausführungsstapel](execution-stack.md). Die gebundene `LegalAction`
enthält den bezahlten Modus. Quellinstanz, Definition, Schadenskennung,
Effektindex, nächster Effekt und Credit-Index bleiben erhalten.

Die [Rückkehr](../../../packages/engine/src/game/choices/advance-execution.ts)
übergibt nur das noch ausstehende Ergebnis an
`onplay-damage-continuation.ts`. Der Schaden wird genau einmal verbucht.
Eine vollständige Verhinderung verbraucht keinen Schadenszufall. Sie löst
keine Belohnung für tatsächlichen Schaden aus. Ein vollständiger Ersatz
bleibt als solcher erkennbar. Bei Spielende entfällt die Folge. Ist der
Schaden bereits der letzte Effekt, kann die bezahlte Aktion enden, während
eine unabhängige Reaktion auf Fleischschaden offen bleibt.

`pendingFirstDamageRewards.remaining` hält gleichrangige Quellen in
Reihenfolge. Bereits beim Angebot steht mit `returnTo` fest, was nach der
letzten Quelle fortgesetzt werden muss. Die [Aufrufbindung](../../../packages/engine/src/mechanics/suspend-damage-caller.ts)
bleibt über alle Kopien erhalten. Eine unterbrochene Belohnungsziehung legt `first_damage_draw`
über den wartenden Aufrufer. Die Bindung folgt der Ziehfolge auch während
einer Tag-Vermeidung. Wenn die Ziehfolge bereits abgeschlossen ist, kann
eine private Abschlusswahl wie die von Crash Everett noch ausstehen. Der
Wurfbeleg der Ressourcenkontrolle wird vor dem Folgeeffekt veröffentlicht.
Nach der letzten Wahl oder automatischen Auflösung kehrt die Engine zur
nächsten Quelle und anschließend zum nächsten Effekt zurück.

Die Schadenruntime erhält den Controller der Quellkarte ausdrücklich vom
On-Play- beziehungsweise Activated-Owner. Die Seite der gerade antwortenden
Choice ist keine Quellenautorität. Runner-Selbstschaden ist deshalb kein
Korp-Schaden für PDCA. Öffentliche Präventions- und Replacement-Öffnungen
binden bei einer bekannten Schadensquelle Definition, Schadensart und Menge;
die Chronik nennt das noch offene Fenster in DE/EN/FR. Private
Replacement-Quellen werden dabei nicht offengelegt. Ein ausgeführter
installierter Flatline-Ersatz bleibt auch nach der Chronikfilterung sichtbar:
Quellentrash, verhinderter Schaden, Handverlust, entfernte Hirnschäden,
Handlimit, Aktionszahl und dauerhafter Fleischschadenschutz stammen aus dem
öffentlichen Ergebnis. Verdeckte Handkarten bleiben privat.

Der gemeinsame Vertrag `PendingChoiceResolutionHost` bindet die
Schadensfortsetzung und die unabhängige Entnahme gespeicherter Credits
an ihre Fachmodule. Der Aufrufer übergibt den abgenommenen Eintrag.
Die [Fensterbindung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
prüft beim Laden und vor dem Verbrauch der Antwort die Zuordnung zum
laufenden Ergebnis. Doppelte Rückkehr zum selben Auftrag, fremde Quelle,
falsche Ziehnummer und abweichender Zählstand einer aktiven Ziehfolge sind
Fehler. Bei ungültiger Spieleraktion bleibt der Ausgangsstand unverändert.

Die nativen Szenarien in `paid-stress-test.test.ts` prüfen Reihenfolge,
Teil-/Vollprävention, Flatline, Ersetzung, Quellenzuordnung, gespeicherte
Fortsetzung und Replay; KI und gerenderte Chronik besitzen eigene Szenarien.

## Ausführbare Strukturgrenzen

`scripts/check-engine-source-structure.mjs` verlangt die sechs Damage-Kernmodule und
setzt pro Verantwortung ein Zeilenlimit. Dadurch kann die Fassade nicht erneut
zum Damage-Monolithen anwachsen; neue Regeln müssen dem fachlich passenden
Modul zugeordnet werden.

## Bezahlte Verhinderung mit Wartung oder Ziehfortsetzung

`prevention-sources.ts` prüft bei deklarierter `activeOnlyDuring: own_run`
den wirklichen eigenen Run. Zusätzliche Quellwartung wird gemeinsam mit dem
Creditpreis vor der fest gebundenen Verhinderung bezahlt. Die danach inaktive
Quelle kann diese Wirkung abschließen, aber kein neues Angebot erzeugen.

Trashverhinderung kann über `eventSourceType: ice` an die tatsächliche
ICE-Instanz des unmittelbar drohenden Trashereignisses gebunden werden.
`own_run` prüft dabei den laufenden Run, auch wenn gerade die Korp dessen
Programmziel auswählt. Stärke und ICE-Sorte sind keine Prevention-Bedingung.
Der erste Choice-Schritt bindet die Quelle; erst die bestätigte Zielauswahl
bezahlt über den normalen Run-Zahlungsowner einschließlich zweckgebundener
Breakercredits und unterbrechbarer Kostenunterstützung. Danach wird die Quelle
über den gemeinsamen Wartungsowner überlastet. Weitere bedrohte Ziele desselben
Ereignisses bleiben für andere Quellen offen; geschützte Ziele gehören nicht
mehr zum Restereignis. Es entsteht kein Subroutinenbruch und kein dauerhafter
Schutz. Die Quelle und alle Ziele werden vor Zahlung erneut geprüft.

Die private Choice führt den vollständigen Creditpreis und den tatsächlichen
Poolanteil der Bestätigung getrennt. Öffnet die Bestätigung zuerst
Kostenunterstützung, ist ihr unmittelbarer Poolanteil null. Öffnungs-, Zielwahl-,
Ablehnungs- und Ergebnisereignisse führen öffentliche Ursache, bekannte Ziele,
Kosten und Folge; verdeckte Ziele werden nur gezählt. Ein offenes Zahlungsfenster
meldet den fälligen Betrag, ohne Schutz oder Überlastung vorwegzunehmen. Szenarien:
`tests/maintenance-window/bodyguard/` und
`apps/web/app/bodyguard-chronicle.test.tsx`.

Eine Tagvermeidung mit `onAvoid: draw_cards` verwendet den normalen
Runner-Ziehowner. `tag-avoidance-followup.ts` hält dafür verschachtelte Frames
mit genau dem unterbrochenen Ereignis, Ziehzustand und Tagfortsetzung.
City-Surveillance-Zahlungen, eine darin erneut gewählte Vermeidung und private
Zieh-Choices laufen vollständig durch ihre bestehenden Owner. Nur der
abgeschlossene innerste Frame setzt seinen Elternzustand fort; weder Ziehen
noch Tags werden durch direkte Handmutation oder einen Ersatzresolver erzeugt.

Die Quellenzahlungs-/Ziehquote verwendet dieselben Owner auch außerhalb eines
Runs. Verdeckte Runner-Ressourcen bleiben nur dem Runner bekannt; ihre
Hypothesenquotes gelangen nicht in öffentliche oder nummerierte Angebote.
Die öffentliche Öffnung führt ausschließlich die anstehende Tagmenge als
`imminentTagAmount`. Die gemeinsame Chronik ergänzt damit auch einen
abgeschlossenen Trace um die noch offene Tagentscheidung, ohne den
verdeckten Vermeidungsträger vorwegzunehmen.

## Abgänge und Verkauf

Die [Errata](../../source/Netrunner%20Errata%201.70.md#L164-L208) unterscheiden
die Reihenfolge der Ablage von der Reihenfolge ihrer Folgen. Wer den Abgang
verursacht, bestimmt im Regelfall die Ziele und ihre Ablage im Heap. Nach
Schutz und Ersatz verlassen alle betroffenen Karten das Spiel, bevor der
erste ausgelöste Effekt beginnt. Über die Reihenfolge seiner gleichzeitig
ausgelösten Effekte entscheidet der betroffene Spieler.

Gehen Kredit aus Chiba und Mateo gemeinsam ab, wählt der Runner mit
`runner.departure_order` zwischen Rückzahlung und Schaden. Das gilt auch
bei Ablage durch die Korp. Die beiden Pakete einer gewählten Mateo-Quelle
bleiben zusammen, zuerst Hirn-, dann Fleischschaden. Erst wenn wieder
beide Arten von Folgen anstehen, fragt die Engine erneut. Die
[Chiba-Regel](../../source/Netrunner%20Errata%201.70.md#L2058-L2060)
sperrt den Verkaufserlös für die Rückzahlung. Einen Gewinn aus einer
bereits abgeschlossenen Ersatzwahl darf der Runner dagegen einsetzen.

Wenn Jayne Mateo für einen direkten Run ablegt, löst die Engine zuerst
beide Schadenspakete einschließlich Verhinderung auf. Die Zahlung hält
das Ziel fest. Der [Runbeginn](run-runtime-architecture.md#bezahlte-runs-und-folgen-eines-ressourcenabgangs)
wartet auf das Ende der Pflichtfolgen. Ein Flatline beendet die Partie
ohne Run.

Nur ausdrücklich gleichwertige Mateo-Kopien (`simultaneousResolution`)
laufen ohne weitere Wahl. Ihre Reihenfolge im Rig vor dem Abgang bestimmt
die Zuordnung zur Zufallsquelle. So kann die Ablagereihenfolge im Heap
den ersten Schadensabwurf nicht verändern. Das prüfen die Fälle für
[gleiche](../../../tests/project-lion/departure-order.test.ts) und
[unterschiedliche Folgen](../../../tests/project-lion/mixed-departure.test.ts).

Für die Pflichtwahl bei gemischten Folgen nutzt die
[KI](../../../packages/ai/src/runtime/selected-choices-for-decision.ts)
das sichtbare Guthaben und die angebotenen Karten. Sie zahlt bei Deckung
zuerst. Andernfalls lässt sie zunächst die Schadensfolge mit ihren
möglichen Ersatzentscheidungen zu.

Beim Verkauf gehen Rückzahlung oder Niederlage und die einzelnen
Schadenspakete dem Erlös vor. Eine letzte Ersatzwahl kann noch
offen sein, wenn bereits alle Pakete begonnen haben. Der Verkauf bleibt
bis zum Abschluss dieser Wahl gebunden. Die [Persistenzprüfung](../maintenance/action-persistence-contract.md#unterbrochene-aktionen)
schützt auch diesen Zwischenstand.

## Markerschaden bei Run-Beginn

[Die Schadensregel](../../../packages/engine/src/game/damage/marker-result.ts)
unterscheidet erlittenen, verhinderten, ignorierten, aufgeschobenen und
ersetzten Schaden. Eine offene Prävention hat noch kein Ergebnis.
Direkte und unterbrochene Pakete verwenden denselben Abschluss.
Der öffentliche Effekt bindet Markerdefinition, Typ, Nummer, Betrag und
Schadensabwürfe. Der Ersatz und die aufgeschobene Schuld haben eigene
Belege. Schutzquelle, Kosten und Ursache bleiben getrennt. Nur neu
abgeschlossene Pakete zählen zur Aktionssumme. Bei mehreren Paketen
entfallen die Handwerte eines isolierten Treffers, bei gemischten Arten
auch die gemeinsame Art. Die [Erstschadenreaktion](execution-stack.md#run-beginn-und-erstschaden)
kann spätere Aktionen beanspruchen, ohne früheren Schaden erneut auszugeben.

Die [öffentliche Projektion](../../../packages/engine/src/game/events/public-damage-context.ts)
zählt auch einen einzelnen abgeschlossenen Tag-Schaden ohne eigenes
Präventionsfenster. Damit greift bei einem Handverlust die Undo-Sperre.
Die Quelle des tatsächlichen Schadens bleibt bei einem anschließenden
Aufschub erhalten. Jeder tödliche Treffer trägt seinen eigenen Ausgang.
