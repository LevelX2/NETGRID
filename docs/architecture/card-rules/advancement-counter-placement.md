# Entwicklungsmarker platzieren

Der generische Effekt `distribute_advancement_counters` platziert seine
deklarierte Gesamtmenge auf eigene installierte, aktuell entwickelbare
Korp-Karten. Der Engineowner
`game/engine-runtime-internal/turn-corp-runtime.ts` bestimmt die Ziele aus
Installation, Controller und kanonischer Entwickelbarkeit. Ohne ausdrückliche
Effektbedingung erzeugen Installationsalter, Fort und Rezstatus keine zusätzliche
Voraussetzung. `installedSinceTurnStart` begrenzt die Ziele auf seit Beginn
des eigenen Zuges durchgehend installierte Karten; eine Neuinstallation oder
erneute Installation erfüllt diese Bedingung nicht. Die Engine bindet diese
Zielmenge bereits an das aktuelle Aktionsangebot und prüft sie bei der Auswahl
erneut. Die vier Verteilungsmodi behalten ihre jeweilige Mengen- und Zielpflicht.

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
Menge. Öffentliche `advancementPlacements` enthalten Menge und Ort sowie nur
öffentlich bekannte Definitionen. Ungewählte Zielidentitäten und verdeckte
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
Korpansicht und KI erhalten die eigene Zielidentität; öffentliche Ergebnisse
nennen Fort und Position und nur bei öffentlicher Bekanntheit den Namen.
Beginn, unabhängige Zahlung, Zusatzmarker und Verzicht erscheinen in DE/EN/FR.
Snapshot, StateHash und Replay enthalten Historie und Restkopien regulär.

`corp/normal-advance-choice.ts` bindet die aktuelle Entscheidung an bestehende
Planowner: Score für Agenden und übertragbare Markervorräte, Ambush für
Zugriffseffekte, Economy für übrige Ressourcenentwicklung. Die begrenzte
Fensterentscheidung zahlt für zusätzlichen Fortschritt auf dem bereits
gewählten Ziel; vollständige Agenden ohne Überentwicklungsnutzen lehnen ab.
Der Resolver übernimmt nur die gebundene Option, ohne neue Ziel- oder
Strategiewahl. Weitere Kopien erhalten frische Angebote im selben Plan.
Die normale Advance-Planung behauptet keinen ungequoteten zukünftigen Bonus.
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
