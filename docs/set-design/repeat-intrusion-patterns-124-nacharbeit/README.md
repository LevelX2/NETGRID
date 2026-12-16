# Repeat Intrusion Patterns: Nacharbeit am Referenzbestand

Basis: `b541ebabf5140e60f848bb38bd730a25c53c104d`. Der Abgleich nach
Druckkennung und numerischer ID ergibt 124 Karten (63 Korp, 61 Runner).
Die Arbeit ändert keine Spielregel, Werte, Karten- oder Fähigkeitskennung.

## Drei getrennte Stände

1. **CardSpec und Spoiler:** Elf deutsche Titel und ein englischer Titel
   sind berichtigt. Deutsche Selbstverweise in R005 und R011 wurden angepasst;
   die technischen Namen, ursprünglichen englischen Regeltexte und die alten
   Spoiler-Anker bleiben erhalten.
2. **Bildquellen:** Genau 15 neue native ImageGen-PNG-Originale sind
   unverändert übernommen. Die tatsächlichen Prompts und SHA-256 stehen im
   Illustrationsmanifest. Die übrigen 109 Motive sind unverändert. Die
   15 neuen Quellen sind noch nicht als Vollkarten aktiviert.
3. **Vollkarten:** Das bestehende Manifest bindet weiterhin 124 Karten mit
   248 DE-/EN-WebPs vom Referenzstand. Alle 248 unterschiedlichen Pfade
   sind im Basisbaum vorhanden; die sechs Originaldateien C002, C008 und
   C053 wurden lokal gegen SHA-256 und visuell als Titelstreifen/Miniatur
   geprüft. Eine neue vollständige WebP-Ausgabe ist noch nicht bestätigt.

Kanonischer Titel in App-Daten und Spoiler einerseits und gerasterter
Altbestand andererseits sind bis zum Vollrender nicht identisch:

| Druckkennung | WebP-Sprache | Titel im vorhandenen WebP | Titel aus CardSpec |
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

Beim Neusatz sind die 112 nicht ausgenommenen Druckkennungen in beiden
Sprachen zu prüfen. Die zwölf Referenztitel behalten den gewollten
Schriftschnitt; bei umbenannten Fassungen muss nur der Text neu gesetzt
werden. C064 bleibt „Microkernal“.

## Blockierte Abnahme

In der isolierten Cloud ist kein lizenziertes Impact installiert. Das
Chromium-Protokoll meldet bei der Probe mit dem tatsächlich verwendeten
Mess-Stack **Liberation Sans**; der reine Impact-Probeaufruf fällt in diesem
Browser auf **Liberation Serif** zurück. Der dedizierte RIP-Renderer lehnt
die Ersatzglyphen mit `RIP_IMPACT_REQUIRED` ab. Es wurde kein Ersatzsatz
veröffentlicht und keine Fontdatei übernommen.

Nach lizenzierter Installation: zuerst Agenda, Sentry, Code Gate und
Runner-Karte groß und klein prüfen. Dann
`corepack pnpm assets:render repeat-intrusion-patterns` ausführen und
alle aktiven DE-/EN-Fassungen prüfen, insbesondere die lange R022-DE-Zeile,
Umlaute, ß, ™, Schriftbreite, Titelfelder, Werte und Bildausschnitte. Der
Bestandsmodus `node scripts/lib/rip-existing-faces.mjs` benötigt keine
Titelschrift und bestätigt ausschließlich die bisherigen referenzierten
Bytehashes. Der strenge Renderer-Check prüft zusätzlich die aktuell
gebundenen Quellen. `--only-new` ist für diese Nacharbeit kein Vollrender.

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

**Titel für die Spielfassung ergänzen:** Auf dem Rechner mit der lokal
lizenzierten, in Chromium tatsächlich aufgelösten Impact-Schrift die aktuelle
Quellversion verwenden und den normalen Vollrender mit
`corepack pnpm assets:render repeat-intrusion-patterns` **ohne**
`--untitled-preview` vollständig ausführen. Die Titel kommen automatisch aus
den lokalisierten CardSpecs; die Galeriezuordnung dient zur Kontrolle. Die
Vorschau-WebPs nicht nachträglich beschriften oder aktivieren.
Erst nach Prüfung der produzierten Vollkarten den regulären Aktivierungsschritt
ausführen. Keine Schriftdatei einchecken.
