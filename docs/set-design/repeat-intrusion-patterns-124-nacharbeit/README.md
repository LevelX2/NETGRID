# Repeat Intrusion Patterns: Nacharbeit am Referenzbestand

Basis: `b541ebabf5140e60f848bb38bd730a25c53c104d`. Der Abgleich nach
Druckkennung und numerischer ID ergibt 124 Karten (63 Korp, 61 Runner).
Die Arbeit ändert keine Spielregel, Werte, Karten- oder Fähigkeitskennung.

## Drei getrennte Stände

1. **CardSpec und Spoiler:** Elf deutsche Titel und ein englischer Titel
   sind berichtigt. Deutsche Selbstverweise in R005 und R011 wurden angepasst;
   die technischen Namen, ursprünglichen englischen Regeltexte und die alten
   Spoiler-Anker bleiben erhalten.
2. **Bildquellen:** Die geplanten 15 PNG-Motive sind eine eigene Änderung.
   Sie sind nicht als neue Vollkarten aktiviert.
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
