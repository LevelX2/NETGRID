# Entwicklungsmarker platzieren

Der generische Effekt `distribute_advancement_counters` platziert seine
deklarierte Gesamtmenge auf eigene installierte, aktuell entwickelbare
Korp-Karten. Der Engineowner
`game/engine-runtime-internal/turn-corp-runtime.ts` bestimmt die Ziele aus
Installation, Controller und kanonischer Entwickelbarkeit. Ohne ausdrückliche
Effektbedingung erzeugen Installationsalter, Fort und Rezstatus keine zusätzliche
Voraussetzung. `installedSinceTurnStart` begrenzt die Ziele auf seit Beginn
des eigenen Zuges durchgehend installierte Karten; eine Neuinstallation oder
erneute Installation erfüllt diese Bedingung nicht. On-play, Activated,
Effektinterpreter und bezahlte Choice-Fortsetzung übergeben den vollständigen
typisierten Effekt. `mechanics/advancement-distribution.ts` führt die gemeinsame
Quote und erneute Ziel-/Mengenprüfung. Kein Aktionsflag ersetzt die mechanische
Zielbedingung. Die privaten `advancementCounterEligibleTargetIds` werden aus
derselben Quote abgeleitet.

Die Auswahl hält einen privaten typisierten `advancementDistribution`-Beleg
mit ursprünglicher Action-ID, kanonischer Capability, Effektindex und den
gebundenen Parametern. Die Auflösung gleicht ihn mit der CardSpec ab und prüft
die aktuelle Verteilung vor jeder Mutation. Der Beleg bleibt in Snapshot und
StateHash und wird nicht in die PlayerView übernommen. Eine bereits bezahlte
Wirkung bleibt nach Überlastung oder Ablage ihrer Quelle auflösbar. Ein
Credit-Ersatzfenster erneuert weder Kosten noch Quellenaktivität. Die
Fortsetzung bewahrt die ursprüngliche bezahlte Action-ID.

`single_target` verwendet ein Ziel, `any_combination` eine beliebige
vollständige Verteilung und `up_to_distinct_targets_one_each` die bestehende
freiwillige Einermarker-Verteilung. `exactly_two_targets` verlangt genau zwei
verschiedene Ziele mit jeweils positiver Menge und der vollständigen Summe.
Bei Gesamtmenge drei sind ausschließlich 2:1 und 1:2 zulässig.
Ohne vollständige Zielkombination gibt es kein Operationsangebot.

Die normale Operationszahlung öffnet eine gebundene Auswahl. Bis zu deren
Abschluss sind keine anderen Aktionen oder Wertungen zulässig. Die Auswahl
prüft aktuelle Entwickelbarkeit, verschiedene Ziele, positive Mengen und
Gesamtsumme erneut, bevor sie Marker verändert. Es gibt keine Teilauflösung.
Quelle, Seite, Timing, Kosten, StateVersion und Auswahl-ID bleiben an den
normalen `applyAction`-Vertrag gebunden.

Markerplatzierung ist keine Grundaktion `advance_card`: Sie bezahlt keine
zusätzlichen Entwicklungskosten und löst keine ausschließlich an diese
Grundaktion gebundenen Folgen aus. Sie deckt Ziele nicht auf und wertet
Agenden nicht automatisch. Die Marker besitzen anschließend ihre gewöhnliche
Funktion; weitere Kartenkopien dürfen im selben Zug erneut gespielt werden.

Private Auswahloptionen enthalten pro Ziel Definition, Fort, Rootposition und
Menge. Öffentliche `counter_change`-Effekte enthalten eine
`PublicCounterMutation` mit Markertyp, Menge, Vorher-/Nachherstand und
öffentlicher Fort-/Rootposition. `targetCardDefinitionId` wird nur für ein
öffentlich bekanntes Ziel ergänzt. Ungewählte Zielidentitäten und verdeckte
Namen bleiben privat. Die Chronik zeigt Auswahlbeginn und tatsächliche
Verteilung in DE/EN/FR aus beiden Sichten.

`corp.score_agenda` bindet verpflichtende Nebenziele vor der Actionwahl aus
aktuellen Engine-Angeboten. Eine vollständige Verteilung bleibt an denselben
Executor und seine Choice-Fortsetzung gebunden. Die maximale Menge für ein
einzelnes Ziel ist bei `exactly_two_targets` um eins kleiner als die Summe.
Fehlende Nebenziele begründen keine Einzielroute.

Nachweise: `tests/maintenance-window/parallel-sign-off/` für native Wirkung,
Grenzen, Mehrfachkopien, normale Markernutzung, KI und Replay;
`apps/web/app/parallel-sign-off-presentation.test.tsx` für native und
nummerierte Auswahl sowie gerenderte Chronik.

## Erster Grundaktionsschritt im Fort

`normalAdvanceReward` ergänzt eine optionale bezahlte Markerplatzierung nach
dem ersten erfolgreichen `advance_card` im Inneren eines Forts im eigenen
Korpzug. `game/turn/normal-advance-rewards.ts` erfasst diesen Anlass in
`normalRootAdvanceThisTurn` je Fort und `turnSerial`, auch ohne aktive Quelle.
Schützendes ICE, fehlgeschlagene Aktionen und reine Markerplatzierungen
verbrauchen ihn nicht. Verschwundene Forts werden aus der Historie entfernt,
bevor ihre technische ID wiederverwendet werden kann.

Alle dabei gerezzten, nicht überlasteten eigenen Quellen desselben Forts
werden gemeinsam gebunden. `pendingNormalAdvanceRewards` hält Ziel, Fort,
Zug und geordnete Restkopien. Jede Kopie entscheidet separat über ihren
Creditpreis und ihre Markermenge; bei fehlendem Budget bleibt nur der
ausdrückliche Verzicht. Zusätzliche Aktionen fallen nicht an. Es gibt keine
neuen Rez- oder Wertungsfenster zwischen Kopien. Die Zahlung verwendet nur
frei verfügbare Korpcredits, keinen Installations-/Rezvorrat. Ablehnen,
späteres Rezzen, neue Kopien, Zielwechsel und aus Markern gewonnene Aktionen
erneuern den Anlass nicht. Bereits platzierte Marker hängen nicht mehr von
der Quelle ab.

Die aktuelle Choice bindet ausschließlich das schon entwickelte Ziel.
Die normale Kartenbedienung bietet vorab zusätzlich gebundene
`advance_card`-Varianten für die Grundentwicklung und jede bezahlbare
Kombination der aktiven Quellen an. `normal-advance-menu-actions.ts` verwendet
dieselben Quellen wie der Triggerowner und quotiert Grundkosten, einzelne
Zusatzpreise und tatsächliche Markermengen unabhängig. Die Action-ID bindet
die ausgewählten Quellen; die Engine prüft das aktuelle Angebot erneut.
Auch die Variante ohne Zusatzmarker verbraucht den Fortanlass.

Die gemeinsame Menüwahl erhält die Reihenfolge: Grundentwicklung, dann je
Kopie Zahlung oder Verzicht und getrennte Markerplatzierung. Es gibt keine
zusätzliche Grundaktion und keine zusammengefasste Zweimarker-Mutation.
Eine dazwischen auftretende Choice oder ein Ereignisänderungsfenster verwirft
die Vorentscheidung für verbleibende Kopien; deren spätere Entscheidung
verwendet wieder die tatsächliche Folgesituation. Das ursprüngliche,
ungebundene Entwicklungsangebot bleibt dafür regulär vorhanden. Die KI
verwendet diesen bestehenden Entscheidungspfad: Ihre Eingabe entfernt die
äquivalenten vorgebundenen Menüvarianten vor DTO-Sanitisierung, Quotes und
Planungsfingerprints. Score, Ambush und Economy behalten ihre nachgelagerte
Bewertung und dieselbe Executorbindung.

Korpansicht und KI erhalten die eigene Zielidentität; öffentliche Ergebnisse
nennen Fort und Position und nur bei öffentlicher Bekanntheit den Namen.
Beginn, unabhängige Zahlung, Zusatzmarker und Verzicht erscheinen in DE/EN/FR.
Snapshot, StateHash und Replay enthalten Historie und Restkopien regulär.

Der Triggerowner ist parametrisiert über Quelle, Creditpreis und Markermenge.
Seine Geschichte und geordnete Kopienfolge bleiben eigenständig. Die bezahlte
Wirkung läuft über `game/counters/place-advancement-counters.ts`, dieselbe
atomare Primitive wie die allgemeine Verteilung. Sie prüft die vollständige
Platzierung vor jeder Mutation und erzeugt die gemeinsamen öffentlichen
Markerfolgen. `normalAdvance*` führt Anlass, Zahlungsangebot, Zahlung oder
Verzicht; Menge und Ziel der tatsächlichen Markeränderung kommen aus den
aufgelösten Effekten. Der gemeinsame Chronikformatter stellt beide Pfade in
DE/EN/FR dar, ohne doppelte Markerangaben oder Einträge.
`normalAdvanceOutcomes` führt die geordneten Kopienergebnisse mit Quelle,
Zahlung und Verzicht. Jede Zahlung verweist auf die numerische Effekt-ID
ihres tatsächlichen Markereffekts innerhalb desselben Ereignisses; verdeckte
Zielidentitäten und private
Quelleninstanz-IDs gehören nicht in diese öffentliche Projektion. Die Chronik
nennt außerdem die tatsächlichen Grundkosten einschließlich Rabatten.

Die Choice bewahrt den ursprünglichen `advance_card` über die bestehende
`corp_advancement_counter`-Fortsetzung. `corp/normal-advance-choice.ts` liefert
validierte Fensterfakten und Bindungen. Die bestehenden Fachowner bewerten
die aktuellen Optionen in `score/score-normal-advance-choice.ts`,
`ambush/ambush-normal-advance-choice.ts` und
`economy/economy-normal-advance-choice.ts`:

- Score bewertet fehlenden Fortschritt, konkrete Überentwicklungsgruppen und
  gequotete Transferbedarfe abzüglich vorhandener Bankmarker. Vollständige
  Agenden und bereits ausreichende Transferbestände ohne Mehrwert lehnen ab.
- Ambush vergleicht den marginalen bekannten Zugriffsnutzen und erhält dessen
  Aktivierungsbudget.
- Economy bewertet tatsächliche Credit-/Aktionskonversion gegenüber Preis und
  den nötigen Aktivierungskosten.

Alle verwenden die vorhandenen Defense-Reserven, Score-Finanzierungsbedarfe
und die aktuelle verpflichtende Creditquote. Bezahlbarkeit allein reicht nicht.
Für einen einfachen terminalen Agendaabschluss gelten die Terminalprioritäten.
Nur eine tatsächlich gewählte Zahlung darf ihren Zusatzfortschritt oder
einen dadurch erreichbaren Abschluss behaupten.
Der Engine-Owner quotiert im aktuellen bezahlten Markerzweig die Rezkosten
eines ungerezzten Zieles. Nicht projizierte Rezfolgen bleiben ausdrücklich
unvollständig; sie erhalten keinen angenommenen Nullpreis. Diese private
Quote autorisiert keine spätere Rez-Aktion. Überlastete Ziele werden nicht als
bereits verfügbare Ressourcenfunktion bewertet.

Jede Quellenkopie wird nach dem Ergebnis ihrer Vorgängerin neu bewertet.
Ein über Engine-Ursprung und aktuelle Execution Lease gebundener bestehender
Executor behält seine Planidentität; weitere Kopien binden denselben Ursprung.
Ein ohne KI-Voraktion geöffnetes Fenster wird regulär im zuständigen Owner
entdeckt. Der Resolver übernimmt nur die bereits gebundene Option und prüft
Plan, Action, Choice, Ziel, Version und Ursprung. Die normale Advance-Planung
behauptet weiterhin keinen ungequoteten zukünftigen Bonus.
Für vorhandene örtliche Quellen liefert `visible-corp-advance-plan-quote.ts`
jetzt die aktuelle Korp-private `corpAdvancePlanQuote`: verbleibende
Grundaktionskosten, noch verfügbare Kopien und exakte aktuelle Rez-Vorbereitungen.
Die Quote gilt nur bei unveränderten Quellen; sie erneuert keinen verbrauchten
Fortanlass. Der bestehende Scoreowner vergleicht daraus vollständige
Wertungswege aus HQ einschließlich aller Zahlungen und revalidiert nach jedem
Engine-Schritt. Diese Vorschau verändert weder LegalActions noch Markerwirkung.

Nachweise für diesen Vertrag: `tests/maintenance-window/prefabrication-line/`
und `apps/web/app/prefabrication-line-presentation.test.tsx` für native
Wirkung, Zug-/Fortgrenzen, Markerverbrauch, KI-Owner, Snapshot/Replay sowie
native und nummerierte Auswahl und gerenderte Chronik aus beiden Sichten.

## Gemeinsame Regressionen

`packages/engine/src/mechanics/advancement-distribution.test.ts` prüft die
vollständige Effektweitergabe, Parametervarianten, On-play-/Activated-Parität,
neue und erneut installierte Ziele, vollständige Zielkombinationen, atomare
Ablehnung und den privaten Capability-/Action-Beleg. Die drei nativen
Kartenszenarien prüfen ihre konkreten Mechaniken einschließlich Replay und
StateHash. `tests/maintenance-window/prefabrication-line/combined-advancement.test.ts`
verbindet alle drei Karten: Rabattplätze zählen nur Grundaktionen;
Markerwirkungen erneuern weder Grundaktionsplätze noch Fortanlässe.
Die nativen KI-Fälle prüfen Bezahlen, Verzicht trotz Guthaben, wechselnden
Kopiennutzen sowie den ursprünglichen Score-Executor bis zur tatsächlichen
Wertung. Die Präsentationstests rendern Auswahl und Chronik aus beiden Sichten
in DE/EN/FR auf dem gemeinsamen Ergebnisvertrag.
