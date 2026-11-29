# Wartungsfreie Runner-Prototypen

Dieser isolierte Prototyp auf `ade896b4d` implementiert drei unveränderte
kanonische Entwürfe als normale deklarative CardSpecs:

| ID  | Studioquelle  | DE / EN                                | Gedruckte Kosten      | Vorhandene Mechanik                                        |
| --- | ------------- | -------------------------------------- | --------------------- | ---------------------------------------------------------- |
| 632 | `card:mw-r25` | Projektabrechnung / Project Settlement | Spielkosten 7         | normale Spielaktion, 12 allgemeine Credits                 |
| 633 | `card:mw-r26` | Datenlieferung / Data Delivery         | Spielkosten 1         | normale Spielaktion, 4 Karten ziehen                       |
| 634 | `card:mw-r18` | Nachtredaktion / Night Desk            | Installationskosten 3 | aktivierte Hauptphasenaktion: eine Aktion, 2 Karten ziehen |

Die Autorenquellen liegen unter
`packages/cards/src/experimental/runner-economy-draw/`. Sie bleiben
`experimental` und liegen außerhalb der normalen Discovery. Es gibt keine
neue Regel, KI-Politik, Wartung, Reserve, Namens-/ID-Ausnahme oder persistente
Supportfreischaltung. ID 635 bleibt frei.

`adapter.ts` wählt die echten Quellen ausschließlich für den jeweiligen
Vitest-Prozess aus. Er ergänzt die lokale Capability-Zuordnung und
Forschungszulassung und kompiliert die echten nativen Hints. Definitionen,
PublicCardView, DE/EN-Projektion, PlayerView, Deckvalidator, LegalActions und
applyAction durchlaufen ihre unveränderten normalen Owner. Der Adapter
verwendet die bereits angenommene Brücke; er ersetzt keine Metadaten oder
Views durch positive Testantworten.

Das lokale, ignorierte Quellenpaket
`data/local/runner-economy-draw-prototypes/source-package.json` enthält
vollständig die drei Originalrevisionen einschließlich DesignNotes,
JSON-Verweisen und exakter Rules-/Naming-/Balance-Coverage. Seine SHA256 ist
`6b2d4a5e4e4b681a630e8ed46565d9dd6a4af2945d48adf4595098a3cb518284`.
Der ursprüngliche AgentInput trägt den Producerhash `54ecad400bec…`; die
separate schreibgeschützte Kontrolle bestätigt dieselben Heads bei
Setrevision 6. Der ursprüngliche Input stammt aus Revision 5. Daraus folgt
keine neue setweite Freigabe.

Die native Testsuite prüft Vorfinanzierung und erneute Kostenvalidierung,
Seite und StateVersion, endlichen Stack, normale Handlimit-Choices,
mehrere Ressourcen, Timing, City-Surveillance-Zahlungen/Tags und private
Crash-Everett-Choices. Ereignisse werden durch die echte Engine erneut
abgespielt und die StateHashes verglichen. Ein eigener Gegenfall prüft die
Abwesenheit der drei Karten außerhalb des Testkatalogs.

Die KI erhält echte LegalActions und side-sichere Inputs. Der vorhandene
Funding-Dienst quotiert Projektabrechnung mit sieben vorab bezahlten Credits
und fünf Nettocredits; der reine kostenlose Zugliquiditätsmodus nimmt sie
korrekt nicht auf. In einer offenen Zentralstellung entscheidet der
Zentraldruck-Owner für den Run. Bei öffentlich geschützten Zentralen wählt
`runner.defense_and_recovery` die beiden echten Ziehrouten mit gebundenem
Plan, Step, Action und StateVersion. Diese Positionen belegen native
Zulassung und Ausführung, keine allgemeine Spielstärke oder Nutzungsgarantie.

Die Quellenprüfung verwendet den unveränderten v2-Deckvertrag mit echten
45er-Snapshots: Last Call at R&D ersetzt jeweils einen Platz von Score!,
Bodyweight™ Synthetic Blood und Silicon Saloon Franchise durch 632, 633
und 634. The Korp Master bleibt bei 45 Karten und 20 Agendapunkten. Diese
In-Memory-Fixture validiert ausschließlich Quellen, DE/EN, Header,
Testsetbindung, Kopien und Decksnapshots. Sie reserviert keine Paarung und
startet keine Partie. Vollständige Spiele und neue ActorCaptures benötigen
einen eigenen Auftrag.

Fokussierte Ausführung aus dem eigenen Worktree mit Node 24:

```powershell
corepack pnpm exec vitest run tests/prototypes/runner-economy-draw --maxWorkers=1
corepack pnpm exec tsc -p tests/prototypes/runner-economy-draw/tsconfig.json --noEmit
```

Die lokale Quelle und aktuelle Kanonkontrolle müssen für die Quelltests aus
dem gebundenen Reviewpaket vorliegen. Setweite Economy-, Ziehdichte- und
Balancefragen bleiben offen. R27 wurde wegen einer nicht exakt darstellbaren
freiwilligen Mengenwahl nicht aufgenommen; dafür wurde kein Regelpatch
eingeführt.
