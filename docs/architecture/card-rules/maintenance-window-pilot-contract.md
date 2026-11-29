# Wartungsfenster: normale Setintegration

Stand: 29.11.2026

`maintenance-window` ist ein aktives zusätzliches Set mit dem Anzeigenamen
**Wartungsfenster / Maintenance Window**. Seine Karten stehen im normalen
Katalog, Deckbau und Engine-Spiel zur Verfügung. Der Nutzer hat diese normale
Integration ausdrücklich beauftragt; Testset-Flags, Prototypquarantäne und
zusätzliche Veröffentlichungsabnahmen gehören nicht zum Laufzeitverhalten.

Die einmaligen Autorenquellen liegen unter
`packages/cards/src/specs/maintenance-window/`, der Setvertrag unter
`packages/cards/src/sets/maintenance-window.set-spec.ts`. Der gemeinsame
Integrationsstand enthält 32 Karten: Boreas 622, 624–652 sowie 656 und 657. Lattice 629 und
Liquiditätsfreigabe 638 ersetzen die früheren doppelten Definitionen 621 und 623.
Weitere beauftragte Karten werden über dieselbe normale Discovery ergänzt.

Importindex, Capability-Identitäten und KI-Hints entstehen mit den bestehenden
Generatoren. Katalog, Support und Deckbau verwenden diese Projektionen und das
reguläre Supportscenario; es gibt keine zweite manuelle Kartenregistry.

Englisch steht in den primären CardSpec-Textfeldern, Deutsch in
`text.localizations.de`. Die öffentliche vollständige DE/EN-Sicht wird daraus
abgeleitet. Alte Sets werden hier nicht übersetzt. Kartentext bleibt Anzeige
und Herkunft; allein die deklarative Engine-Sektion führt die Mechanik.

Die Rules Engine bietet LegalActions an und revalidiert vor Ausführung
Seite, Zustand, Version, Timing, Kosten, Ziele und Choices. Generische
Mechanikverträge ersetzen Namens- oder ID-Sonderpfade. Hidden-Information-
Grenzen, deterministisches Replay und StateHash bleiben verbindlich.

Die Wartungsvorbereitung trennt tatsächliche Empfängerfunktionen und Kosten
von konditionalen späteren Zugriffen. Bei einem angebotenen Rez oder einer
Reparatur an einer bereits gerezzten Quelle bleiben diese aktuellen Fakten
auch dann verfügbar, wenn die spätere Hintergrundprojektion unbekannt ist.
Fehlende aktuelle Voraussetzungen können dadurch eine Vorbereitung begründet
zurückstellen; aus der unbekannten Zukunft entsteht kein zusätzlicher Nutzen.
Das gilt auch für eine bekannte, noch deaktivierte Empfängerfunktion ohne
aktuell gebundene Aktivierungsroute. Unbekannte Funktionsfamilien bleiben
inhaltlich unbekannt und werden dadurch nicht als nützlich angenommen.

Anlaufreserve / Startup Reserve (656) lädt beim Werten fünf endliche Credits;
Reservestation / Reserve Substation (657) lädt sie bei jedem regulären Rez
und wird beim Verbrauch des letzten Credits normal getrasht. Der gemeinsame
Zahlungsowner bietet für ICE-Rezkosten eine freiwillige Quellen-/Mengenwahl
über mehrere aktive Vorräte plus normalen Rest an. Er zahlt weder andere
Preise noch allgemeine Credits aus und revalidiert die tatsächlichen Rabatte,
Pflichtkosten, Quellen und Beträge vor der Rezfortsetzung. Defense besitzt
die aktuelle KI-Aufteilung und einen konkret an eine installierte ICE
gebundenen Quellenaufbau; späterer Runerfolg bleibt unbekannt.

Die direkten Integrationstests unter `tests/maintenance-window/` benutzen
reguläre Discovery ohne Registry-, Capability-, Support- oder Hint-Mocks. Sie
prüfen Mechaniken und Kosten, DE/EN, Choices, Hidden Information, Replay sowie
die jeweils belegten KI-Owner. Der gemeinsame strikte Testgraph ist
`corepack pnpm exec tsc -p tests/maintenance-window/tsconfig.json --noEmit`.
Der fokussierte Lauf ist
`corepack pnpm exec vitest run tests/maintenance-window --maxWorkers=1`.

Normale Verfügbarkeit und technische Grünstände sind keine Behauptung über
allgemeine Kartenstärke, Deckbalance oder bereits gespielte Partien. Die
entsprechenden Spielversuche verwenden weiterhin die bestehende
Selbstspiel-Evidence-Registry.
