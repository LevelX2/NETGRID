# Lokale Kartenbildpakete (Entwurf)

Für einen späteren Delta-Entwurf aus einem **veröffentlichten** alten
Index sind dessen unabhängig bestätigter SHA-256 (`--previous-index-sha256`)
und die lokal unveränderten zugehörigen Archive erforderlich. Die
[gebundene Folgepublikation](card-asset-delivery.md#folgeveröffentlichung-je-bestand-nur-lokale-vorbereitung)
behält ältere feste Quellen bei; nur neue Hashes erzeugen ZIPs.

Der [separate Veröffentlichungsplan](card-asset-publication.md) übernimmt diese
geprüften ZIP-Bytes unverändert; Draft-Bezugsorte bleiben lokale Platzhalter.

Standardmäßig bereitet das Werkzeug die **aktiven eigenen WebP-Vollkarten und
Systemidentitäten** für eine spätere separate Freigabe vor. Der getrennte
Produktionsbestand wird nur mit `--kind production` ausgewählt; siehe
[lokale Prüfung](card-asset-sync-local.md). Der
[Bildvertrag](../architecture/card-asset-retention-2026-07-10.md) bleibt
führend. Es werden weder Bilder aktiviert, neu gerendert, aus Git entfernt oder
ersetzt. Der Paketbau schreibt weder einen Download noch einen Release, Upload,
Store, Installer oder Server um; die lokale Synchronisierung ist ein eigener,
ausdrücklich aufgerufener Befehl.

## Voraussetzung

Im [Paket- oder Entwurfsmodus](card-asset-workspaces.md) vor Änderungen
die passenden Auswahlen bereitstellen. `assets:prepare draft` bindet beide
Bestände für eine Kartenänderung. Paketbau und Veröffentlichungsvorbereitung
prüfen die Bytes aus genau dieser Auswahl oder ihrem gebundenen Entwurf.
Nach einer Änderung zuerst die Manifeste aktivieren. Vor dem Wechsel auf
einen neuen Softwarestand müssen dessen Indizes veröffentlicht und geprüft
sein. Einen lokalen Delta-Test in einem separaten Ausgabeverzeichnis mit
dem fest gebundenen Vorgängerindex durchführen. Für unveränderte veröffentlichte
Bindungen genügt der Index mit seinem bestätigten SHA-256. Der Paketbau
liest neue und geänderte Spielbilder. Bei Rückkehr eines früheren Hashes
ohne aktuelle Bindung wird das betreffende alte Archiv benötigt. Lokale
Entwurfsketten benötigen weiterhin die zugehörigen Entwurfsarchive.

Im eigenen vollständigen, geprüften Web-/Bild-Checkout die Bindungen aus den
führenden Manifesten, dem Runtime-Katalog und der bestehenden Aktivierung
abgleichen. Alle erforderlichen Bytezahlen und SHA-256 müssen in den führenden
Daten nach der verifizierten Anreicherung vorliegen; die Browserprojektion muss
der Aktivierung entsprechen. Fehlende oder beschädigte benötigte Quelldateien, unvollständige
Bindungsmetadaten und eine veraltete Browserprojektion brechen die Paketierung
sichtbar ab. Ein anderer Checkout oder ein Git-Objekt ist kein Ersatz. Das
Werkzeug verwendet keine zweite Kartenliste und scannt nicht pauschal einen
Bilderordner.

Den tatsächlichen Commit mit `git rev-parse HEAD` bestimmen, vor jeder
Paketierung die zu diesem Stand vorgesehenen Änderungen und Bindungen prüfen
und ihn mit `--basis` ausdrücklich angeben. Der Index enthält genau diese
40-stellige Kennung; die Dateiinhalte werden unabhängig davon anhand ihrer
verifizierten SHA-256 gebunden. Der Paketierer selbst benötigt keine Git-Objekte.
Ausgabeverzeichnis außerhalb des Produktquellbaums oder in dessen ignoriertem
`output/` wählen; es muss ein lokales Verzeichnis auf einem Dateisystem mit
Hardlink-Unterstützung sein (z. B. NTFS). Der Vorgängerindex und die von ihm
verwendeten Archive müssen im selben Zielverzeichnis liegen. Keine Dateien
überschreiben, um ältere Indizes und deren Paketbestände zu erhalten.

## Basis, Delta und neue Basis lokal erstellen

Beispiel PowerShell:

```powershell
$Basis = (git rev-parse HEAD).Trim()
$Out = Join-Path (Get-Location) 'output/card-assets'
corepack pnpm assets:package --basis $Basis --tag draft-bildpaket-v1 --out $Out
```

Der explizite Tag beginnt zwingend mit `draft-`. Die Bezugsorte
(`LevelX2/NETGRID`, Tag, Archivname) sind ausschließlich lokale Platzhalter
für einen späteren ausdrücklich autorisierten Release, kein tatsächlich
publizierter Bezug. Der Index ist als `draft-local` markiert. Es gibt keinen
`latest`-Alias und keine stillschweigende Veröffentlichung.

Nach einer neuen freigegebenen Bildfassung am geprüften neuen Quellstand:

```powershell
$Basis = (git rev-parse HEAD).Trim()
corepack pnpm assets:package --basis $Basis --tag draft-bildpaket-v2 --out $Out --previous (Join-Path $Out 'draft-bildpaket-v1.index.json')
```

Das Delta enthält nur aktuell benötigten Inhalt, der in keinem Archiv des
gebundenen lokalen Vorgängerbestands liegt. Gleicher Inhalt über andere
Kartendrucke, Sprachen und Sets hinweg wird nur einmal gespeichert.
Umbenennungen oder die Rückkehr zu früheren Inhalten erzeugen kein neues ZIP,
soweit diese Inhalte bereits im Paketbestand liegen. Entfernte Bindungen fehlen
im neuen Index, alte Archive/Indizes bleiben lesbar. Ein unveränderter Stand
erzeugt einen neuen Index mit null neuen Archivdateien, kein leeres Delta.
Frühere Pakete dürfen frühere Fassungen enthalten. Der neue Index enthält nur
die aktuellen Bindungen und pro benötigtem Hash genau eine Bezugsquelle, aber
den gebundenen Archivbestand (auch noch vorhandene ältere Bildhashes) für die
Wiederverwendung bei weiteren Deltas. Die Vorgängerdatei selbst ist exakt über
Name und SHA-256 gebunden.

Eine neue, von früheren Archiven und Indizes unabhängige Basis erzeugen, indem
`--previous` entfällt, ein neuer eindeutiger Draft-Tag gewählt wird und erneut
die aktuell benötigten Inhalte gepackt werden. Sie kann auch in einem neuen
Zielverzeichnis entstehen. Alte Indexdateien werden nicht geändert.

```powershell
corepack pnpm assets:package --basis $Basis --tag draft-bildpaket-basis-v3 --out $Out
```

## Format und Nachweis

`*.index.json` ist der versionierte Entwurf
`netgrid-card-asset-package-index-v1`: Basiscommit, eindeutige Bindungen
(Katalogkarte, Druckkennung, Sprache/Identität, Familie, Quell- und Zielpfad,
Bytezahl, SHA-256), Vorgängerbindung, Archive (Repository, fester Draft-Tag,
Name, Bytezahl, SHA-256 und enthaltene Bildhashes) und je aktuell benötigtem
Hash exakt eine Archivdatei mit dem zugehörigen Eintrag.

ZIP-Inhalt ausschließlich `sha256/<vollständige SHA-256>.webp` in stabiler
SHA-Sortierung, ZIP32/STORE (WebP ist bereits komprimiert), feste Metadaten
1980-01-01 00:00:00, keine variablen Plattform-Attribute, keine zusätzlichen
Verzeichnisse oder Metadaten. Jedes ZIP bleibt **strikt kleiner als 2 GiB**;
der Plan berücksichtigt lokalen Header, Central Directory und Endrecord.
Der Schnitt erfolgt nur zwischen vollständigen Dateien. Eine einzelne Datei,
die samt Metadaten die Grenze bereits erreicht, führt zum Abbruch. Für
neu erstellte Archive müssen Größe, Archiv-SHA,
jeder Inhaltshash, CRC32, Header, Liste, Reihenfolge, Offset und Endrecord
exakt zusammenpassen. Unerwartete Einträge oder zusätzliche Bytes,
doppelte Hashquellen, ungeeignete Pfade, widersprüchliche Listen und
unvollständige Deltas werden abgelehnt. Kein Entpacken auf vorhandene Bilder.

Der CLI-Abschluss berichtet Bindungen, benötigte Hashes, Anzahl neuer Hashes,
Anzahl und Bytezahl tatsächlich neu erzeugter Archive. Die Ausgabe ist keine
Aussage über fremde Worktrees, Rohbildsicherung oder zulässige Löschkandidaten.
Eine vollständige Rücksicherungsprüfung erfolgt nur auf ausdrücklichen Auftrag.

Für gezielte lokale Gegenproben mit kleinen synthetischen WebPs:

```powershell
corepack pnpm test:asset-package
```

Der Test nutzt auch den tatsächlichen CLI-Einstieg mit vollständigen
synthetischen Manifesten und aktiviertem Browserindex. Das nur für kleine
Prüfbestände vorgesehene Argument `--max-archive-bytes` reduziert die
Archivgrenze, hebt sie aber nie über 2 GiB an. Die Prüffälle geben
Kalt-/Warmbestand, Erweiterung, Umbenennung, Ersatz am selben Pfad,
Entfernung, Rückkehr, drei Sprachfassungen eines neuen Motivs und gemeinsamen
Rahmenwechsel getrennt aus. Reale Produktbilder oder große Archive sind für
diese Tests nicht nötig.
