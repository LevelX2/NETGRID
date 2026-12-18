# NETGRID: Lernende Corporation, Generation 2

**Keine Modellaktivierung.** Der reguläre Betrieb, die Runner-KI und die
Engine bleiben unverändert. Der freigegebene ICE-Patch gehört zur
eingefrorenen empirischen Basis; Plus/Minus-Beobachtungen werden ihm nicht
als Lernwirkung zugerechnet. Der GitHub-Integrationsstand wird getrennt
vom experimentellen Stand dokumentiert.

## Reproduktion und Ablagen

Basis `8ddc8722618300180bcd44b3a3499eef849d2aac`, mit freigegebenem
ICE-Patch ergibt `git write-tree` den Baum
`eb41b45c2ca17a0a7bb88fedc594495a32dab3a4`. Die ursprünglichen
Manifeste, Modelle und Resultate aus PR #33 oder PR #38 bleiben unverändert.
Nur Node v24.24.0, pnpm 10.33.2 und der gebundene Lockfile werden für die
empirische Serie verwendet. Die G2-Skripte gehören zum offline laufenden
Experiment, nicht zur produktiven Wahl.

Der private Arbeitsordner ist ein absoluter Pfad außerhalb des Git-
Checkouts, mit Modus 0700 und Dateien mit Modus 0600. Vor `seal` kommen
die privaten Deckfamilien (`family-plan.json`), der deterministische
Entwicklungsplan (`development-starts.json`) und die verschlüsselte
Datei `external-seal.json` dorthin. Der Öffnungsschlüssel ist **getrennt**
abgelegt und steht erst nach dem Modell-Freeze und der technischen
Nullkontrolle dem Auswertungsschritt zu Verfügung. Die privaten
Dateien sind Teil der autorisierten direkten Übergabe, nicht des PR.

```sh
corepack pnpm install --frozen-lockfile
node --import tsx --test --test-concurrency=1 scripts/corp-g2-*.test.mts
corepack pnpm exec tsc -p scripts/tsconfig.corp-g2.json
node --import tsx scripts/corp-g2-run.mts seal "$PRIVAT"
node --import tsx scripts/corp-g2-run.mts book-diagnostics "$PRIVAT" "$PRIVAT/diagnostic-accounting.json"
node --import tsx scripts/corp-g2-run.mts pilot "$PRIVAT" base 1
node --import tsx scripts/corp-g2-run.mts status "$PRIVAT"
```

Pilot-Blocks 1–4 enthalten je 20 Ursprünge und je zehn mit einem bzw.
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
