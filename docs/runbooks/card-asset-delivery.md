# Gebundene Bildauswahl für Auslieferung und CI

Das versionierte [Bezugsmanifest](../../data/card-assets/delivery-selection.json)
ist die einzige explizite Verbindung des Software-/Textstands zu zwei
unabhängigen Bildindizes. Es enthält je Bestand Repository, festen Release-Tag,
Indexname, Bytezahl, SHA-256 und Bildbasis. Die heutigen öffentlich und
unveränderlich veröffentlichten Spiel- und Produktionsindizes (jeweils v10)
sind im [Veröffentlichungsnachweis](card-asset-publication.md#veröffentlichter-und-anonym-geprüfter-bestand)
belegt. Die Bildbasis ist nicht der HEAD des Software-Repositorys und nicht
das Tagziel des Asset-Repositorys. Ein reiner Softwarecommit mit unveränderten
Bildbindungen ändert weder Bezugseintrag noch Index noch Archiv.

## Normaler, expliziter Bezug

Ein Textcheckout muss die fachlich aktuellen Katalog-/Bildmanifeste enthalten,
nicht die verwalteten Git-Bilddateien. Ein normaler Bildbezug prüft die
vorhandenen Collectors gegen den ausgewählten, versionierten Index: keine
zusätzliche Kartenliste, keine freie URL, kein latest, kein Ersatz aus Git.
Der Spielbezug braucht keine Produktionsbilder und keinen Produktionsindex.
Basisillustrationen werden nur bei tatsächlichem Produktionsbedarf separat
bezogen. Die ursprünglichen PNG-/WebP-Bytes samt Herkunft und den im Index
gebundenen Ausschnittquellen bleiben maßgeblich. Seit v9 verwenden MW-C69
und MW-C72 eigene Illustrationen. Die früheren Renderquellen von MW-C69
bleiben für ältere Auswahlen erhalten.

Beispiel PowerShell im eigenen Worktree; die drei Verzeichnisse müssen
voneinander und von anderen Worktrees getrennt sein. Der gemeinsame
Inhaltsspeicher liegt **außerhalb** von Git-Worktrees. Die Verbraucherdateien
im eigenen ignorierten `output` sind von anderen Auswahlen unabhängig.

```powershell
$Root = (Get-Location).Path
# $Store und $Packages: getrennte externe, bereits bestätigte lokale Verzeichnisse
$Target = Join-Path $Root 'output/card-asset-selection'
$Game = corepack pnpm --silent assets:delivery --root $Root --kind game --store $Store --packages $Packages --target $Target --configure-workspace web | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Gebundene Spielbilder nicht verfügbar' }
# Nur für ausdrücklich benötigte Produktion:
$Production = corepack pnpm --silent assets:delivery --root $Root --kind production --store $Store --packages $Packages --target $Target | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Gebundene Produktionsbilder nicht verfügbar' }
# Wenn tatsächlich ein gemeinsam konfigurierter Full-Worktree benötigt wird:
corepack pnpm assets:workspace configure --root $Root --mode packages --profile full --game-index $Game.indexFile --game-index-sha256 $Game.indexSha --game-basis $Game.basis --production-index $Production.indexFile --production-index-sha256 $Production.indexSha --production-basis $Production.basis --store $Store --target $Target
```

Der Zusatz `--configure-workspace web` ist ausdrücklich und nur beim
Spielbezug zulässig. Die Produktion allein schaltet die aktuelle Auswahl
nicht um. Für einen Full-/Draft-Worktree mit zwei verschiedenen Bildbasen
werden beide getrennten Basisargumente verwendet. Das alte gemeinsame
`--basis` bleibt für gleichbasige lokale Auswahlen möglich; Kombination
mit den getrennten Argumenten ist ausgeschlossen.

`assets:delivery` prüft zuerst den exakten Index und die current Bindings,
anschließend vorhandene Inhaltsdateien nach Dateityp, Größe, SHA und
Dekodierbarkeit. Vorhandene korrupte Dateien sind ein harter Fehler; kein
stiller Cache-Miss, keine automatische Reparatur. Wenn der gepinnte Index
lokal vorhanden und der Store vollständig gültig ist, werden weder
Index- noch Bildbytes übertragen, auch bei einem neuen Softwarecommit.
Bei fehlenden Hashes werden ausschließlich die ZIPs ihrer gebundenen
Archivquellen gelesen oder anonym bezogen. Netzwerkbezug prüft den
unveränderlichen Release, das feste Tagobjekt, die dort erwarteten
Assetnamen und selbst gemessene SHA/Größe. Vorhandene korrekte lokale
Archive benötigen keinen erneuten Netzabruf. Bei fehlendem oder falschem
Delta bleibt die vorherige gültige Verbraucherauswahl unverändert. Neue
Index-/Archivcache-Dateien werden erst nach erfolgreicher lokaler Prüfung
fest übernommen. Kein Netzwerkzugriff in der Bildroute.

Die Ergebniszahlen `downloadedIndexBytes`, `downloadedImageBytes`,
`archiveReads`, `archiveBytes`, `bindings`, `hashes` und `consumer`
getrennt protokollieren. Der [bewusste vollständige Frischabruf](card-asset-publication.md)
über `assets:fetch` ist eine andere Abnahme; er lädt alle gebundenen
Archivquellen einschließlich vorhandener älterer unveränderlicher Teile,
auch wenn der Store warm ist. `assets:verify` bleibt vollständig offline.

## Folgeveröffentlichung je Bestand (nur lokale Vorbereitung)

Nur wenn sich die fachlichen Bildbindungen tatsächlich ändern, einen
neuen Index für den betroffenen Bestand vorbereiten. Der andere
Bezugsmanifesteintrag bleibt bytegenau unverändert. Den vorherigen
veröffentlichten Index explizit samt unabhängig bestätigtem SHA und den
unverändert zugehörigen lokalen ZIPs als Vorgänger im Paketordner
bereitstellen. Dies ist eine lokale Vorbereitung, **keine** Uploadfreigabe.

```powershell
# Beispiel: Spielbilder wurden tatsächlich geändert; $Basis ist der geprüfte neue Bildstand.
# $PreviousIndex, $PreviousSha und $Out stammen aus der vorherigen bestätigten Auswahl.
corepack pnpm assets:package --kind game --basis $Basis --tag draft-game-v2 --out $Out --previous $PreviousIndex --previous-index-sha256 $PreviousSha
# $DraftIndex und $DraftSha sind die gerade geprüften lokalen Ergebnisse.
corepack pnpm assets:prepare-publication --root $Root --basis $Basis --game-index $DraftIndex --game-index-sha256 $DraftSha --game-tag assets-game-v2 --out $PlanDir
```

Der Produktionsbestand funktioniert analog mit `--kind production` und
ausschließlich der vollständigen `--production-…`-Argumentgruppe. Beide
Gruppen sind weiterhin gemeinsam möglich, wenn tatsächlich beide dieselbe
neue Basis erhalten. Eine ältere veröffentlichte Quelle muss mit exakt
gebundenem Index-SHA belegt sein; der Generator prüft die vorhandenen
Archivbytes und überträgt die festen Repo-/Tag-/Archivverweise unverändert.
Nur neue, noch nicht in diesen Archiven enthaltene Hashes erzeugen neue
ZIPs. Nicht mehr aktuell benötigte bereits veröffentlichte Teile bleiben
als unveränderliche wiederverwendbare Inhaltsquelle im neuen Index, werden
im normalen Bezug aber nicht gelesen oder geladen, solange kein aktueller
fehlender Hash sie benötigt. Rückkehr eines enthaltenen Hashs erzeugt kein
neues Archiv. Neuschnitt der Basis erst nach ausdrücklicher Betreiberwahl
(z. B. viele Deltas); nie automatisch wegen eines neuen Softwarecommits.

Im Plan enthält `assets` ausschließlich neu anzuhängende Archivdateien
(dazu kommt der neue Index), `reusedArchiveSources` die exakten älteren
unveränderlichen Quellen. `assetCount` und `uploadByteSize` betreffen
nur den neuen Release; `downloadByteSize` ist die vollständige
bewusste Frischprobe über alle Quellen. Vor einem separat freigegebenen
Kontoschritt ältere Quellen als unveränderlich und die konkreten
Abhängigkeiten erneut bestätigen, nicht neu hochladen. Aktuelle
Index-/Archivliste, SHA, Bytezahl und Herkunft prüfen. Danach den
entsprechenden Eintrag des versionierten Bezugsmanifests erst nach
tatsächlicher Freigabe und unabhängiger Veröffentlichung/Offline-Abnahme
auf die neue feste Indexidentität setzen. Kein Tool schreibt das Manifest
automatisch um oder veröffentlicht Dateien.

## CI, Plattformgrenzen und Nachweis

Nur statische Aktivierungsprüfung mit Vollkarten, Web-Testmatrix und
Browserprüfung erhalten die gebundene Spielauswahl nach dem Setup.
Die gemeinsame CI-Aktion cached den Store und kleine Indexdateien unter
dem exakten Spielindex-SHA; ältere Store-Caches sind nur ein Hinweis
für vorhandene Hashes. Jede Wiederverwendung wird vollständig geprüft.
Für die Spielauswahl werden ZIPs und Verbraucherdateien nicht zusätzlich
im Cache abgelegt. Reine Logik-/Build-/Lint-Jobs ziehen keine verwalteten
Bildpakete. Unabhängige UI-Ressourcen wie Set-Hüllen bleiben erhalten.
Produktionspakete nur für tatsächlich quellbildabhängige Aufgaben; kein
pauschaler Produktionsbezug. Keine Änderung der Rechte, Trigger, Signierung
oder Updatefreigaben.

Die Webtests lesen die deutschen und englischen Vollkarten über
`lookupCardImage` aus der Spielauswahl und prüfen Zuordnung, SHA-256 und
Dekodierung. Die statische CI prüft die Produktionsmanifeste mit
`collectProductionBindings` und führt die Gegenproben für Quellen aus.
Bei Pull Requests mit Änderungen an Bildbeständen, Bindungen, Bildtests
oder dem Prüfweg prüft sie zusätzlich die echten Produktionspakete über
`assets:delivery --kind production` in einem getrennten Ziel. Beim manuellen
CI-Start ist `verify_production` dafür voreingestellt. Nur bei unveränderten
Bildquellen und Prüfwegen kann die Option entfallen. Die Web-Auswahl bleibt
unverändert. Vor einer Bildveröffentlichung müssen auch die lokalen
Quelldateien und die Bildausschnitte bei der Paketvorbereitung erfolgreich
geprüft werden.

Für Produktionsbilder speichert ausschließlich ein erfolgreicher
Produktionsjob eines manuell gestarteten Laufs auf dem geschützten
`main` die geprüften ZIPs und ihre starken HTTP-ETags. Pull Requests
dürfen den passenden Cache lesen. Der Schlüssel enthält Betriebssystem
und SHA-256 des Produktionsindex. Der Job holt den Index bei jeder
angeforderten Prüfung neu und prüft die Release-Metadaten auch für ältere
Archivquellen. Der Store und die Verbraucherauswahl entstehen jedes Mal neu.

Bei einem Treffer fordert die CI das öffentliche Archiv anonym mit
`If-None-Match` an. Nur HTTP 304 mit derselben starken Kennung erlaubt
die lokale ZIP als Quelle. HTTP 200 führt zum vollständigen Download mit
Größen- und Hashprüfung. In beiden Fällen prüft die Synchronisation das
gesamte Archiv, die Eintragsliste und alle gebundenen Bilddateien samt
Dekodierung. Ein beschädigter Eintrag, eine ungültige Kennung oder ein
verweigerter Abruf sperrt die Prüfung. Für einen neuen Cache müssen alle
Archive starke Kennungen liefern. Die unabhängige Frischprobe über
`assets:fetch` und die lokale Offline-Nutzung bleiben unverändert.

Windows benötigt vor dem Release-Build (auch für Audit und Smoke
eines vorhandenen Builds) eine geprüfte Spielauswahl im Modus `packages`.
Lokal vor dem Build z.B. die oben beschriebene `assets:delivery --kind game
--configure-workspace web`-Vorbereitung ausführen. Die Windows-CI führt
dieselbe Aktion nach dem regulären Setup aus; Git-WebPs bleiben ausgespart.
Der Build gleicht den festen Bezugsindex und die aktuellen Bindungen ab,
liest ausschließlich geprüfte Hash-/Größen-gebundene WebP-Dateien und
schreibt genau die Spielpfade nach `app/netgrid-images`, auch deutsche
Sonderpfade und Systemidentitäten. Layout und Produktmanifest dokumentieren
die Auswahl und jede Kartenbindung; Audit und HTTP-Smoke prüfen gegen die
unabhängige Auswahl. Die installierte Anwendung benötigt weder Git noch
Paketcache/Internet für Kartenbilder. Produktionsbilder, private Daten und
Auswahl-/Cachedateien sind nicht Bestandteil des MSI. Der alte Git-Abgleich
bleibt ein reines, getrenntes Werkzeug der Bildproduktion.
MSI und Setup EXE müssen jeweils strikt kleiner als 2 GiB sein; das Setup
enthält zusätzlich Stub und Footer. Die Prüfung umfasst beide tatsächlichen
Dateien vor Freigabe und Hashbindung. Es gibt keinen behaupteten bisherigen
Größenverstoß. An der Update-Quelle LevelX2/NETGRID und den Releasekanälen
ändert sich nichts.

Der [Linux-Export](linux-release-output.md) bindet den Spielindex an das
Softwarepaket. Die Update-Steuerung muss Protokoll 3 unterstützen und die
Spielbilder vor dem Wechsel separat vorbereiten und prüfen. Das signierte
plattformübergreifende Entwicklungsmanifest verwendet weiterhin Protokoll 1.
Die Verfügbarkeit im Entwicklungskanal belegt keine Aktivierung auf dem VPS.
Die [Betriebsnachweise](netgrid-asset-migration.md) benennen die getesteten
Paketstände und Einschränkungen. CI prüft mit `pnpm check:card-asset-git`
beide vollständigen Bindungslisten gegen den Git-Index und die Ignore-Regeln.
Der Test sieht auch Dateien, die beim Sparse Checkout nicht geschrieben wurden.
Ein lokaler Paketbau erteilt keine Freigabe für einen GitHub-CI-Lauf,
eine Veröffentlichung, Installation oder Aktivierung auf dem VPS.

Gezielte Prüfungen: `corepack pnpm test:asset-delivery` und die
betroffenen Paket-/Publikations-/Fetch-/Sync-/Workspace-Tests. Der
tatsächliche große Bildtest und die Plattformabnahme bleiben getrennt.
