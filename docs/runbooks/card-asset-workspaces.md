# Kartenbilder je Arbeitsbereich auswählen

## Worktree und Auswahl

Neue Worktrees verwenden standardmäßig `-AssetSource Packages`. Das Profil
bestimmt die Git-Dateien. Die Bilder werden erst für den Arbeitsbereich
bereitgestellt, der sie benötigt. Nach der Installation der Abhängigkeiten
im jeweiligen Checkout einen der folgenden Befehle verwenden.

| Aufgabe                                                 | Befehl                               |
| ------------------------------------------------------- | ------------------------------------ |
| Standard, AI und reine Textarbeit                       | Kein Bildbezug                       |
| Web, Anzeige und Windows-Bau                            | `corepack pnpm assets:prepare web`   |
| Quellen und Spielbilder prüfen                          | `corepack pnpm assets:prepare full`  |
| Studio, Neurender und Kartenproduktion im Full-Worktree | `corepack pnpm assets:prepare draft` |

`scripts/start-netgrid.ps1` bereitet beim normalen Entwicklungsstart fehlende
oder neu gebundene Spielauswahlen vor. Ein ausgewählter Entwurf bleibt aktiv.
Bei unverändertem Spielindex entfällt die erneute Bereitstellung. Die
Bildroute prüft die angeforderten Bytes. Zum vollständigen Nachprüfen den
passenden Befehl erneut ausführen. Ein expliziter Wechsel auf Web oder Full
aktiviert den schreibgeschützten Paketstand. Entwurfsdateien bleiben erhalten.

Die [Bezugsdatei](../../data/card-assets/delivery-selection.json) bindet beide
Indizes unabhängig. Der [Bezug](card-asset-delivery.md) verwendet standardmäßig
`~/.netgrid/card-assets` mit `packages/game`, `packages/production` und `store`.
Für ein anderes lokales Verzeichnis vor dem Aufruf `NETGRID_ASSET_CACHE` auf
einen absoluten Pfad außerhalb der Checkouts setzen. Bei einer Übertragung
kann der geprüfte Paketcache mitgenommen werden. Die Auswahl im jeweiligen
`output/card-asset-selection` und `output/card-asset-workspace.json` neu
erzeugen. Erst nach erfolgreicher Prüfung aller angeforderten Bestände wird
die Konfiguration atomar ersetzt.

Ein Worktree ohne Auswahl verwendet keine herumliegenden Bilddateien.
Set-Hüllen sind separate UI-Ressourcen. Bestehende Arbeitskopien erst beim
Wechsel auf den neuen Code vorbereiten. Vor dem Wechsel offene Bildarbeiten
sichern. Für den Checkout eines historischen Stands dessen Vorgaben beachten.

## Testkarten in der Entwicklung

Die WebP-Bilder des `testset` liegen in Git unter
`data/local-assets/card-images/generated-*/`. Web- und Full-Worktrees
checken die betreffenden Dateien aus. In einem älteren sauberen Worktree
mit unverändertem Standardumfang das eigene Profil erneut anfordern,
etwa mit `./scripts/new-netgrid-worktree.ps1 -Expand -Profile Web` oder
entsprechend mit `Full`.

Die Bildroute prüft im Paket- und
Entwurfsmodus Druckkennung, Dateigröße und SHA-256 anhand der festen
Bindungen in `apps/web/features/cards/card-image-manifest.ts`. Bei einem
Bildwechsel den Hash und die Größe dort gemeinsam aktualisieren.
Fehlende oder beschädigte Bilder ergeben HTTP 404. Testbilder sind von
den Spielpaketen und der Auslieferung im Release ausgeschlossen.
Systemidentitäten beziehen ihre Bilder weiterhin aus dem Spielpaket.

## Statische Bildverweise und Galerien

Für eine Offline-Vorschau im Hauptcheckout oder im Full-Worktree mit
Paketbezug
`corepack pnpm assets:prepare full` und dann `corepack pnpm assets:docs`
ausführen. Die verknüpften Markdown-Dateien und Galerien unter
`output/card-asset-docs/` am gleichen relativen Pfad öffnen, etwa
`docs/ui-designsets/corporation-agendas/gallery.html` oder die
[Erweiterungsgalerie](../set-design/expansion-gallery.md) unter
`docs/set-design/expansion-gallery.md`. Nach einem Bildwechsel die Vorschau
neu erzeugen.

Es entstehen nur lokale Textkopien. Die HTML-Galerien und die Verweise auf
generierte Vollkarten in den Setdesign-Dokumenten zeigen die aktuelle
Paketfassung für dieselbe Bildfamilie, Druckkennung und Sprache. Die
Vorschau prüft die zugehörigen Bildbytes und bricht bei fehlender oder
mehrdeutiger Zuordnung ab. Eingebettete Originalmotive in Markdown
kommen aus der Produktionsauswahl. Frühere Gestaltungsnotizen beziehen
sich auf die damalige Fassung. Für historische Vergleiche den zugehörigen
Git-Stand oder die Sicherung verwenden.

Die Skripte `scripts/build-*-gallery.mjs` lesen die zu ihren Manifesten
gehörenden Vollkarten aus der geprüften Arbeitsauswahl. Sie erzeugen
die HTML-Quellen und legen Kontaktbögen ausschließlich unter
`output/card-gallery-sheets/<Galerie>/` ab. Zum Ansehen genügt `assets:docs`.

## Manuelle Auswahl eigener geprüfter Indizes

Für Sonderprüfungen stehen die Einzelbefehle weiter zur Verfügung.
Für diese manuelle Auswahl den lokal bereitgestellten und freigegebenen
Index verwenden. Die bestätigten Indexdateien, SHA-256-Werte und der
vollständige Basiscommit stammen aus dem geprüften Paketbau. Der Store liegt außerhalb aller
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

- `git` ist ein ausdrücklich gewählter Lesepfad für historische Stände
  und isolierte Testdaten. Die ausgelagerten Bilder fehlen im aktuellen Git.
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
Quellkarten der drei belegten französischen Ausschnitte bleiben eigenständige
Produktionsabhängigkeiten. Beim historischen Ausschnitt von MW-C69
kommen zwei DE/EN-Renderquellen hinzu.
Das aktuelle Spielbild ist kein Ersatz für die historische Quellkarte.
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

**Textabgleich für Korp-Upgrades**

Der [Familienrenderer](../../scripts/render-corporation-upgrade-card-assets.mjs)
prüft die Quelltexte aller 44 Upgrades vor der Auswahl per `--card`.
Bei [Pavit Bharat](../../packages/cards/src/specs/proteus/onr_proteus_069_pavit-bharat.card-spec.ts)
umfassen die CardSpec, die [deutsche Bildquelle](../../data/card-assets/localized/de/cards.de.json)
und die drei Spielbilder ab v11 auch den Run auf ein ungeschütztes Fort.

Für einen seitlichen Ausschnitt bei Runner-Preps und Korp-Upgrades
die Einstellung `artFit` am Motiv hinterlegen. Bei Preps steht es im
Eintrag des Motivmanifests, bei Upgrades in `artGeneration` der deutschen
Kartenquelle. Im französischen Motivnachweis denselben Wert direkt am
Druck hinterlegen und die Rohlinge neu setzen. `xMinYMid slice` hält den
linken Bildrand, `xMaxYMid slice` den rechten. Ohne Angabe bleibt der
Ausschnitt zentriert. Bei einem Motivwechsel die Ausrichtung in allen
drei Sprachen am gesetzten Bild prüfen.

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

Für einzelne Drucke im Draft bei allen drei französischen Schritten
dieselbe Auswahl angeben, etwa
`--printings maintenance_window_mw-c66,maintenance_window_mw-c80`.
Der Renderer prüft die Quellbindungen des Sets. Er setzt und prüft nur
die gewählten Drucke und legt ihre Rohlinge in einem eigenen
`selection-…`-Unterordner des Sets ab. Unbekannte, ausgeschlossene
und doppelte Kennungen brechen den Lauf ab. Für die ausgewählten Drucke
die geprüften Rohlingdaten im französischen Manifest nachführen.
Vor der Aktivierung prüfen, dass alle übrigen Sprachfassungen und
Drucke unverändert geblieben sind.

Bei MW-R68 („Ungeeichter Prüfadapter“) misst der allgemeine Studio-Satz
für Französisch 26,5 px und unterschreitet damit die Mindestgröße. Für
DE und EN jeweils `render-type-card-previews.mjs` mit `--normal-card-images`,
`--require-impact-title` und dem jeweiligen `--locale` in getrennte
Entwurfsordner ausgeben. Die französische Fassung über den oben beschriebenen
Rohling- und Titelpfad mit [Barlow Condensed](../architecture/card-asset-retention-2026-07-10.md)
setzen. So bleibt der vollständige französische Regeltext bei 33 px lesbar.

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
Originale oder Quellkarten.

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
prüfen. Für Ausschnittkarten die nachgewiesenen Originalquellen kontrollieren.
Bei MW-C69 muss ein neu gebundenes Original auch im Entwurf auf einer
älteren Auswahl in DE und EN sichtbar sein.
Keine Auswahl von alten, nicht im Produktionsindex gebundenen Studien
erzwingen. Eine fehlende Quelle und eine umgeleitete Ausgabe in
synthetischer Testkopie müssen scheitern, ohne den anderen
Arbeitsbereich oder die geprüften Quellen zu verändern. Auch bei
fehlgeschlagener Aktivierung keine gültige neue Auswahl vortäuschen.

Die spätere gemeinsame Paketfreigabe ist ein eigener Schritt. Die
Cloud-Gegenproben belegen die Code- und lokalen synthetischen
Dateiverträge, nicht die echte native Windows-/Firefox-/Vollbildabnahme.
