# Persönlicher Kartenbildimport

Stand: 2026-12-03

## Laufzeitvertrag

Persönliche Kartenbilder werden ausschließlich in einer lokalen Installations-
oder Vorbereitungsphase importiert. Dabei werden die Quellbilder geprüft,
normalisiert und in den persistenten inhaltsadressierten Kartenbildspeicher
übernommen. Spielruntime, Webclient und Multiplayer-Server verwenden danach nur
die bereits lokal gespeicherten Varianten.

Der frühere direkte Laufzeitzugriff auf den lokalen ONR-Quellordner ist nicht
mehr Bestandteil der Bildauflösung. Bestehende private Quelldateien werden
einmalig zu vollständigen IMG07-Paketen gebaut und anschließend über denselben
Paketimport wie auf einer übertragenen Installation in die persönliche
Collection übernommen.

Remote-URLs, lokale Quellpfade und Paketpfade werden weder in PlayerViews noch
in Browserpayloads, Replays, Events oder StateHash übernommen. Kartenbilder
bleiben reine Anzeigeinhalte und verändern keine Spielregeln oder
Kartenlegalität.

### Bevorzugte Bildquelle

Die lokale Anzeigeeinstellung `cardImageSourcePreference` verwendet `netgrid`
(NETGRID-Kartenbilder, Standard) oder `personal` (Originale und eigene Importe). Sie wird unabhängig von Oberflächen-, Karten- und
Tooltip-Sprache im vorhandenen Browserwert
`netgrid.cardImageSkinSettings.v1` gespeichert und auch für Replays geladen.
Spielfeld, Katalog, Deckbau, Chronik und Bildtooltips verwenden dieselbe
Quellenpräferenz; Bildtooltips behalten ihre eigene Sprachwahl.

Die gewünschte Sprache hat Vorrang. Innerhalb einer Sprache wird zuerst die
bevorzugte Quelle, danach die andere Quelle gewählt. Fehlt diese Sprachfassung,
folgt Englisch mit derselben Quellenpriorität. Die aktuelle persönliche
Collection enthält englische Kartenbilder; verfügbare deutsche oder französische
NETGRID-Fassungen gewinnen daher bei entsprechender Sprachwahl auch gegenüber
einem bevorzugten englischen Import. Originalscans gelten als persönliche
Importe und gehören nicht zum ausgelieferten NETGRID-Bildbestand.

Die gemeinsame Auflösung liegt in
`apps/web/app/api/card-images/card-image-lookup.ts`. Bild-URLs enthalten die
Präferenz ausdrücklich als `source=netgrid|personal`, damit unterschiedliche
Quellenwahlen keine Cacheeinträge teilen. Ohne Parameter gilt `netgrid`;
ungültige Werte werden mit `card_image_source_invalid` abgelehnt.

Die Sprachfassung wird unabhängig vom Registrierungsort aufgelöst. Die
englischen ICE-Vollbilder der alten Sets verwenden das normale Vollbildmanifest;
ihre bestehenden deutschen Fassungen bleiben im lokalisierten Bildbestand.
`hasFullCardImageEdition` unterscheidet die deklarierte Vollbildfassung von
einer anderen, separat gebundenen Sprache. Eine ungültige deklarierte Fassung
bleibt ein Fehler und weicht nicht auf eine andere Registrierung aus.
`apps/web/app/corporation-ice-card-images.test.tsx` prüft beide Bildpfade,
Quellenpräferenzen, tatsächliche Dateien und den beschädigten Gegenfall.
Ein NETGRID-Bild als Ersatz für einen noch fehlenden bevorzugten Import wird
revalidiert, statt die fehlende Importbindung dauerhaft zu cachen. Persönliche
Bilder behalten die Bindung an ihre Collectionrevision.

Der automatische Wechsel gilt für fehlende Bildzuordnungen beziehungsweise
Sprachfassungen. Eine beschädigte Importbindung oder eine fehlende Datei eines
registrierten Assets bleibt ein strukturierter Fehler; der Client versucht
nach einem HTTP-Fehler keine andere Bildquelle. Gibt es kein anzeigbares Bild,
greift die vorhandene Textdarstellung.

## Lokale Zuordnung

### Entwicklungsumgebung und installierte Anwendung

Beide Umgebungen besitzen getrennte persönliche Bildspeicher. Im Checkout
ohne `NETGRID_DATA_ROOT` liegt die aktive Collection unter
`data/local-assets/card-images/managed`. Die Windows-Installation verwendet
bei ihrem Standarddatenroot `C:\ProgramData\NETGRID\card-images\managed`.
Ein Import in einer Umgebung installiert die Bilder nicht zugleich in der
anderen. Alte PNG-Quelldateien im Checkout allein belegen keine aktive
persönliche Collection.

Für die Übernahme dieselben IMG07-ZIP-Pakete mit `pack-import --zip` im
jeweiligen Zielkontext importieren. Vor einem Checkout-Import sicherstellen,
dass `NETGRID_DATA_ROOT` nicht auf die installierte Anwendung zeigt. Der
Importer prüft Paket und Zuordnungen und erzeugt die Anzeigevarianten;
ein gemeinsamer Datenroot für beide Umgebungen ist dafür nicht erforderlich.

### Zuordnungstabelle

Der Speicher serialisiert Änderungen an derselben Collection und demselben
Asset-Manifest mit einem leeren, exklusiv angelegten Verzeichnis neben der
Zieldatei. Der Schreibpfad liest die aktuelle Revision innerhalb dieser Sperre
und ersetzt das vollständig geschriebene Manifest atomar. Die Runtime liest
weiterhin die zuletzt veröffentlichte Fassung. Eine belegte Sperre führt nach
fünf Sekunden Wartezeit zur strukturierten Meldung `storage_write_busy`.
Wenn ein abgebrochener Schreibprozess ein `.write-lock`-Verzeichnis
hinterlassen hat, kann es nach Prüfung der schreibenden Prozesse als leeres
Verzeichnis entfernt werden.

Eine aktuelle Zuordnungstabelle wird aus dem Katalog erzeugt:

```powershell
corepack pnpm --filter @netgrid/card-images cli template --output C:\Pfad\mapping.csv
```

Aktivierte Zeilen verwenden `printingId` als kanonischen Schlüssel. `quelle`
enthält einen lokalen absoluten oder relativ zur CSV aufgelösten Pfad;
`sha256` kann den erwarteten Hash der unveränderten Quelldatei enthalten.
Die optionale Spalte `randzuschnittPx` beschreibt einen expliziten Zuschnitt
als `links,oben,rechts,unten` in Pixeln der nach EXIF ausgerichteten Quelle.
Ein leeres Feld lässt die Quelle unverändert; ein gesetzter Wert wird vor der
Variantenbildung auf Bildgrenzen und plausible Kartenabmessungen geprüft.
Erzeugte Vorlagen beginnen mit einer deutschsprachigen Kurzanleitung. Zeilen,
deren erstes Feld nach optionalem Leerraum mit `#` beginnt, sind Kommentare
und werden vom Importer ignoriert. Dadurch dürfen zusätzliche Hinweise auch
innerhalb der Zuordnungstabelle stehen, ohne als Kartenzeilen verarbeitet zu
werden.

Der lokale Import führt keinerlei Netzwerkzugriff aus:

```powershell
corepack pnpm --filter @netgrid/card-images cli import --file C:\Pfad\mapping.csv --dry-run
corepack pnpm --filter @netgrid/card-images cli import --file C:\Pfad\mapping.csv --on-existing replace
```

## Expliziter HTTPS-Import

Direkte HTTPS-Bild-URLs werden nur über den eigenen Vorbereitungspfad
akzeptiert. Der Aufruf verlangt eine ausdrückliche Bestätigung, dass der
Anwender die Quelle verwenden darf:

```powershell
corepack pnpm --filter @netgrid/card-images cli import-https --file C:\Pfad\mapping.csv --confirm-rights --dry-run
corepack pnpm --filter @netgrid/card-images cli import-https --file C:\Pfad\mapping.csv --confirm-rights --on-existing replace
```

Der Downloader erzwingt HTTPS auf Port 443, verbietet URL-Zugangsdaten, pinnt
Requests auf vorher vollständig geprüfte öffentliche DNS-Ergebnisse und prüft
die tatsächlich verbundene Gegenstelle. Jeder Redirect durchläuft dieselben
Prüfungen erneut. Lokale, private, Link-Local-, Metadata-, Dokumentations-,
Multicast- und sonstige reservierte Ziele sind unzulässig.

Zusätzlich gelten feste Verbindungs-, Gesamtzeit-, Redirect- und Bytegrenzen.
Nur direkte Antworten mit PNG, JPEG oder WebP werden akzeptiert. Header,
gestreamte Bytezahl, optionaler Quell-SHA-256 und tatsächliche Dekodierung
werden unabhängig geprüft. HTML-Seiten, Archive und Scrapingpfade werden nicht
unterstützt.

Re:Factor kann manuell mit einer direkten Bild-URL als Realnetz-Smoke dienen.
NETGRID enthält aber keine Re:Factor- oder sonstige Drittanbieter-Liste und
automatisierte Tests hängen nicht von einer fremden Website ab.

## Private Bildpakete

IMG07 definiert drei feste Profile:

| Profil        | Katalogset       | Bilder | Paket-ID                             |
| ------------- | ---------------- | -----: | ------------------------------------ |
| `originalset` | `originalset-v1` |    374 | `netgrid-private-originalset-images` |
| `proteus`     | `proteus`        |    154 | `netgrid-private-proteus-images`     |
| `classic`     | `classic`        |     54 | `netgrid-private-classic-images`     |

Der fachliche Paketinhalt ist ein übertragbares Verzeichnis. Es enthält:

- `netgrid-card-image-pack.json` mit Schema-, Profil-, Set-, Kartenanzahl-,
  Katalogfingerabdruck- und Mindest-Importer-Version;
- `mapping.csv` mit allen aktivierten Setzuordnungen und Quellhashes;
- `images/` mit exakt einer indexierten Quelldatei je `printingId`.

Dieser Inhalt kann unverändert als Verzeichnis oder als einzelne ZIP-Datei
transportiert werden. Im ZIP liegen Manifest, Mapping und `images/` direkt an
der Archivwurzel; ein zusätzlicher äußerer Ordner ist nicht zulässig. ZIP ist
nur die Transporthülle: Nach dem kontrollierten Entpacken laufen dieselben
Manifest-, Katalog-, Pfad-, Hash-, Normalisierungs- und Bindungsprüfungen wie
beim Verzeichnisimport.

Der ZIP-Import verarbeitet Einträge gestreamt in einem isolierten
Staging-Verzeichnis. Er verbietet Traversal, absolute und doppelte Pfade,
Backslashes, Symlinks, Verschlüsselung und andere Kompressionsmethoden als
`stored` oder `deflate`. Es gelten höchstens 1.000 Einträge, 512 MiB
Archivgröße, 1 GiB entpackte Gesamtgröße und 50 MiB je Datei. Fehler- und
Erfolgsstände werden aus dem Staging entfernt.

Der spätere Windows-Add-on-Installer darf dieses Format verpacken und den
gleichen Importkern aufrufen; er benötigt kein zweites Paket- oder
Bildspeicherformat.

### Paket vorbereiten

Für jedes Profil wird die vollständige Vorlage in einem ignorierten lokalen
Quellverzeichnis erzeugt:

```powershell
corepack pnpm --filter @netgrid/card-images cli pack-template --profile originalset
corepack pnpm --filter @netgrid/card-images cli pack-template --profile proteus
corepack pnpm --filter @netgrid/card-images cli pack-template --profile classic
```

Standardpfade im Repository:

```text
data/local-assets/card-image-packs/source/<profil>/mapping.csv
data/local-assets/card-image-packs/build/<profil>/
data/local-assets/card-image-packs/build/<paket-id>.zip
```

Bei gesetztem `NETGRID_DATA_ROOT` liegen die Verzeichnisse entsprechend unter
`<NETGRID_DATA_ROOT>/card-image-packs/`. Der öffentliche Builder akzeptiert
keinen frei wählbaren Ausgaberoot.

Nach Eintragen und Aktivieren aller lokalen Bildquellen wird gebaut:

```powershell
corepack pnpm --filter @netgrid/card-images cli pack-build --profile originalset --file C:\Pfad\mapping.csv
corepack pnpm --filter @netgrid/card-images cli pack-build --profile originalset --file C:\Pfad\mapping.csv --format zip
```

Eine bestehende erzeugte Ausgabe wird nur mit dem ausdrücklichen Schalter
`--replace` ersetzt. URLs sind im Paket-Builder unzulässig; Remotequellen
werden vorher bewusst mit IMG06 heruntergeladen und lokal bereitgestellt.

### Paket übertragen und importieren

Das vollständige Paketverzeichnis kann auf ein anderes System kopiert und dort
vor dem Spiel importiert werden:

```powershell
corepack pnpm --filter @netgrid/card-images cli pack-import --directory D:\NETGRID-Pakete\originalset --dry-run
corepack pnpm --filter @netgrid/card-images cli pack-import --directory D:\NETGRID-Pakete\originalset --on-existing replace
corepack pnpm --filter @netgrid/card-images cli pack-import --zip D:\NETGRID-Pakete\netgrid-private-originalset-images.zip --dry-run
corepack pnpm --filter @netgrid/card-images cli pack-import --zip D:\NETGRID-Pakete\netgrid-private-originalset-images.zip --on-existing replace
```

Vor jeder Bindungsänderung prüft der Importer Profil, Mindestversion,
Katalogfingerabdruck, vollständige `printingId`-Menge, sichere relative Pfade,
reguläre lokale Dateien, Größen und sämtliche SHA-256-Werte. Die gebündelte CSV
wird gegen das Manifest gegengeprüft und danach über den vorhandenen atomaren
Normalisierungs- und Storepfad importiert.

## Lokale Maintenance-Oberfläche

Unter `/maintenance/card-images` stehen dieselben Import- und Paketverträge
ohne CLI zur Verfügung. Die Seite ist Teil der Maintenance-Control-Plane und
bleibt im Profil `local` auf direkte Loopback-Verbindungen beschränkt. Sie
verlangt eine Maintenance-Anmeldung sowie bei Mutationen eine gültige
CSRF-/Origin-Prüfung. Kartenbildimport, Paketimport und Paketbuild verlangen
innerhalb dieser Sitzung keine zusätzliche Passworteingabe; die frische
Reauthentifizierung bleibt destruktiven Storage-Maintenance-Aktionen
vorbehalten.

Lokale Zuordnungstabellen, Quellbilder und übertragene Paketverzeichnisse oder
ZIP-Pakete
werden unter `data/local-assets/card-image-import/inbox/` bereitgestellt. Bei
gesetztem `NETGRID_DATA_ROOT` liegt die Inbox entsprechend unter dem dortigen
`card-image-import/inbox/`. Der Browser arbeitet außerhalb ausdrücklich
ausgewählter lokaler Dateien ausschließlich mit relativen Inbox-Einträgen. Eine
ausgewählte CSV, ein vollständiger IMG07-Paketordner oder eine ZIP-Datei darf über die
authentifizierte Loopback-Maintenance-Verbindung in einen verwalteten
Inbox-Bereich geladen werden. Paketdateien werden einzeln begrenzt und das
Manifest zuletzt geschrieben, damit ein abgebrochener Upload nicht als Paket
angeboten wird. Absolute Serverpfade werden nicht übertragen oder
zurückgeliefert; Quell-URLs bleiben ausschließlich Inhalt der nicht
zurückgelieferten Zuordnungsdatei.

Die drei Arbeitsabläufe sind als Untertabs organisiert: „Bildpakete
importieren“ ist die Startansicht, daneben stehen „CSV importieren“ und
„Pakete erstellen“. Bestand, Uploadfortschritt und laufender Auftrag bleiben
außerhalb der wechselnden Formulare sichtbar. Ein Tabwechsel erhält Eingaben
und startet oder unterbricht keine Operation. Die Ordnerauswahl erwartet
einen einzelnen vollständigen Paketordner; ein Buildordner mit mehreren ZIPs
wird über die Auswahl einer einzelnen ZIP-Datei verwendet.

`tests/e2e/maintenance-card-image-tabs.spec.ts` sichert Tastaturnavigation,
erhaltene Eingaben, ZIP-Upload während eines Tabwechsels, fortgesetzte
Jobabfragen und sichtbaren Abschluss sowie die schmale Ansicht ab. Der
UI-Test simuliert die Maintenance-APIs und verändert keine Runtime-Daten.

Die Oberfläche bietet:

- Bestandszahlen für Originalset, Proteus und Classic;
- CSV-Vorlagen für den Gesamtkatalog oder ein einzelnes Profil;
- direkte Auswahl und sichere Bereitstellung einer lokalen CSV-Datei in der
  Import-Inbox;
- direkte Auswahl und begrenzte Bereitstellung eines vollständigen
  IMG07-Paketordners;
- gestreamte Auswahl und atomare Bereitstellung eines ZIP-Bildpakets;
- Prüflauf und Import für lokale beziehungsweise ausdrücklich bestätigte
  HTTPS-Zuordnungen;
- Paketprüfung und -import für erkannte IMG07-Verzeichnis- und ZIP-Pakete;
- lokalen Paketbuild aus einer vollständigen Inbox-Zuordnung wahlweise als
  Verzeichnis oder ZIP-Datei;
- serialisierte Jobs mit Fortschritt und strukturiertem Abschlussbericht.

Ein Prüflauf reserviert keine spätere Schreibentscheidung. Beim eigentlichen
Import werden Quellen, Rechtebestätigung, Konfliktmodus, Hashes und Bindungen
erneut geprüft. Während des Spiels erfolgt weiterhin kein Remotezugriff.

Die Normalisierung skaliert Quellbilder niemals hoch. Sie erzeugt WebP-Varianten
mit den Obergrenzen 2400 × 3360 (`master`, verlustfrei), 1200 × 1680 (`full`),
480 × 674 (`preview`) und 256 × 358 (`thumb`). Kleinere Quellen behalten in
`master` und `full` ihre vorhandenen Abmessungen; `preview` und `thumb` werden
nur bei Bedarf proportional verkleinert. Der Prüf- und Importbericht zeigt das
Quellformat mit Quellabmessungen sowie das erzeugte Masterformat mit
Masterabmessungen als Vorher-Nachher-Angabe.
Ein in der Zuordnung gesetzter `randzuschnittPx` wird vor dieser Skalierung
angewendet. Bildpakete übernehmen den Wert in Zuordnung und Manifest; Pakete
mit Zuschnitt setzen deshalb mindestens Importer-Version 2 voraus. Pakete und
Zuordnungen ohne die optionale Spalte bleiben gültig.

## Private-Asset-Grenze

`data/local-assets/card-image-packs/` ist vollständig ignoriert. Private
Quellbilder, Manifeste mit privaten Beständen und erzeugte Pakete gehören weder
in Git noch in CI, den Hauptinstaller oder öffentliche Releaseartefakte. Tests
verwenden ausschließlich zur Laufzeit erzeugte synthetische Bilder.
