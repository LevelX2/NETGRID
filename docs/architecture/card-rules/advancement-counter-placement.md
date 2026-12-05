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
