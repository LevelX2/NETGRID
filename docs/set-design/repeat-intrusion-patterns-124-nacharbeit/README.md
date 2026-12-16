# Repeat Intrusion Patterns: Nacharbeit am Referenzbestand

Basis: `b541ebabf5140e60f848bb38bd730a25c53c104d`. Der Abgleich nach
Druckkennung und numerischer ID ergibt 124 Karten (63 Korp, 61 Runner).
Die Arbeit ändert keine Spielregel, Werte, Karten- oder Fähigkeitskennung.

## Lokal aktivierte Spielfassung

Auf dem Quellenstand `fba3f4c` wurden alle 124 Karten jeweils auf Deutsch
und Englisch vollständig neu gesetzt. Die 248 verlustfreien WebPs mit
756 × 1056 Pixeln sind im [Manifest](../../../data/card-assets/repeat-intrusion-patterns/cards.images.json)
und im Browserindex gebunden. Die Ausgabe enthält 15 neue und 109
unveränderte Motive. R005 und R011 verwenden auch im deutschen Regeltext
den korrigierten eigenen Namen. Die alten Spoiler-Anker bleiben erhalten.

Chromium bestätigte lokal Impact für die Titel einschließlich der
Sonderzeichen. Die Sichtprüfung vor der Aktivierung umfasste alle 124
Sprachpaare und Großansichten unter anderem von C002, C015, C016, R005
und R022. Die titellosen Vorlagen dienten nur zum Abgleich. Nach der
Aktivierung lieferte die Kartenbildroute für jede Fassung den im Manifest
angegebenen SHA-256 und bei erneutem Abruf mit passendem ETag HTTP 304.

## Geänderte Titel

| Druckkennung | WebP-Sprache | Titel im Referenzbestand | Titel in CardSpec und Vollkarte |
| --- | --- | --- | --- |
| RIP-C002 | DE | Beneficial Merger | Vorteilhafte Fusion |
| RIP-C008 | DE | Research Technology | Forschungstechnologie |
| RIP-C019 | DE | Electric Tripwire | Elektrischer Stolperdraht |
| RIP-C026 | DE | Legionnaire | Legionär |
| RIP-C033 | DE | Padlock | Vorhängeschloss |
| RIP-C039 | DE | Pretty Boy | Schönling |
| RIP-C053 | DE | Short Development Cycle | Kurzer Entwicklungszyklus |
| RIP-R005 | DE | Code-Net™ Prototype | Code-Net™-Prototyp |
| RIP-R006 | DE | Encryption Algorithm | Verschlüsselungsalgorithmus |
| RIP-R011 | DE | Misdirection | Ablenkung |
| RIP-R037 | EN | Adaptekt™ 2100 | Adaptek™ 2100 |
| RIP-R038 | DE | Bio-Status Implants | Bio-Status-Implantate |

C064 bleibt „Microkernal“. Der Cloud-Renderer lehnt eine fehlende
Impact-Installation mit `RIP_IMPACT_REQUIRED` ab. Der Vollrender erfolgt
lokal. Es werden keine Schriftdateien ins Repository übernommen.

Der parallele Auftrag für neue Karten hat keine sich überschneidenden
CardSpecs oder Motiv-IDs. Überschneidungen sind beim Spoiler, bei der
RIP-Renderstrecke und den aggregierten Bildmanifesten zu prüfen. Kein
altes Manifest über den anderen Arbeitsstand kopieren. Die Vollkarten
nach dem Abgleich auf dem gemeinsamen Quellenstand erzeugen.

## Fünfzehn neue Originalmotive

Alle Motive wurden als Rohbild und ohne Schrift in den kanonischen
Typfenstern kontrolliert. Acht Querformate haben 1672 × 941 Pixel, sieben
Wall-/Code-Gate-Hochformate 1024 × 1536 Pixel. Die proprietäre Titelschrift
ist für diese Motivprobe weder ersetzt noch nachgebildet. Die ursprüngliche
PNG-Ausgabe einschließlich ihrer vorhandenen Provenienzmetadaten bleibt
bytegleich. Hinweise auf die Verfahren beschreiben die visuelle Gestaltung
der nativen Bildgenerierung, nicht von Hand gefertigte Originale.

| Quelle | Sichtbare Bildidee und Verfahren |
| --- | --- |
| [RIP-C007](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c007.png) | Siebdruck-Anmutung: Brandfleck auf Leiterfolie und drei Prüfgeräten. |
| [RIP-C009](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c009.png) | Gouache-Anmutung: Ein gelber Steckkern speist ein ganzes Rack, der Zeiger kippt zurück. |
| [RIP-C014](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c014.png) | Schabzeichnung: Heller Stofffetzen bleibt an gläsernem Draht hängen. |
| [RIP-C015](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c015.png) | Grotesker Comic: Der Hund verfolgt die Spur bis auf das Glas des Röhrenmonitors. |
| [RIP-C016](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c016.png) | Airbrush-Anmutung: Eine breite Walzenbank sammelt violette Spiegelungen früherer Versuche. |
| [RIP-C017](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c017.png) | Architekturcollage: Durch die gebrochene Mauer wird der kleinere bewohnte Ring sichtbar. |
| [RIP-C018](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c018.png) | Technische Tusche: Ein Inspektionsarm blättert die Schichten eines Datenkörpers auf. |
| [RIP-C020](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c020.png) | Körniges Arenaplakat: Die Figur schleift ein helles Netz durch staubige Tiefe. |
| [RIP-C029](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c029.png) | Surreale Malerei: Der Weg und das vorauseilende Spiegelbild liegen hinter reflektierendem Glas. |
| [RIP-C034](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c034.png) | Holzschnitt-Anmutung: Die großformatige Barrikade wirft ihren Schatten auf eine kleine laufende Figur. |
| [RIP-C037](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c037.png) | Bürocomic: Ein Prüfautomat hält den Ärmel fest; die fast leere Sanduhr bleibt im engen Fenster. |
| [RIP-C041](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c041.png) | Verwischte Tusche-Anmutung: Die Figur erhebt sich vor ihren früheren Monitorbildern. |
| [RIP-C044](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c044.png) | Langzeitbelichtungs-Anmutung: Kalte Lichtspuren bilden die Wand und zerlegen die Figur. |
| [RIP-C069](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c069.png) | Isometrische Modellfotografie-Anmutung: Papierstreifen verzweigen sich zu mehreren Konsolen. |
| [RIP-C077](../../../data/card-assets/repeat-intrusion-patterns/art/repeat_intrusion_patterns_rip-c077.png) | Ölporträt-Anmutung: Der Sysop prägt mit einer einzigen Handbewegung mehrere Streifen. |

## Separater Vorab-Render: nur die Titelzeile ist leer

Zum Ansehen bzw. zur Übergabe an Codex die 248 verlustfreien WebPs für die
124 Printings getrennt vom Spielbestand erzeugen. Das Ziel muss ein neuer
Ordner außerhalb des Checkouts sein:

```sh
corepack pnpm exec tsx scripts/render-repeat-intrusion-patterns-card-assets.mjs --untitled-preview /absoluter/pfad/RIP-Vorschau
```

`index.html` zeigt alle Paare. `manifest.json` ordnet die Karten-ID und die
Printing-ID den beiden Sprachen, endgültigen Titeln, Bilddateien, SHA-256,
756 × 1056 Pixeln und dem Titelprofil (x, y, verfügbare Breite und minimale
bzw. maximale Schriftgröße in SVG-Pixeln) zu. Das Manifest trägt eine eigene
Schema-Kennung und ist ausdrücklich **nicht aktivierbar**. Die Titel stehen
nur im Manifest und unter den Bildern der Galerie, nicht im Titelbereich der
WebPs. Regeltext, Kartentyp, Werte, Symbole, Rahmen und Motive kommen aus der
normalen Renderstrecke.

## Vollkarten mit separater Sichtprüfung erzeugen

Im isolierten Checkout mit lokal installiertem Impact zunächst
`node --import tsx scripts/render-repeat-intrusion-patterns-card-assets.mjs`
und anschließend denselben Aufruf mit `--check` ausführen. Die Titel
kommen aus den lokalisierten CardSpecs. Die Vorschau-WebPs bleiben
unverändert und außerhalb des Spielbestands.

Vor der Aktivierung Agenda, Sentry, Code Gate und Runner-Karte in Groß-
und Kleinansicht und alle Sprachpaare sichten. Besonders R022-DE, Umlaute,
ß, ™, Titelfelder, Werte und Bildausschnitte prüfen. Erst danach
`corepack pnpm assets:activate` und `corepack pnpm check:display-assets`
ausführen. Der kombinierte Befehl `assets:render` aktiviert direkt und
eignet sich für diesen getrennten Ablauf nicht.
