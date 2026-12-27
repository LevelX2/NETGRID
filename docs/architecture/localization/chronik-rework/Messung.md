# Vergleichsproben für die Spielchronik

**CHR-01b.** Ausgangsstand `de6883531c` mit unverändertem Produktcode von `9414023c88`. Die [Migrationskarte](Migrationskarte.md) führt Erzeuger, Verbraucher und Gegenfälle. Vor CHR-15 denselben Ablauf am geprüften Endstand wiederholen. Die Zahlen beschreiben begrenzte Stichproben auf diesem Windows-Rechner.

## Verfahren

Node 24.22.3, pnpm 10.33.2, Vitest 4.1.12, ein Worker. Im Web-Worktree nach [Testregeln](../../../runbooks/testing.md) ausführen. Für den Sockettest zuerst zwei freie, von 3100 und 8787 verschiedene Ports prüfen. Beispiel mit freiem 48237 und 48238 in einem eigenen Prozess nur für die Messung. Der Client ist ein Node-WebSocket ohne Browser. Die Tests verwenden InMemoryMatchStorage und simulierte Sitzungen.

```powershell
$probe = Join-Path (Get-Location) ('docs/Berichte/Chronik-Rework/Probe-' + [guid]::NewGuid().ToString('N'))
if (Test-Path -LiteralPath $probe) { throw 'Testpfad belegt' }
$env:NETGRID_SQLITE_STORAGE_PATH = Join-Path $probe 'matches.sqlite'
$env:NETGRID_ACCOUNT_SQLITE_PATH = Join-Path $probe 'accounts.sqlite'
$env:NETGRID_DEPLOYMENT_PROFILE = 'local'
$env:NETGRID_PUBLIC_HOST = '127.0.0.1'
$env:NETGRID_WEB_BASE_URL = 'http://127.0.0.1:48237'
$env:NETGRID_SERVER_BASE_URL = 'http://127.0.0.1:48238'
$env:NEXT_PUBLIC_NETGRID_SERVER_URL = $env:NETGRID_SERVER_BASE_URL
$env:NETGRID_ALLOWED_ORIGINS = $env:NETGRID_WEB_BASE_URL
$env:NETGRID_CHRONICLE_MEASURE = '1'
foreach ($port in @(48237,48238)) {
  $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port)
  try { $listener.Start() } finally { $listener.Stop() }
}
corepack pnpm --filter @netgrid/server exec vitest run src/match-join-contract.test.ts -t 'binds numeric HTTP' --maxWorkers=1 --reporter=verbose --silent=false --disableConsoleIntercept
corepack pnpm --filter @netgrid/web exec vitest run features/chronicle/chronicle-measurement.test.tsx --maxWorkers=1 --reporter=verbose --silent=false --disableConsoleIntercept
```

## Empfangenes JSON

In `match-join-contract.test.ts` misst CHR_TRANSFER die UTF-8-Bytes des empfangenen, dekomprimierten Nachrichtentextes ohne WebSocket-Header. Runner im festen Szenario authenticated-join, Hand behalten, nach dem Setup einen automatischen Korp-Schritt auslösen und Vollstand anfordern. Je ein Lauf mit und ohne stateDeltaVersion 1. Keine Hochrechnung auf eine Partie.

| Empfang | Enthaltene Ereignisse | Ohne Opt-in, Bytes | Mit Opt-in, Bytes |
|---|---:|---:|---:|
| Erstbeitritt | 1 | 7197 | 7197 |
| Unverändert nach abgewiesener Auswahl | 1 | 7197 | 7197 |
| Beide Startentscheidungen abgeschlossen | 3 | 9746 | 9746 |
| Einzelaktion als Chronikdelta bzw. View-Delta V1 | 1 neu | 7990 | 3695 |
| Erneuter Vollstand nach derselben Aktion | 4 | 12220 | 12220 |

Beide rekonstruierten Zustände stimmten mit dem jeweiligen Vollstand überein. Auch der neue Socket erhielt die gleiche Spielersicht. Seine Nachricht ist nicht Teil der Größenmessung. Die unterschiedlichen Deltagrößen gehören zum Ausgangsstand. Ein Nutzen der Umstellung lässt sich daraus noch nicht ableiten.

## Native Szenarien und Darstellung

`chronicle-measurement.test.tsx` startet jeweils unmittelbar vor der Aktion. Zwei Archiv-Runs bei zwei Credits und null Klicks, Angel mit Thane Kent und zwei HQ-Karten, Katalog mit zwei Funden und anschließender Pico-Installation. Replay ab demselben Ausgangszustand mit internem Endhashvergleich. Gemessen wird die jeweilige Ereignisfolge aus getPlayerView ohne vorherige Züge. JSON-Bytes hier betreffen ausschließlich das Ereignisarray der Engine-Sicht. Der Transportversuch oben verwendet einen anderen Verlauf.

Deutsch, UTC, Textkarte, vollständiger Modus, geladene öffentliche Kartenangaben, keine nachgeladenen Details. Nach fünf Aufwärmaufrufen jeweils 31 Einzelaufrufe mit performance.now, je Minimum / Median / Maximum in Millisekunden. Plan umfasst nur `chronicleEventProjectionPlan`. Panel umfasst den gesamten statischen React-Aufruf einschließlich Projektion, Lokalisierung und Markup. Die Werte werden nicht addiert. Browserlayout, Netzwerk und Serverlast sind darin nicht enthalten.

| Szenario | Sicht | Ereignisse | JSON-Bytes | Plan in ms | Panel in ms |
|---|---|---:|---:|---|---|
| Aubrey | Runner | 3 | 2307 | 0.0031 / 0.0034 / 0.0100 | 2.9700 / 3.3066 / 5.5453 |
| Aubrey | Korp | 3 | 2307 | 0.0031 / 0.0034 / 0.0248 | 3.0120 / 3.2388 / 3.7293 |
| Angel | Runner | 3 | 2391 | 0.0107 / 0.0111 / 0.0237 | 1.9803 / 2.2773 / 4.6581 |
| Angel | Korp | 3 | 2391 | 0.0105 / 0.0113 / 0.0308 | 2.0652 / 2.2220 / 3.5790 |
| Katalog | Runner | 3 | 3615 | 0.0137 / 0.0141 / 0.0436 | 2.1250 / 2.3533 / 3.4543 |
| Katalog | Korp | 3 | 3615 | 0.0135 / 0.0140 / 0.0346 | 2.1539 / 2.4141 / 3.5086 |

## Struktureller Ausgangsbestand

Im Verzeichnis `apps/web/features/chronicle/model` liegen 120 TypeScript-Dateien ohne Tests. In 29 davon findet sich das Suchmuster `\bdescription\s*[:=]`. Die Liste BASE_DETAIL_PRESENTERS hat 88 Verweise auf Funktionen mit Endung Detail. Die drei Chronicle-Namensräume enthalten je 1463 Zeichenketten, davon je 1165 unter details. Reproduzierbar im Repository-Stamm mit Node in PowerShell.

```powershell
node -e "const fs=require('node:fs');const leaves=v=>typeof v==='string'?1:Object.values(v).reduce((a,b)=>a+leaves(b),0); for (const locale of ['de','en','fr']){const c=JSON.parse(fs.readFileSync('apps/web/messages/'+locale+'.json','utf8')).Chronicle;console.log(locale,leaves(c),leaves(c.details))};const m='apps/web/features/chronicle/model/';const files=fs.readdirSync(m,{recursive:true}).filter(x=>x.endsWith('.ts')&&!x.includes('.test.'));console.log('model',files.length,'description',files.filter(x=>/\bdescription\s*[:=]/.test(fs.readFileSync(m+x,'utf8'))).length);const content=fs.readFileSync(m+'event-detail.ts','utf8');const list=content.split(')[] = [')[1]?.split('];')[0];console.log('detail',list?.match(/\b\w+Detail\b/g)?.length);"
```

Die Zählung beschreibt den Zuschnitt, keine Qualitätsgrenze. Bei entferntem Dispatcher dessen Nachfolger getrennt erfassen. Bei 14b in der Panelprobe lediglich die entfallende Modusangabe entfernen, bei Verlagerung der Projektion dieselbe fachliche Teilstrecke messen und einen veränderten Umfang kenntlich machen.

## Noch offene Prüfschritte

Die folgende Auswahl nennt Einstiege und notwendige Ergänzungen, keine bereits erbrachten Familiennachweise. Pro Zeile gelten die zugehörigen Quellen, Erzeuger, erwarteten Ergebnisse und Sichtproben der Migrationskarte. Pfade relativ zu `apps/web/app` (A), `apps/web/features/chronicle` (C) oder `apps/server/src` (S), jeweils mit der vorhandenen Endung .test.ts oder .test.tsx. Nur betroffene Fälle aus großen Dateien wählen. Die Reihenfolge und Abhängigkeiten folgen dem [Umsetzungsplan](Umsetzungsplan.md). Für die geteilten Schritte gilt jeweils die vorhergehende Abnahme. Jeder Schritt erhält vor dem Commit sein eigenes Review. Neue fachlich unabhängige Wege bei Entdeckung einzeln ergänzen.

| CHR | Direkte Einstiege und zu ergänzender Nachweis |
|---|---|
| 02a | S chronicle-turn-context, C chrysalid-matrix-aubrey-run-pair. Kontext ab Präfix und gerendertes Einklappen nach echter Zahlung, Abwurf und Folgewirkung. |
| 02b | C chronicle-run-group-icons, chronicle-jack-out, A chronicle-system-grouping. Schalter mit und ohne Run, Sprachwechsel, Katalog und Klappschlüssel. |
| 03a | C chronicle-forced-rez, A action-cues. Doppelte Einzelschritte, Widerspruch und wiederverwendete Nummer. |
| 03b | A chronicle-visitor-transfer, maintenance-window-security-pays-chronicle, chronicle-choice-progress. C3/C4 vor dritter Familie mit zwei Starts, Verschachtelung und getrennten Folgekennungen. |
| 03c | S event-projection, spectator-view, match-join-contract und Web features/match-session/match-transport-connection. Zwillinge, beide Deltas, Zuschauer, Undo, Reconnect und Replay. Etappenreview ab Basis. |
| 04a | A rip-interface-upgrade-chronicle, C chronicle-sibyl-payment. Pool, Karte, Marker und verdeckte Quellen gegen echte Abbuchung. |
| 04b | A rip-wutech-memory-prototype-chronicle, C chrysalid-matrix-insider-trading und chrysalid-matrix-vid-rights. Saldo plus Tausch synthetisch und zwei unabhängige Gewinne. |
| 05a | Vorgezogen für 05a.1 C chronicle-withdrawal-window und die Gewinnfälle. Für die Gesamtabnahme C chronicle-detail-composition, chronicle-merged-outcomes, A chronicle-resolved-choices. Pilotproben aus D zu Zusatzfolgen und Fenstern gezielt übernehmen. |
| 05b | A rip-angel-gibson-chronicle und native HQ-Inspektion. 0/1/2, private Wahl und Bestätigung bei rollendem Fenster. |
| 05c | A spare-parts-catalogue und tests/maintenance-window/spare-parts-catalogue/engine.test.ts. Zwei Funde und Pico, C2/C5, Etappenreview seit 03c. |
| 06a | A chronicle-stack-search. Weitere Suchmengen, privater Rest, kein Fund. |
| 06b | A hardware-reveal-chronicle, chronicle-choice-progress. Vorzeigen gegen private Durchsicht, Mischen und Unterbrechung. |
| 07a | A spare-parts-catalogue, genannter Parametersatz ohne Vorzeigen, öffentliche Bewegung und gezahlter Preis. |
| 07b | A program-install-memory-chronicle, program-reserve-presentation. Speicherfreigabe, Ersatz, Verzicht. |
| 07c | A fort-trash-protection-chronicle, access-program-trash-chronicle. Ersetzung, Reaktion, Kontrollwechsel. |
| 08a | C chronicle-mw-counter-bypass. Betrachterabhängige Referenz, Mutation neben Auszahlung, mehrfaches Ziel. |
| 08b | C chrysalid-matrix-selective-virus-removal, A chronicle (purgedCounterSummary). Teilentfernung und Reihenfolge der ausgesetzten Aktionen. |
| 09a | C chronicle-runner-draw, A first-damage-draw-presentation. Teilmenge, Ersatz und Unterbrechung. |
| 09b | A hand-discard-presentation, corp-hand-discard-presentation. Öffentliche und private Ablage, später Zugabschluss. |
| 10a | A prevention-draw-outcomes-chronicle, C chronicle-rip-unpreventable-damage. Verbrauchten Schutz und Rest an der Quelle prüfen. |
| 10b | A rip-damage-control-center-chronicle und Zugriffsprobe mit Folgereaktion. |
| 11 | A activated-tag-removal-presentation, prevention-draw-outcomes-chronicle. Gewinn, Kosten, Schutz, freiwilliger Verzicht und Endbestand. |
| 12 | C chrysalid-matrix-vid-rights. Tausch beider Richtungen, Null und unabhängige Mutation. |
| 12.1 | C chronicle-run-lock, chronicle-run-group-icons, chronicle-jack-out. Zwei Ausführungen, Status und Umleitung. |
| 12.2 | A blink-chronicle, C chronicle-forced-rez. Position, Brecherpreis, gewählte und tatsächlich ausgeführte Subroutinen. |
| 12.3 | A chronicle-access-source-visibility, rip-rd-access-shunt-chronicle. Private Alternative und tatsächliches Zugriffsziel. |
| 12.4 | A chronicle-localization (Corporate Downsizing), C chronicle-rd-agenda-tooltip. Wertung, Raub, Tausch und Reaktion. |
| 12.5 | A maintenance-audit-native-chronicle, turn-start-order-chronicle, C turn-start-income. Wartungsabschluss und Quellenreihenfolge. |
| 12.6 | A barn-owl-chronicle. Trace, verdeckte Gebote, Link, Gegen-Trace und Ergebnis. |
| 12.7 | A chronicle-choice-progress, chronicle-resolved-choices. Wahl mit gleichzeitigem Abschluss und neuem Fenster, Abbruch, Würfel und verdeckte Beträge. |
| 12.8 | A chronicle (time_expired), chronicle-system-grouping. Start, Zeitablauf ohne Versionssprung, Schuld und Ende. |
| 12.9 | Vorgezogen für 12.9a/b A chronicle-detail-localization (358, 416–418), an-open-tab-presentation und action-cues. Für 12.9c auch C chronicle-actor-prefix und betroffene Auswahlfilter. Direkte deutsche und übersetzte Aufrufe mit gleichem Ergebnis, keine textgesteuerte Klassifizierung. |
| 13 | A chronicle-detail-localization, chronicle-localization. Sprachschlüssel, Grammatik und natürliche Mengen in drei Sprachen. |
| 14a | C chronicle-card-references, tests/e2e/chronicle-tooltip-interactions.spec.ts. Stummer Firefox, Live und Replay, Leseposition und Fokus. Unabhängige Vollständigkeitsprüfung vor 14b. |
| 14b | S account-ui-preferences, Web features/replay/replay-board-settings und betroffene Bedienproben aus 14a. Einzelansicht bei erhaltener Breite und unabhängigen Einstellungen. |
| 15 | Bestand und Fachzuordnung unabhängig neu erheben. Messungen und direkt betroffene Gegenfälle wiederholen, Überschneidungen mit aktuellem main dokumentieren, Abschlussreview. |
