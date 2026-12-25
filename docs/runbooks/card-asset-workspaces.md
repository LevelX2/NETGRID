# Kartenbilder je Arbeitsbereich auswählen (Schritt 6)

Die versioniert gebundene [Bezugsvorbereitung in Schritt 8a](card-asset-delivery.md)
kann die Spiel- und Produktionsauswahlen unabhängig vorbereiten. Bei zwei
unterschiedlichen Bildbasen `--game-basis` und `--production-basis` statt
des gemeinsamen `--basis` verwenden; keine automatische Umschaltung.

Der bisherige Git-Betrieb und die installierte Auslieferung bleiben aktiv.
Die neue Anbindung ist ausdrücklich lokal und optional. Kein Release,
kein Paketdownload, keine Umschaltung eines laufenden Dienstes. Der
[Schritt-5-Vertrag](card-asset-sync-local.md) für geprüfte Pakete und
gemeinsamen unveränderlichen Store bleibt unverändert.

## Worktree und Auswahl

Den freigegebenen Code und die Textmanifeste für den gewünschten
Bildstand in einem eigenen, eigentümergebundenen Worktree bereitstellen.
Die alte Vorgabe `-AssetSource Git` bleibt erhalten. Paketbasierte
Worktrees ausdrücklich so anlegen (im primären Checkout und mit der
`CODEX_THREAD_ID` des jeweiligen Ursprungschats):

```powershell
./scripts/new-netgrid-worktree.ps1 -Name bildprobe-web -Profile Web -AssetSource Packages -Base <geprüfter-Commit>
./scripts/new-netgrid-worktree.ps1 -Name bildprobe-draft -Profile Full -AssetSource Packages -Base <geprüfter-Commit>
```

Standard und AI benötigen für reine Logikarbeit keine Bildauswahl.
Paket-Web/Full verwenden die verwalteten Kartenbilder nicht aus dem
Git-Checkout. Unabhängige UI-Ressourcen wie Set-Hüllen bleiben separat.
Die lesende Bootstrap-Regel `node scripts/netgrid-worktree.mjs rules web packages`
funktioniert auch vor dem ersten Checkout. Sparse-Checkout ist keine
Löschfreigabe und ändert weder Git-Historie noch gemeinsame Git-Einstellungen.
Bestehende registrierte Worktrees werden nicht umgewidmet oder verengt.

In jedem paketbasierten Worktree zunächst den bereits lokal bereitgestellten
und freigegebenen Index auswählen. Die folgenden Werte sind bewusst
explizit: die bestätigten Indexdateien, SHA-256-Werte und der dazugehörige
vollständige Basiscommit stammen aus dem geprüften Paketbau, nicht aus
einem beliebigen neuesten Ordner. Der Store liegt außerhalb aller
Worktrees. Das Verbraucherziel ist jeweils unter dem eigenen ignorierten
`output/`-Ordner.

```powershell
$Store = 'C:\Pfad\zum\geprüften\card-asset-store'
$Target = Join-Path (Get-Location) 'output/card-asset-selection'
# $GameIndex, $GameIndexSha, $GamePackages, $Basis aus dem geprüften Stand.
corepack pnpm assets:sync --kind game --basis $Basis --index $GameIndex --index-sha256 $GameIndexSha --packages $GamePackages --store $Store --target $Target
corepack pnpm assets:verify --kind game --basis $Basis --index $GameIndex --index-sha256 $GameIndexSha --store $Store --target $Target
corepack pnpm assets:workspace configure --mode packages --profile web --basis $Basis --game-index $GameIndex --game-index-sha256 $GameIndexSha --target $Target --store $Store
```

In einem Full-Worktree für die Produktion entsprechend beide Bestände
beziehen und vorher prüfen:

```powershell
# Eigener Target-Pfad in diesem Full-Worktree; Store darf gleich bleiben.
$Target = Join-Path (Get-Location) 'output/card-asset-selection'
corepack pnpm assets:sync --kind game --basis $Basis --index $GameIndex --index-sha256 $GameIndexSha --packages $GamePackages --store $Store --target $Target
corepack pnpm assets:sync --kind production --basis $Basis --index $ProdIndex --index-sha256 $ProdIndexSha --packages $ProdPackages --store $Store --target $Target
corepack pnpm assets:verify --kind game --basis $Basis --index $GameIndex --index-sha256 $GameIndexSha --store $Store --target $Target
corepack pnpm assets:verify --kind production --basis $Basis --index $ProdIndex --index-sha256 $ProdIndexSha --store $Store --target $Target
corepack pnpm assets:workspace configure --mode draft --profile full --basis $Basis --game-index $GameIndex --game-index-sha256 $GameIndexSha --production-index $ProdIndex --production-index-sha256 $ProdIndexSha --target $Target --store $Store
```

`configure` verifiziert Index, aktuelle führende Bindungen, Store und
Verbraucherauswahl vor dem atomaren Schreiben der lokalen Datei
`output/card-asset-workspace.json`. Die Konfiguration enthält den
konkreten eigenen Worktree; sie darf nicht aus einem anderen Verzeichnis
kopiert werden. Der Modus ist kein globales Environment. Eine fehlerhafte
Neuauswahl lässt die frühere Konfiguration unverändert. Ohne Auswahl
scheitert die angeforderte Bildanzeige sichtbar; andere Logikarbeit bleibt
möglich.

- `git`: ausdrücklicher bestehender Lesepfad; auch bisherige Worktrees
  ohne Konfiguration verbleiben in diesem Weg. `assets:workspace configure
--mode git --profile web` wechselt nur die eigene Konfiguration zurück.
  Nicht materialisierte alte Git-Bilder werden dadurch nicht herbeigeholt.
- `packages`: nur exakt gebundene Bildbytes aus der geprüften Auswahl
  `<Target>/<Bestand>/<Index-SHA>/...`. Der produktive Paketmodus
  erlaubt keine Neuproduktion. Web benötigt keinen Produktionsindex.
- `draft`: ausdrücklich eigenes Full-Projekt mit beiden geprüften
  Beständen. Unveränderte Hashes kommen aus der gebundenen Auswahl;
  geänderte deklarierte Hashes nur aus dem eigenen
  `output/card-asset-draft/` unter dem kanonischen Quellpfad.
  Eine fehlende oder beschädigte Entwurfsdatei scheitert, auch wenn
  die alte Paketdatei beziehungsweise ein altes Git-Bild vorhanden ist.
  Ein gleichbleibender Dateiname ist keine Versionskennung.

Der Verbraucher prüft aufgelöste Datei, Bytezahl, Hash und tatsächliche
Zuordnung beim Lesen. Pfade mit Umleitungen, Fremdworktree-Konfiguration,
falschem Indexhash oder fehlender Bindung werden abgelehnt. Bürokratische
Dateiänderungen in einem fremden Worktree werden nicht vorgenommen.

## Lokale Produktion

Die aktiv benannten Originalmotive werden über ihren Produktionsindex
und vollständigen Hash gebunden (PNG bleibt PNG). Historische EN-
Quellkarten der fünf belegten französischen Ausschnitte und die beiden
MW-C69-Renderquellen bleiben eigenständige Produktionsabhängigkeiten;
das aktuelle Spielbild ist kein Ersatz für die historische Quellkarte.
Vor Beginn die zuständigen Motiv-/CardSpec-Textmanifeste prüfen.
Neue oder geänderte lokale Motivdaten nur im eigenen Entwurfsbaum
sanft und ausdrücklich binden. Entwurfs-Preview, generierte Bildbytes und
Render-Zwischenstände werden in den eigenen kanonischen Entwurfspfad
geschrieben. Textmanifeste und die Browserprojektion werden nur im
gewählten Code-Worktree aktualisiert. Kein Paketbau, Upload oder Release
pro Entwurf. Die automatische Studio-Illustrationsphase erzeugt Motive im
isolierten Auftragsordner. Der Controller prüft PNG, Prompt, Kartenrevision
und Titel und übernimmt sie ausschließlich in den eigenen Entwurf
samt Motivmanifest. Die geprüfte Auswahl bleibt lesend.

Beispiele aus dem Full-Draft-Worktree (keinen Produktionsdienst starten):

```powershell
# Ein gezielter einzelner fester deutscher Bildpfad:
node --import tsx scripts/render-localized-card-assets.mjs --card <CardId>
corepack pnpm assets:activate
corepack pnpm check:display-assets
# Alternativ der reguläre Familienrenderer, z. B. Runner-Hardware:
corepack pnpm assets:render runner-hardware
# Vorschau der Bereinigung nur eigener Renderausgaben:
corepack pnpm assets:prune
```

Für eine ausdrücklich lokale Studio-Illustrationsfassung den eigenen
kanonischen Entwurfsordner samt zugehörigem Motivmanifest und SHA wählen.
Im Snapshot muss der aktuelle eigene Quellworktree stehen; im gewählten
Modus ist ein expliziter lokaler Snapshot Pflicht (kein automatischer
Abruf des normalen Studio-Prozesses auf Port 4891). Beispiel für die
Vorschau mit einem zuvor geprüften eigenen Snapshot:

```powershell
$DraftArt = Join-Path (Get-Location) 'output/card-asset-draft/docs/ui-designsets/maintenance-window-studio/art'
$Preview = Join-Path (Get-Location) 'output/card-asset-draft/studio/app/card-previews'
node --import tsx studio/app/scripts/render-type-card-previews.mjs --snapshot $OwnSnapshot --art-directory $DraftArt --output $Preview
```

Der Entwurf ist eine lokale Renderquelle. Die automatische Illustrationsphase
nutzt den bestehenden Bildworker. Neue Motive und Prompts erhalten neue Namen.
Ein falscher Hash, eine fremde Kartenrevision oder eine Dateikollision stoppt
die Übernahme vor dem Schreiben des Motivmanifests. Die anschließende
Layoutphase verwendet das lokale Motivmanifest.

Die regulären Familienrenderer, RIP, Chrysalid, spezielle MW-Agenda-
/Operationsrenderer und der französische Shell-/Finish-Pfad nutzen den
gebundenen Produktionsbestand. Werktreue Quellen-/Renderer-Hashprüfungen
bleiben bestehen: der alte, nicht neu gerenderte Manifeststand ist
nicht als Neurendernachweis auszugeben. Für einen französischen Neusatz
die ausdrücklich aktuelle Art-Bindung im führenden französischen
Manifest prüfen, die Titelrohlinge im eigenen Draft rendern und erst
dann fertigsetzen; Rohlinge sind keine Spielbildpakete.

```powershell
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --render
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --check
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --finish
corepack pnpm assets:activate
```

Der einmalige historische 166-Karten-Übergabebefehl
`prepare-maintenance-window-166-render.mjs` bleibt ausdrücklich Git-gebunden
und wird nicht als aktueller Paketproduktionsweg umgedeutet. Für neue
lokale Vorschau/Produktion die aktuellen Studio- und Renderpfade verwenden.
Bei RIP-Untertitelvorschau im Draft muss der neue Zielordner innerhalb
`output/card-asset-draft/docs/ui-designsets/repeat-intrusion-patterns-preview/`
liegen. Die separate Set-Cover-Produktion verbleibt bei ihrem ursprünglichen
UI-Vertrag; sie gehört nicht zum Spielbild- oder Motivindex.

Der Manifestprüfer löst jedes aktuelle Gesicht einschließlich
Sprachversion, fester deutscher Pfade und Identitäten exakt auf. Neue
Draft-Fassungen erhalten die korrekte Bytezahl. Wenn Validierung
scheitert, darf kein neuer Browserbildindex als korrekt geliefert werden.
Alte Versionen im gemeinsamen Store/den geprüften Auswahlen bleiben
geschützt. Die Bereinigung in Paket-Drafts untersucht nur deren eigene
Renderausgaben; keine automatische Entfernung früherer Paketstände,
Originale oder Quellkarten. Der Git-Modus bleibt der bisherige
eigenständige Weg.

## Native Abnahme mit zwei isolierten Arbeitsbereichen

1. Zwei getrennte eigentümerregistrierte Worktrees mit ihren Textständen
   und geprüften Bildauswahlen konfigurieren. Ein Web-Worktree allein
   benötigt keine Produktionsbilder. Im Full-Draft beim Neurendern die
   Datei-Hashes in beiden Auswahlen, allen benötigten Originalen und dem
   gemeinsamen Store vorher festhalten; nach Erfolg **und** nach einem
   gezielten Fehler erneut vergleichen. Nur die eigene Entwurfsausgabe
   und die vereinbarten eigenen Textmanifeste dürfen sich ändern.
2. Die Tests zuerst an eigenen kleinen synthetischen Testbeständen:

```powershell
corepack pnpm test:asset-workspace
node --test scripts/test-netgrid-partial-clone.mjs
node --test scripts/prune-card-image-derivatives.test.mjs scripts/lib/rip-existing-faces.test.mjs
node --test --test-name-pattern 'declared family|malformed manifest|cannot activate a new family|absent image|bound byte lengths|verified decode|changed image|correctly hashed|missing product classification|check mode|only complete families|browser index|invalid localized|family render' scripts/activate-card-image-manifests.test.mjs
corepack pnpm --filter @netgrid/web exec vitest run 'app/api/card-images/[cardId]/package-selection.test.ts' 'app/api/card-images/[cardId]/route.test.ts' app/api/card-images/card-image-lookup.test.ts app/card-image-service.test.ts --maxWorkers=1
```

Die volle Bildroutenprobe mit realem Original #674 und die
Set-Cover-Gegenprobe benötigen die entsprechenden echten lokalen
Assets; keine Cloud-Auslassung in die Tests übernehmen.

3. Für Browser-Bildrouten zwei unabhängige lokale Entwicklungs-Webprozesse
   in den beiden Worktrees auf freien Ports starten; nicht den
   normalen Launcher mit festen 3100/8787 verwenden, der bestehende
   Prozesse verwalten kann. Für reine Kartenbild-GETs ist kein
   Spielserver erforderlich. Bei einer kompletten Partie ausschließlich
   ein separates Test-Backend mit eigener Testdatenbank und eigenen
   Diagnosepfaden pro Worktree verwenden. Die vorhandenen
   Start-/Owner-Verträge werden nicht verändert.

```powershell
# In Worktree A (B entsprechend anderer Port und eigener Pfad):
$env:NETGRID_RUNTIME_PROFILE='development'
$env:NETGRID_DATA_ROOT=Join-Path (Get-Location) 'output/asset-browser-test'
$env:NETGRID_SERVER_BASE_URL='http://127.0.0.1:18791'
corepack pnpm --filter @netgrid/web exec next dev --webpack --hostname 127.0.0.1 --port 3211
# Worktree B: Webport 3212, Test-Backend 18792, eigenes output-Verzeichnis.
```

Sollte ein Test-Backend für das Spielbrett erforderlich sein, in einem
**separaten Testprozess** zusätzlich die isolierten Pfade und Ports
entsprechend der bestehenden `scripts/lib/job-environment.mjs` setzen:
`NETGRID_SQLITE_STORAGE_PATH` und `NETGRID_ACCOUNT_SQLITE_PATH` auf
eine neue eigene `matches.sqlite`, Deckbibliothek, Backups,
Connection-Audit und Maintenance-Auth auf neue eigene Unterpfade;
`NETGRID_SERVER_HOST=127.0.0.1`, `NETGRID_SERVER_PORT=18791`,
`NETGRID_WEB_BASE_URL=http://127.0.0.1:3211`,
`NETGRID_ALLOWED_ORIGINS=http://127.0.0.1:3211`,
`NETGRID_DEPLOYMENT_PROFILE=local`, keine SMTP-Verbindung.
Mit `node --import tsx apps/server/src/index.ts` im jeweiligen
Test-Worktree starten. Belegte Ports nicht beenden/überschreiben.
Alle Pfade/Ports für B entsprechend getrennt setzen.

4. Zwei frische Firefox-Testprofile (eigene lokale Verzeichnisse,
   `-no-remote -profile <Testprofil>`) verwenden. Im selben
   Kartenbildpfad desselben Drucks unterschiedliche gebundene Fassungen
   prüfen. Im Netzwerkmonitor die tatsächlichen Antworten für
   Vollbild, `variant=preview` und `variant=thumb` in DE/EN/FR
   sowie die zwei Identitäten vergleichen. Bei festem DE-Pfad
   ändern sich Hash-Version und ETag mit dem Inhalt, nicht nur Zeitstempel.
   Bei beschädigter ausgewählter Testkopie muss die Route sichtbar
   fehlschlagen, ohne internes Verzeichnis zu melden oder das alte
   Git-Bild zu verwenden. In einer Testpartie darf der Gegner bei einer
   verdeckten Karte weder Karten-ID noch auflösbaren Kartenbildabruf
   erhalten; persönliche Offline-Bildwahl/Maintenance-Importe nicht
   in die gemeinsame Bildauswahl übernehmen.

5. Studio getrennt je Worktree, nur lokale Entwicklung, eigene Datenbank,
   keine laufenden normalen Dienste oder echten Produktionsjobs:

```powershell
./scripts/start-set-design-studio.ps1 -Development -Port 4893 -SourceRepository (Get-Location) -StudioRoot (Join-Path (Get-Location) 'output/studio-a') -WorkspaceRoot (Join-Path (Get-Location) 'output/studio-work-a')
# Zweiter eigener Worktree: Port 4894, eigene Studio- und Workspace-Pfade.
```

Die ausdrücklich eigene lokale Vorschau vor und nach Produktion
prüfen. Für Ausschnittkarten die nachgewiesenen Originalquellen,
bei MW-C69 insbesondere den gebundenen erhaltenen oberen Bereich
beider DE/EN-Quellkarten, im lokalen Produktionslauf kontrollieren.
Keine Auswahl von alten, nicht im Produktionsindex gebundenen Studien
erzwingen. Eine fehlende Quelle und eine umgeleitete Ausgabe in
synthetischer Testkopie müssen scheitern, ohne den anderen
Arbeitsbereich oder die geprüften Quellen zu verändern. Auch bei
fehlgeschlagener Aktivierung keine gültige neue Auswahl vortäuschen.

Die spätere gemeinsame Paketfreigabe ist ein eigener Schritt. Die
Cloud-Gegenproben belegen die Code- und lokalen synthetischen
Dateiverträge, nicht die echte native Windows-/Firefox-/Vollbildabnahme.
