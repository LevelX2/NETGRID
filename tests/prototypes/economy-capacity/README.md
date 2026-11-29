# Vier isolierte Economy- und Kapazitätsprototypen

638 Liquiditätsfreigabe / Liquidity Release, 639 Ausbaufinanzierung /
Expansion Financing, 640 Speicherbank / Memory Bank und 641 Reservefach /
Reserve Compartment setzen ihre kanonischen DE-/EN-Fassungen unverändert
mit bestehenden generischen Mechaniken um. Die ursprünglichen zwölf
Fachpässe sind an den vollständigen Originalinput `54ecad400…` gebunden;
die aktuellen kanonischen Kartenrevisionen stimmen weiterhin überein.
Eine neue gemeinsame Setregel verlangt eigene neue Setprüfungen. Dieser
Prototyp belegt ausschließlich die normalen, nicht unterdrückten Fähigkeiten
im bestehenden Grundkartenpool und keine Wartungsinteraktionen.

Die experimentellen CardSpecs bleiben außerhalb der normalen Discovery.
Es gibt keine Änderung an produktiver Engine, KI, Kartenpool oder
Standarddecks. Der lokale Adapter erweitert ausschließlich Testkatalog und
die beiden vorhandenen Capability-IDs. Der KI-Adapter lässt dieselben vier
Specs nur zur echten Hintkompilierung zu. PublicView, LegalActions,
Zahlungen, Modifikatoren und Replay bleiben normal.

Die nativen Fälle prüfen echte Operationkosten einschließlich fehlender
allgemeiner Credits, erneute Zahlungs-/Seiten-/Versionsprüfung, vier normale
Entwicklungen und Wertung mit genau drei Credits sowie Diebstahl ohne
Auszahlung. Hardwareboni werden über die normativen effektiven Werte geprüft,
nicht über die unveränderten Basiswerte im GameState. Beide Hardwarearten
stapeln zwei Kopien korrekt und verlieren ihren Bonus bei einer tatsächlich
angebotenen und angewandten Smith's-Pawnshop-Trashwahl. Hidden-Views und
deterministisches Replay gehören dazu. Die fünfte Setupaktion der Agenda
ist ausdrücklich eine Testfixture; es wird kein vollständiges Spiel behauptet.

Die native KI wählt die fertige Agenda mit echter Action, Plan, Step, Route
und StateVersion. Ausbaufinanzierung liefert eine exakte aktuelle
Economyprojektion über 18 Bruttocredits bei 12 Spielkosten; ihre tatsächliche
Auswahl bleibt unbewiesen. Für beide Hardwarekarten sind die erzeugten Hints
und normalen Enginewirkungen belegt, keine erzwungene KI-Adoption. Die
Source-/Quellenprüfung und spätere unabhängige Abnahme bleiben getrennt
von einer öffentlichen Support- oder Balancefreigabe.

```powershell
corepack pnpm exec vitest run tests/prototypes/economy-capacity --maxWorkers=1 --testTimeout=30000
corepack pnpm exec tsc -p tests/prototypes/economy-capacity/tsconfig.json --noEmit
corepack pnpm --filter @netgrid/cards typecheck
```

Der lokale Freeze führt vollständige Originaltexte/Notes, Druckraritäten,
ursprüngliche Fachbindung, aktuelle Kopfkontrolle und Quellenhashes. Kein
Test startet eine Simulation oder reserviert Registryzeilen.
