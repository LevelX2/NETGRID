# Vergleichsproben für die Spielchronik

**CHR-01b.** Ausgangsstand `de6883531c` mit unverändertem Produktcode von `9414023c88`. Das [Chronik-Rework](Projektblatt.md) führt den aktuellen Projektstand; die [Migrationskarte](Migrationskarte.md) führt Erzeuger, Verbraucher und Gegenfälle. Vor CHR-15 denselben Ablauf am geprüften Endstand wiederholen. Die Zahlen beschreiben begrenzte Stichproben auf diesem Windows-Rechner.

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

## Weiterführende Prüfung

Der aktuelle Stand und die Paketfolge stehen im [Chronik-Rework](Projektblatt.md).
Die [Prüfeinstiege je Familie](Migrationskarte.md#prüfeinstiege-je-familie)
erhalten die konkreten Testzugänge. Deren Nennung ist kein offener Status
und kein abgeschlossener Nachweis; die jeweilige Teilabnahme führt die Karte.


### Kontextweiterleitung der Stack-Inspektion (30.12.2026)

Die lokal abgenommene N1-Fassung ändert 30 Produktpfade (+387/−115),
5 Test-/Fixturepfade (+201/−5); Dokumentation wird getrennt gezählt.
Das Web-Chronikmodell ist unverändert. Die vollständige lokale Zählung
bestätigt 138 TS/TSX-Dateien ohne Tests und 27.113 physische Zeilen,
weiterhin +1.436 gegenüber ursprünglich 25.677. Keine Gesamtreduktion.

Codex: 64 native Enginevarianten, 14 ausgewählte Installations-/Fortsetzungsfälle,
4 Viacox-Grants und 2 Rootfälle grün (84 unterschiedliche Varianten).
45 explizite strikte Roots samt 2.464 Programm-/Typdateien: 0 Diagnosen.
Die zuvor roten beiden Hijack→Pico-Fälle sind mit tatsächlichem Preis,
privater Fortsetzung, Sichtschutz und Replay grün. Unabhängige Produkt-
und Testreviews bestanden. Kein breiter Lauf; öffentliche Inspektionsbelege
und die sichtbare Familienabnahme folgen separat.


### Öffentliche Belege der Stack-Inspektion (CHR-06b.1b, abgenommen)

Feste Paketbasis `42e8619f396d62668b92415ca8e448d71d915288`. N2 mit enger
lokaler Faktenbindungskorrektur erhält die bestehende Web-Faltung nur an
positiv bestätigten aufeinanderfolgenden Shared-Schritten. Fehlende oder
widersprüchliche Folgebelege erteilen keine Faltungsfreigabe. Die neue
Mischabschluss-Gegenprobe war vor der lokalen Korrektur rot; danach bestehen
die sieben direkt betroffenen Webfälle. 28 strikte Roots samt 3.544
Programm-/Typdateien einschließlich 18 JSON-Dateien: 0 Diagnosen.

Die 133 Engine-/Shared-/Katalognachweise (55/68/10) werden anhand exakt
unveränderter 22 Diff-Pfade gebunden wiederverwendet, nicht erneut ausgeführt.
Die kontrollierte Doppel-Owner-Probe bleibt vom gespielten Ablauf getrennt;
der synthetische On-play-Parameter ist keine weitere aktuelle CardSpec.
Keine Performance-, Browser- oder vollständige sichtbare Familienabnahme.

Auf der festen Paketbasis: 138 Modell-TS/TSX-Dateien ohne Tests, 27.225
physische Zeilen (+112 gegenüber 27.113; +1.548 gegenüber ursprünglich 25.677).
N2 selbst hatte 27.224 Zeilen; die lokale Prädikatskorrektur ergänzt eine.
Paketdiff gegen die feste Basis: 21 Produktpfade +376/−52, sechs Testpfade
+358/−10; drei Dokumentationspfade werden getrennt im Git-Diff geführt. Zusätzliche
Änderungen aus main sind beim Integrationsvergleich gesondert auszuweisen.
Nach Abgleich mit main `39a81b67ff983fe7996d00baf6dac19be84300d9`:
138 Modelldateien/27.241 Zeilen. Die zusätzlichen 16 Produktzeilen und 341
Testzeilen der Agenda-Gewinnchronik stammen unabhängig aus main; b bleibt
bei +112 Modellzeilen. Keine Gesamtreduktion und keine Verlagerung als Einsparung. Die vollständige
gemeinsame Familien-Ergebnisliste ist mit c nachgewiesen.


### Gemeinsame Stack-Inspektionsliste (CHR-06b.1c, N2 abgenommen)

Feste Paketbasis `6391c4b44001044970b60d5ee1118ce02d8df523`, Original-
N2-Ergebnisbaum `24a10675b9b6af20ed012df495fc28cf24225a82`.
Codex hat 21 direkt betroffene Webfälle frisch ausgeführt: zwölf native und
neun kontrollierte synthetische Varianten. Alle grün. Die frühere kombinierte
Gegenprobe einer unabhängigen Aktionsmarke mit ungültigem Inspektionsbeleg ist
in DE/EN/FR grün; direkte Kontextordinal-Gegenproben verhindern erfundene oder
ersetzte Marken. Kontrollierte Kombinationen sind keine neuen nativen Partien.

Vier reale Profile mit nativen Aktionen/Choices, tatsächlichem Replay-Endhash,
öffentlichen Ereignissen und Panel-Markup in 27 Sprach-/Sicht-/Moduskombinationen.
Stock-Pico unverändert; zusätzliche Preis-/Cap-/On-play-Parameter synthetisch.
14 Engine-, drei Shared- und ein Katalognachweis aus N1 sind über 25
unveränderte Quellblobs gebunden wiederverwendet, nicht erneut ausgeführt.
Die 133 älteren Transport-/Faktenbelege werden nicht zur neuen Testzahl addiert.
Keine Browserbedienungs-, Gesamt- oder Performanceabnahme.

Der lokale TypeScript-API-Vergleich verwendet unveränderte strikte Weboptionen,
14 Fachroots und zwei vorhandene Deklarationen samt 3.641 Programmdateien.
Die ursprünglichen Git-Quellen werden ausschließlich im Baseline-Compilerhost
überlagert; der Produktworktree bleibt auf N2. Basis und Kandidat liefern exakt
dieselben zehn vorbestehenden TS2345-Diagnosen, keine neue Diagnose.
Dies ist kein global grüner Typecheck. Einzelheiten und Originale bleiben im
privaten gebundenen Abnahmejournal; kein breiter Paketlauf.

138 Modell-TS/TSX-Dateien ohne Tests: 27.241 → 27.229 physische Zeilen (−12).
Ausgang 25.677, weiterhin +1.552. Das gesamte Produkt wächst dagegen:
15 Produktpfade +198/−180, netto +18; zwei Testpfade +534/−138. Dokumentation
wird getrennt im Git-Diff geführt. Panel und Kataloge außerhalb des Modells
zählen zur Produktbilanz. Keine Gesamtreduktion und keine Verlagerung als Einsparung.


### Öffentliche Mehrfachfunde im bestehenden Suchprofil (CHR-06a.6, abgenommen)

Feste Basis `190e7d83833e07358cf76f9b74d889d2108ae792`, Baum
`fec016a9e5f093ded3a8c3758967fab7b739434c`. Keine Produktänderung.
Vier bestehende Engine-Fälle unverändert auf Basis grün; vier gezielte
Parameterfälle 0/1/2/3 mit tatsächlicher nativer Auswahl und Handbewegung,
einmaliger Zahlung/Mischen, Slot 7, öffentlichen Funddefinitionen und
Replay-Endhash grün. Leerer Fund darf den optionalen Offenlegungszähler
weglassen; die fachliche Ergebnismenge ist exakt null.

Webdatei: drei bisherige Sprachfälle auf Basis grün; sechs überarbeitete
Sprachfälle auf Kandidat grün. 4 Mengen × 3 Sprachen × 3 Sichten × 3 Modi
= 108 Kombinationen vollständiger Liste, Öffnung, Ausschnitt und Replay;
zusätzlich 27 Kombinationen zweier realer Ausspiele in derselben künstlichen
Partie mit kontrolliert ergänztem, klar getrenntem unabhängigem Effekt.
Strukturierte Ergebniszeilen und sichtbare Listenzeilen vergleichen
die tatsächlichen Funde samt Kopien und Preis exakt. Ausgeschnittener
Abschluss bleibt Einzelquittung ohne erfundene frühere Zahlung oder Marke.
Gezielte strikte Web- und Engine-Testroots: je 0 Diagnosen.

Die 25 Quellen des lokal abgenommenen CHR-06b.1c-N1/N2-Nachweises sind
gegen diese Basis exakt gebunden; die 18 damaligen Engine-/Shared-/
Katalogfälle bleiben historische Nachweise, nicht neu ausgeführte Tests.
Die gemeinsame Web-Konflikt-Testdatei ist zum früheren CHR-06a.1-N1-Baum
identisch; die damaligen Shared-Dateien sind inzwischen weiterentwickelt.
Daher wird aus dieser früheren Datei allein keine neue integrale Abnahme
abgeleitet. Unveränderte aktuell akzeptierte gemeinsame Owner nutzen die
bestehenden Prüfungen; detaillierter Blob-Abgleich im privaten Auftragsbericht.

Modell ohne Tests: 138 TS/TSX-Dateien, 27.229 → 27.229 physische Zeilen
(Δ0), gegenüber Ausgang 25.677 weiterhin +1.552. Produkt und Katalog
Δ0; zwei Testpfade, +179/−73 Zeilen, Dokumentation separat.
Unabhängige Etappenreviews und erneuter Engine-Typnachreview dokumentiert.
Codex hat vier neue native Enginefälle und sechs Webfälle am exakten gelieferten Baum frisch ausgeführt: alle grün. Zwei neue unabhängige rein lesende Fachreviews PASS. Die strikten Typnachweise der unveränderten Dot-Fassung sind wiederverwendet, keine zusätzlichen lokalen Typprüfungen. Browserbedienung und Gesamtabnahme weiterhin offen.

### Öffentliche Stackvorlage mit Installationsfortsetzung (CHR-06b.2, abgenommener Zuschnitt)

Feste Basis `ea2e6de7cc33b226d3152180b9cacb102fd90986`, Baum
`48b1121e0c424f5878e7f15b0daaa7e147c3e784`. Zwei gezielte native
Engine-Minimalverläufe (installierbar / nicht installierbar) grün, Replay-Endhash
identisch. Im selben synthetischen Ausgangsfall beide Spielersichten und
den tatsächlichen Server-Beobachter-Owner verglichen: Vorlagestart,
Korp-Bestätigung, echte Installation bzw. Nullabschluss, Quellen-/Mischbeleg
und unabhängige Cloak-Counterwirkung. Öffentlicher Replay-Verlauf gleich,
kein privater Choice-/Karteninstanzverweis im Beobachterereignis. Vorhandene
Schutz-, MU- und Webvarianten sind mit ihren Git-Blobs und SHA-256 gebunden,
nicht als neuer Lauf gezählt. Gezielter strikter TypeScript-Nachweis der
geänderten Fixture-Rückgabe und des Testroots samt Imports: 0 Diagnosen.
Codex: acht Enginefälle (zwei neue Minimalfälle, sechs direkt betroffene Fixture-Regressionen) und drei bestehende Web-Sprachgruppen frisch grün. Der unveränderte tatsächliche Server-Beobachter-Proof besteht lokal für dieselben zwei Minimalfälle; seine Ausgabe ist bytegleich zur Dot-Rückgabe. Zwei neue unabhängige Fachreviews PASS. Die unveränderten engen strikten Typnachweise der exakten Dot-Fassung werden wiederverwendet; kein neuer lokaler oder vollständiger Typecheck. Produktanschluss, neue gemeinsame Listenprüfung und deren weitere Modi-/Sprachabnahme bleiben offen.
Kein Browser-, Gesamt- oder Performancebeleg.

Keine Modelländerung: 138 Modell-TS/TSX-Dateien ohne Tests, 27.229 → 27.229
physische Zeilen (Δ0, dieselben Blobs wie abgenommenes CHR-06a.6);
gegenüber Ausgang 25.677 weiterhin +1.552. Produkt und Katalog Δ0. Zwei
Test-/Fixturepfade +195/−3 Zeilen, Dokumentation getrennt. Keine Verlagerung
als Reduktion und keine neue Produktimplementierung.


### Öffentliche Stackvorlage – nativer und Shared-Vertrag (CHR-06b.3)

Feste Basis `5c66e5e0b606eeea64f101b2705ffd05fffa94c9`, Baum `56e528271bb0aae366c1dad0d402d415db6116df`. Native Bestandsbasis 8/8; mit dem vollständigen Phasenvertrag 18/18 gezielte Enginevarianten (17 gemeinsamer Lauf, zusätzlich 1 Twin-Variante) (Treffer/Nullabschluss, Quellen-/Zahlungs-/Schutz-/Backup-/MU-Bindung, JSON/journalfreie Fortsetzung, Replay, getrennte Starts, strukturierte Fehlversuche und native verdeckte Stack-Suffix-Twins). Vier betroffene synthetische Unitvarianten erhalten denselben vorhandenen Kontext und Cursor; 4/4 grün. Sechs direkt passende bestehende Shared-Varianten grün. Gegenproben mit ausdrücklich synthetischer Claim-/Faktenänderung werden nur in Tests eingesetzt, nicht als native Ereignisse ausgegeben.

Web: bestehende und ergänzte Sprachgruppen 6/6 grün. Absoluter Vorher-/Nachher-Vergleich auf derselben festen Basis, mit echten Engine-Ereignissen und Server-Beobachterprojektion: 162 Kombinationen je Sprache (DE/EN/FR), insgesamt **486**; vollständiges gerendertes SSR-Markup, alte öffentliche Nutzdaten (nur neue Receipt entfernt) und jeweiliger Statehash bytegleich. Vergleich beinhaltet Treffer, Nullabschluss, Joan, Umbrella/MU und Backup mit relevanten Zwischen- und Endzuständen, Runner/Korp/Beobachter sowie simple/medium/full. Strikte betroffene Engine- und Web-Typ-Roots ohne Diagnosen, kein vollständiger Paket-/Workspace-Typecheck. Nach korrigierten Fassungen unabhängige native und Shared-Reviews PASS. Kein Browser-/Gesamt-/Performancebeleg.

Web-Chronikmodell ohne Tests weiterhin 138 TS/TSX-Dateien/27.229 physische Zeilen (Δ0, Ausgang 25.677, insgesamt +1.552); Keine Web-Laufzeit-/Katalogänderung. Web-Modell: ein reiner Typzuschnitt in `sequence-presentation.ts` +2/−2 Zeilen (Δ0). Engine-/Shared-Produktänderung 18 Pfade +322/−5 physische Zeilen; fünf Testpfade nach lokaler Gegenprobe +314/−2, Dokumentation getrennt. Keine Verlagerung als Einsparung; kein Anspruch auf Gesamtreduktion. Lokale Codex-Abnahme bestanden; gemeinsamer sichtbarer Listenanschluss bleibt offen.

Codex hat 18 native, 4 Unit-, 6 Shared- und 6 Webfälle am Original frisch ausgeführt. Eine widersprüchliche synthetische öffentliche Negativquittung in echten positiven Schutz-/MU-/Installationsverläufen wurde vom Shared-Leser zunächst akzeptiert; drei gezielte Gegenproben rot. Eine enge gemeinsame Leserbedingung lehnt `programFound:false` in positiven Folgephasen jetzt ab. Alle 18/4/6/6 Fälle nach Korrektur frisch grün, unabhängiger Nachreview PASS. Zwei lokal geänderte Shared-/Test-Roots mit echten strikten Engineoptionen samt Imports: 0 Diagnosen; ursprüngliche enge Dot-Typnachweise bleiben getrennt gebunden.

Der absolute Git-Basisvergleich der Dot-Rückgabe ist am ursprünglichen Ergebnisbaum gebunden. Codex hat die korrigierte aktuelle Fassung zusätzlich in drei isolierten Matrix-Testgruppen gegen alle 486 gelieferten Baseline-Zeilen geprüft: Markup-/bisheriger Payloadhash und Statehash jeweils exakt gleich. Lokale Import-/Ausgabepfade angepasst, Originalharness und Rohmatrix erhalten; keine Quellumschaltung und kein eigener erneuter Baseline-Lauf behauptet. Ein erster isolierter Start scheiterte vor Tests an Paketauflösung außerhalb des Webpakets; mit dessen tatsächlichen Paketauflösungen erfolgreich. Keine Browserbedienungs- oder Gesamtabnahme.

### Öffentliche Stackvorlage – sichtbare gemeinsame Ergebnisliste (CHR-06b.4)

Basis 17f6e55eacf02311055b6daf21c206a1e099ca8b, Baum 31d6f741f8eeae7e8fd0f901fed85a2ce05b03d6. Native/Shared-Vorstufennachweise (18 native, 4 Unit, 6 Shared) werden übernommen, nicht erneut als frisch ausgeführte Tests gezählt: Engine-/Shared-/Cards-/Decks-Bäume sind beim abgenommenen Paket e4f03174…, Abgleich b452f3f3… und aktueller Basis identisch. Keine dieser Quellen geändert.

Gezielte Web-Sprachgruppen und N1-Gegenproben: 18/18 grün (sechs Codex-Gegenproben gegen A vorher RED), drei zusätzliche direkt betroffene gemeinsame Claim-/Konfliktprüfungen grün. Native Aktionen, Replay-Endhash und öffentliche Paneldarstellung aus tatsächlich projiziertem Replay-Zustand (31 Zustände × drei Sprachen × drei Sichten × drei Modi = 837 Panelpaare; keine Browser-Undo-Abnahme), DE/EN/FR, Runner/Korp/tatsächlicher Server-Beobachter, simple/medium/full; tatsächliche geordnete öffentliche Vorlage einschließlich Nichtprogramme, offene Bestätigungen, echter Abschluss/Nullfall, Joan beibehalten/zurückgeben, Umbrella/MU, tatsächlicher Verzicht, Backup, unabhängige 3 Cloak-Bit, zweimalige native Nutzung derselben Quelle in unterschiedlichen Runs. Synthetische Gegenproben ausdrücklich getrennt: fehlender Anfang/Schritt, doppelter/ungültiger Besitzmarker, widersprüchliche Phase/Fakten/Actor, Revisions- und Deliverykonflikt, tatsächlich lokal bezahlte Aktion gegenüber geerbter oder widersprüchlicher Marke, gleichartige unabhängige Effekte. Strikter Regressions-Typroot einschließlich Imports: 0 Diagnosen; I18n-Gate 5956/3/74 grün. Frische unabhängige Reviews nach beiden Etappen und korrigierten Fassungen; Befunde und Rohbelege auf der Auftragsseite. N1: Quellendisposition referenziert die Quelle ohne wiederholten Titel; bereits von der Liste beanspruchte bezahlte Aktion nicht nochmals als generischer Primäreintrag. Unabhängige exakte Sollarrays aus nativen Zuständen und Ereignissen prüfen Liste und sichtbare Einzelquittungen, inklusive Schutz, MU und Cloak. A wurde lokal nicht abgenommen, N1 ist vollständiger Ersatz gegen unveränderte Basis. Lokale Codex-Abnahme bestanden: 18 Webfälle, drei gemeinsame Claim-/Konfliktfälle und I18n 5956/3/74 frisch grün; Produkt- und Nachweisreview unabhängig PASS. Der strikte Typnachweis stammt aus Dot, kein neuer lokaler vollständiger Typecheck. Browserbedienungs- und Gesamtbelege offen.

Web-Chronikmodell ohne Tests: 138 TS/TSX-Dateien, 27.229 → 27.417 physische Zeilen (+188; Ausgang 25.677, insgesamt +1.740). Web-Produkt einschließlich Katalog 12 Pfade +248/−24; ein Testpfad +307/−26; Dokumentation getrennt. Keine Verlagerung als Einsparung, keine behauptete Gesamtreduktion.

### Gewählte öffentliche Mehrfachaufdeckung – CHR-06b.6

Basis `c068090a15f538bab39531368c9e77fd72d79886`, Baum `2a8f55aa597814bcae7847a519c41afce3d1c251`. Dot-Lieferung: 17 ausgewählte Enginefälle (12 neue native und fünf skalare), vier neue Webfälle plus zwei alte Mehrfach- und neun N1-Claimfälle; 216 echte native/replayed öffentliche Panelpaare. Reale Auswahlen mit 0/1/3 Zielen, gleiche Definitionen an verschiedenen Positionen, Reihenfolge, zwei Plays, ungewählter verdeckter Twin, tatsächliche Zahlung/Klicks, atomare Herkunftsfehler und reale Legalitätsgrenze; DE/EN/FR, drei Sichten und Modi. Strikte Engine-/Web-Typnachweise von Dot sind separat gebunden; keine lokale Paket-/Workspace-Vollprüfung.

Codex führte 17 Enginefälle, 15 Webfälle und I18n 5958/3/74 frisch aus. Native und Shared-Review PASS; Webreview bestätigte eine fehlende Diagnose bei gleichzeitig fehlender Phase und Ablaufteilen mit erhaltenem nativen Quellenmarker. Zwei gezielte direkte/Panel-Gegenproben gegen A rot. Die enge Korrektur am vorhandenen hasChosenExposureClaim bindet den verbleibenden Quellenmarker an die ordinary-Aktion; danach 17 ausgewählte Webfälle einschließlich beider Gegenproben und Alt-/Skalar-/Fort-Gegenkontrollen frisch grün. Engine-/Shared-Quellen dabei unverändert. Neuer unabhängiger Korrekturreview PASS. Die allgemeine Vertragsstelle beschreibt geschlossene native Receipt-Fakten und ihre exakt gebundenen Spiegel konsistent mit bestehender Praxis; keine zweite Faktenautorität. Keine Browser-/Undo-/Gesamt- oder Performanceabnahme.

Korrigierter Paketumfang vor Main-Abgleich: Modell 138 TS/TSX-Dateien ohne Tests, 27.417→27.512 Zeilen (+95; Ausgang 25.677, insgesamt +1.835). Web-Produkt: 9 Pfade +124/−22; Engine: 6 +95/−6; Shared: 5 +76/−5. Tests/Fixtures: 3 Pfade +456/−0. Dokumentation getrennt; keine behauptete Einsparung. Bei späterem Main-Abgleich fremde Änderungen und erneut nötige gezielte Prüfungen gesondert binden.


### Fortvorwahl im gewählten Mehrfach-Aufdeckablauf – CHR-06b.7

Feste Basis `3c4d586df93dabec931433eb396eab0a73dc454c`, Baum `9bc6da1cc71902cc38c325c083531a11f362d978`. Dot-native Etappe: 39/39 gezielte Fälle (33 gewählte native mit 12 übernommenen gewöhnlichen, 6 vorhandene skalare Scope-Fälle). Nach eng begrenzter Actor-Projektion zwei aktuelle Quellen-/Hash-/Sichtvergleiche erneut grün. Zwei gezielte Gegenproben mit schon zuvor abgespielter gleichartiger Heap-Quellinstanz erst rot, nach autoritativen Quellenspiegeln grün; beide Phasen und beide echten Plays mit altem Hash-Shape verglichen. Alte bereits offene Snapshots ohne neue Herkunft sind nicht ausführbar, keine Migration. Web: 21 gezielte Fälle, einschließlich 10 aktuelle gewählte/fortvorwahl, zwei unbeanspruchte alte Einzeltexte und neun gebundene N1-Claimfälle; 351 neue native/replay.state öffentliche Panelpaare (13 Zustände × DE/EN/FR × Runner/Korp/echter Serverbeobachter × simple/medium/full). Exakte unabhängige geordnete strukturierte und sichtbare Sollzeilen, tatsächlicher Quellenpreis, Null/Verzicht/0/1/5, gleiche Definition an mehreren Positionen, keine ungezeigte Karte. Synthetische Gegenproben für Ausschnitt/Lücke, beschädigte Marker, Widerspruch, doppelte Delivery und Revision, unabhängige gleiche Effekte und echte lokale bezahlte Aktion. Letztere fiel im Panel bei entferntem Primärmarker zunächst rot; die bereits gesetzte aktuelle Claim-Behandlung erhält sie aus eigenen Klickdaten. Keine geerbte Aktion oder Zahlung. I18n 5961/3/74 grün. Strikte einzelne Engine-/Web-Roots separat nachgewiesen; keine Vollsuite, Browser-/Undo-/Gesamt- oder Performanceabnahme. Unabhängige Etappenreviews und Korrekturen auf der Auftragsseite.

Web-Chronikmodell ohne Tests: 138 TS/TSX-Dateien, 27.512 → 27.524 physische Zeilen (+12; Ausgang 25.677, insgesamt +1.847). Web-Produkt einschließlich Katalog 4 Pfade +41/−20; Engine-Produkt 6 +140/−48; Shared 2 +48/−24. Tests/Fixtures 3 Pfade +262/−4, Dokumentation getrennt. Kein Rückbau und keine behauptete Einsparung. Codex: vollständiger Originaldiff (102.597 Bytes, SHA256 e5817f6b52c1c96cc704410fcb59ac2c3d0c6351d45f997b9dc3e174a77f9fc1) auf der festen Basis angewandt, Rohbaum 0cf77dc466ec7ffacb37428148e756054ae4a459 bestätigt. Frische unabhängige native, Shared- und Webreviews PASS; lokal 39 Enginefälle, 21 Webfälle sowie I18n 5961/3/74 grün. Gezielte strikte Typnachweise separat im privaten Abnahmenachweis; keine vollständige Paket-/Workspaceprüfung. Spätere Main-Zusammenführung und ihre Prüfungen gesondert binden.

### Tatsächliche HQ-Breach-Aufdeckung – CHR-06b.8 N1

Feste Basis `12b23bf750dac0464513cbedaad905256c3a4709`, Baum `fadb2eac91c46ea8e3953df1f99d7a0215805630`. Vollständiger N1-Originaldiff: 118.708 Bytes, SHA256 `7b30967a89026e8ddf9dba0426092a7ecff2d5d08e7133fb17f38ddf97b3a3d6`, Rohbaum `f0adcdbe0679978e1b09a1c78f2f957ee571bc1e`. Originale, konkrete Befunde und Rohlogs liegen auf derselben Auftragsseite und im privaten Abnahmenachweis. A wurde nicht lokal abgenommen; eine korrekt gebundene native Shunt-Gegenprobe reproduzierte dort den Fortpaarfehler rot. Die früheren fünf A-Mutatorfälle ohne choiceId belegten nur Eingabevalidierung und sind als Ownernachweis ersetzt.

N1 bindet Quelle und ursprüngliches Fort-/Pile-Paar vor Choice-Verbrauch. Lokal sieben native Fälle und neun geänderte Webfälle frisch grün; neue unabhängige native, Shared- und Webreviews PASS. Native Mutatoren prüfen echte Choice-ID/Optionen, positive Kontrolle, ausschließlich zuständigen Ownerfehler und vollständigen Eingabe-/Fehlerrückgabestate samt Journal/Choice/beiden Views. Ehrliche Hash-/Actor-/LegalAction-Form, tatsächlicher R&D→HQ-Shunt, zwei reale Breaches, Nullgrenzen und private HQ-Zwillinge bleiben erhalten. Historisch ungebundene Pending-Snapshots werden nicht migriert.

108 tatsächlich projizierte native/replay.state-Panelpaare: je 54 für Review/Abschluss mit Zwischenfenster und für echte bezahlte start_run-Eröffnung (DE/EN/FR × Runner/Korp/echter Serverbeobachter × simple/medium/full × Öffnung/Abschluss). Eigene und gesamte sichtbare Liste exakt geordnet gegen unabhängige Sollzeilen, konkrete lokalisierte Quellen-/Run-Überschrift und einmalige lokale Aktionsmarke geprüft. Vertausch-/Zusatzzeilenkontrollen scheitern an derselben Assertion; 27 Sprach-/Sicht-/Moduskombinationen mit beschädigtem aktuellem Primärbeleg erhalten die echte Run-Aktion. Kontrolliertes HQ-first-Queue-Umordnen und Merge ohne neue Review bleiben ausdrücklich synthetisch; keine zusätzliche native Erreichbarkeit behauptet.

Gezielte strikte Einstiege Engine 1/Web 2 frisch ohne Diagnose. Die zehn unveränderten verwandten A-Webfälle und I18n 5963/3/74 gelten quellengebunden über identische Web-/Katalog-/Fixture-/Receipt-/Samplerblobs; N1 ändert die native Herkunftsprüfung ausschließlich am HQ-Breach. Keine erneute Vollprüfung, kein Browser-/Undo-/Gesamt- oder Performancenachweis. Main-Zusammenführung und durch sie nötige Prüfungen separat binden.

Modell vor Main-Abgleich: 138 TS/TSX-Dateien ohne Tests, 27.524→27.554 physische Zeilen (+30; Ausgang 25.677, insgesamt +1.877). Web-Produkt 7 Pfade +52/−15; Engine 6 +133/−35; Shared 7 +91/−16, netto +210. Tests/Fixtures 3 +474/−0; Dokumentation getrennt. Keine Verlagerung als Einsparung und keine Gesamtreduktion.

Main-Abgleich mit `c7cc721373e3a88765c2523c0c564a70373d42a6`: Main-Modell 138 Dateien/27.563 Zeilen, eigener Paketstand 27.554; gemeinsamer Stand 138 Dateien/27.593 Zeilen. Eigener Anteil gegenüber Main +30, fremder Anteil gegenüber der festen Basis +39, insgesamt +1.916 zum ursprünglichen Ausgang. Drei Sprachkataloge sind semantisch als Dreifachvergleich beider Änderungsabsichten zusammengeführt. Am ersten kombinierten Stand waren sieben native Fälle, 19 Exposure-Webfälle plus zwei gezielte unbeanspruchte Legacy-Formatterfälle und strikte Einstiege Engine 1/Web 2 frisch grün. Nach späterer Main-Auslagerung der unveränderten Access-Zonenfunktion acht ausgewählte native Fälle, neun N1-Webfälle und dieselben strikten Einstiege erneut frisch grün; UI/Shared/Kataloge unverändert, weitere Webbelege quellengebunden. I18n 5942/3/74 am vereinigten Katalog frisch bestanden. Keine fremden Main-Änderungen als eigene Einsparung oder Umsetzung zählen.

### Scope-Exposure-Vorbereitung – CHR-06b.9

Feste Basis `f3b1b8736905477a9048d08d86b5f4c1113a4c52`, unveränderter nativer Dot-Ergebnisbaum `a7efd94bea7c5b378aaad09e922009c25227a691`. Nur bestehende Tests/Fixtures und aktuelle Ownerzuordnung geändert. Zwei reale all_ice_single_fort-Minimalverläufe mit gleicher Definition an zwei Positionen, ohne/mit bezahlter Prävention, aktuellen Choice-IDs, Preis/Klick/Ordinal, Review/done, Privacy-Twins und tatsächlicher vollständiger Replay-Projektion. Kontrollierte Fort-Option-Wert-Abweichung erreicht den zuständigen Owner; vollständiger Input/result.state und beide Sichten bleiben gleich. Lokal vier gezielte native Fälle und ein strikter geänderter Testeinstieg mit echten Imports ohne Diagnose; frische unabhängige Native-/Dokureviews PASS. R035 und vollständiges All-prevented sind hier ausschließlich quellenbasiert beschrieben, keine zusätzliche native oder neue ResultList-/Beobachter-/Browser-/Undo-Abnahme. Produkt 0 Pfade/+0/−0, Tests/Fixtures 2 +189/−47; Dokumentation getrennt. Web-Chronikmodell 138 Dateien/27.593 Zeilen ohne Tests unverändert (Δ0, +1.916 zum Ausgang). Keine Verlagerung oder Gesamtreduktion.

Am Main-Abgleich mit `cbf6cfc629077263d275137f5e160d6d44b200bb` sind dieselben vier nativen Fälle und derselbe einzelne strikte Testeinstieg erneut grün; beide geänderten Testblobs bleiben exakt aus der Originalrückgabe. Spätere vier KI-Pfade ändern keine der zwölf gebundenen Prüfquellen; ihre Übernahme löst keinen zusätzlichen Testlauf aus.


### Scope-Exposure, gemeinsamer nativer und sichtbarer Anschluss – CHR-06b.10

Feste Basis `91eea356fa65048b0d8d26499bda1e9a42a47400`, Baum `618b12c9977dd1e603cd284dbd3ee05546995090`. 20 gezielte native Fälle mit echten All-ICE-/Distinct-Choices, zweifacher Nutzung, tatsächlichem Archiv-Erfolg dieses Zugs, Leer-/bekannt-/vollständig verhindertem Ergebnis, echter Review/done, Sonder-Rez (tatsächlicher nativer Preis 0), separatem use (1) und pass; vollständige Spielersicht-/Ereignis-/Replay-Hash-Gleichheit einschließlich ungewählter verdeckter Twins. Aktuelle gültige Choice-ID und reale Ownerfehler in kontrollierten Mutationen, vollständiger Input/result.state und beide Sichten unverändert; alte gleichartige Quelle, fehlender Batch, Scope/Turn/Version, ursprüngliche Slots und widersprüchliche Spiegel im Hash und bei nativer Fortsetzung separat geprüft. 40 ausgewählte bestehende Chosen-/HQ-Breach-Enginefälle und ein bestehender Shared-Exposure-Fall grün. Gemeinsame Web-Prüfung 23/23 (4 neue fachlich gebundene Scope-Prüfungen mit nativ/Replays und DE/EN/FR × beiden Spielern+echtem projizierten Beobachter × simple/medium/full einschließlich tatsächlicher Aktionen, lokaler pass/use/rez und enger/defekter Claims; 19 bestehende Chosen-/HQ-Breach-Fälle). Gezielte strikte Engine-Roots und der Web-Root vor der letzten nativen Shape-/Routing-Präzisierung sowie I18n (5950/3/74) ohne Diagnose. Nach letzter nativer Korrektur neuer Scope-Web-SSR 4/4 frisch grün; erneuter identischer Web-Typecheck endete im Cloud-Ressourcenlimit mit Exit 137 ohne Diagnose, daher integrierter Web-Typecheck lokal offen (keine erneute Schwerlast). Der unabhängige A-Review bei Dot war PASS; die anschließende lokale Codex-Abnahme war jedoch wegen tatsächlicher Heap-Play- und Quellspiegelbefunde sowie Web-Nachweislücken negativ. N1 ersetzt A vollständig auf derselben festen Basis. Keine Browser-/Undo-/Gesamt- oder Performancemessung; alte offene ungebundene Scope-Fortsetzungen werden nicht migriert, und frühere mechanische Hash-Zwischenstände ohne Herkunft nicht als kompatibel behauptet.

Dot-N1-Liefernachweis: beide tatsächlich angebotenen Heap-Grant-Plays (Grip-Kontrolle, tatsächliches Archives-Prerequisit, reguläre Zahlung und aktuelle Prävention/Review/done bzw. echte Nullabschlüsse) zuerst rot am Eröffnungsowner, dann 26/26 Scope-Enginefälle grün. Die sechs präzisierten N1-Fälle erneut grün, zwei bestehende generische Heap-Play-Offer-Fälle grün; strikte aktuelle native Roots ohne Diagnose. Bei widersprüchlichem Quellspiegel beide unveränderten Codex-Gegenproben 2 rot → 2 grün. Die eigene Reveal-Kind-Doppelspiegelprüfung wurde mit realen Phasen und sämtlichen Sichten ebenfalls rot → grün belegt. Ein bestehender gezielter Shared-Exposure-Fall grün. Web 6/6 gezielte Scope-Fälle und 19/19 gezielte bestehende Chosen-/HQ-Web-Fälle erneut grün (DE/EN/FR; native und aus replay.state projizierte Panels, je beide Spieler/echter Serverbeobachter × simple/medium/full). Fehlerpfade prüfen nun vollständige unabhängige geordnete strukturierte und sichtbare Sollzeilen, Diagnose und fachlich bestimmte Badge-Ordinale; eigenständige wiederholte Effekte am bestehenden Effektformatter, keine doppelten Wrapper-Titel. Gezielte strikte aktuelle Web-Root-Prüfung N1 (Scope-Test und tatsächliche Imports) Exit 0 ohne Diagnose; damit ist die vorherige A-Ressourcengrenze für diesen Root geschlossen. Der integrierte N1-Review bei Dot war PASS; die anschließenden lokalen Codex-Ergebnisse stehen im folgenden Absatz.

Modell 138 TS/TSX-Dateien ohne Tests, physisch 27.593→27.662 (+69; ursprünglich 25.677, insgesamt +1.985). Produkt Web 5 Pfade, Engine 7, Shared 7; separate Tests/Fixtures 5 Pfade, davon ein neuer Webtest; Dokumentation separat. Modellzeilen bleiben durch N1 unverändert zur A-Fassung (+69 zur festen Basis). Tatsächliche Diffbilanz im gebundenen Rückgabebefund. Keine Verlagerung als Reduktion und keine Gesamtreduktion.

Lokale Codex-Abnahme N1: neue unabhängige Native-/Shared-/Webreviews PASS. Frisch 27 native Fälle (26 gelieferte plus unveränderte ursprüngliche Heap-Gegenprobe), 40 bestehende Chosen/HQ-Fälle, zwei bestehende generische Heap-Grant-Fälle, ein gezielter Shared-Fall und 27 Webfälle (25 gelieferte plus beide unveränderten Quellspiegel-Gegenproben) grün. Damit sind die drei gültigen ursprünglichen Root-Gegenproben tatsächlich RED→GREEN bestätigt. I18n5950/3/74 frisch grün; strikte geänderte Einstiege Engine2/Web2 jeweils ohne Diagnose. Die nur für Gegenproben ergänzten Testsuffixe sind separat gesichert; alle Produkt- und gelieferten Testblobs entsprechen wieder exakt dem N1-Originalbaum70d936a38708e4401c41c220c5326fc942025d27. A bleibt nicht abgenommen und vollständig gesichert. Keine Browser-/Undo-/Gesamt- oder Performanceabnahme; Zusammenführung mit späterem Main und dadurch nötige Prüfungen separat binden.

Nach Abgleich mit main `6fd05a79e7e5802c6436fbd3c4cfa4eeca9ae82b`: 28 eigene und 28 fremde Pfade waren disjunkt und bleiben im Merge exakt erhalten. Die fremden Änderungen betreffen unter anderem Engine-Erzeugung, Ereignisse und PlayerViews; deshalb dieselben 27 nativen, 40 Chosen/HQ-, zwei Heap-Grant- und 27 Webfälle samt den drei unveränderten ursprünglichen Root-Gegenproben erneut grün. Beide gezielten strikten Typ-Roots erneut ohne Diagnose. Der eine Shared-Fall und I18n5950/3/74 bleiben über unveränderte Shared-, Katalog-, Skript- und Abhängigkeitsblobs gebunden. Geprüfter Merge `bfa178cf9aa30f53a56c139fdb100d8df5d36a06`; anschließende Änderungen betreffen nur Dokumentation. Der zentrale Entwicklungsstatus erhält ausschließlich die aktualisierte Chronik-Folgeetappe; fremde Abschnitte bleiben erhalten. Modell unverändert 138/27662, eigener Zuwachs +69. Keine neue Gesamt- oder Browserabnahme.


### Öffentliche Agenda-Vorlage – CHR-06b.11

Dot-Liefernachweis: Feste Basis `bfe66a968d13963049fa71fd8e52d97e237ef3bb`, Baum `00b31369025ed911bac17f9c5a261c4a68fafef8`. Nativer Anschluss der öffentlichen Score-Fähigkeit: sechs eigentliche Verlaufsklassen (gemischte Vorlage, gleiche Definition an mehreren Positionen, variable Zusatzkosten, ausschließlich Nicht-ICE, unbezahlt nicht installierbares ICE, leeres R&D), zudem echter Glacier-Zusatzpreis von einem Agendapunkt und zwei tatsächliche gleichartige Agenda-Wertungen in einer Partie. Beide Spielersichten, Replay-Endhash, geordnete öffentliche Definitionen und tatsächliche Installationspositionen mit korrektem neuem Remote, Kosten, verborgenes R&D-Zwillingspaar und ursprüngliche Quell-/Wahlbindung geprüft. Unveränderte bestehende native Leitprobe und gezielte synthetische Hostbausteine getrennt nachgewiesen; keine Hostsimulation als native Gesamtpartie. Die 16 gezielten Fälle einschließlich Bestandstests waren grün, anschließend die vier konkreten Owner-/Shared-Gegenproben ebenfalls (18 verschiedene, zwei davon neu ergänzt). Der explizite veraltete codierte Choice-Ursprung erreicht den zuständigen Fehler `ERR_INVALID_TARGET / agenda_purge_choice_version_invalid`; vollständiger Input, Rückgabestate, Hash und beide Sichten bleiben gleich. Beschädigter eigener verschachtelter Kostenspiegel wird abgelehnt. Gezielte strikte Engine-/Shared-Importroots Exit 0 ohne Diagnose.

Zwei weitere unabhängige native Gegenproben auf dem finalen Stand 2/2 grün: der tatsächlich mögliche verzögerte Runner-Pass öffnet die Vorlage erst nach der Wertung, tatsächliche bezahlte Verhinderung nicht; die ursprünglichen Agendapunkte bleiben. Armageddon Doom führt echte protokollierte Würfel und unterbrochene Installationen, nicht erfundene Rez-Meldungen. Tatsächlicher Preis, Zonen und beide Spielersichten des Replay-Segments sowie Endhash unverändert korrekt. I18n 5961/3/74 grün. Unabhängige Reviews fanden und schlossen Orts-/Positionsspiegel, falsche Phasenspiegel und codierte Quellenversionsbindung einschließlich verschachtelter Kosten; finaler integrierter Produktreview PASS.

Web: 9/9 neue gezielte fachliche Sprachvarianten bestanden. Tatsächlicher nativer Score-/Review-/Pflichtziel-/Installations-/Rez-/Trashverlauf und native Wiederholung aus replay.state für DE/EN/FR ×Runner/Korp/echter Serverbeobachter ×simple/medium/full. Exakte geordnete strukturierte und sichtbare Ergebniszeilen, Score-/Punktefolge und keine erfundene Klickmarke für automatische Folgen. Fehlerpfade einschließlich Phasen-, Mengen-, Quellen-, Positions- und Kostenspiegelwidersprüche, fehlender Anfang, Mittellücke, wiederholte/konfligierende Delivery und Revision; unabhängige gleiche Effekte und echte lokale Marken bleiben erhalten. Tatsächlicher verzögerter Score/Pass, bezahlte Prävention ohne Vorlage, echte Doom-Würfel/unterbrochene Installation, Glacier-Agendapunktpreis und zwei echte getrennte Agenda-Wertungen in einer Historie. Drei Testfälle hatten zunächst die falsche fest erwartete Remote-Nummer beim gemeinsamen Start mit bereits zwei belegten Remotes; unabhängig aus dem tatsächlichen nativen Serverbestand und der installierten Instanz als r3 bestätigt, nicht aus Ist-Chronik zurückgelesen. Anschließend 9/9. Keine pauschale Lockerung oder neue Karten-Sonderlogik.

Bestehende direkt angrenzende Webprüfungen: 6/6 aktuelles gemeinsames Scope-Exposure nach exakter unveränderter sparse-Quellbereitstellung sowie 10/10 ausgewählte historische Purge-/Review-/Zielanzeige-Varianten. Der erste Scope-Start erreichte wegen drei fehlender, lokal als Git-Blobs vorhandener Fixture-Dateien keinen Test; nach exakter Materialisierung alle sechs grün. Keine Produktänderung dafür und keine Erweiterung des Lieferumfangs.

Web-Typprüfung: zunächst zwei konkrete Diagnosen wegen der optional typisierten Quellen-ID des generischen Teils. Der bereits exakt validierte verpflichtende `facts.sourceDefinitionId` des Shared-Lesers wird nun in beiden lokalen Fallback-Bindungen verwendet; identischer Laufzeitwert, kein Cast und keine zusätzliche Quellenrekonstruktion. Frischer enger unabhängiger Review PASS. Die direkt betroffene fehlerhafte/abgeschnittene Darstellungsmatrix in allen drei Sprachen nochmals 3/3 grün; übrige Quellbelege bleiben über unveränderte Pfade und dieselbe autoritativ geprüfte ID gebunden.

Gezielter abschließender Web-TypeScript-Root mit tatsächlichen Imports und strikten Paketoptionen: Exit 0, keine Diagnose. Keine vollständige Paket-/Workspaceprüfung.


Web-Chronikmodell ohne Tests: 138 TS/TSX-Dateien, 27.662 → 27.773 physische Zeilen (+111; Ausgang 25.677, insgesamt +2096). Produkt-/Test-/Dokumentationspfade und Diffbilanz getrennt im gebundenen Rückgabebefund. Keine Verlagerung als Einsparung und keine Gesamtreduktion. Zum Zeitpunkt der Dot-Rückgabe waren die lokale Codex-Abnahme sowie Browser-/Undo-/Gesamt- und Performanceprüfung offen.

Lokale Codex-Abnahme: neuer Eingangs-, Native-, Shared- und Webreview jeweils PASS. Der vollständige Originaldiff (166874 Bytes/SHA27dff30e22aad9cf7831b17669fb0e13e226ee157161132de4732ce15f8d4484) wurde auf sauberer fester Basis exakt zu Baumab7a238c5d673e970c0ce5a7d56b71fb9de66b4b angewendet und über einen eigenen Index exakt zur Basis zurückgeprüft. Frisch lokal18gezielte native/Shared-Fälle und beide vollständig gelieferten unabhängigen Gegenproben grün; bei letzteren ausschließlich Importpfade an den isolierten privaten Testort angepasst, ursprüngliche6400Bytes/SHA83ce6fe89d0f7f6101904a3cae722202d0cac8ffb884becf1c1c2a0eab6ccb49 separat erhalten. Web15Fälle (9Agenda/6Scope) und10gezielt ausgewählte Legacy-/Review-/Zielanzeigefälle grün. I18n5961/3/74 und dieselben expliziten strikten Engine2-/Web2-Einstiege mit tatsächlichen Imports ohne Diagnose. Alle26Produkt-/Testblobs entsprechen exakt der Originalrückgabe; Änderungen von Codex betreffen nur Dokumentation. Keine Browser-/Undo-/Gesamt- oder Performanceabnahme; spätere Integration bleibt gesondert gebunden.

Nach konfliktfreiem Abgleich mit main `b854ca45a6f87ffc2baf077239650319b5f41e7e`: 30 eigene und13fremdePfade zunächst disjunkt exakt erhalten, Merge `b7845e563fffeb5728f485503533335d2a9c1137`. Sämtliche zwölf gebundenen Produkt-/Prüfquellen bleiben gegenüber der lokal geprüften Originalfassung identisch; der fremde Umfang besteht ausschließlich aus Dokumentation. Deshalb gelten dieselben sieben lokalen Prüfungen ohne Wiederholung. Anschließende Änderungen betreffen nur Dokumentation; der zentrale Entwicklungsstatus ersetzt ausschließlich die Chronik-Folgeetappe, alle fremden übrigen Bytes bleiben erhalten. Modell unverändert138/27773,+111zumPaketstart. Keine neue Gesamt- oder Browserabnahme.


### Direkte private Stack→Rig-Programminstallation – CHR-06b.12 N1

Feste Basis `56270384fdab5ef18ac0100d62316c7df0322c54`, Baum
`277a18341b22a4fc377020ccc990006dca6ad4b0`; ursprünglicher Migrationskartenblob
`04a6d397334003108d701e2f7d2d88a0ffbff959`. A wurde lokal nicht abgenommen.
Der vollständige N1-Ersatz hält die zwei Normalpreis-Aktivierungsquellen und
RSC samt realem generischen Heap-Play-Grant am selben Owner. N1 schließt
fehlende bzw. widersprüchliche Herkunft auch bei umkodiertem free-Quelltupel;
nur der exakt redundante gültige Cursor ist hashneutral. Echte mechanische
Bindungen bleiben hashwirksam. Der Shared-Leser prüft die tatsächliche
Phasen-/Schritt-/Profilbindung und die eigenen Flat-/Nested-Spiegel. Der
native lokale Beleg hält bewiesene Zahlung, Reserve und tatsächliche
Rückgabe/Mischen unabhängig vom anderen Primärteil. Keine Legacy-Fallbacks.

Nativ: 22 gezielt ausgeführte Engine-/Options-/Nativfälle in fünf Dateien
grün (84 ungebundene Fälle bewusst übersprungen). Kontrollierte native
Stellungen und reine Host-Optionsproben getrennt; die tatsächliche Auswahl,
MU-, Ziel- und Preisfortsetzung sowie Grip-/Heap-Quellenbindung bleiben
über die realen Angebote und Replays nachweisbar. Der unveränderte
endgültige Codex-Nativsuffix war in A 2/2 rot und wird in N1 2/2 grün
ausgeführt. Der unveränderte endgültige Websuffix (A 10 rot, 1 positive
Kontrolle) ist in N1 11/11 grün. Keine abgeschwächte Root-Erwartung. Die
temporären Gegenproben bleiben außerhalb des Produktdiffs.

Die sechs Sprachvarianten der gezielten Web-Matrix sind grün. Elf
kontrollierte echte native Stellungen mit 35 tatsächlichen Phasenpräfixen
einschließlich Normalpreis-MU, Grip- und Heap-Grant, verdecktem/öffentlichem
ICE-Ziel, Subtyp, vollständiger/teilweiser Reserve und Nichterfolg, plus
zwei echte getrennte Quellenstarts. Unabhängig vorgegebene vollständige
geordnete strukturierte und sichtbare Zeilen, Überschriften, Diagnosen,
Aktionsmarken in DE/EN/FR ×Runner/Korp/echtem Serverbeobachter
×simple/medium/full; Replays mit identischer Projektion. Kaputte
Quell-/Phasen-/Ziel-/Preis-/Reserve-/Rückgabespiegel, enge Ausschnitte,
Lücken, Delivery-/Revisionskonflikte und unabhängige gleiche Effekte
kontrolliert. Der fehlerhafte Quellentrash-Fallback in DE/FR wurde bei
gebundener tatsächlicher Definition lokalisiert statt die Erwartung
abzuschwächen. Frischer unabhängiger Produkt-/Matrixreview PASS. Abschließend
15/15 gezielte Webtests in zwei Dateien (einschließlich der sechs
Matrixvarianten) grün, gezielte strikte Engine-/Shared- und Web-Roots
Exit 0. Engine-Struktur 1084 Produktdateien / 0 relative Zyklen,
Choice-Quellen 276, I18n 5968 Nachrichten in 3 Sprachen und 74 Oberflächen
grün.

Chronikmodell ohne Tests: 138 TS/TSX-Dateien, 27.773 → 27.880 (+107 zum
Paketstart, +2203 gegenüber dem Ausgang 25.677), keine Gesamtreduktion.
Quellenbindung, exakte Befehle, vollständige Matrix und Diffbilanz im
privaten N1-Nachweis. Zum Zeitpunkt der Dot-Rückgabe war die lokale
Codex-Abnahme offen; deren nachfolgende Ergebnisse stehen unten. Kein Browser-/Undo-/
Gesamt-/Performance-Nachweis und keine historische Replay-Reparatur.

Lokale Codex-Abnahme N1: frischer Eingang sowie unabhängige Native-/Hash-/Heap-, Shared-/Public-/Claims- und Web-/Matrixreviews jeweils PASS. Auf exakt angewandtem Originalbaum `feb65f0533abd21b5425f99367f7860770e99445` bestanden 22 gezielte native/Hostfälle,15 Webfälle und zwei angrenzende tatsächliche Heap-Grant-Proben. Beide unveränderten endgültigen Root-Suffixe lokal tatsächlich erneut ausgeführt: Native2/2 und Web11/11 grün; geliefert waren zuvor gültige Native2RED sowie Web10RED/1positive. Die fehlerhaft konstruierte Vorprobe1 bleibt ausgeschlossen. Gelieferte dauerhafte Testdateien nach den temporären Suffixen bytegenau wiederhergestellt; alle37Produkt-/Testblobs entsprechen exakt N1. Die vollständigen gelieferten strikten Typkonfigurationen wurden ausschließlich vom Cloudpräfix auf den eigenen Worktree relokiert: Native24/Web11Roots mit echten Imports, beide ohne Diagnose. Struktur1084/0Zyklen,Choice276,I18n5968/3/74 grün.16Stashes erhalten, einschließlich frisch vollständig geprüfter A+Root-Sicherung; keine frühere A-Fassung abgenommen. Zum Zeitpunkt dieser lokalen Paketabnahme standen der Abgleich mit späterem main, dessen gezielte Prüfungen und Integration noch aus; die anschließenden Ergebnisse stehen im folgenden Absatz. Kein Browser-/Undo-/Gesamt- oder Performancenachweis.

Nach Abgleich mit main `325d8a99e77caf738ea0ab6617c7d05c20db119c` wurden32eigene und129fremde disjunkte Pfade exakt erhalten. Neun gemeinsame Dateien bewahren beide Änderungen; ein Testimportkonflikt hält den N1-Reader und den durch main verschobenen Replay-Helfer, ohne Assertionsänderung. Neuer unabhängiger kombinierter Produktreview PASS. Auf Indexbaum `848ea8a2a46b7e155e7ea58613813c38b94d690b` bestanden erneut22Native-/Hostfälle,15Webfälle,zweiHeap-Nachbarn sowie unveränderte Root2Native/11Web. Beide identischen gerichteten strikten Native24-/Web11-Konfigurationen ohne Diagnose; Struktur1089/0Zyklen,Choice276,I18n5969/3/74. Die tatsächlichen Testsuffixe anschließend bytegenau entfernt. Modell: fremder main138/27782 → gemeinsam138/27889, eigener Anteil+107; gegenüber fester Paketbasis fremde+9 und eigene+107, insgesamt+2212 zum ursprünglichen Ausgang25677. Keine Gesamtreduktion. Anschließende Änderungen betreffen ausschließlich Dokumentation; dieselben gebundenen Produkt-/Prüfquellen bleiben maßgeblich. Keine neue Gesamt-, Browser-, Undo- oder Performanceabnahme.


### CHR-06b.13 – temporäre Programminstallation und spätere Zugendrückgabe

Der lokale N2-Prüfstand basiert auf Commit `ea08b3ab219f82905b674a5185eaf600dd0f6f07`
mit Baum `ec57e2a181ac2b5e961522ec031dfb3fed79480f`.
Der vollständig gelieferte Produkt-/Testbaum ist
`25aa3af64d84bb3cbb22c1f494d465a2bf5e2c23`; die folgende Dokumentationspflege
ändert seine Produkt- und Prüfquellen nicht. A und N1 wurden nicht abgenommen.
Originale, Befehle, vollständige Rohlogs und Wiederherstellungsnachweise
bleiben im privaten Prüfbestand; sie sind keine weitere führende Projektfassung.

**Geprüfter Ablauf.** Der vorhandene temporäre Stack-/Heap→Rig-Owner bindet
tatsächliches bezahltes Play, aktuelle Grip-/Heap-Grant-Herkunft, Quellplatzierung,
Pflichtquellenwahl, private Programmwahl, MU-Trash und kostenlose Installation
mit tatsächlichem Mischen. Zwei echte Nutzungen, getrennte Pool-/Kartenzahlung,
verdeckte Kandidaten und widersprüchliche Herkunfts-/Auswahlbindungen sind geprüft.
Aktuelle Rückgabepflichten einschließlich Anker werden vor jeder Lifecycle-Mutation
gemeinsam validiert. Dualverlust oder eine beschädigte Pflicht unter gültigen
Pflichten lehnt atomar ab: vollständiger Input, Ergebniszustand, Choice, Journal,
Version und beide Spielersichten bleiben gleich.

Tatsächliche spätere Rückgaben und verschachtelte Gastfolgen werden einmalig
ausgewiesen. Echte angebotene Tag-/Schadens-/Belohnungsfortsetzungen, Gast- und
Hostabreise sowie Microtech-Speicherung, Rückholung und Neuinstallation belegen
auch die tatsächliche Nicht-Rückgabe. Vorbereitete Positionen sind synthetisch;
anschließende angebotene Aktionen und Replays sind tatsächlich ausgeführt.
Direkte Ownerproben bleiben davon getrennt.

**Lokale Ergebnisse auf exakt N2.** 31/31 Native, 11/11 angrenzende
Sneak-Preview-Fälle (39 andere übersprungen), 26/26 Web und 1/1 historische
Web-Variante (222 andere übersprungen): insgesamt 69 gezielte Dauerfälle.
Zusätzlich getrennt ausgeführt: ursprüngliche zehn unveränderte Rootproben
10/10 grün sowie zwölf unveränderte V2-Aliasgegenproben 12/12 grün.
Dieselben V2-Eingaben waren auf N1 12/12 rot; jede erreicht zuvor gültige native
Positivkontrollen und unabhängige Installations-/MU-Fakten. Beide temporären
Suffixe wurden bytegenau entfernt und der permanente N2-Testblob bestätigt.
Ungültige Syntax-/Prüfskript-Vorstarts werden nicht als Produktgegenbelege gezählt.

Vollständige geordnete RowDTOs und tatsächlich gerenderte Zeilen, Überschriften,
Diagnosen und Aktionsbadges sind in DE/EN/FR für Runner, Korp und serverprojizierten
Beobachter in simple/medium/full gegen unabhängige Sollwerte geprüft.
Live und tatsächliches `replay.state`, JSON, Ausschnitte, Teilhistorie,
identische/widersprüchliche Delivery, Revision und getrennte gleiche Folgen
sind berücksichtigt. Die neue sichtbare Aliasmatrix umfasst Stack/Heap ×
flach/targets/amounts × passende/fremde `installedCardDefinitionId`.
`searchedZone` wird separat nativ negativ geprüft; dafür gibt es keinen
separaten gerenderten Einzelfall. Der statische Webreview fand keinen abweichenden
Ausgabe-, Claim- oder Lokalisierungspfad. Daraus wird keine vollständige
sichtbare `searchedZone`-Einzelfallabdeckung abgeleitet.

Strikte Paketoptionen mit expliziten 25 Native- bzw. 13 Web-Einstiegsdateien
und ihren tatsächlichen Imports: jeweils Exit 0 ohne Diagnose.
Engine-Struktur 1092 Produktionsmodule/0 relative Zyklen, ChoiceSource 276,
I18n 5975 Nachrichten/3 Sprachen/74 Oberflächen: lokal bestanden.
Direkte Einstiegspunkte: `packages/engine/src/index-tests/mechanics/temporary-program-return.test.ts`,
die sechs Sneak-Preview-Nachbarn unter `game/hidden-zone/`,
`apps/web/app/temporary-program-install-chronicle.test.tsx`,
`apps/web/features/chronicle/temporary-program-return.test.tsx` und der benannte
historische Fall in `apps/web/app/chronicle.test.ts`.
Die [Testregeln](../../../runbooks/testing.md) bestimmen die gezielte Auswahl.

**Umfang und Grenzen.** 138 Modell-TS/TSX-Dateien ohne Tests,
27.889 → 27.993 physische Zeilen: eigener Zuwachs 104, insgesamt +2316
gegenüber dem ursprünglichen Ausgang 25.677. Keine Gesamtreduktion und keine
Verlagerung als Einsparung. Produkt 34 Pfade +629/−88, Tests/Fixtures 5 Pfade
+881/−147; Dokumentation wird nach dieser Konsolidierung getrennt im finalen
Diff bilanziert. Keine neue Engine- oder Web-Produktänderung gegenüber N1;
die Produktkorrektur betrifft allein den gemeinsamen Shared-Leser.
Keine allgemeine Hostingmigration, historische Replay-Reparatur, Test-Spin-
Umstellung, interaktive Browser-, CI-, Undo-, Performance- oder Gesamtabnahme.
Die gebundene N2-Fassung ist lokal unabhängig fachlich abgenommen.
Die anschließende Git-Integration wird getrennt im Projektstand geführt.

## CHR-06b.14 – gemeinsame Archives→HQ-Rücknahme

Feste Basis `6e5c9387fd2f5b545222b23cf69001402d28a5b4`, Baum
`cb204536cc2ce52d03de1f13e46eb1873a13b530`, gebundene Migrationskarte
`b1a8b181bd90840539d4b57c15dfbb472426b05e`.
Die Dot-Rückgabe nennt 66 eindeutige gezielte native Prüfungen: 26 aktuelle Familienfälle,
36 bestehende direkte Ownerfälle und vier exakt ausgewählte native
Karten-/Revalidierungsnachbarn. Reale aktuelle HQ- und gehostete
Operationsangebote, tatsächliche Zuschläge, installierte Aktivierung,
private und öffentliche Rücknahme, freiwillige Nullwahl, zwei Nutzungen,
gebundene Auswahl, JSON und Replay werden von kontrollierten beschädigten
Zuständen und direkten Ownerproben getrennt. Bisherige Zwischenstände
mit fehlenden Quellen vor Teststart sind kein Produktbefund; die
gebundenen Originalquellen wurden exakt aus der Basis ergänzt.

Die Dot-Rückgabe nennt 17 eindeutige gezielte Webprüfungen: neun neue vollständige Matrizen
und acht gebundene bestehende B14-/B13-Kontrolltitel. Unabhängig vorgegebene
vollständige geordnete RowDTOs und gerenderte Zeilen, Überschrift,
Diagnose und Badge über DE/EN/FR, Runner/Korp/serverprojizierte Beobachter,
simple/medium/full einschließlich JSON, tatsächlicher Replays, Ausschnitten,
Lücken, getrennten gleichen Folgen und Delivery/Revision. Der reguläre
lokale Webtest rendert Komponenten, er ist keine interaktive Browserabnahme.
Kontrolliert beschädigte Quellen-, Zahlungs-, Mengen-, Sicht- und
Aktionsmarkenbelege bleiben von gespielten Pfaden getrennt. Ein vollständig
kohärent verschobener Ordinalbereich ist ohne unabhängigen absoluten
Ordinalbeleg nicht nachweisbar; geprüft sind die tatsächlichen nativen
Badgewerte, widersprüchliche Klickzahl/Spanne und unzulässige Spiegel.

Cloudnachweis: Native strikt 17 explizite Roots mit tatsächlichen Imports: Exit 0.
Web strikt 11 Kernroots einschließlich aller geänderten Produkt-TS/TSX,
neuem Matrix-Test und unveränderten echten Next-/I18n-Deklarationen: Exit 0.
Die umfassendere gezielte Web-Konfiguration mit 13 Roots bleibt Exit 2:
11 TS2345-Diagnosen in sechs unveränderten UI-Dateien. Die isolierte
exakte Ausgangsbasis (12 Roots, nur der neue Test fehlt) ergibt
byteidentische Diagnosen, SHA256
`57b5c3048477793be969e38c48adad0ad1a7c58d97a0c72c634a08019aaf4d90`.
Kein neuer Typbefund, aber keine Behauptung einer fehlerfreien 13-Root-
oder vollständigen Paketprüfung. Engine-Struktur 1094/0 Zyklen,
ChoiceSource-Selbsttest 21 und 276 Arten, Paketgrenzen 4949 Dateien,
I18n 5981/3/74 grün. Unabhängige Reviews der Herkunfts-, Sicht-,
Alias- und Aktionsmarkenbindung am finalen Stand; die abschließende lokale Paketabnahme ist bestanden. Die Git-Integration wird im getrennten lokalen Integrationsnachweis geführt. Vollständige gebundene Rohprotokolle, Konfigurationen, Diff
und genaue Befehle auf der privaten Auftragsseite.

**Lokale Codex-Nachprüfung auf unveränderten Produkt-/Testquellen.**
66 native und 17 Webfälle tatsächlich lokal grün; neue unabhängige
Native-, Shared- und Web-Produktreviews bestanden. Zwei strukturell
unprojizierbare Rohfixtures belegen vollständigen unveränderten Input,
result.state und gleiche Projektionsfehler vor/nach der Ablehnung,
keine tatsächlichen Spielersichten. Im lokalen Familienlauf erscheinen
dafür vier Projektionsdiagnosen; die projektierbaren Gegenproben prüfen
echte Sichten. Actor-/Action-Negativproben sind unter `targets` gerendert;
`amounts` verwendet dieselbe Shared-Ablehnung, ohne separate
gerenderte Einzelfallbehauptung.

Lokal 17 Native-Roots und elf Web-Kernroots samt tatsächlichen Imports
ohne Diagnose. Unveränderte native Konfiguration in einem eigenen nur
JSON enthaltenden Prüfverzeichnis; tatsächlicher Rootumfang geprüft.
Erweiterte 13 Web-Roots und die zuvor geprüfte exakte zwölf-Root-Basis:
je Exit 2, dieselben elf TS2345-Diagnosen. Die Windows-Protokolle sind
byteidentisch, 1816 Bytes/SHA256
`d93ae6f301318c4446abb4c9165d1ab48bc1985a1105e8583cca26fba617791a`.
Lokale Gates: Struktur 1094/0 Zyklen, ChoiceSource 276, Paketgrenzen 4951,
I18n 5981/3/74 grün. Keine vollständige Typ- oder Projektgesamtabnahme.

**Abgleich mit main `ce7c126c83045d14c7220907e5c484243ea5cf8d`.**
Konfliktfreier Merge des abgenommenen Paketcommits
`9f3026f0dbd2aaaf05e66baedf68f840976e1ede` in den eigenen Worktree; beide
Änderungsabsichten einschließlich sechs eigener und fünf fremder
Sprachblätter je Katalog unabhängig bestätigt. Auf dem kombinierten
Produkt-/Testbaum `3b71fe90a4721d2d99bbff0cc493772d47172c5a` erneut 30 native und
17 Webfälle grün. Die 36 unveränderten direkten Ownerfälle bleiben durch
acht unveränderte Quellenbindungen sowie unveränderte Choice-/Zone-/
Shared-Runtime, CardSpecs, Lockfile und Testkonfiguration gebunden;
keine Wiederholung allein aufgrund der Importkette.

Erneut strikt 17 Native-/elf Web-Kernroots ohne Diagnose; erweiterte
13 Web-Roots behalten genau dieselben elf Baseline-Diagnosen, weiterhin
byteidentisch zum lokalen Ausgangsprotokoll. Kombinierte Gates:
Struktur 1096/0 Zyklen, ChoiceSource 276, I18n 5986/3/74,
Paketgrenzen 4955. Der kombinierte Modellstand hat 138 Dateien/
28.159 Zeilen: +109 eigenes B14, +57 unabhängige main-Änderungen
gegenüber 27.993, insgesamt +2482 gegenüber ursprünglich 25.677.
Keine Gesamtreduktion; keine neue Browser-/CI-/Projektgesamtabnahme.

138 Modell-TS/TSX-Dateien ohne Tests, physisch 27.993 → 28.102 Zeilen,
+109 eigener Anteil, +2425 seit ursprünglichem Ausgang 25.677. Produkt
25 Pfade +452/−48; Tests/Fixtures 5 Pfade +584/−10; Dokumentation getrennt.
Keine Verlagerung als Einsparung, keine Gesamtreduktion. Keine interaktive
Browser-, CI-, Undo-, Transportlast-, Performance- oder Gesamtabnahme.


## CHR-06b.15 – unmittelbare Runner-Rücknahme nach Grip

Feste Basis `d9511ef18b0a470a63407ce8cf802f344edb0d5b`, Baum
`35e35349e65e2393b299e360407fa6bfc3cc2148`, Migrationskarte
`c95149086d3908ae6756467b06974d07c67db874`. 18 eindeutige gezielte
Native-Fälle (14 aktuelle Familienfälle, vier gebundene Nachbartitel;
letzter Alias zusätzlich exakt nachgeprüft) grün. Native angebotene
Aktionen für beide Quellen, zwei echte Nutzungen, gleiche Definition
mit unterschiedlichen physischen Instanzen, tatsächliche Zahlung,
fehlende Mittel/Bestände, Quell- und Ziel-/Topdrift, öffentliche Hosts,
JSON, Replay-Endhash und unveränderte Input-/Result-State-/Views bei
Ablehnung. Vorbereitete Zustände, kontrolliert beschädigte Belege und
direkte Helperprobe werden getrennt von tatsächlichen Spielaktionen
gekennzeichnet. Kein neuer Speicher-/Trashaustausch- oder Hostingowner.

13 eindeutige Webfälle: neun vollständige Familienmatrizen und vier
gezielt gebundene Bestands-/Nachbarfälle (letzte zehn nach bloßer
Testtyp-/Titelpräzisierung wieder grün). Unabhängige vollständige
geordnete DTOs und gerenderte Zeilen, Überschrift, Diagnose und echte
Badgewerte DE/EN/FR × Runner/Korp/serverprojizierter Beobachter ×
simple/medium/full einschließlich Teilkatalog, Replay, JSON, getrennten
Rücknahmen, Ausschnitt/Lücke, Delivery/Revision, unabhängigen Folgen,
fehlenden oder widersprüchlichen eigenen Belegen und nicht nativ
emittierten Aliasfeldern. Die alte synthetische Heap-Markerprobe ist
als solche benannt und prüft die tatsächliche Diagnose; die positive
Rückgabe wird durch native Aktionen mit vollständigem Receipt getestet.

Strikt Native 14 und Web 14 explizite veränderte Roots mit tatsächlichen
Imports und realen Deklarationen: jeweils Exit 0. Engine-Struktur
1098 Module/0 Zyklen, ChoiceSource 21 Selbsttests/276 Arten,
Paketgrenzen 4955 Dateien und I18n 5987/3/74 grün. Unabhängige
quellengebundene Reviews von Native-/Shared-, Web- und Prüfkorrekturen.
Fehlende Originalfixtures der Sparse-Arbeitskopie wurden vor der
gezielten Nachprüfung bytegenau aus der festen Basis ergänzt.
Keine breite lokale Paket-/Workspace-/CI-/Browser-/Undo-/Transportlast-
oder Performanceprüfung. Keine Behauptung einer Gesamtabnahme.

Modellbilanz: 138 Modell-TS/TSX-Dateien ohne Tests, 28.159 → 28.192
physische Zeilen (+33 eigen, +2515 gegenüber Ursprung 25.677). Produkt
25 Pfade +394/−105, Tests/Fixtures 4 +583/−10, Dokumentation separat.
Keine Verlagerung als Einsparung oder Gesamtreduktion. Vollständiger
Patch, Prüfnachweis und Rohbelege in der privaten Space-Auftragsseite.
Diese A-Lieferung wurde trotz der gezielten grünen Kontrollen lokal
wegen drei Shared-Mängeln nicht abgenommen: unzulässiger fremder
Runner-Local-Einfluss auf Archives-Zahlung, fehlendes inneres Local-Feld
verdrängt gültigen Part, fehlendes inneres Part-Feld verdrängt gültigen
Local. Lokale Root-Gegenproben: 9 rot / 7 grün. N1 ersetzt A; keine
Integration von A.


### CHR-06b.15 N1 – unabhängige Belegquellen

Ersatz für A auf unverändertem d9511ef1/Basisbaum 35e35349e65e2393b299e360407fa6bfc3cc2148.
Originale Root-Gegenproben mit ausschließlich vier angepassten Importpfaden
in der Cloud: 9 rot / 7 grün vor Korrektur, anschließend alle 16 grün.
Finale enge Auswahl 38/38 (16 originale Root-Gegenproben, 16 tatsächliche
Runner-Familientests einschließlich zweier neuer Dauerproben, vier
gebundene Archives-Prüfungen einschließlich einer neuen F1-Dauerprobe,
zwei Shared-Collector-Prüfungen; 76 nicht ausgewählt). Tatsächliche
native Aktion/Topinstanz, Sicht und Replay bleiben gebunden; absichtlich
fehlende oder widersprüchliche innere Wire-Felder sind synthetische
Kopien nativer Ereignisse, keine behauptete native Erzeugung. Unveränderte
native Produktquellen anhand exakter Blob- und SHA-Bindungen aus A.

Web: 43/43 gezielte Fälle (24 N1-Inner-Field-Fälle, sechs N1-F1-/Alias-Fälle,
neun bestehende Runner-Matrizen, vier gebundene Nachbarkontrollen;
228 nicht ausgewählt). Die neuen 24 Fälle waren vor Korrektur sämtlich
rot, die drei F1-Fälle und anschließenden drei Aliasfälle reproduzierten
zusätzlich verdrängte gültige Archives-Folgen, eine spuriöse Diagnose,
einen Projektionsfehler bzw. unzulässige Kartenidentität. Vorhandene
Assertions unverändert. DE/EN/FR, Runner/Korp/serverprojizierter
Beobachter, simple/medium/full einschließlich tatsächlicher atomarer
Ausschnitte. Zahlung 1 oder echte Null, Bewegung, tatsächliche
Aktionsmarke und unabhängige gleichartige Folgen bleiben vollständig.
Fremde Runner-Aliasse werden in Roh- und Projektionskartenleser nicht
freigegeben; legitime Archives-Zahlung, Quelle und unabhängige Effekte
bleiben sichtbar. Keine Primärrekonstruktion oder neue native Mechanik.

Strikt vier explizite Shared/Native-Roots mit 2.461 tatsächlichen
Dateien und neun Web-Roots mit 2.724 tatsächlichen Dateien, beide Exit 0.
Eine frühere optionale Turn-Typdiagnose im neuen Test wurde mit einem
expliziten Bindungsnachweis korrigiert; keine Compileroption oder Assertion
abgeschwächt. Paketgrenzen (4.955 Dateien) und ChoiceSource (276 Arten)
frisch grün; unveränderte native Strukturgates und
unveränderte Sprachkataloge anhand A-Quellbindung wiederverwendet.
Unabhängige erneute Shared-, Native-, Web- und Paketabschlussprüfung.
138 Modell-TS/TSX-Dateien ohne Tests, 28.159 → 28.197 physische Zeilen
(+38 gegen Basis, +5 zu A). Produkt 25 Pfade +436/−104,
Tests/Fixtures sechs Pfade +752/−10; Dokumentation getrennt. Keine
Gesamtreduktion, keine vollständige Paket-/Workspace-/CI-/Browser-/Undo-/
Transportlast-/Performanceabnahme. N1-Ersatzpatch, vollständiger
Prüfnachweis und Rohbelege auf derselben privaten Space-Auftragsseite;
die anschließende lokale Codex-N1-Abnahme ist im folgenden Abschnitt belegt.

### Lokale Codex-Nachprüfung von N1

Der vollständige N1-Ersatz wurde nach unabhängiger Eingangs- und frischer
A-Sicherungsprüfung genau einmal auf d951 angewandt. Alle 35 Pfade,
Neublobs und vollständigen Arbeitsbytes stimmen mit dem Originalmanifest
und Rohbaum fe6f6fd9cade205bdb889d4c603c37a92adcfb87 überein. A bleibt
im neuen verifizierten Stash und als vollständige Index-/Arbeitsbytesicherung
erhalten; sämtliche 18 alten Stashes bleiben unverändert.

Lokal frisch ausgeführt: 38 Native-/Sharedfälle und 43 Webfälle, alle grün.
Darin bestehen die originalen 16 Root-Erwartungen unverändert, ohne
Importanpassung. Das sind 65 dauerhafte Fälle und 16 zusätzliche private
Root-Gegenproben. Vier unveränderte Native-Nachbarfälle sind anhand
identischer maßgeblicher Quellen und vorhandener A-Logs wiederverwendet,
nicht erneut ausgeführt. Die 69 dauerhaften Fälle werden deshalb nicht
als 69 frisch ausgeführte Fälle dargestellt. Strikt vier Native-/Shared-
Einstiege mit 2461 tatsächlichen Programmdateien sowie neun Web-Einstiege
mit 2724 Dateien: jeweils Exit 0 und keine Diagnose. Paketgrenzen lokal
4957, Cloud 4955 getrennt; ChoiceSource lokal 276. Engine-Struktur
1098/0, I18n 5987/3/74 und Choice-Selbsttest 21 gelten quellengebunden
unverändert weiter. Frische getrennte Native-, Shared- und Web-Produktreviews
sind bestanden. Der frische unabhängige Paketabschlussreview ist ebenfalls bestanden.
Die oben genannte Modellbilanz von 138/28197 (+38) bleibt unverändert.
Keine Browser-, Undo-, Transportlast-, CI-, Performance- oder Gesamtabnahme.

### N1 nach aktuellem main-Abgleich

Akzeptierter eigener Produktcommit a7c60574f9f0a0a4df4335f51ade21296945a0c2.
Main c5898b4562ffee90d0cb9ce98da4be92b6cfdcaa wurde zuerst konfliktfrei
in den Arbeitsbranch übernommen. Prüfstand 17949ca5982eeede57c02617ec214069178c5cde,
Baum 1552878e6a3d1790cb32b740bfd1b67b6fabda54. Alle 35 eigenen
und 95 fremden geänderten Pfade sind jeweils blobgenau erhalten.
Der frische unabhängige Integrationsreview ist bestanden.

Wegen geänderter gemeinsamer Ausführungs- und Präsentationspfade
lokal erneut gezielt ausgeführt: dieselben 38 Native-/Sharedfälle und
43 Webfälle, alle grün. Dazu sechs vom Reviewer benannte bestehende
Webfälle für tatsächliche Agendapunktzahlung und Wartungsabgang in
DE/EN/FR, ebenfalls grün. Insgesamt 87 frisch ausgeführte Fälle auf
diesem kombinierten Stand, darin weiterhin 16 unveränderte private
Root-Gegenproben. Kein neuer breiter Nachbartestlauf. Dieselben vier
Native-/Shared-Einstiege mit 2463 tatsächlichen Programmdateien und
neun Web-Einstiege mit 2726 Dateien sind ohne Diagnose. ChoiceSource
276 und Paketgrenzen 4964 frisch grün. Diese lokalen Zahlen bleiben
von der festen Cloudbasis getrennt. Vier Native-Nachbarn und unveränderte
Struktur-/I18n-/Choice-Selbsttestbelege weiterhin quellengebunden gültig.

Modell nach main-Abgleich: 138 Dateien/28219 Zeilen; +38 eigenes B15
und +22 aus fremden Main-Änderungen (credit-payment und event-supplements),
insgesamt +2542 gegenüber ursprünglichen 25677 Zeilen. Produkt-, Test-
und Dokumentationsänderungen bleiben getrennt. Keine Gesamtreduktion.
Tatsächliche spätere Übernahme und Upstreambestätigung sind im privaten
Integrationsnachweis geführt; daraus folgt keine Browser-, Undo-, CI-,
Transportlast-, Performance- oder Gesamtabnahme.

### Atomare öffentliche Heap→Rig-Programminstallation – CHR-06b.16

Feste Cloudbasis `221d1738d99a5a1350407ab6072027d2293d132e`, Baum
`45480841192744c4e351285e3d98eab4ffccdc7d`. Die ursprünglich tatsächlich
ausgeführte Afterimage→Cloak-Aktivierung (5 Credits, eine Aktion, zugehöriger
separater OnInstall-Gewinn) belegt die fehlende typisierte gemeinsame
Quittung: eine native Originalprobe sowie drei Web-Sprachvarianten rot.
Der vorherige öffentliche Payload meldete nur den emittierten
`installedProgramDefinitionId`-Spiegel; der interne zweite Alias ist
kein öffentlicher Beleg. Kein vorbestehender falscher Kostenbetrag behauptet.

Die atomare Quittung stammt aus echter Quellen-RFG/Aktivierung und dem
tatsächlichen inneren Installationszahler; Placement wird vor OnInstall
erfasst. Native 40/40 gezielte Endfassungsfälle in sieben Dateien
(12 neue atomare Fälle, fünf bestehende Afterimage-, fünf Stack-/Reserve-,
16 Grip-N1- und zwei Pflicht-Run-/gewöhnliche Installationsfälle;
136 andere nicht ausgewählt). Zwei tatsächliche Nutzungen 5/0 Credits,
gleiche Definition/verschiedene physische Kopien, vier Host×ICE-
Varianten (auch verdecktes ICE), 18 Subtype×Host/Rig×Zahlungsvarianten,
Hardwarehost und echte Nullzahlung trotz eigenständigem +1 Creditgewinn,
echte Pflicht-Run-Fortsetzung. JSON/Replay, Sichten und
Zufallsjournal, native Neuversion und Eingabeabweichungen, tatsächliche
Kosten und atomare Ablehnungen geprüft. In vorbereitetem kontrolliertem
Alt-Quote-Versuch weist der echte Resolver 5 gegen 6 vor Zahlung zurück;
kein regulär möglicher gleicher Versionsstand mit geändertem
eingefrorenem Katalogpreis behauptet. Action-IDs bleiben unverändert.
Die öffentliche Installationskennung bindet die physische Installation
und wird bei Abgang gelöscht, nicht aus einem neuen Listenindex erraten.

Bei kontrolliertem künstlichem verdecktem Heap-Gegenziel bleiben die
neuen öffentlichen Ereignisse exakt gleich. Die bestehende allgemeine
Raw-Heap-Abwurfprojektion zeigt den bereits vorher abweichenden Eintrag
in dieser unzulässigen Stellung; keine Korrektur dieser anderen
Projektion und kein Nachweis eines legalen verdeckten Heap-Zustands.
Gezielte beschädigte Public-Wire-Zeugen, echte Widersprüche, null vs.
fehlendes/illtypisiertes inneres Feld, eigene und fremde Aliase,
Phasen-/Schritt- und Quellenwiderspruch ohne Primärsynthese.

Web 41/41 selektierte Fälle an unverändertem finalem Web-Quellstand
(25 direkt, darunter 19 Heap, sechs Stack; ein alter Maintenance-Fall
mit fachlich konkreter statt bloßer Titelprüfung, zehn Grip-N1,
drei Archives, zwei Temporary; 108 nicht ausgewählt).
Tatsächliche native/replaybasierte geordnete unabhängige RowDTO-Solls,
Überschrift/Zeilen, Diagnose, Referenzen, Aktionsbadge, DE/EN/FR,
Runner/Korp/serverprojizierter Beobachter und simple/medium/full.
Die 18 angebotenen Subtype×Host×Zahlungsvarianten, vier Host×ICE-Fälle,
Hardwarehost und null plus unabhängiger Gewinn sind in den gebundenen
Testschleifen enthalten, nicht zusätzliche eigenständige Testfälle.
Kontrollierte synthetische beschädigte eigene/fremde Local-/Part-
Zeugen zeigen Diagnose statt Primärrekonstruktion und erhalten
unabhängige Folgebelege. Der Reviewer-Grenzfall starker atomarer Marker
mit beschädigtem Actor/Version und bloßem Fremd-Local war vor der
letzten Claim-Korrektur rot und ist grün; kein fremder Badge oder
ungebundene Identität. Die bisherigen Stack-/Grip-/Archives-/Temporary-
Verträge bleiben bestehen.

An unabhängigen Etappenreviews bestätigte Befunde ursächlich behoben.
Die tatsächliche Layer-Prüfung war zunächst wegen zweier Ability→Game-
Importe rot; korrigiert über bestehenden typisierten
Installationsport/Bootstrap, danach Engine-Struktur 1105/0 und
ChoiceSource 276/21 grün. Unabhängiger abschließender Native-
Architekturreview PASS. Exakt wieder ausgeführtes ursprüngliches
5-Credit-Ereignis in beiden Sichten vor/nach der Portkorrektur
byteidentisch, SHA-256
`aeb088c6c2ff4715635174f7cdc489402164aeee5862742189465e206177eb7a`.
Nach der Portkorrektur 16/16 ausgewählte tatsächlich native Web-
Positivfälle frisch grün (61 nicht ausgewählt). Die übrigen unverändert
gebundenen Web-Fehlerbelege stammen aus dem 41er Lauf; kein doppeltes
Zählen. Unabhängiger finaler Web-Review PASS. Native strikte 17 explizite
Einstiege/2459 einbezogene Dateien ohne Diagnose. Der erste gerichtete
Web-Typecheck zeigte sechs konkrete Typfehler im eigenen Union-Test
und an der generischen Payload-Kopie; ohne fachliche Erwartungsänderung
behoben, abschließend 12 explizite Web-Einstiege/2736 eingebundene
Dateien ohne Diagnose. Frisch unabhängig lesend bestätigt; die zehn
durch die reine Typkorrektur betroffenen Prüfungen sind erneut grün
(Teilmenge der 41). Paketgrenzen 4964 erneut und I18n 5994/3/74 grün. [Auftrag und vollständige Cloud-Nachweise](https://chatgpt.com/space/page_fc882ae143008191a6106c35dc64306d).
Zum Zeitpunkt der Cloud-Rückgabe war die lokale Codex-Produktabnahme offen;
der nachfolgende Abschnitt führt die aktuelle lokale Nachprüfung. Keine
Browser-/Undo-/CI-/Last-, Performance- oder Gesamtabnahme, keine andere
Kartenfamilie oder Regeländerung.

Modell: 138 Dateien/28219 → 138/28298 physische Zeilen; +79 eigenes
B16, +2621 gegenüber ursprünglicher Basis 25677. Produkt 26 Pfade
+587/−130, Tests/Fixtures 4 Pfade +844/−6, Dokumentation separat.
Keine Gesamtreduktion.

### Lokale Codex-Nachprüfung von CHR-06b.16 A

Drei vollständige UTF-8-Originale, 34 Pfade/97 Hunks und 121 vollständige
Rohabschnitte wurden unabhängig authentifiziert. Der isolierte Ergebnisbaum
8152c2f067c72d5138a384197892bf83dd503dd5 und die Reverseprobe auf den
Basisbaum stimmen. Vor der genau einmaligen realen Anwendung wurden der
vollständige aktuelle Index und sämtliche 34 Basisarbeitsdateien frisch
gesichert. Alle 19 geschützten Stashes und Originalrückgaben bleiben erhalten.

Lokal frisch ausgeführt: 40 Native-/Sharedfälle in sieben Dateien und
41 Webfälle in fünf Dateien; alle 81 grün. Die 136 beziehungsweise 108
nicht ausgewählten Fälle wurden nicht ausgeführt. Die Cloud-Teilmengen
16 und zehn werden nicht zusätzlich gezählt. Strikte 17 Native-/Shared-
Einstiege mit 2459 tatsächlichen Programmdateien sowie zwölf Web-Einstiege
mit 2736 Dateien: jeweils Exit 0, keine Diagnose. Die vollständigen
Konfigurationen, Befehle, Logs und Quellbindungen sind privat gesichert.

Frische lokale Gates: Engine-Struktur 1105 Produktionsdateien/0 Zyklen,
ChoiceSource 276 Kinds, Paketgrenzen 4966 lokale Dateien und I18n
5994 Meldungen/3 Sprachen/74 Oberflächen. Der Cloud-Paketgrenzenwert
4964 bleibt ein getrennter Beleg; der frühere Cloud-Choice-Selbsttest
21 ist kein neuer lokaler Lauf. Drei getrennte frische unabhängige
Native-, Shared- und Web-Produktreviews sind bestanden. Abschließendes
Paketreview und aktueller main-Abgleich sind nachfolgend belegt. Die oben dokumentierte
Modellbilanz 138/28298 (+79 eigen) und alle fachlichen Grenzen bleiben
unverändert; keine Browser-, Undo-, CI-, Last-, Performance- oder Gesamtabnahme.

### CHR-06b.16 A nach aktuellem main-Abgleich

Abgenommener eigener Produktcommit 1b3995c50bcd8692ec016da52fccf932c38933b6.
Main 98f3cc87213ab19c41d2ab419a04236b380cd83d wurde zuerst konfliktfrei
in den Arbeitsbranch übernommen. Prüfstand 2e638283d575b6ffe035ed9fc1699ce220701c9a,
Baum c58efc8a21f16eca1ba03f645f98f6ddb37a30ca. Eigene und fremde Änderungen
sind jeweils blobgenau erhalten; der unabhängige Integrationsreview ist bestanden.

Wegen geänderter gemeinsamer Lifecycle-, Zahlungs-, Quote-, Sicht- und
Präsentationsabhängigkeiten dieselben 40 Native-/Sharedfälle und 41 Webfälle
lokal erneut gezielt ausgeführt, alle grün. Keine zusätzlichen 16-/10-Cloud-
Teilmengen und keine gesonderten neuen Rootfälle hinzugezählt. Dieselben
17 Native-/Shared-Einstiege mit 2463 tatsächlichen Programmdateien und
zwölf Web-Einstiege mit 2740 Dateien: Exit 0, keine Diagnose.
Engine-Struktur 1110 Produktionsdateien/0 Zyklen, ChoiceSource 276 und
Paketgrenzen 4972 frisch grün. Cloud 4964 und lokaler A-Stand 4966 bleiben
getrennte frühere Belege. I18n 5994/3/74 anhand identischer 85 Checker-/
Eingabeblobs quellengebunden wiederverwendet, kein erneuter Lauf behauptet.

Modell 138/28298 physische Zeilen; +79 eigenes B16,
0 fremde Modellzeilen seit Basis 28219, +2621 gegenüber Ursprung25677.
Produkt-, Test-/Fixture- und Dokumentationsbilanz bleiben getrennt.
Keine Gesamtreduktion. Tatsächliche spätere Übernahme und beide
Upstreambestätigungen führen die privaten Integrationsnachweise.
Keine Browser-, Undo-, CI-, Last-, Performance- oder Gesamtabnahme;
weitere Familien und Modusrückbau bleiben offen.

### Weiterer main-Abgleich vor der Nutzerpause

Nach der bereits geprüften Pausendokumentation lief main mit Änderungen an
Such-/Choice-Ownern, öffentlichen Bindungen und Shared-Parametern weiter.
Main 81fdbaffdd57df5cdb27084662df3b1ebd090b0f wurde deshalb ebenfalls zuerst
konfliktfrei in den eigenen Worktree übernommen. Kombinierter Prüfstand
1a66a3f90228c57a2878dc2aea54c8d682619c0c, Baum 0b2985305480ab0a144211a5ee3e75f387616d79.
Die erste Abnahme samt Architekturfindings bleibt quellengebunden gültig;
das neue native Delta erhielt eigene enge Nachprüfungen.

Dieselben 40 Native-/Shared- und 41 Webfälle sind erneut frisch grün;
17/12 strikte Einstiege mit 2462/2739 tatsächlichen Programmdateien,
Exit0 und keine Diagnose. Engine-Struktur1109/0, ChoiceSource275 und
Paketgrenzen4971 frisch grün. Diese Werte gehören zum zweiten Mainstand;
1110/0,276,4972 bleiben Ergebnisse des vorherigen Mainstands.
I18n5994/3/74 anhand derselben85 unveränderten Checker-/Eingabeblobs
wiederverwendet. Alle tatsächlichen vollständigen Logs, Konfigurationen,
178 Quellbindungen je Prüfung und Zusammenführungsbelege bleiben privat
unter CHR-06b.16-A-Main2-* erhalten. Der erste Helferstart scheiterte
vor jedem Test am Git-Ausgabepuffer; nach dokumentierter reiner
Helferkorrektur wurden unveränderte Selektoren und Sollwerte ausgeführt.

Modell unverändert138/28298,+79 eigenesB16 und0fremdeModellzeilen seit28219,
+2621gegenUrsprung25677. Keine Gesamtreduktion. Tatsächliche abschließende
unabhängige Prüfung und Übernahme stehen im privaten Integrationsnachweis;
keine weitere Familie, breite Prüfung oder Gesamtabnahme. Die Nutzerpause
und die dokumentierte Empfehlung zur Konsolidierung vor neuen Familien gelten.

### CHR-05a.4 – Gemeinsame Ausgabe bei Suchbeginn und Rückgabe

Ausgangspunkt war `1c36242a12` mit 28.302 Modellzeilen. Die Einzelansicht und
die gruppierte Chronik verwenden `searchBeginningRows` für Zahlung, Abwurf der
Quelle, Abwurf aus der Hand und offene Suche. Die Überschrift, der Bezug der
Zeilenschlüssel zum Ereignis und das Ersetzen der offenen Suche bleiben bei
den Ansichten. Abgeschlossene einstufige Suchen behalten ihre eigene zeitliche
Einordnung.

`directStackReturnRows` gibt die zurückgelegten Programme und die erste
Mischung aus. Die Einzelansicht kann die Rückgabe auch bei beschädigter
Folgenbindung aus einem unabhängigen Beleg zeigen. Die gebundene Folge
prüft weiterhin den vollständigen Zusammenhang. Die zweite Mischung bei
Abschluss hat einen eigenen Zeitpunkt. Ebenso bleiben Aktivierung,
Installationspreis, verbrauchte und zurückgegebene Reserve unterscheidbar.

Dot und Codex prüften mit Namensfiltern 13 von 54 Fällen in DE/EN/FR.
Zehn betreffen den Suchbeginn mit belegter Nullzahlung im Heap, Aktivierung
mit Abwurf der Quelle, zwei bezahlten Suchen oder zwei abgeworfenen Handkarten
und einem privaten Treffer. Drei betreffen die Gegenprobe mit nativ ausgeführten
Aktionen ab vorbereiteter Stellung. 226 bleibt installiert, 266 und 267 gehen
zurück. Die Wiederinstallation von 266 kostet einen reservierten Credit, einer
fließt zurück. Beide Mischungen, Sichtgrenzen, Replay und die unabhängig
belegte Rückgabe bei absichtlich beschädigter Primärbindung sind geprüft.

Die vier Entscheidungen beim Suchbeginn und die Ausgabe der Rückgabe samt
erster Mischung werden jeweils nur einmal formuliert. Die gemeinsamen
Ergebniszeilen und ihre Verarbeitung benötigen netto 17 zusätzliche
Modellzeilen (+28/−11, +322 Bytes). Das Modell hat nun 28.319 Zeilen in
138 Dateien ohne Tests. Seit `ae5d873` sind es 21 Zeilen mehr. Andere
Produktschichten, Hilfen und Sprachkataloge bleiben unverändert. Tests
+89/−4, Dokumentation getrennt. Die geforderte Gesamtreduktion ist offen.

### CHR-05a.5a – Einmalige Auswertung für Einzelansicht und Panel

Bei direkter Stack- und Heap-Installation, Rücknahme in die Runner-Hand,
Archives→HQ und temporärer Programminstallation bindet `localPrimaryResults`
den eindeutigen lokalen Teil an sein ursprüngliches öffentliches Ereignis.
Registrierung, Prüfung der darstellbaren Schritte und Diagnose verwenden
dieses Ergebnis in derselben Sicht und Revision. Eine von Shared gebildete
Gruppe behält ihren konkreten `step.part`. Bei einem Ausschnitt gelten nur
die lokal belegten Fakten.

Die Reihenfolgen für Registrierung, Diagnose und bevorzugte Anzeige
unterscheiden sich. Die Rücknahme trägt ihre Aktion selbst. Direkte
Installation, Archives und temporäre Installation tragen die Aktion jeweils
nur im ersten Schritt, bei Archives zusätzlich nur in der Phase `opened`,
bei temporärer Installation nur in `source`. Eine Rückgabe in `returned`
eröffnet keine neue Aktionsquelle.

`localResultPresentation` bestimmt die bevorzugte Zuständigkeit einmal.
Ohne lokale Zuständigkeit entsteht kein Ausgabeplan. Die drei lokalen
Zeilenfunktionen für Direct, Grip und Archives verarbeiten die privat
gebundenen Fakten. Die Einzelansicht zeigt die zur bevorzugten Quelle
gehörenden Folgen. Das Panel erhält alle unabhängig gültigen Restzeilen.
Eine bereits gebundene Gruppe erhält weder eine zweite Aktionsmarke noch
dieselben Zeilen erneut. Die bereinigte Ereignissicht und die gebundene
Gruppe behalten ihre jeweils eigene Prüfung.

Die native Gegenprobe gibt aus einer vorbereiteten Stellung 266 und 267
zurück. 226 bleibt installiert. Die Wahl von 268 ist zulässig, das Geld
reicht für die Installation nicht. Von der Reserve werden 0 verbraucht und
2 zurückgegeben. Beide Mischungen und der Endhash im Replay sind belegt.
Ein isolierter Abschluss erbt keine frühere Aktion oder Rückgabe. Bei
fehlendem Zwischenschritt bleiben Start und Ende getrennt sichtbar.
`missing_start` gehört zum Abschluss, `step_gap` zum Start.

Dot und Codex prüften jeweils 18 per Namen ausgewählte Fälle in DE/EN/FR.
Lokal liefen 15 vor dem Abgleich und die drei Archives-Fälle wegen der
geänderten Prüfung des Korp-Hauptfensters erstmals auf dem zusammengeführten
Stand. Zwei zusätzliche kontrollierte Proben bei Dot sichern die unabhängige
Agenda-Zahlung und die Beschreibung einer konkurrierenden Quelle ab.

Gegenüber `132a7c0646` benötigt die abgenommene Fassung `bfd95b1749`
24 zusätzliche Modellzeilen und spart 10 Zeilen im Panel. Die private
Faktenbindung und die getrennten Belegkontexte benötigen weiterhin Platz.
Die Nacharbeit hat gegenüber dem ersten Entwurf sieben Produktzeilen
eingespart. Die vier Produktdateien sind gegenüber der Paketbasis zusammen
3.437 Bytes kleiner. Die Tests wachsen um 45 Zeilen. Andere Produktschichten,
Hilfen und Kataloge bleiben unverändert.

### Architekturprüfung der ersten drei Rückbaupakete

Die unabhängige Prüfung bestätigt gemeinsame Preis- und Zielausgabe,
gemeinsamen Suchbeginn, Rückgabe mit erster Mischung und die lokale
Belegauswertung. Die zusätzlichen Kombinationen benötigen weder einen
eigenen Kartenzweig noch neue Übersetzungen. Die dichte Schreibweise
einzelner Bindungen erschwert die Prüfung. Für weitere Einsparungen zählt
der Wegfall wiederholter Arbeit. Eine Laufzeitverbesserung wurde nicht gemessen.

| Stand | Modell ohne Tests | Panel | Summe |
| --- | ---: | ---: | ---: |
| Ursprung `9414023c88` | 25.677 | 944 | 26.621 |
| Rückbaubeginn `ae5d873` | 28.298 | 1.044 | 29.342 |
| Nach drei Paketen `bfd95b1749` | 28.343 | 1.034 | 29.377 |

Seit Rückbaubeginn sind die vier Produktdateien 3.283 Bytes kleiner,
aber 35 Zeilen länger. Die Tests der drei Pakete wuchsen um 185 Zeilen.
Der Rückbau bleibt offen. Der nächste Vergleich beginnt mit dem geprüften
Stand nach drei Paketen und bezieht weiterhin `ae5d873` ein.

### CHR-05a.5b – Gemeinsame Registrierung lokaler Ergebnislisten

Fünf Stellen in `result-list.ts` erzeugten und registrierten je eine
Ergebnisliste für einen einzelnen Schritt. Jetzt verwenden Stackvorlage,
gewählte Offenlegung, die vier zuvor gebündelten Abläufe, Agenda-Bereinigung
und Suche dieselbe Registrierung. Die Diagnose in `sequence-presentation.ts`
unterscheidet anhand derselben lokalen Belege fehlende und ungültige Teile.
Die Auswertung gilt für das konkrete öffentliche Ereignis, seine Sicht,
Sprache und Kartentitel in diesem Aufruf. Shared gruppiert die Schritte.
Eine akzeptierte Gruppe behält den tatsächlich gebundenen Teil.

Bei Stackvorlage und Offenlegung kann der Gruppierer den lokalen Schritt
bereits erfasst haben. Die Aktionszuordnung bleibt dann ohne zweite Liste
erhalten. Der Breach-Abschluss trägt keine neue Aktion oder Quelle.
Eine bezahlte Korp-Reaktion bleibt eigenständig. Die Suche markiert auch
einen abgewiesenen Versuch und weist die Aktion weiterhin separat zu.

Die native Gegenprobe deckt zwei ICE derselben Definition 491 an HQ und
Remote 1 auf. Jede Position erscheint einmal. Die nicht gewählte Karte 117
fehlt im Ergebnis. Der isolierte Abschluss übernimmt weder Zahlung noch
Aktion. Die Prüfung umfasst die vollständige Folge, eine kontrollierte
Lücke, die Diagnose am richtigen Ereignis und Replay für beide Seiten
und Beobachter in DE/EN/FR. Die Kombination benötigt keine zusätzliche
Ausgabeentscheidung oder Übersetzung.

Dot prüfte 29 gezielte Fälle und verglich die Typdiagnosen für die drei
geänderten TypeScript-Einstiege mit der Basis. Lokal bestanden 16 dieser
Fälle mit Namensfilter. Die übrigen Nachweise wurden übernommen.

| Vergleich | Modell (138 Dateien) | Panel | Summe |
| --- | ---: | ---: | ---: |
| Rückbaubeginn `ae5d873` | 28.298 | 1.044 | 29.342 |
| Paketbasis `f8ee04e396` | 28.343 | 1.034 | 29.377 |
| Abgenommen `2aeeec84ba` | 28.305 | 1.034 | 29.339 |

Die beiden Modelldateien verlieren zusammen 38 Zeilen (+99/−137) und
2.308 Bytes. Die Testdatei wächst um 79 Zeilen. Panel, Engine, Shared,
Hilfen und Kataloge bleiben im Paket unverändert. Seit `ae5d873` sind
Modell und Panel zusammen drei Zeilen und 5.591 Bytes kleiner. Gegenüber
dem ursprünglichen Modell mit 25.677 Zeilen bleiben 2.628 zusätzliche
Modellzeilen. Die Messung erlaubt keine Aussage zur Laufzeit.

Die unabhängige Architekturprüfung bestätigt die Zusammenführung.
Der Rückbau geht weiter. Bei einer gültigen Suchöffnung kann die
Einzelansicht denselben lokalen Beleg bis zu sechsmal lesen. Titel,
Quellabwurf und Bereinigung sollen ihn in unverändertem Kontext gemeinsam
nutzen. Die Prüfung des konkreten Gruppenschritts bleibt eigenständig.


### CHR-05a.5c – Suchbeleg und Bereinigung erklärter Folgen

Die Einzelansicht verwendet denselben streng gelesenen Suchbeleg für
Titel, Preis, Quellabwurf und Bereinigung. Die Frageauflösung nutzt den
lokalen Beleg der aktuellen Projektion. Alle vier Zugriffe erfolgen mit
dem ursprünglichen Ereignisobjekt. Eine leere Belegmenge ist nur für ein
gebundenes Ereignis gültig. Mehrdeutige IDs und veraltete Revisionen
scheitern bereits in Shared. Der Gruppenschritt prüft sein eigenes
`step.part`. Beschädigte Effektlisten beanspruchen keinen Quellabwurf.

Suche, Inspektion, Stackvorlage, gewählte Offenlegung, direkte
Stack-Installation und Agenda-Bereinigung verwenden dieselbe Funktion
für wertgleiche Anzeigekopien. Jeder Verbraucher bestimmt weiterhin die
erklärten Felder. Fehlende und abweichende Werte bleiben von null Credits
und `false` unterscheidbar. Archives und temporäre Programme behalten
ihre abweichende Behandlung.

Beim Ersatzteilkatalog mit drei Credits kostet die Suche einen Credit.
Von 351 und 668 ist nur 668 bezahlbar. Nach einer Mischung und der
Installation für zwei Credits bleibt 351 auf der Hand, der Pool ist leer.
Die Kombination benötigt keinen neuen Ausgabezweig und keine Übersetzung.
Geprüft sind beide Spielseiten und Beobachter in DE/EN/FR, Replay-Endhash,
Ausschnitt, Lücke, gültige Revision und fehlender Titel. Dot belegte
27 gezielte Fälle. Die drei Sprachfälle der Gegenprobe bestanden nach
der Korrektur bei Dot und lokal. Zehn identische TS2345 in unveränderten
Webdateien auf Basis und Erstfassung wurden separat erfasst.

Die instrumentierte EN-Gegenprobe zeigt für alle drei Sichten einen
Rückgang der lokalen Belegauswertungen von sechs auf eine je Suchöffnung
und von zwei auf eine pro Ereignis der Projektion. Eine Laufzeitmessung
steht damit aus.

| Vergleich | Modell (138 Dateien) | Panel | Summe | Bytes |
| --- | ---: | ---: | ---: | ---: |
| Rückbaubeginn `ae5d873` | 28.298 | 1.044 | 29.342 | 1.189.924 |
| Letzte reguläre Prüfung `f8ee04e396` | 28.343 | 1.034 | 29.377 | 1.186.641 |
| Paketbasis `75db9fa89b` | 28.305 | 1.034 | 29.339 | 1.184.333 |
| Abgenommen `8bebfcbdcf` | 28.293 | 1.034 | 29.327 | 1.183.903 |

Drei Produktdateien verlieren zusammen zwölf Zeilen und 430 Bytes.
Zwei Testdateien wachsen um 135 Zeilen. Panel, Engine, Shared, Hilfen,
Karten und Sprachkataloge bleiben unverändert. Gegenüber dem ursprünglichen
Modell mit 25.677 Zeilen verbleiben 2.616 zusätzliche Zeilen.

Die unabhängige Architekturprüfung bestätigt die gemeinsame Verwendung
bei drei Installationspfaden, fünf Registrierungen und sechs Bereinigungen.
Vor dem Familienwechsel bleibt eine Mehrfachauswertung zu klären.
Die lokale Inspektionsdiagnose in `sequence-presentation.ts` liest
denselben Beleg bis zu dreimal. Bei Inspektion und Stackvorlage prüfen
Primärzuordnung und Ergebnisliste denselben akzeptierten Schritt erneut.
Die nächste Gegenprüfung trennt diese Aufrufe von der eigenständigen
Prüfung der Gruppenbindung in Shared.

### CHR-05a.5d – Stack-Belege einmal je Prüfung

Die lokale Inspektionsdiagnose prüft jedes Rohteil einmal. Sie verwendet
dieselben Fakten für Titel und Primärzuordnung. Bei Inspektion und
öffentlicher Stackvorlage teilen sich beide Entscheidungen die Prüfung
des akzeptierten Schritts. Die Primärzuordnung verlangt zusätzlich das
identische Ereignis aus `history.eventAt(step.event)` und einen eindeutigen
Anspruch. Bei künstlich verdoppelter ID ohne zweiten Rohteilanspruch bleibt
der eigenständig belegte Listenteil ohne Primärzuordnung sichtbar.
Lokale Rohteile, Shared und Gruppenformatierung prüfen jeweils ihren eigenen
Beleg. Die Auswertung gilt ausschließlich für die jeweilige Sicht, Revision,
Sprache und den benutzten Katalog.

Pico betrachtet 591, 668, 227 und 668. Nur die zweite 668 geht auf die
Hand. Die erste bleibt unter den drei privat geordneten Restkarten.
Die Chronik zeigt einen Fund und null Credits für die Übernahme. Es
wird nicht gemischt. Der Ablauf benötigt weder einen eigenen Ausgabezweig
noch eine Übersetzung. Zehn per Namen ausgewählte Fälle bestanden bei Dot
und lokal. Die Gegenprobe umfasst beide Spielseiten und Beobachter in
DE/EN/FR, Replay-Endhash, Ausschnitt, kontrollierte Lücke und fehlenden
Titel.

Die temporäre Instrumentierung desselben EN-Verlaufs ergab je Sicht die
folgenden Anzahlen von Belegauswertungen für die drei Phasen zusammen.

| Projektion | Basis | Nach lokaler Bündelung | Abgenommen |
| --- | ---: | ---: | ---: |
| Pico, lokale Diagnose | 9 | 3 | 3 |
| Pico, akzeptierter Schritt | 6 | 6 | 3 |
| Pico, Shared | 3 | 3 | 3 |
| Stackvorlage, lokaler Beleg | 3 | 3 | 3 |
| Stackvorlage, akzeptierter Schritt | 6 | 6 | 3 |
| Stackvorlage, Shared | 3 | 3 | 3 |

In der Pico-Einzelansicht sank die Zahl von sieben über fünf auf vier,
im Panel von 24 über 18 auf 15. Die unabhängigen Formatierungsschritte
blieben erhalten. Diese Zählung erlaubt keine Aussage zur Laufzeit.

| Vergleich | Modell (138 Dateien) | Panel | Summe | Bytes |
| --- | ---: | ---: | ---: | ---: |
| Rückbaubeginn `ae5d873` | 28.298 | 1.044 | 29.342 | 1.189.924 |
| Letzte reguläre Prüfung `f8ee04e396` | 28.343 | 1.034 | 29.377 | 1.186.641 |
| Paketbasis `a8d6234b7b` | 28.293 | 1.034 | 29.327 | 1.183.903 |
| Abgenommen `0691f8b93e` | 28.288 | 1.034 | 29.322 | 1.184.033 |

Die zwei Produktdateien verlieren zusammen fünf Zeilen und wachsen durch
die ausdrückliche Schrittbindung um 130 Bytes. Die Testdatei wächst um
76 Zeilen. Panel, Engine, Shared, Hilfen, Karten und Sprachkataloge
bleiben unverändert.

Die unabhängige Architekturprüfung nach sechs Paketen bestätigt den
Rückbau. Seit der letzten regulären Prüfung entfallen 55 Produktzeilen,
seit dem Neustart 20. Das Modell bleibt 2.611 Zeilen größer als zu Beginn
des Projekts. Die damals noch getrennte Bereinigung der
Anzeigefelder wurde in CHR-05a.6 zusammengeführt.

### Einmalige Auswertung des sichtbaren Verlaufs

Am Stand `969af6d802` ruft das Panel `projectChronicleSequences` beim
gemeinsamen Aufbau von Darstellung und Aktionsmarken einmal statt zweimal
auf. Der eigenständige Aufruf ohne Darstellungsplan benötigt weiterhin
einen Durchlauf. Das ergibt sich aus den Aufrufpfaden. Eine Zeitersparnis
wurde nicht gemessen.

Gegenüber `e7623a7ae6` bleiben Modell und Panel bei 28.288 und 1.034
Zeilen. Die explizite Prüfung auf `undefined` und die Einrückung erhöhen
den Umfang um 15 auf 1.184.048 Bytes. Seit `ae5d873` entfallen damit
20 Produktzeilen und 5.876 Bytes. Die beiden vorherigen Pilotprüfungen
ergänzten netto 374 Testzeilen, die Kontextprobe weitere 60.

### Gemeinsame Bereinigung von Anzeigefeldern

Bei `7907a96791` teilen sich Archiv-Rücknahme und temporäre
Programminstallation die vollständige Bereinigung eines Feldes. Die
Installationsbedingung wird einmal ausgewertet. Gegenüber `d80efeb5d4`
entfallen in `result-list.ts` zwei Zeilen und 87 Bytes. Die beiden
Testdateien wachsen um 29 Zeilen. Die übrigen Produktschichten, Hilfen
und Kataloge bleiben unverändert.

Modell und Panel umfassen 28.286 plus 1.034 Zeilen, zusammen 29.320
Zeilen und 1.183.961 Bytes. Gegenüber `e7623a7ae6` sind das zwei Zeilen
und 72 Bytes weniger. Seit `ae5d873` entfallen 22 Zeilen und 5.963 Bytes.

### Zahlungsquellen für Subroutinen

Bei `48cd58ae2e` verwenden zwei Einzüge denselben Zahlungsbeleg und
dieselbe Quellenanzeige. Die Entscheidung nennt den Preis einmal.
Der zusätzliche Preischip entfällt. Eine gemeinsame Prüfung zählt
Effektkennungen und Auflösungen je Quelle und Index in einem Durchgang
pro Auswertung. Der gemeinsame Einzug für mehrere Indizes wurde mit
kontrollierten Daten geprüft. Native Fälle belegen die Finanzierung,
Zahlung und Ablehnung samt Replay. Die drei direkt von der letzten
Korrektur betroffenen Webfälle bestanden bei Dot und lokal. Die
unveränderten Nachweise aus den Vorstufen gelten weiter.

| Stand | Modell | Panel | Zusammen | Bytes für Modell und Panel |
|---|---:|---:|---:|---:|
| Vor dem Paket `47d28b0b83` | 28.286 | 1.034 | 29.320 | 1.183.961 |
| Nach dem Paket `48cd58ae2e` | 28.466 | 1.034 | 29.500 | 1.194.856 |

Das Paket ergänzt netto 180 Modellzeilen, eine weitere Webzeile,
13 Enginezeilen und vier Zeilen in Shared. Der Produktcode wächst um
198 Zeilen und 12.431 Bytes, überwiegend für die Belegprüfung.
Die drei Testdateien wachsen um 197 Zeilen. Server, Hilfen und
Sprachkataloge bleiben unverändert. Dokumentation zählt separat.

Die unabhängige Architekturprüfung nach neun Produktpaketen bestätigt
den gemeinsamen Weg. Über alle betroffenen Produktschichten ergeben sich
gegenüber `e7623a7ae6` insgesamt 196 zusätzliche Zeilen und 12.359 Bytes,
seit `ae5d873` 176 zusätzliche Zeilen und 6.468 Bytes. Die vorherige
Einsparung von 22 Zeilen im Rückbau ist damit aufgebraucht.

Ereignis, Effekte, Kartenverweise, Finanzierung und Zusatztext werteten
damals denselben Beleg mehrfach aus. CHR-05a.7 bündelt die Prüfung.

### Gemeinsame Prüfung von Run-Zahlungen

Bei `25a0075821` teilen sich fünf Verbraucher die Prüfung eines
unveränderten Ereignisobjekts. Im kontrollierten Fall mit zwei bezahlten
Subroutinen und einem Verzicht wurde erfasst, wie oft der Leser den
Poolanteil des gemeinsamen Belegs auswertet.

| Bis einschließlich | Zuvor kumuliert | Jetzt kumuliert |
|---|---:|---:|
| Erste Ermittlung der Kartenverweise | 1 | 1 |
| Haupteintrag | 3 | 1 |
| Effekte | 6 | 1 |
| Kartenverweise der drei Einträge | 9 | 1 |

Die Zählung verwendet die tatsächlichen Formatierer in einem kontrollierten
Aufruf. Eine geänderte Projektion, eine neue Revision und ein unabhängiger
Aufruf erforderten jeweils eine weitere Prüfung. Fehlerhafte Fassungen
übernahmen keine Kartenverweise. Zwei getrennte Einzüge aus dem Pool und
aus gemischten Quellen neben einem unabhängigen Verzicht erforderten
keinen neuen Ausgabezweig. Drei gezielte Webfälle einschließlich einer
Panelprobe bestanden bei Dot und lokal. Eine Laufzeit wurde nicht verglichen.

Die gemeinsame Übergabe und die Bindung von Fehlern ergänzen 30 Zeilen
im Modell, sieben im Panel und zwei in der Ermittlung der Kartenverweise.
Der Produktcode wächst um 39 Zeilen und 2.225 Bytes. Die Testdatei
wächst um 52 Zeilen. Andere Produktschichten, Hilfsdateien und Kataloge
bleiben unverändert. Die Dokumentation wird getrennt gezählt.

Modell und Panel umfassen 28.496 plus 1.041 Zeilen, zusammen 29.537
Zeilen und 1.196.883 Bytes. Die unabhängige Architekturprüfung vor der
Fortsetzung der Zahlungsfälle bestätigt die gemeinsame Auswertung.
Seit `ae5d873` sind über alle betroffenen Produktschichten 215 Zeilen
und 8.693 Bytes hinzugekommen.

### Zahlungen nach dem Passieren von ICE

Bei `204a6ccfe9` verwenden die Fortkosten und der Verzicht auf einen
späteren Stärkebonus dieselbe Zuordnung von Entscheidung und tatsächlicher
Abbuchung. Der bisherige Ausgabezweig für Coyote mit 41 Zeilen entfällt.
Die vier neuen Texte je Sprache benennen die fachlichen Ausgänge.
Eine Kombination aus Ablehnung, Präventionswahl und einer unabhängigen
Gutschrift benötigt keinen eigenen Text. Auch bei vollständiger Verrechnung
oder vorgeschalteter Verteilung bleibt die Kostenursache erhalten.

Die Gegenprobe vergleicht native Entscheidungen und ihre öffentlichen
Ereignisse mit der Ausgabe in DE, EN und FR für beide Seiten und Zuschauer.
Ein Angebot, eine Ablehnung und eine offene Finanzierung erzeugen keine
bezahlte Folge. Bei gemischter Finanzierung erscheint der Preis einmal.
Verdeckte ICE bleiben anonym. Unpassende Fenster und Quellenbindungen
liefern keine erfundene Zuordnung. Die nativen Wiederholungen stimmen
jeweils im Zustands-Hash überein.

Die Nachprüfung der optionalen Titelübergabe betraf ausschließlich
`event-detail.ts` und den Webfall für Bezahlung und Ablehnung. Nach der
Zusammenführung mit `6be2216f4d` wurde wegen der geänderten öffentlichen
Kartenverweise nur der Rasmin-Bridger-Fall erneut geprüft. Alle drei
Prüfungen bestanden. Für die unveränderten Fälle gelten die vorhandenen
Einzelnachweise.

| Schicht gegenüber `84a51499a4` | Nettozeilen | Nettobytes |
|---|---:|---:|
| Modell | +81 | +7.438 |
| Panel | 0 | 0 |
| Übriges Web | 0 | +2 |
| Engine | +89 | +5.935 |
| Gemeinsame Typen | +12 | +560 |
| Produkt gesamt | +182 | +13.935 |

Die Tests wachsen separat um 436 Zeilen, die Kataloge um zwölf.
Modell und Panel umfassen 28.577 plus 1.041 Zeilen und zusammen
1.204.321 Bytes. Seit `ae5d873` wächst der Produktcode um 397 Zeilen
und 22.628 Bytes. Davon entfallen 221 Zeilen und 16.160 Bytes auf die
beiden Pakete seit der regelmäßigen Architekturprüfung bei `076e7b3116`.
Nach dem nächsten Produktpaket ist der Gesamttrend erneut zu prüfen.
