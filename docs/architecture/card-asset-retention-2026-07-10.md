# Card-Asset-Retention

Stand 27.12.2026

## Aktive Bildquellen

Die [Bildverwaltung](card-images/netgrid-asset-management.md) trennt
Spielbilder und Produktionsquellen. Die unten aufgeführten Bildpfade sind
Bindungen in den Manifesten. Die zugehörigen Bytes kommen aus der
[Arbeitsauswahl](../runbooks/card-asset-workspaces.md). Für Renderaufträge
zuerst `corepack pnpm assets:prepare draft` im Full-Worktree ausführen.
Die Ausgaben liegen unter `output/card-asset-draft`. In Git gehören die
geprüften Textbindungen und die Bezugsdatei. Vor jeder Freigabe den
[Abgleich](../runbooks/card-asset-delivery.md) mit dem Paketstand durchführen.

Für den eigenen NETGRID-Bildbestand gilt bereits die
[Bildsicherung im privaten OneDrive](../runbooks/netgrid-asset-migration.md#bildsicherung-im-privaten-onedrive).
Vor einer Bereinigung die Abdeckung und Wiederherstellbarkeit des betroffenen
Stands nachweisen. Eine Löschung erfordert eine gesonderte Freigabe.

## Current-State-Vertrag

Der deutsche Display-Skin bindet seine WebP-Vollkarten unter
`data/card-assets/localized/de/rendered/full/*.webp`. Rahmenquellen und
`cards.de.json` bleiben versioniert. Die Vollkarten und ihre Basisillustrationen
liegen in den jeweiligen Bildpaketen.
Sie sind keine Regelautorität und verändern weder LegalActions noch Replay,
StateHash, KI oder Decklegalität.

## Boosterhüllen der Set-Auswahl

Die Familie `setCovers` in `scripts/card-image-manifests.json` bindet für jedes
auswählbare Set genau ein eigenes, neu generiertes PNG mit 1024 × 1536 Pixeln
unter `data/card-assets/set-covers/art/` über die Set-ID und SHA-256. Die
Originale bleiben Entwicklungsquellen. Interne Sets haben keine Hülle.

Mit `corepack pnpm assets:render set-covers` entstehen aus den Motiven,
der NETGRID-Wortmarke und dem Folienrand verlustfreie WebP-Dateien mit
384 × 624 Pixeln in `apps/web/public/set-covers/`. Sie sind dort direkt
für den Webclient verfügbar. `corepack pnpm check:display-assets` und
`corepack pnpm assets:activate` prüfen den vollständigen Bestand und die
Übereinstimmung mit den neu berechneten Hüllen.

Der gemeinsame `CardSetPicker` zeigt in Spielstart, Kartenkatalog und
Deckeditor die Hülle aus `CardSetCover`. Die Komponente setzt den Titel als
farbige Vektorschrift direkt auf die sprachneutrale WebP-Datei. Das Basisset
trägt die Beschriftung aus `CardSets.basePack`. Die Erweiterungen zeigen
„BOOSTER PACK“ und den lokalisierten Set-Namen. Am Auswahlfeld bleibt der
vollständige Name aus den Set-Metadaten für kleine Ansichten und Screenreader
erhalten. Bei weiteren Sets die Akzentfarbe in `entry-forms.css`, die
benötigten Zeichen und die Zeilenumbrüche in allen drei Sprachen prüfen.
Die Hüllen gehören zu keiner Kartendruckfassung und ändern keine Spielregeln.

## Bildquellen, Komprimierung und Aufräumen

Vor der Bildproduktion für Chrysalid Matrix umfasste der reguläre Bestand
**710 Karten** mit deutscher und englischer Vollkarte sowie einer französischen
Argus-Fassung. Diese **1421 WebP-Vollkarten** haben **756 × 1056 px** und
belegen **744051398 Byte**.

Die zwölf aktiven Bildfamilien umfassen **976 Karten** mit je einer deutschen,
englischen und französischen Fassung. Das ergibt **2928 WebP-Vollkarten**.
Die französische Argus-Fassung bleibt erhalten.

### Französischer Titelsatz

Die französischen Rohlinge enthalten alle Felder außer dem Titel. Die
[sieben Manifeste](../ui-designsets/french-card-shells/) der sechs Sets
binden die Originalmotive und beschreiben den damaligen Zwischenstand.
Die WebP-Rohlinge entstehen im lokalen Entwurf unter
`output/card-asset-draft/docs/ui-designsets/french-card-shells/`.
Ein neuer Satz kann vom archivierten Bild abweichen. Für die aktive
Fassung führen die Bildmanifeste unter
`data/card-assets/`. Die fünf Ausschnitte im Wartungsfenster sind mit
[Quellhash und Koordinaten](../ui-designsets/french-card-shells/maintenance-window/crop-provenance.json)
belegt. Für alle 976 Karten führen die französischen Titel und Regeln in
`text.localizations.fr` der jeweiligen CardSpec. Die 975 Rohlinge lassen
die bereits gesetzte französische Argus-Karte (MW-C11) aus. Für deren separaten
Neusatz führt `french-card-shells/maintenance-window-argus/` ein eigenes
Manifest. Die Modi `--render-argus`, `--check-argus` und `--finish-argus`
binden die Illustration und die französische Fassung ausschließlich von Argus.
Die französischen Webkataloge für Originalset, Classic und Proteus spiegeln
die 582 Regeltexte dieser Sets. `additional.fr.json` und die ergänzenden
`rules.fr.json` enthalten keine weiteren Übersetzungen. Der Katalogtest
prüft die französischen Titel setübergreifend auf Eindeutigkeit.
Bei einer Änderung der CardSpec die gemeinsame Prüfsumme
`printedSpecSHA256` in Bildmanifesten mit diesem Feld erst nach Abgleich
der unveränderten DE- und EN-Fassungen mit der neuen Quelle aktualisieren.
Nach Änderungen an diesen Texten die Rohlinge mit `--render` neu setzen,
dann die Quellen prüfen und die Titel setzen.

Für den französischen Regelsatz muss Barlow Condensed bei der Textmessung und
bei der Bildausgabe verfügbar sein. Der mit `frenchTypography` gebundene
Messpfad berücksichtigt den linken und rechten Überhang der Glyphen, damit
fette Begriffe vor Satzzeichen und nach Apostrophen freistehen. Diese
Messung ist auf die französische Fassung begrenzt.

Für **Reservehalle Delta (MW-C69)** führt die CardSpec alle drei Sprachfassungen.
Der französische Rohling verwendet den belegten Ausschnitt der ursprünglichen
englischen Vollkarte. Diese Quelldatei bleibt für die Herkunftsprüfung erhalten.
Im Studio-Bildmanifest fehlt das Originalmotiv. Beim erneuten DE/EN-Regelsatz
mit `normalCardGeometry(1243, "agenda", undefined, locale)` die oberen 610
Pixelzeilen der jeweiligen bisherigen Vollkarte mit Titel und Motiv unverändert
übernehmen. Den unteren Teil ab Zeile 610 (nullbasiert) aus dem neuen Satz
mit Untertyp, Regeltext und Punkten übernehmen und verlustfrei kodieren.

1. Im vorbereiteten Entwurf mit
   `node --import tsx scripts/render-french-card-shells.mjs <set> --render`
   die Rohlinge erzeugen. Der Setname entspricht dem Verzeichnisnamen.
   Für Argus `maintenance-window --render-argus` verwenden.
2. Mit `--check` die Zuordnungen, Quellen, Bildmaße und Prüfsummen
   kontrollieren. Danach mit `--finish` jeweils ein Set lokal setzen.
   Die drei historischen Sets teilen sich Bildmanifeste und werden nacheinander
   verarbeitet. Der Renderer berücksichtigt beim Einpassen auch den rechten
   Überhang des letzten Zeichens und prüft die tatsächlichen Impact-Glyphen. Lange
   Titel nutzen bei Bedarf zwei Zeilen. Außerhalb des Titelfelds bleiben
   die sichtbaren Pixel des Rohlings erhalten.
3. Nach Sichtprüfung `corepack pnpm assets:activate` ausführen.
   Für spätere DE/EN-Produktionen übernimmt `assets:render` die separat
   gesetzte französische Fassung bei gleicher Druck- und Kartenbindung.

Bei der Umstellung am 06.12.2026 umfasste der Bestand 689 Karten mit 1379
WebP-Vollkarten. Dieser unverändert große Vergleichssatz belegt
**720649988 Byte / 687,3 MiB**, gegenüber 1072612971 Byte / 1022,9 MiB im
vorherigen PNG-Satz: **32,8 Prozent weniger**. Die Dateigrößen liegen zwischen
353 und 690 KiB. Weitere 36 aktive Einzelbilder für System- und Testkarten
haben eigene verlustfreie WebP-Anzeigedateien; ihre ursprünglichen PNGs bleiben
als Illustrationsquellen erhalten.

Die sprachunabhängigen Originalillustrationen bleiben getrennt vom Kartensatz:

- Corporation: `data/card-assets/localized/de/art/`; der Pfadname `de`
  bezeichnet den bisherigen Produktionsort. Englisch verwendet dieselben
  Illustrationen.
- Runner: `data/card-assets/runner-{preps,programs,hardware,resources}/art/`.
- Wartungsfenster: `docs/ui-designsets/maintenance-window-studio/art/`
  einschließlich `type-variants/`.
- Chrysalid Matrix: `data/card-assets/chrysalid-matrix/art/`.

Bei der Umstellung enthielten diese zentralen Art-Verzeichnisse einschließlich
Varianten **700 versionierte PNG-Dateien mit 1783,5 MiB**. Alle 700 Inhalte wurden bei der
Umstellung per SHA256 gegen den Ausgangsbestand geprüft. Auch die älteren
Einzelillustrationen in den übrigen `generated-*`-Verzeichnissen bleiben als
PNG-Quellen erhalten. Zusätzliche Sprachen verwenden vorhandene Illustrationen
und gemeinsame Rahmen; neu gesetzt werden Titel, Regeln und andere
sprachabhängige Kartenelemente.

Der gemeinsame Encoder liegt in
`packages/card-images/src/full-card-encoding.ts`. Er erzeugt verlustfreies
WebP (`lossless: true`, `effort: 4`) und prüft beim Erzeugen Auflösung, Alpha
und jeden sichtbaren RGBA-Pixel gegen die PNG-Quelle. RGB-Werte vollständig
transparenter Pixel haben keine sichtbare Bedeutung. Reviewausgaben dürfen
weiterhin PNG verwenden; reguläre veröffentlichte Vollkarten verwenden WebP.
Die installierte Studiofassung lädt den Encoder aus dem ausdrücklich
gebundenen Quellenrepository.

Die Kartenbild-API liefert die fertig erzeugten Dateien mit `image/webp`
unverändert aus. Während eines Spiels entstehen keine Umwandlung, zusätzliche
Anfrage oder andere Auswahlpfade. Inhaltshashes und Bildversionen erneuern die
Browser-Cachebindung; bestehende ETag- und 304-Antworten bleiben erhalten.

Die Firefox-Prüfung mit `scripts/benchmark-card-image-loading.mjs
--reference-root <Vergleichscheckout>` vergleicht eine Karte je Bildfamilie.
Am 06.12.2026 waren alle **7983360 dargestellten Pixel identisch**. Je 100
Messungen mit frischen Blob-URLs ergaben für Decodieren und Zeichnen im Mittel
**12,87 ms für PNG und 10,13 ms für WebP**, Median 13 beziehungsweise 10 ms, 90. Perzentil 14 beziehungsweise 11 ms. Die Stichprobe sank von 7733206 auf
5220998 Byte. Das ist eine lokale Firefox-Messung ohne Netzwerkzeit; der
Laufzeitpfad liest weiterhin unmittelbar die vorab erzeugte Datei.

Die Originale sind keine Löschkandidaten. Das Werkzeug
`corepack pnpm assets:prune` zeigt ausschließlich ersetzte Kartenderivate in
den ausdrücklich deklarierten Vollkartenverzeichnissen. `--write` entfernt
sie erst nach vollständiger Prüfung des aktiven Bildbestands, der aktuellen
Text-/Codeverweise und unveränderter Dateiinhalte. Unfertige Renderausgaben
bleiben erhalten. Die generellen privaten Bildimporte sind ebenfalls kein
Prune-Ziel. `assets:render <Bildfamilie>` führt diese Bereinigung für die
betroffene Familie nach erfolgreicher Erzeugung und Aktivierung aus.

Die Bereinigung ersetzt die 1379 bisherigen regulären PNG-Vollkarten und
entfernt die 367 zusätzlich verbliebenen Wartungsfenster-Fassungen ohne aktive
Bindung. Aktuelle Galerien verwenden die neuen Dateien. Löschen im Arbeitsbaum
entfernt keine alten Git-Objekte; Git-Historie und andere Worktrees gehören
nicht zu dieser Bildbereinigung. Die `.gitignore`-Freigabe umfasst ausdrücklich
den Elternpfad der eigenen generierten Assets, damit eine lokale pauschale
Ausnahme für `data/local-assets/` deren Versionierung nicht verhindert.
Private Importe und Bildpakete bleiben ignoriert.

## Deutscher Bestand für Originalset-Agenden

Die Bestandsprüfung vom 29.11.2026 bestätigt alle **33 Agenden des
Originalsets**, Collector-Nummern 188–220 und aktuelle Definitions-IDs 400–432:
`data/card-assets/localized/de/cards.de.json` enthält pro Karte einen
deutschen Titel, Regeltext, Originalreferenz und Bildpfade. Alle 33
separaten Illustrationen unter `art/` und alle 33 vollständigen Kartenbilder
unter `rendered/full/` sind vorhanden. Die aktuellen Motive folgen der
[Bildsprache von 1996](../set-design/knowledge/set-design-defaults.md#bildsprache-des-klassischen-netrunner). Der Bestand ist über
`apps/web/app/card-image-manifest.ts` in die deutsche Kartensprache eingebunden.

Alle **33 Originalset-Agenden** sind im gemeinsamen Wartungsfenster-Rahmen
neu gesetzt, Definitions-IDs 400–432. Der
[Asset-Einstieg](../../data/card-assets/localized/de/README.md) führt die
vollständige Tabelle aus Originaltiteln, deutschen Namen und gedruckten Werten.
Sie verwenden eigene Illustrationen und die breite kobaltblaue
Einfassung um ein opakes helles Textfenster. Die vollständigen deutschen
Namen und Regeln stammen aus `text.localizations.de` der jeweiligen CardSpec.
Entwicklungsbedarf und Punkte entsprechen den Originalkarten. Setidentität
und Printing bleiben Originalset. Alle Bilder haben 756 × 1056 px.

Der Tooltipkatalog
`apps/web/i18n/card-rule-translations/originalset-v1.de.json` enthält für diese
33 Karten exakt denselben deutschen Regeltext wie die CardSpecs und das
Bildmanifest. Insgesamt führt er 374 deutsche Originalset-Regeltexte, keine
Kartentitel oder Bilder. Der alte Agenda-Rahmen mit redaktionellen Drafttexten
und sein Renderpfad sind entfernt.

Die Familie aus zehn Typrahmen liegt in
`docs/ui-designsets/maintenance-window/frames.mjs`; der zugehörige Vollkarten-
Renderer ist `studio/app/scripts/render-type-card-previews.mjs`.
`scripts/lib/card-face-layout.mjs` misst den vollständigen Text für Studio
und Agenda-Kartenbilder gemeinsam. Der Asset-Einstieg führt die gezielten
Generierungs- und Renderkommandos.

## Originalset-Upgrades

Das Originalset enthält 26 Upgrades, Collector-Nummern 349–374 und
Definitions-IDs 561–586. Alle 26 besitzen eigene, mit dem integrierten
Imagegen-Werkzeug erzeugte Illustrationen und vollständige deutsche
Vollkarten im aktuellen silbernen Wartungsfenster-Geräterahmen. Die
[Motiv- und Promptquelle](../ui-designsets/originalset-upgrades/README.md)
bindet alle Bilder, tatsächlichen Generierungsprompts und deutschen Texte.

Der gemeinsame Upgrade-Rahmen enthält seitliche Gerätegehäuse, ein großes
Typfeld und mattschwarze Creditsymbole. Bildfenster (676 × 528 px) und
Standardtextfeld bleiben unverändert. Zu lange Regeltexte werden vor der
Übernahme zusammen mit dem Nutzer gleichbedeutend gekürzt. Sämtliche
freigegebenen Volltexte passen mit 28 bis 36 px.
Standardregeln der neun Regionen erscheinen vollständig in einem kleineren,
aufrechten Serifensatz unter der Kartenfähigkeit. Karten- und Subtypreferenzen
einschließlich deutscher Beugungen werden entsprechend den 26 Originaldrucken
fett gesetzt; der [Satzvertrag](card-rules/card-rule-text-formatting-spec.md#originalset-upgrades)
führt die genaue Zuordnung. Der Regelwortlaut bleibt erhalten.
Die deutschen CardSpecs, das Bildmanifest und der Tooltipkatalog führen
denselben Wortlaut. Die Originalwerte
bleiben erhalten; Bizarre Verschlüsselung, Dr. Dreff und Mobiles U-Boot
berücksichtigen die einschlägigen Errata. Mechanik und englische Identität
ändern sich durch die Bildproduktion nicht.

`cards.de.json` bindet insgesamt 291 Corporation-Karten aus Originalset, Proteus
und Classic: 47 Agenden, 44 Upgrades, 106 ICE, 56 Nodes und 38 Operations. Typ- und Umfangsangaben weisen den vollständig gebundenen
Bestand aus; der Status lautet `complete_localized_cards_display_only`.
`scripts/generate-localized-card-skin-data.mjs` erhält die Illustrationsbindungen
und aktualisiert die Anzeige aus den kanonischen Autorenquellen.

Für die 38 Operations prüft
`node --import tsx scripts/render-corporation-operation-card-assets.mjs --check`
die gemeinsamen Renderquellen, den Renderer und die Bindung an die deutschen
Vorlagen. Direkt nach der Produktion enthält das Manifest nur Englisch.
Nach der Übernahme der französischen Fassungen prüft derselbe Aufruf auch
deren Titel gegen den Katalog und für beide Sprachen den Dateipfad, die
Bytezahl, die Prüfsumme und das vollständige WebP-Bild.

Der private Importbestand enthält alle 26 englischen Originalkartenbilder.
Die verwalteten Master der Sammlung `personal` sind nach dem Decodieren
pixelgleich mit diesen Importbildern. Sie dienen als Originalreferenz und
werden nicht als eigene Illustrationen übernommen.

## Chrysalid Matrix

Alle 74 Karten verwenden eigene Illustrationen
für die NETGRID-Fassung. Das [Illustrationsmanifest](../../data/card-assets/chrysalid-matrix/art/manifest.json)
enthält den genauen Erzeugungsprompt, die Bildprüfsumme und die Printing-ID.
Zehn Illustrationen tragen ihre Studio-Fassungsbindung. Die 64 weiteren Originalimporte sind direkt an ihre registrierte Printing-ID
und aktuelle CardSpec gebunden.

`corepack pnpm assets:render chrysalid-matrix` erzeugt die deutsche und
englische Vollkarte der im Manifest zur Veröffentlichung geführten Drucke.
Der gemeinsame Studio-Renderer liest Titel, Werte und Regeln aus den
registrierten CardSpecs. Karten mit laufender Umsetzung erhalten ihre
Studioansichten aus der freigegebenen Fassung. Der Spielekatalog übernimmt
Vollkarten erst mit vorhandener CardSpec und bestätigter Quellenbindung.
Alle 74 Karten haben deutsche, englische und französische NETGRID-Vollbilder in 756 × 1056
Pixeln. Übersetzbare deutsche Titel werden in der CardSpec gepflegt, etwa
„Chinesische Fingerfalle“, „Säurewand“ und „Geduld“. Juniper Samurai und
TENEBRUM™ Runabout führen ihre Eigennamen; Snowball trägt den Zusatz „(Beta)“.
Der Vollkartensatz prüft vor der Messung und am sichtbaren SVG-Titel die
tatsächlich verwendeten Impact-Glyphen. Bei acht Sprachfassungen von
CM-C035, CM-R023, CM-R024, CM-R026, CM-R035 und CM-R036 steht der vollständige Name auf
zwei Zeilen im Standardfeld. Hekates Rahmen folgt dem Grundtyp Code Gate
aus der CardSpec. Der gedruckte Typ bleibt X / Zufall.

Die englischen Originale der bisherigen 15 Karten sind lokal über die
[persönliche Bildsammlung](card-images/personal-card-image-import.md#bevorzugte-bildquelle)
verfügbar.

## Wartungsfenster

Das Set umfasst 166 Karten. Für die 74 neu gesetzten Drucke sind 20 neue
und 54 wiederverwendete Illustrationen im
[Studiomanifest](../ui-designsets/maintenance-window-studio/art/manifest.json)
nachgewiesen. Die [Renderübergabe](../ui-designsets/maintenance-window-studio/maintenance-window-166-render-handoff.md)
benennt fünf unveränderte Drucke ohne gebundenes Original im Rohbildmanifest.
Das zusätzliche Manifest unter `type-variants/` bleibt für den gemeinsamen
Renderer vorhanden und enthält derzeit keine weiteren Varianten.
Karte, Fassungsbindung, Motiv, Bilddatei, Prüfsumme und tatsächlich
verwendeter Prompt gehören zusammen.

Der [gemeinsame Satz](../ui-designsets/maintenance-window-studio/type-card-previews.md#erzeugung-und-studioanzeige)
verwendet `--normal-card-images` und die regulären CardSpecs. Das
[Bildmanifest](../../data/card-assets/maintenance-window/cards.images.json)
enthält je 166 deutsche, englische und französische WebP-Bilder. Nach der Veröffentlichung aktualisiert
`node --import tsx scripts/build-runner-frame-gallery.mjs` die
[Runner-Galerie](../ui-designsets/runner-frames/gallery.html) und die
Typübersichten. Damit verweisen sie vor der Bereinigung alter Derivate
bereits auf die aktuellen Dateinamen.

## Repeat Intrusion Patterns

Die 154 spielbaren Karten des Zusatzsets verwenden eigene Illustrationen
mit grellen Farbakzenten, starken Silhouetten und reduzierter Umgebung. Die
Bildrichtung greift Eigenschaften der illustrierten Limited- und Proteus-Drucke
von 1996 auf. Motiv, Farbauftrag und Komposition sind für jede RIP-Karte
eigenständig ausgearbeitet. Die ursprünglichen RIP-Regelkarten hatten
Bildplatzhalter; die [Erweiterungsquellenbibliothek](../runbooks/netrunner-expansion-sources.md#repeat-intrusion-patterns)
führt die Originale.

Der [Illustrationsbestand](../../data/card-assets/repeat-intrusion-patterns/art/manifest.json)
bindet die 154 PNG-Quellen mit ihrer tatsächlichen Erzeugungsbeschreibung und
Inhaltshash. Die breiten Motive bleiben beim seitlichen Zuschnitt im
Typfenster lesbar, Padlock verwendet das schmale Code-Gate-Fenster. Die
Hauptmotive liegen unter Titel- und Kostenfeldern. Alle drei Sprachfassungen
verwenden dieselbe Illustration und die gemeinsamen NETGRID-Typrahmen
mit den Kartennamen und Regeln der jeweiligen CardSpec-Sprachfassung.
Preps verwenden den Prep-Rahmen, Derek den Ressourcenrahmen
mit seinen Untertypen Cyberpunk und Solo.

`corepack pnpm assets:render repeat-intrusion-patterns` erzeugt und prüft
die 308 deutschen und englischen WebP-Vollkarten und aktiviert ihr
[Manifest](../../data/card-assets/repeat-intrusion-patterns/cards.images.json).
Die 154 französischen Vollkarten entstehen im [französischen Titelsatz](#französischer-titelsatz).

Der RIP-Titelsatz verlangt lokal installiertes, lizenziertes **Impact**. Der
Renderer prüft in Chromium die tatsächlich verwendete Plattformschrift aller
zu produzierenden Titel vor der Textmessung, einschließlich Umlauten, ß und ™.
Der sichtbare SVG-Titel nennt nur Impact; seine benutzten Glyphen werden
vor der WebP-Ausgabe noch einmal geprüft. `RIP_IMPACT_REQUIRED` meldet
bei fehlender Schrift oder einzelnen Ersatzglyphen deren tatsächliche
Plattformschrift. Keine Schriftdatei einchecken und keine Ersatzschrift als
Impact ausgeben. Regeltext, Kostenfelder und andere Bildfamilien behalten
ihren jeweiligen Satz. Für eine Änderung aller RIP-Titel ist ein
Vollrender erforderlich. `--only-new` bindet vorhandene Vollkarten nur
unverändert, wenn der Satz, die Druckspezifikation und der Originalhash samt Zuschnitt jeder
übernommenen Illustration nachweislich unverändert sind. Bei fehlender alter
Illustrationsbindung ist einmal ein Vollrender nötig. Mit
`node scripts/lib/rip-existing-faces.mjs` können vorhandene Bildbytes ohne
Schriftinstallation geprüft werden; der Modus bestätigt keine aktuelle
Quellenbindung. Der strengere Renderer-Modus `--check` prüft zusätzlich
Satzquellen, Druckspezifikationen und die aktuellen Illustrationsbindungen.
Die Vollkarten und die Aktivierung erst als abgeschlossen melden, wenn
eine Agenda, ein Sentry, ein Code-Gate sowie eine Runner-Karte als Probe
und anschließend beide Sprachfassungen jedes Titels sichtbar geprüft wurden.

Für die [Nacharbeit am 124er-Bestand](../set-design/repeat-intrusion-patterns-124-nacharbeit/README.md)
wurden alle 248 Vollkarten aus den Quellen mit Impact neu erzeugt und
nach Sichtprüfung über `corepack pnpm assets:activate` eingebunden. Die
früheren Teilrender und ihre Adapter sind damit im aktuellen RIP-Manifest
abgelöst.

### Frühere Teilrender

Die sechs DE/EN-Fassungen von Remote Research Center, Long Island City Grid
und Teamwork wurden mit den gemeinsamen Layout-/SVG-Rahmen in Headless
Chromium 158.0.8127.0 erzeugt. Der Renderlauf mit `--only-new` bindet die
bereits vorliegenden, unveränderten Kartenbilder weiter an ihre verifizierten
Hashes. Der damalige Familiencheck umfasste 42 Fassungen.

AutoCyph™ Prototype ergänzt eine neue Illustration und zwei nach denselben
Layouts gerenderte Decoder-Vollkarten, jeweils mit eigenem SHA-256. Der
`--only-new`-Render prüft die bisherigen 42 Dateien, statt sie neu zu schreiben.

Die je sechs Fassungen von Synthetic Intelligence, Arena Champion und Magnetic
Grapple sowie Charity Work, Data Fort Technical Readouts und Derek wurden über
die unveränderten Layout-/SVG-Rahmen mit nativer Canvas-Textmessung und
SVG-Rasterung erstellt, weil der Browser des regulären Renderers in der
Arbeitsumgebung nicht verfügbar war. Zwei getrennte Manifesteinträge halten
diese Erzeugung einschließlich Versionen, Fontauflösung und Adapterhash fest.
Beim langen deutschen Titel von Data Fort Technical Readouts bildet der
Rasteradapter die kanonisch berechnete SVG-Textbreite durch eine gleichwertige
horizontale Skalierung ab. Der Titel bleibt vollständig; die gemeinsame
Layoutberechnung wird nicht geändert.

Der Quellen- und Hashcheck dieser früheren Ergänzung umfasste 84 Fassungen.
Die gemeinsame Aktivierung prüft alle registrierten Familien einschließlich
vollständiger Bilddekodierung. Bei der Runner-Ergänzung blieben die bisherigen
30 Bilder und der erste Erzeugungsnachweis unverändert.

Gladiator 2.0 verwendet die unveränderte native ImageGen-PNG-Ausgabe (SHA-256 im Illustrationsmanifest) und den gemeinsamen Sentry-Rahmen. Beide Sprachfassungen wurden für Lesbarkeit, Kartenwerte und Motivbeschnitt geprüft.

## Vollkarten und Renderprozess

Zusätzliche vollständige Setkarten werden für Deutsch und Englisch unter
`data/local-assets/card-images/generated-maintenance-window/` ausgeliefert.
`data/card-assets/maintenance-window/cards.images.json` bindet ihre normale
Printing-ID, Sprache und den SHA256 der jeweiligen WebP-Datei. Der Export läuft
für Werkzeuge und Prüfungen über `@netgrid/runtime-data/display-assets`.
Die UI verwendet `@netgrid/runtime-data/browser-display-assets`: Der generierte
Index enthält nur Karten-/Printing-Kennung, Sprachfassungen, Titel, Bildpfade,
Inhaltshashes und die zur Bindungsprüfung nötigen Sammlungsfelder. Art-Prompts,
Quellen, Regeltexte und Renderdiagnosen werden nicht in den Browser importiert.
Manifeste, Browserindex und diese präzise WebP-Pfadfamilie sind als
`product_optional` klassifiziert. Karten- und
Tooltip-Sprache wählen ihre Fassung unabhängig voneinander und von der
Oberflächensprache (`de`, `en`, `fr`; fehlende Fassungen verwenden Englisch).
Die URL-Version und der ETag verwenden den
jeweiligen Contenthash. Diese Vollkarten enthalten bereits Rahmen, Titel,
Werte, Text und Regelsymbole. Die UI ergänzt die abschaltbaren
[Set-Symbole](ui/ui-structure-guide.md#badges-auf-karten) über der Illustration
und dupliziert keine gedruckten Inhalte. Tatsächliche Spielzustände bleiben die bestehenden
separaten Zustandsanzeigen.

Neue Bildfamilien werden in `scripts/card-image-manifests.json` mit erwartetem
Kartenumfang und Pflichtsprachen deklariert. Diese Entwicklungsquelle wird
von der App nicht importiert. `corepack pnpm assets:render <Bildfamilie>`
führt den hinterlegten vollständigen Renderer und dessen Quellenprüfung
(`--check`) aus und aktiviert anschließend die Bildmanifeste. Nach separater
Produktion und Quellenprüfung dient `corepack pnpm assets:activate` als
derselbe gemeinsame Aktivierungsschritt.

Die Aktivierung prüft alle deklarierten Familien, Pflichtsprachen, eindeutigen
Karten-/Printing-Bindungen, Produktklassifikationen sowie jede Bilddatei auf
Inhaltshash, vollständige Decodierung, verlustfreien VP8L-Bitstream und Vollkartengröße. Erst nach vollständigem Erfolg
bereitet sie `packages/runtime-data/src/display-assets.ts` und
`data/card-assets/browser-display-assets.json` vollständig vor und ersetzt
jede Datei atomar. Bei Validierungsfehlern bleibt die bisherige Einbindung
unverändert; die Diagnose nennt Code und Pfad.
`corepack pnpm check:display-assets` prüft zusätzlich, dass Laufzeitimporte und
Browserindex exakt der geprüften Konfiguration und den Manifesten entsprechen.
CI prüft diesen Vertrag und
die Regressionen für fehlende Manifeste, Sprachen und Bilddateien sowie
abgebrochene Renderausgaben.

Beide erzeugten Dateien werden nicht von Hand bearbeitet. Die reine Projektion
liegt in `scripts/lib/browser-display-assets.mjs` und hat keinen eigenen
Aktivierungspfad. Der Webclient bindet die geprüften Familien über
`fullCardImageCollections` des Browserindex gemeinsam ein; neue
Familien benötigen dort keine weiteren Importe. Auch bei laufendem Devserver
erhält damit erst eine vollständig erzeugte Bildfamilie einen Laufzeitimport.

Der Renderer `scripts/render-localized-card-assets.mjs` erzeugt deshalb nur
noch die benötigten WebP-Vollkarten direkt aus Art, Frame und Kartendaten. SVG-
Zwischenstände, Previews, Thumbnails, Kontaktbögen und Style-Varianten sind
lokale Review-Derivate und werden nicht versioniert.

Einzelne Karten können ohne einen vollständigen Binär-Rewrite mit
`node scripts/render-localized-card-assets.mjs --card <cardId>` regeneriert
werden. `frameId` bindet den blauen Agenda- oder silbernen Upgrade-Rahmen.
`scripts/lib/corp-card-renderer.mjs` verwendet dafür dieselbe Typgeometrie,
Symbolquelle und vollständige Satzmessung wie das Wartungsfenster-Studio.
Der Generator bezieht deutsche Namen, Texte und Zahlen aus dem Katalog und
erhält die vorhandenen Illustrationsbindungen samt Herkunft aus dem Manifest.
Fehlende Illustrationen oder kanonische deutsche Texte sowie unbekannte
Rahmen brechen den Pfad ab; es entstehen keine Ersatzbilder.

`corepack pnpm check:card-asset-retention` prüft fail-closed, dass jede Karte
genau eine vorhandene Art-Quelle und eine WebP-Vollkarte im passenden Typrahmen mit
756 × 1056 px besitzt, alle 47 Agenden erhalten sind, der Upgrade-Umfang zum
Manifest passt und Git keine weiteren Renderformate führt.
