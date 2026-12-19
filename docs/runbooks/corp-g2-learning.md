# NETGRID: Lernende Corporation, Generation 2

Der [Arbeitsplan nach DOT-001](../architecture/ai/corp-learning-plan.md)
führt den aktuellen Stand. Die Reproduktionsbefehle auf dieser Seite
gehören zur früheren ICE-Serie. Der Ablauf der Fortwahl-Serie steht
im [separaten Runbook in PR #48](https://github.com/LevelX2/NETGRID/blob/29455f3f2675ffaa8a44415cfbc9204a7c5a26a8/docs/runbooks/corp-g2-fortwahl-pilot.md).

**Keine Modellaktivierung.** Die
[Fortwahl und die Bewertung von HQ-Druck](../architecture/ai/corp-plan-contracts.md#blockierter-standort-und-verdeckte-runner-ressourcen)
gelten im regulären Spiel. Die [zusätzlichen ICE-Angebote für Zentralen](../architecture/ai/corp-plan-contracts.md#vertrag-für-zusätzliche-planvarianten)
werden im Simulator über `defenseVariants` zugeschaltet. G2 verwendet
sie sowohl für die Referenz B als auch für C. Ihr Einfluss allein belegt
keine Lernwirkung.

Die 13 abgeschlossenen Pilotstarts gehören zur unten genannten empirischen
Basis. Für ihre Fortsetzung den ursprünglichen Stand aus dem privaten
Reproduktionspatch in einem eigenen Checkout herstellen. Der Controller
prüft die Git-Bäume von `packages`, `data` und die Lockdatei. Die neue
Fortwahl ändert die möglichen Entscheidungen. Ein Versuch mit dieser
Fassung braucht eine eigene Bindung und getrennte Ergebnisse.

## Sicherungen durch Dot

Für Pilot und Training gilt die [öffentliche Sicherung im Draft-PR](corp-g2-dot-sicherung.md).
Dot sichert den geprüften Ausgangsstand, danach spätestens alle fünf
abgeschlossenen Starts sowie vor einer Pause oder einem Phasenwechsel.
Die unabhängige Prüfung bleibt auch nach dem Modell-Freeze privat.
Der PR überträgt die freigegebenen Trainingsdaten. Für die Wiederaufnahme
benötigt der bisherige G2-Controller zusätzlich die getrennt aufbewahrten
Originaldateien der Serie.

## Reproduktion und Ablagen

Basis `8ddc8722618300180bcd44b3a3499eef849d2aac`, mit freigegebenem
ICE-Patch ergibt `git write-tree` den Baum
`eb41b45c2ca17a0a7bb88fedc594495a32dab3a4`. Die ursprünglichen
Manifeste, Modelle und Resultate aus PR #33 oder PR #38 bleiben unverändert.
Nur Node v24.24.0, pnpm 10.33.2 und der gebundene Lockfile werden für die
empirische Serie verwendet. Die G2-Skripte gehören zum offline laufenden
Experiment, nicht zur produktiven Wahl.

Für die private Ablage und ihre vier Dateisystemtests wird ein
POSIX-Dateisystem mit prüfbaren Zugriffsrechten, Hardlinks und
`fsync` für Verzeichnisse benötigt. Unter nativem Windows kann Node die
geforderten Unix-Rechte nicht bestätigen. In diesem Fall lehnt die Ablage
das Verzeichnis mit `storage:directory_not_private` ab. Spiele im Speicher
prüfen die Planwahl und das Replay unabhängig von der Ablage.

Der private Arbeitsordner ist ein absoluter Pfad außerhalb des Git-
Checkouts, mit Modus 0700 und Dateien mit Modus 0600. Vor `seal` kommen
die privaten Deckfamilien (`family-plan.json`), der deterministische
Entwicklungsplan (`development-starts.json`) und die verschlüsselte
Datei `external-seal.json` dorthin. Der Öffnungsschlüssel ist **getrennt**
abgelegt und steht erst nach dem Modell-Freeze und der technischen
Nullkontrolle dem Auswertungsschritt zur Verfügung. Der gemischte
Deckplan und die versiegelte Prüfung bleiben in der privaten Übergabe.
Nur die geprüfte Auswahl für den Sicherungs-PR verlässt den Arbeitsordner.

```sh
corepack pnpm install --frozen-lockfile
node --import tsx --test --test-concurrency=1 scripts/corp-g2-*.test.mts
corepack pnpm exec tsc -p scripts/tsconfig.corp-g2.json
node --import tsx scripts/corp-g2-run.mts seal "$PRIVAT"
node --import tsx scripts/corp-g2-run.mts book-diagnostics "$PRIVAT" "$PRIVAT/diagnostic-accounting.json"
node --import tsx scripts/corp-g2-run.mts pilot "$PRIVAT" base 1 5
node --import tsx scripts/corp-g2-run.mts status "$PRIVAT"
```

Die letzte Zahl begrenzt den Pilotblock auf die ersten fünf Starts.
Nach bestätigter Sicherung folgen für diesen Block die Grenzen 10, 15 und 20.
Bei Wiederaufnahme abweichender Zwischenstände die nächste Grenze vom
tatsächlich gesicherten Stand aus bestimmen.

Pilotblöcke 1–4 enthalten je 20 Ursprünge und je zehn mit einem bzw.
zwei Gegenwegen. Nur bei vorab zulässiger Ergänzung folgen die reservierten
Blocks 5–6 mit `reserve` statt `base`. Wiederaufnahme desselben Blocks
überspringt gespeicherte finale Versuche. Eine offene Reservierung darf
erst nach bestätigtem Worker-Stopp mit `recover ... confirmed-no-worker`
behandelt werden. Ein bereits atomar gesichertes Ergebnis wird dann nicht
nochmals gespielt. Bei einem tatsächlich getrennten neu eingelesenen
privaten Ordner prüfen `restore ... stamp` die Prüfsummen, Replays und
neu berechneten Aggregate. Bestätige die Vergleichbarkeit mit dem
ursprünglichen Stand und übernimm dessen Prüfbeleg vor der Budgetfreigabe.
Die simulierten Partien arbeiten einzeln mit 420 Sekunden und 600
Aktionen; ein Aktionslimit liefert keinen Sieger. Es gibt keinen
einfacheren Ersatz-Seed. Das kumulierte Limit beträgt 100 Worker-Stunden.

Nach erfülltem Piloten und Restore: `budget` vor der Hauptserie.
`training "$PRIVAT" R` führt eine genehmigte 120er-Runde R aus (optional
einen globalen Block als weiteres Argument). Nach den eingeplanten
Runden erstellt `fit` die gruppierte interne Validierung und nur bei
Erfüllung der Informationsgrenze das eingefrorene lineare L1/L2-Modell.
`control` prüft C mit Einfluss null gegen B. Erst danach kann `external`
mit dem privaten Vault-Schlüssel starten, und `compare` berechnet die
gepaarten Auswertungen ohne automatisch eine Einsatzfreigabe abzuleiten.

## Auswahllogik und Grenzen

A ist reguläres Spiel; B und C teilen die deterministische Referenz und
deren Angebotsbildung, inklusive des gesonderten Flags für vorhandene
zusätzliche ICE-Angebote. C ist B mit dem manifestgebundenen linearen
Zusatz; der unabhängige Vergleich benutzt keine erzwungene Aktion.
G2 zählt das historische Filterergebnis mit, trennt aber tatsächliche
Wertungen, Planbindung, Vorhersage, Preis/Reserve und die beobachtete
Fortsetzung. Fehlende Vorschauen sind unbekannt. Wie in G1 erhält bei
mindestens einem unvollständigen Angebot das gesamte Fenster nur die
deterministischen Referenzwerte. Kein Nachherbefund ist ein Merkmal.

Pilot und Training untersuchen je Ursprung höchstens ein vorab
selektiertes freies Fenster. Bei zwei Wegen werden unterschiedliche
Rollen und Ziele nur gewählt, wenn sich die ausführbaren ersten Befehle
wirklich unterscheiden. Der Vergleich nutzt die native Engine, exakt
aktuelle Bindungen und ein identisches Präfix einschließlich Eingabe,
LegalActions, Zufall und Zustandskette. Für einen nicht ausgeführten
Gegenweg wird kein Label erzeugt. Die spätere unabhängige Stärkeprobe
ist nach Deckfamilie beider Seiten getrennt und verwendet gepaarte Spiele.

Ein beobachteter Run-Stopp nach einem ICE-Einbau beweist nicht von sich aus,
dass dieses ICE den Stopp kausal bewirkte. Beim ersten tatsächlich
abweichenden Befehl enden gemeinsame Präfixaussagen; spätere Stellungen
sind andere Verläufe. Ein unter Ressourcenlimit oder mit zu wenig
informativen Ursprüngen beendeter Lauf ist kein Siegbeleg.
