# C22-P10-R3-Reservefix: vorbereiteter Vier-Spiele-Gegenversuch R2

Dieser aktive Prüfplan bereitet genau einen Versuch vor. Spiele,
Registryreservierung, Studioveröffentlichung und Integration sind noch nicht
freigegeben. Root prüft das konkrete Paket; nur `/root/studio_qualitaet` führt
den später gegebenenfalls einmalig freigegebenen Versuch aus.

Job: `mw-c22-floodgate-maintenance-countertrial-p10-r3-reservefix-20261129-a`.
Eigener Branch: `codex/c22-p10-r3-four-game-preparation-r2-20261129`.
Basis: `5b751d47e732f1514978fd5a2717a540ec7225a4`, ausschließlich ergänzt um
die Vorbereitungsskripte und diesen Prüfplan. Engine- und KI-Verhalten werden
bei der Vorbereitung nicht verändert.

R2 folgt auf den Vorbereitungscommit
`edd3945ab61d2cab109ea52c8377b6c02392cebf`. Der frühere Starter scheiterte
vor Marker, Registry und Spielprozess: `ConvertFrom-Json` projizierte
`expiresAt` als `System.DateTime`, dessen kulturelle Stringdarstellung der
anschließende Parse nicht verstand. Der aktuelle PowerShell-Vertrag verlangt
jetzt beim tatsächlichen Admissionleser `-DateKind String`. Ein expliziter
ISO-8601-Zeitstempel mit Offset wird über `InvariantCulture` gelesen;
ungültige oder abgelaufene Werte scheitern sichtbar. Es gibt keinen
Ersatzwert und keinen Kompatibilitätszweig. Ein fokussierter Test lädt nur
diesen echten Leser aus dem Starter-AST und prüft Zukunft, Ablauf und
Fehlwert unter `de-DE` und `en-US`, ohne den Launcher auszuführen.
Job, Fragestellung, Decks, Seeds und sämtliche Produktquellen bleiben gleich.
Die R1-Archive, Admission, Fensterdatei und Fehlerbelege bleiben unverändert;
R2 benötigt anschließend eine neue reale Rootfreigabe.

Der Ausgangsfreeze besitzt SHA-256
`7340e3a622fa70b4e7aec3c6588c1926ade74dffa4fd909e4649ef23bd25446c`,
die unabhängige Annahme
`f84274332abf375ddbee25c502f3e2130b6ca32757ebcadce804320ecc212bb8`.
Der tatsächliche Paid-Profile-Reserveowner
`packages/ai/src/corp/defense/corp-defense-domain-signals.ts` muss mit
SHA-256 `b907278fb178483606727fef22d4fec605e5557a42ba888f62870daec4944e0b`
im neuen SourceManifest und im physisch geprüften Archiv liegen.

## Unveränderter Versuch und geänderte Bindungen

| Reihenfolge | Variante                      | Seed                                |
| ----------- | ----------------------------- | ----------------------------------- |
| 1           | Mumie unverändert             | `mw-c22-floodgate-pilot-20261128-a` |
| 2           | Mumie unverändert             | `mw-c22-floodgate-pilot-20261128-b` |
| 3           | Mumie mit 565−1, 585−1, 626+2 | `mw-c22-floodgate-pilot-20261128-a` |
| 4           | Mumie mit 565−1, 585−1, 626+2 | `mw-c22-floodgate-pilot-20261128-b` |

Die drei vollständigen 45er-Listen, der gemeinsame normale Runner
„R&D Express – Switchyard“, beide Varianten, die beiden Originalseeds,
Discoveryausschlüsse, das unveränderte Formatprofil, `maxActions: 2000`,
`current_candidate`/`hard` und beide `*-ai-v1.4.2-normal`-Profile stammen
unverändert aus dem Original- und P8-Assignment. Flutschott bleibt Revision
`a17be86c-38b8-4b04-84d2-ba6ea5c03082`, Autorenhash
`e3c7b67f7de4d515f27faff2ee9ca4a3861d0835e87cd6c17bea3403be8933dd`.
Der C22-Vertrag M1–M10 bleibt bytegleich mit SHA-256
`876ba41449b30dfa5e0b7927a45f67e59f9dc6759c7f7b3b650eef9b86bfd3eb`.

Gegenüber dem zuletzt ausgeführten P8-Aufbau ändern sich ausschließlich die
Assignmentfelder `jobId`, `question` und `sourceManifest`. Die daraus
erzeugten immutable Snapshot-IDs und Deckhashes wechseln wegen der neuen
Jobbindung; ihre fachlichen Deckkörper bleiben identisch. Der neue gemeinsame
Quellstand enthält die seit P8 eingefrorenen P9-/P10-Fähigkeiten und den
separat angenommenen R3-Reservefix. Alle 5109 Produktquellen stimmen mit dem
R3-Freeze überein. Gegenüber P10-R2 betrifft der produktive Reservefix nur
die bestehende Funding-Bedingung des tatsächlichen Defenseowners, ergänzt um
Vertragspräzisierung und Native-Regression/Fixture. Einzelheiten und
Bytehashes stehen im gebundenen R3-Manifest. P10-R2 war kein freigegebener
Spielversuch; seine zurückgegebene Peerfassung bleibt ursprüngliche Evidence.

## Tatsächliche Nativeaufnahme und Simulation

Der bestehende Importindex von `@netgrid/cards` lädt CardSpec 626.
`@netgrid/cards/engine` projiziert ihre mechanische Implementierung in die
einzige Engine-Registry. Der normale Katalog leitet Unterstützung aus der
CardSpec und der echten Szenarioevidence
`data/scenarios/card-support-ai-supported-current.json` ab. Die generierten
Hints und der vorhandene Maintenance-Translator liefern die KI-Fakten.
Die Vorbereitung prüft tatsächliche `cardRulesFingerprint`,
`planningAnnotationsFingerprint` und `evidenceFingerprint` der geladenen
Hintprojektion; sie erzeugt keine Ersatzfingerprints.

Nur die Kindumgebung der isolierten Vorbereitung beziehungsweise Simulation
setzt `NETGRID_ENABLE_TEST_CARDS=true` und
`NETGRID_RUNTIME_PROFILE=development`. Der normale Pool ohne Testset schließt
626 weiterhin aus. `validateAssignmentDecks` ergänzt nur die ausdrücklich
gebundene Testkarte im unveränderten Format. Keine Mockregistry oder neue
Chooserinstanz wird eingeführt. Der unveränderte Adapter
`scripts/run-set-design-playtest.ts` ruft
`packages/ai/src/product-simulation.ts#simulateAiGame` mit den echten
Decksnapshots, Profilen und `diagnosticAppliedActionCapture` auf. Sämtliche
Workspaceabhängigkeiten müssen in diesen eigenen Checkout auflösen.

## Vorbereitung und spätere Einmalfreigabe

Die ignorierten, lokal benötigten Eingaben liegen unter
`data/local/c22-p10-r3-four-game-preparation-r2/`. `input-provenance.json` bindet
jede Kopie an Originalpfad, Bytezahl und SHA-256 sowie jeden aus dem
R3-Archiv materialisierten Quellenmember an dessen Archivhash. Alle 5139
ZIP-Member werden physisch geprüft. Die 1107 geschützten Originalnachweise
werden read-only gegen ihre gebundene Inventarliste geprüft. Es werden keine
alten Reservierungen, RunStates oder Tracepräfixe kopiert.

Das neue Assignment, die Decksnapshots, SourceManifest, vollständige
`source-snapshot.tar.gz` und der Preflight liegen lokal unter
`docs/Berichte/Setdesign-Floodgate-Maintenance-Countertrial-P10-R3-Reservefix-R2-2026-11-29/`.
`review-handoff.json` führt die endgültigen Hashes und den Vorbereitungscommit.
Der vollständige Archiveinhalt wird ausgelesen und gegen sämtliche Memberhashes
geprüft. Vor einem tatsächlichen Start wiederholt der Starter die
Quellen-, Preservation-, Deck- und Nativeprüfung.

Ein prüfender Aufruf ohne Spiel oder Registryzugriff lautet im eigenen
Checkout:

```powershell
./scripts/start-c22-p10-r3-countertrial.ps1 -PreflightOnly
```

Der fokussierte Datumstest lautet:

```powershell
./scripts/test-c22-p10-r3-admission-expiry.ps1
```

Der tatsächliche Start benötigt eine neue Datei
`netgrid.c22-p10-r3-countertrial-admission.v1` mit
`decision: released_for_exact_single_job`, `approvedBy: /root`,
`operator: /root/studio_qualitaet`, diesem Job, `expectedGames: 4`,
`preflightSHA256`, `assignmentSHA256`, `sourceManifestSHA256`,
`acceptedFreezeSHA256`, `acceptedPeerSHA256`, `preparationCommit`, einem
zukünftigen `expiresAt`, dem ausdrücklich benannten absoluten `registryPath`,
`allowResume: false` und `allowAdditionalGames: false`.

`serialRegistryWindow` bindet einen neuen absoluten Dateipfad und dessen
SHA-256. Diese Fensterdatei benötigt `decision: released_for_single_job`,
denselben Job, Operator und Registrypfad,
`previousConflictingJobsClosed: true` und `priorReservationReused: false`.
Beide Dateien werden erst nach Rootreview und durch den zuständigen Operator
konkret erstellt. Vorbereitungsdateien enthalten keine synthetische Freigabe.

```powershell
./scripts/start-c22-p10-r3-countertrial.ps1 -AdmissionPath <neue-geprüfte-Freigabe.json> -RegistryPath <ausdrücklich-freigegebene-zentrale-Registry.sqlite>
```

Der Starter erzeugt vor dem ersten Kindprozess atomar `start-attempt.json`.
Jeder Wiederaufruf scheitert danach geschlossen. Er startet genau den
unveränderten Adapter, der erst dann den neuen Job und zwei neue Paarungen
reserviert, alle vier Spiele seriell ausführt, echte Captures und Replay
auditiert und seine eigenen Ergebnisse samt Backup über die bestehende
Registry-CLI abschließt. Keine Server, Ports oder Matchdatenbank sind für
diesen In-Process-Simulationspfad nötig.

## Auswertung und Stopp

Vier reguläre, vollständig auditierte Spiele, Replay/StateHash und null
Illegalitäts-, Laufzeitfehler-, Fallback- und Timeoutmarker sind der technische
Abschluss. Angebote und tatsächliche 626-Aktionen samt Wirkung werden getrennt
von Deckanwesenheit betrachtet. Die ursprünglichen unvollständigen Versuche
bleiben ihrem damaligen Stand zugeordnet. Gleiche Seeds begründen nach
abweichenden Pfaden keine identischen späteren Zufallsziehungen.

Ein echter Fehler oder ein Aktionslimit hält diesen einen Versuch diagnostisch;
Originale, Simulationsergebnis und Tracepräfix bleiben erhalten. Kein
Ersatzseed, automatisches Resume oder Folgelauf. Der Operator prüft dann den
gebundenen Fehler und schließt ausschließlich eigene Reservierungen ehrlich
ab, mit Registry-/Backupnachweis. Omni-Empfängerbewertung bei normalem Cash
8/9/10, mehrere eigene ungerezzte Ziel-ICE und andere nicht zertifizierte
Familien bleiben ausdrücklich offen. Vier Pilotspiele ergeben keine Balance-,
Set-, Pool- oder allgemeine Simulationsfreigabe.
