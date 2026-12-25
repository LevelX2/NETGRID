# Kartenbilder lokal synchronisieren und unabhängig prüfen (Schritt 5)

Der gewöhnliche, versioniert gebundene [Bezug in Schritt 8a](card-asset-delivery.md)
fordert nur fehlende Archive an. Die hier beschriebenen direkten
Sync-/Verify-Aufrufe bleiben ausdrücklich lokal und netzfrei.

Der ausdrückliche [anonyme Abruf fester Veröffentlichungskandidaten](card-asset-publication.md)
ist ein separater vorbereiteter Schritt. Die lokale Offline-Prüfung bleibt
ohne Netzaufruf möglich.

Spielbilder und Produktionsillustrationen sind zwei getrennte Bestände.
Das Spiel benötigt ausschließlich das **Spielbildpaket**; die lokale
Kartenproduktion kann separat die motivgebundenen Originale beziehen.
Keine Änderung an Studio, Webclient, Installer, CI, VPS oder Laufzeitpfaden
ist mit diesen Befehlen verbunden. Kein Netzbezug, Release oder Upload;
`--packages` ist ein ausdrücklich gewähltes lokales Verzeichnis.

## Produktionsbestand und lokaler Paketbau

Die aktiven Kartenfamilien aus `scripts/card-image-manifests.json` führen.
Der Produktionssammler löst deren Druckkennungen über die aktiven Bild-
und Art-Manifeste, die deutschen Art-Quellen, die nachgewiesenen
Studio-Motivbindungen und die französischen Art-Verweise auf. Er scannt
keine Verzeichnisse als Freigabeliste. Bereits verwendete Motivvarianten
führen, nicht ältere Dateien mit derselben Druckkennung. Für Wartungsfenster
werden nachgewiesene Ausschnitte samt Quellpfad, Quell-SHA und Rechteck
gebunden; alte EN-Quellkarten sind nicht durch aktuelle Karten ersetzbar.
MW-C69 benötigt zusätzlich die gebundenen DE/EN-Vollkarten zur Erhaltung
des oberen Bereichs. Diese wenigen Vollkarten sind ausschließlich im
Produktionsbestand als belegte Abhängigkeit zugelassen. Set-Cover,
Spielidentitätsmotive und private Importe sind keine Druck-Art-Quellen.

Auf dem geprüften lokalen Quellstand zunächst den Produktionsbestand
maschinenlesbar ausgeben; die vollständige Prüfung muss null Issues ergeben.

```powershell
New-Item -ItemType Directory -Force output | Out-Null
node --input-type=module -e "import {collectProductionBindings} from './scripts/lib/card-production-bindings.mjs';const r=await collectProductionBindings({verifyFiles:true,requireComplete:false});console.log(JSON.stringify(r,null,2));if(r.issues.length)process.exitCode=1" > output/production-assets-audit.json
```

Der vollständige Sammler prüft die tatsächlichen PNG/WebP-Bildbytes, SHA,
bekannte Maße und Dekodierbarkeit. Bei Ausschnitten vergleicht er den
gebundenen Ausschnitt mit dem Pixelbereich der nachgewiesenen Quellkarte.
Fehlende/abweichende Dateien werden pro Bindung gemeldet; keine
automatische Ersatzquelle. Mit `verifyFiles:false` ist ein reiner
Manifestabgleich möglich; nicht deklarierte Größen/Maße bleiben dort
unbekannt, bis die Originalbytes gemessen sind.

Der [Paketbau Schritt 4](card-asset-packages.md) bleibt für Spielbilder
(`--kind game`, Standard) unverändert. Produktionspakete haben das
eigene Schema `netgrid-card-production-package-index-v1`, eigene Draft-Tags
und Vorgängerindizes. Inhaltseinträge heißen `sha256/<hash>.asset`; Format,
Originalpfad, Maße, Bytezahl, Bindung und Herkunft stehen vollständig im
Index. PNG/WebP werden nicht umgewandelt; jeder Hash wird nur einmal
archiviert. Spielindex und Spiel-ZIP-Pfade bleiben unverändert
(`*.webp`). Beide verwenden dieselbe deterministische ZIP32/STORE-
Implementierung, Größenprüfung und vollständige Paketbau-Lineage-Prüfung;
jedes Archiv bleibt strikt unter 2 GiB.

Beispiel mit separaten Tags/Ausgabeverzeichnissen:

```powershell
$Basis = (git rev-parse HEAD).Trim()
$GamePackages = Join-Path (Get-Location) 'output/game-asset-packs'
$ProdPackages = Join-Path (Get-Location) 'output/production-asset-packs'
corepack pnpm assets:package --kind game --basis $Basis --tag draft-game-v1 --out $GamePackages
corepack pnpm assets:package --kind production --basis $Basis --tag draft-production-v1 --out $ProdPackages
```

Bei einer neuen Fassung `--previous <Index derselben Art>` setzen.
Unveränderte oder bereits vorhandene Inhalte erzeugen kein ZIP. Mehrere
Deltas sind zulässig; eine neue unabhängige Basis erst bewusst und ohne
`--previous` erstellen. Keine automatische neue Basis, Löschung oder
Archivbereinigung. Ausgabepfade, Tags und Index-Hash sind explizite
lokale Entwurfsbindungen, keine implizite Release-Auswahl.

## Synchronisieren und prüfen

Die vom Paketbauer bestätigten Index-SHA-256-Werte gemeinsam mit dem
genauen Quellstand erhalten, z. B. beim geprüften Erstellungsprozess
mit `Get-FileHash -Algorithm SHA256` bestimmen. Beim Bezug den zuvor
bestätigten Wert verwenden, nicht einen beliebig ausgetauschten Index
blind neu hashen. Keine älteren Indizes, Git-Bildobjekte oder persönliche
Importe werden als Ersatz verwendet.

Der gemeinsame Store ist ein konfigurierbares lokales Verzeichnis
**außerhalb aller Worktrees**, z. B. auf einer NTFS-Platte mit Hardlinks.
Je Arbeitsbereich ein eigenes Zielverzeichnis angeben, innerhalb des
Worktrees nur unter dem ignorierten `output/`. Die aufgelösten Ziele
dürfen weder Store noch Paketordner überlappen. Pfade mit Symlinks/Junctions
werden abgelehnt. Kein Updater oder Laufzeitwechsel wird eingerichtet.

```powershell
$Store = Join-Path $env:LOCALAPPDATA 'NETGRID\card-asset-store'
$Target = Join-Path (Get-Location) 'output/card-asset-selection'
$GameIndex = Join-Path $GamePackages 'draft-game-v1.index.json'
$ProdIndex = Join-Path $ProdPackages 'draft-production-v1.index.json'
# $GameIndexSha und $ProdIndexSha: die zuvor bestätigten 64-stelligen SHA-256
# $Basis: der zu diesen Indizes gehörende vollständige 40-stellige Quellstand
corepack pnpm assets:sync --kind game --basis $Basis --index $GameIndex --index-sha256 $GameIndexSha --packages $GamePackages --store $Store --target $Target
corepack pnpm assets:verify --kind game --basis $Basis --index $GameIndex --index-sha256 $GameIndexSha --store $Store --target $Target
corepack pnpm assets:sync --kind production --basis $Basis --index $ProdIndex --index-sha256 $ProdIndexSha --packages $ProdPackages --store $Store --target $Target
corepack pnpm assets:verify --kind production --basis $Basis --index $ProdIndex --index-sha256 $ProdIndexSha --store $Store --target $Target
```

Der Index wird strikt gegen die **aktuellen** führenden Textbindungen
abgeglichen. Nur fehlende Inhalts-Hashes werden bezogen; ausschließlich
deren im aktuellen Index gebundene Archivdateien werden gelesen. Bei
einem vollständigen, korrekt geprüften Store muss der Paketordner nicht
erreichbar sein. Eine alte, nur überholte Hashes enthaltende ZIP-Datei
oder die Vorgängerindexdatei werden für diesen Bezug nicht benötigt.
Bei benötigten Archiven sind SHA, Größe, vollständige enthaltene Hashliste,
CRC, ZIP-Header/Offsets und Einträge verbindlich. Keine Extraktion
unbekannter Archivpfade. Fehler nennen Paket und Bindung. Ein beschädigter
Store-Eintrag ist **kein** Cache-Miss; er bleibt unverändert und der
angeforderte Stand schlägt sichtbar fehl.

Dateien müssen tatsächliche gültige PNG/WebP-Bilder sein; normale
Spiel-Vollkarten haben 756 × 1056 px. Systemidentitäten haben im bisherigen
führenden Manifest keine getrennt vorgeschriebenen Maße; die vollständige
Dekodierung und ihr exakt gebundener Hash/Byteumfang bleiben obligatorisch.
Bei Produktionsbildern gelten die im geprüften Paketindex gebundenen
Originalmaße, bei manifestseitig vorgegebenen Maßen zusätzlich diese
Quellbindung. Mehrfach verwendete geprüfte Bytes werden pro Prozess einmal
dekodiert, aber jede gelesene Datei wird weiterhin auf Länge und SHA geprüft.

Die CLI meldet `consumer`, `bindings`, `hashes`, die tatsächlich bezogenen
`archiveReads` mit Namen und Bytezahlen sowie `archiveBytes`.
`assets:verify` verwendet niemals Archive und erzeugt oder ersetzt keine
Datei oder Verzeichnis; es prüft gemeinschaftlichen Store und ausgewählten
Verbraucherstand und listet bei Abweichungen die betroffenen Pfade.
Fehlende oder überzählige Dateien führen zu Fehlerstatus.

## Store, Verbraucher und gleichzeitiger Betrieb

```text
<Store>/sha256/<vollständiger SHA-256>              unveränderlicher Inhalt
<Store>/.asset-incoming-...                       eigene temporäre Archivstufe
<Target>/game/<Index-SHA>/<logischer Pfad>         Spielwahl
<Target>/production/<Index-SHA>/<Originalpfad>     Produktionswahl
<Target>/<Art>/.selection-...                     eigene temporäre Auswahl
```

Der Store publiziert jeden Inhalt erst nach vollständiger Archiv- und
Bildprüfung atomar durch einen exklusiven Hardlink. Bei gleichzeitigem
Bezug des gleichen Hash gewinnt ein Prozess; der andere prüft den
vorhandenen Siegerinhalt. Vorübergehend gültig eingegangene Inhalte können
bei einem späteren Paketfehler erhalten bleiben; sie sind keine Freigabe
einer neuen Verbraucherauswahl. Der Verbraucher erhält eigene Dateien,
sodass eine nachträgliche Änderung einer Ausgabe nicht den Store ändert.
Der vollständige Auswahlsatz wird in einem eigenen temporären Verzeichnis
geschrieben und erst als Ganzes veröffentlicht. Es gibt keinen
`current`-Zeiger, keine Umschaltung anderer Arbeitsbereiche und keine
Rückfallauswahl. Der konsumierende Prozess verwendet ausschließlich den
zurückgegebenen, angeforderten Indexpfad nach erfolgreichem Abschluss.

Ein harter Prozessabbruch kann ein eigenes unpubliziertes temporäres
Verzeichnis hinterlassen. Es wird nicht automatisch als gültiger Inhalt
oder Auswahl angesehen. Ein neuer Versuch prüft bereits vollständig
publizierte Inhalte und bezieht nur noch Fehlendes. Nach normalem
Abschluss oder abfangbarem Fehler werden nur die eigenen temporären
Dateien dieses Prozesses entfernt, keine anderen Bestände. Eine
spätere manuelle Bereinigung braucht eine separate Bestandsprüfung und
Freigabe.

## Gezielte Abnahme auf Windows (Codex)

```powershell
corepack pnpm test:asset-package
corepack pnpm test:asset-sync
node --test scripts/lib/card-asset-bindings.test.mjs
```

Auf NTFS außerhalb des echten Nutzerbestands mit Testdaten ausführen:

1. Beide lokalen Testpakete synchronisieren, einmal mit leerem, teilweise
   gefülltem und vollem Store. Die Namen/Bytes müssen exakt dem jeweils
   fehlenden Hash-Bestand entsprechen. Dann mit einem nicht existierenden
   Paketpfad wiederholen: vollständig gefüllter Store, null Archivbytes.
2. Zwei getrennte PowerShell-Prozesse parallel mit demselben Store und
   gleicher bzw. unterschiedlicher Indexfassung und getrennten
   `--target`-Verzeichnissen starten. Gleicher Hash wird einmal abgelegt;
   beide Indexauswahlen bleiben vollständig, insbesondere Austausch am
   selben Originalpfad ohne Überschreibung der anderen Auswahl.
3. Einen Prozess beim Schreiben einer eigenen `.asset-incoming-*`- bzw.
   `.selection-*`-Stufe mit `Stop-Process -Id <Testprozess-ID> -Force`
   gezielt beenden. Nur Testprozesse/isolierte Testpfade. Prüfen, dass
   angeforderte neue Auswahl fehlt, ältere Auswahl unverändert offline grün
   bleibt und kein unvollständiger SHA-Inhalt sichtbar ist. Erneut aufrufen:
   nur fehlende Archive, vollständige neue Auswahl, `assets:verify` grün.
4. Eine isolierte ZIP-, Store- und Verbraucherdatei bei gleicher Länge
   beschädigen und einen Testpfad durch einen zulässigen Windows-
   Junction/Symlink ersetzen, sofern Rechte bestehen. Sichtbarer
   Fehlerstatus mit Pfad/Bindung, keine automatische Reparatur oder
   Umschaltung. Wiederherstellung nur aus der eigenen Testkopie.
5. Mit echten **lokalen**, unveränderten Quellbildern den Produktionssammler,
   den getrennten Paketbau und eine vollständige Offline-Prüfung
   ausführen; SHA-/Größen- und Herkunftsabgleich festhalten. Keine
   realen Bilddaten in den Textpatch, keine Veröffentlichung.

## Einordnung der Windows-Abnahme

Auf NTFS liefen die gezielten Prüfungen mit parallelen Prozessen, zwei
Prozessabbrüchen, beschädigten Dateien und umgeleiteten Verzeichnissen.
Die echten Spiel- und Produktionsbilder wurden unabhängig von den kleinen
Testdaten vollständig synchronisiert und offline geprüft. Der Abgleich
zwischen Motivinventar und Index verwendet Druckkennung, Rolle und Pfad.
Beide Listen haben unterschiedliche Sortierungen.

Ein fehlender Inhalt löst den Bezug seines gesamten ZIP-Teils aus.
In der lokalen Probe mit je einer fehlenden Datei wurden für die
Spielbilder 1.599.264.444 Byte und für die Produktionsbilder 583.279.709 Byte
gelesen. Der erste Produktionsteil blieb dabei unberührt. Wird eine
Änderung als kleines Delta veröffentlicht, genügt bei bereits vorhandenen
übrigen Inhalten dieses Delta. Ein voller Speicher spart den Archivbezug.
Die Prüfung liest und dekodiert weiterhin die lokalen Bilddaten.

Die Auswahl pro Verbraucher benötigt Platz für eigene Kopien. Das schützt
den gemeinsamen Speicher und andere Arbeitsbereiche bei einer beschädigten
Ausgabedatei. Auch eine unveränderte Folgeversion mit neuem Index kann
dadurch eine zusätzliche Auswahl belegen.
