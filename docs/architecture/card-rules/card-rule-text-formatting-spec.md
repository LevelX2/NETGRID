# Card Rule Text Formatting Spec

Stand: 2026-12-20
Status: verbindliche Symbol- und Layoutvorgaben; Import-/Anzeige-AST als Zielkonzept

## Zweck

Diese Spezifikation definiert, wie Kartentext aus importierten oder manuell gepflegten Kartendaten in einen endgültigen sichtbaren Regeltext überführt wird. Sie trennt Anzeigeformat, semantische Symbole und tatsächliche Engine-Fähigkeiten.

Das Ziel ist ein stabiler Zielzustand: Import, Normalisierung, Katalog, Board, Preview und Tooltips erzeugen denselben sichtbaren Kartentext nach denselben Regeln.

## Leitentscheidung

Kartentext ist nie Regelautorität.

Die Rules Engine bleibt die einzige Regelautorität. Aus Regeltext wird keine spielbare Fähigkeit erzeugt. Aus OCR, Importtext, Katalogtext, Markdown oder HTML darf kein Engine-Verhalten abgeleitet oder ausgeführt werden.

Spielbare Karten brauchen zusätzlich zum sichtbaren Text einen expliziten Engine-Vertrag. Dieser Vertrag kann aus bestehenden strukturierten Feldern und Resolver-Referenzen bestehen, aber nicht aus frei interpretiertem Text.

## Aktueller Projektstand

Der Workspace enthält bereits getrennte Ebenen:

- `rulesText` an `CardDefinition`: sichtbarer Kartentext für bekannte Karten.
- `abilities`, `subroutines`, `modifiers`, `mechanics`: strukturierte Kartendaten für einfache Engine-Fälle.
- Implementierungsmanifest mit `resolver`: expliziter Vertrag, welcher Resolver oder welche Resolverfamilie eine spielbare Karte abdeckt.
- Engine-Code mit Resolvern und generischen Auswertern.
- Import-Snapshots mit `displayOnlyText: true`: Katalogtext darf angezeigt und durchsucht werden, erzeugt aber keine Spielbarkeit.

Es gibt aktuell kein allgemeines per-card JSON-Regelscript, das beliebige Kartentexte interpretiert. Es gibt stattdessen eine Mischung aus strukturierten `CardDefinition`-Feldern, Manifest-Resolvernamen und Engine-Code. Diese Trennung bleibt richtig; der zukünftige Zielbegriff ist nicht `Regelscript`, sondern `Engine-Vertrag`.

## Datenebenen

### Importtext

Importtext ist die niedrigste Ebene.

Erlaubt:

- Originaltext oder bestätigter manueller Text.
- Zeilenumbrüche, Absätze und einfache Textzeichen.
- Markierung als `displayOnlyText`.

Nicht erlaubt:

- HTML als ausführbares Anzeigeformat.
- Skript-, Makro- oder Templateausführung.
- automatische Erzeugung von `playable`, `deck_legal`, Resolvern oder Engine-Effekten.

### Normalisierter Regeltext

Normalisierter Regeltext ist eine semantische Anzeigeform. Er beschreibt, was auf der Karte sichtbar stehen soll, aber nicht, wie die Engine es ausführt.

Zielmodell:

```json
{
  "schemaVersion": "card-rule-text-v1",
  "language": "de",
  "source": "manual_confirmed",
  "blocks": [
    {
      "type": "ability",
      "segments": [
        { "type": "symbol", "symbol": "credit", "amount": 1 },
        { "type": "text", "text": ": +1 Stärke." }
      ]
    }
  ]
}
```

Diese Struktur ist ein Anzeige-AST. Sie wird deterministisch zu Plain Text, UI-Text, Tooltip-Text oder kompakter Karte gerendert.

### Engine-Vertrag

Der Engine-Vertrag definiert die tatsächliche Fähigkeit.

Erlaubte Formen:

- `resolver` im Implementierungsmanifest.
- strukturierte `abilities` für einfache paid abilities wie Pump/Break.
- strukturierte `subroutines` für ICE.
- strukturierte `modifiers` für Setup-/Static-Effekte.
- perspektivisch strukturierte `effects`/`EffectDefinition`, wenn ein Mechanik-Gate das freigibt.

Nicht erlaubt:

- Auswertung des sichtbaren Regeltexts.
- frei eingebettetes JavaScript, TypeScript, JSONata, Regex-Regeln oder ähnliche Mini-Sprachen aus Kartendaten.
- Kartentext als Fallback, wenn kein Resolver existiert.

## Verbindliche Symbol-Tokens

Import und Normalisierung verwenden semantische Tokens. Die UI entscheidet, ob daraus Text, Icon, Chip oder eine kombinierte Darstellung wird.

| Token              | Bedeutung                        | Sichtbarer Standard                                                            |
| ------------------ | -------------------------------- | ------------------------------------------------------------------------------ |
| `click`            | Aktion/Klick-Kosten              | `1 Aktion`, `2 Aktionen` oder eckiger Aktionsslot                              |
| `credit`           | Credit-Kosten oder Credit-Gewinn | Zahl in generischem Credit-Symbol; Plain-Text-Fallback `1 Credit`, `2 Credits` |
| `subroutine`       | ICE-Subroutine-Marker            | eigene Subroutine-Zeile mit Marker                                             |
| `trash`            | Trash-Kosten oder Trash-Effekt   | generisches Trash-Symbol oder `Trash`                                          |
| `mu`               | Memory Unit                      | `MU`                                                                           |
| `link`             | Link-Wert                        | `Link`                                                                         |
| `tag`              | Tag                              | `Tag` / `Tags`                                                                 |
| `agenda_point`     | Agendapunkt                      | `Agendapunkt` / `Agendapunkte`                                                 |
| `strength`         | Stärke                           | `Stärke`                                                                       |
| `recurring_credit` | wiederkehrender Credit           | `wiederkehrender Credit` oder eigener Credit-Chip                              |
| `bad_publicity`    | Bad Publicity                    | `Bad Publicity`                                                                |
| `virus_counter`    | Virus-Counter                    | `Virus-Counter`                                                                |

Offizielle NETGRID-Symbole, offizielle Card Frames, offizielle Card Backs, Logos oder externe Asset-Abhängigkeiten bleiben ausgeschlossen, solange kein späteres Asset-Gate das ausdrücklich ändert. Generische Icons und CSS-Formen sind erlaubt.

## Rendering-Regeln

### Grundform

1. Anzeige entsteht aus normalisierten Blöcken.
2. Absatzreihenfolge bleibt stabil.
3. Text wird als Text gerendert, nicht als HTML.
4. Whitespace wird normalisiert: keine doppelten Leerzeichen, keine führenden oder trailing Spaces.
5. Satzzeichen bleiben am Textsegment, nicht am Symbolsegment.
6. Zahlen bleiben numerisch.

### Ability-Zeilen

Paid abilities werden als eigene Zeile dargestellt:

```txt
1 Credit: +1 Stärke.
1 Credit: Brich eine Code-Gate-Subroutine.
```

Wenn Kosten mehrere Ressourcen enthalten:

```txt
1 Aktion + 2 Credits: Ziehe 2 Karten.
```

Die UI darf die Kostenseite zusätzlich als Chip darstellen, muss aber denselben Text per Tooltip oder Screenreader verfügbar halten.

### Kanonische Regelbegriffe

Für normalisierte deutsche Kartentexte gelten die
[Vorgaben für vollständige Spielanweisungen](card-rule-translation-glossary.md#vollständige-spielanweisungen).

| Mechanik           | Kanonischer Text                      | Nicht verwenden                                              |
| ------------------ | ------------------------------------- | ------------------------------------------------------------ |
| `break_subroutine` | `Brich eine <ICE-Typ>-Subroutine.`    | `Breche`, `Schalte … aus`, rohe `break_subroutine`-IDs        |
| `pump_strength`    | `+1 Stärke.`                          | `pump`, `strength pump`                                      |
| `end_the_run`      | `Beende den Run.`                     | rohes `End the run`, wenn der Text deutsch normalisiert wird |
| `gain_credits`     | `Erhalte X Credits.`                  | `Gain`, rohe Effekt-IDs                                      |
| `draw_card`        | `Ziehe X Karten.`                     | `Draw`, rohe Effekt-IDs                                      |
| `do_damage`        | `Verursache X <Schadenstyp>-Schaden.` | rohe Damage-IDs                                              |

Bestätigte originale englische Kartentexte dürfen separat als `originalText` erhalten bleiben. Sobald ein Text als normalisierter deutscher Regeltext ausgegeben wird, gelten die kanonischen Begriffe.

### Symbol- und Kostenformatierung

Kosten stehen immer am Anfang einer Ability-Zeile und werden vom Effekt durch Doppelpunkt getrennt.

Plain-Text-Format:

```txt
<Kosten>: <Effekt>
```

Bei mehreren Kosten wird mit `+` verbunden:

```txt
1 Aktion + 2 Credits: Ziehe 2 Karten.
```

Pluralisierung:

- `1 Aktion`, aber `2 Aktionen`
- `1 Credit`, aber `2 Credits`
- `1 Tag`, aber `2 Tags`
- `1 Virus-Counter`, aber `2 Virus-Counter`

UI-Symbole ersetzen nie den semantischen Text vollständig. Jede symbolische Darstellung braucht einen äquivalenten Plain-Text-/ARIA-Text.

#### Selbsttrash-Kosten

Der gemeinsame Formatter setzt ausdrücklich gebundene Selbsttrash-Kosten als
Trash-Symbol. Er erhält den kanonischen Kartentitel und für typbezogene
Selbstreferenzen zusätzlich den tatsächlichen CardSpec-Kartentyp. Neben dem
Eigennamen werden „diese Karte“ / „this card“ sowie passende Typreferenzen wie
„diese Ressource“ / „this resource“ erkannt. Andere Karten, unpassende Typen
und gewöhnliche Trash-Effekte erhalten dadurch kein Kostensymbol. Die
Kostenstellung vor dem Doppelpunkt bleibt erforderlich; bei bedingten
Wahlfähigkeiten muss der Text die eigene Zahlung ausdrücklich als Kosten
benennen. Rohtext, Satzmessung und Engine-Vertrag bleiben getrennt.

#### Credit-Symbol

Die am 01.12.2026 bestätigte Layoutvorgabe gilt für Kreditbestände, Kosten,
Gewinne und Verluste in allen grafischen Darstellungen: Kartenregeltext,
gedruckte Kostenfelder, Kartenbilder und Overlays, Tooltips, Ressourcenleisten
sowie Aktions- und Kostenbuttons. Sie gilt unabhängig von Sprache, Thema und
Kartentyp und setzt kein Anzeige-AST voraus.

- Der Betrag steht horizontal und vertikal zentriert **innerhalb einer Münze
  (Credit-Coin)**. Ein Betrag bildet zusammen mit seiner Münze eine Einheit.
- Eine separate Zahl vor oder hinter einer leeren Münze erfüllt diese Vorgabe
  nicht. Auch mehrstellige Beträge stehen vollständig in einer einzigen Münze.
- Nullkosten zeigen `0` in der Münze. Ein angebotener variabler Betrag wie `X`
  steht ebenfalls innerhalb der Münze; unbezifferte Creditnennungen bleiben Text.
- Die Münzfläche bleibt rund; der Außenrand darf fein gezackt sein.
  Münzgröße und Ziffernschrift werden für den jeweiligen
  Darstellungsmaßstab so gewählt, dass auch mehrstellige Beträge vollständig
  lesbar bleiben. Rand, Prägung und Glanz dürfen die Zahl nicht verdecken;
  ihr Kontrast bleibt in hellen und dunklen Ansichten ausreichend.
- Innerhalb der Einheit aus Münze und Betrag gibt es keinen Zeilenumbruch.
  Im Fließtext wird die vollständige Münze an der Textzeile ausgerichtet.
- Tooltip/ARIA/Plain Text nennen den semantischen Betrag weiterhin als
  `1 Credit`, `2 Credits` beziehungsweise in der gewählten Sprache.

Diese Vorgabe betrifft den Satz und die Darstellung. Numerische Werte,
kanonische Rohtexte, tatsächliche Kosten und Engine-Verträge bleiben davon
unabhängig.

Alle Kartentypen verwenden im Regeltext mattschwarze Credit-Symbole mit weißen,
vollständig zentrierten Beträgen. Dies gilt auch für Programme und Icebreaker
und für Zahlungen, Gewinne, Verluste, Rabatte und Creditvorräte. Goldene Münzen
werden dafür nicht verwendet; die gemeinsame Symbolquelle legt den schwarzen
Stil verbindlich fest. Die gedruckte Rezkostenanzeige von ICE und Upgrades oben rechts bleibt auf
Nutzerwunsch eine helle Zahl direkt im grünen Kostenfeld; dieses Kopfkostenfeld
ist ausdrücklich von der Coinform ausgenommen. Der schwarze Credit-Stil gilt
gleichermaßen für alle Kartenfamilien und beide Kartenbildsprachen.

Bei qualifizierten Beträgen wie „1 weiteren Credit“ und „1 additional credit“
setzt der Formatter die Zahl in dieselbe Credit-Münze. Qualifikation und
Einheit bleiben als Text erhalten; der vollständige kanonische Wortlaut ist
weiterhin rekonstruierbar. Mengen anderer Gegenstände, etwa „1 installiertes
ungerezztes ICE“, erhalten dadurch kein Credit-Symbol.

Die schwarzen Credit-Münzen erhalten einen kräftigen, hellgrauen Außenring mit
24 flachen Zacken,
damit ihre Kontur auch auf dunklen Programm- und Runner-Textfeldern sichtbar
bleibt. Bei einer Symbolgröße von 64 Pixeln ist der Rand etwa 2,6 bis 4,8 Pixel breit;
Ring und Münze werden gemeinsam skaliert. Der Betrag bleibt weiß auf Schwarz.

Alle drei ICE-Typen verwenden dasselbe Stärkefeld links unten: Außenradius
64 Pixel, Zifferngröße 64 Pixel und Drehung um 90° bei 756 × 1056 Pixeln.
Kreis, Zahl und Position werden gemeinsam skaliert und aus derselben
Rahmenquelle gezeichnet.
Ein festes Stärkemodell druckt seinen numerischen Wert einschließlich 0;
`strengthModel.kind: paid_x` druckt X. Unbekannte Modelle brechen die
Kartenbildprojektion mit einer Diagnose ab.

Beispiele:

```txt
[1 Credit-Symbol]: +1 Stärke.
[1 Credit-Symbol]: Brich eine Barrier-Subroutine.
Erhalte [4 Credit-Symbol].
```

Das Credit-Symbol ist ein projektspezifisches generisches UI-Symbol. Es darf kein offizielles NETGRID-Symbol, kein offizielles Asset und kein Teil eines offiziellen Card Frames sein.

### Upgrade-Typzeile und Textfenster

Die Typzeile „Upgrade“ ist ein hervorgehobenes Orientierungselement. Bei
ausreichender Breite wird sie mit 44 Pixeln größer als der Fließtext gesetzt.
Der gemeinsame Satz misst längere Typzeilen weiterhin vollständig.
Bildfenster und Textbox behalten ihre Standardmaße. Lange Regeltexte werden
redaktionell gekürzt; der Renderer vergrößert die Textbox nicht automatisch
und unterschreitet die Mindestschrift nicht. Passt der vollständige Text
nicht, scheitert die Ausgabe mit `RULE_TEXT_EXCEEDS_FRAME`. Ein abweichendes
Layout braucht einen ausdrücklichen Gestaltungsauftrag. Die Seitenmodule
bleiben außerhalb der Lesefläche. Credit-Symbole bleiben schwarz mit weißer Zahl.

### Zeilenumbrüche

Der Formatter erzeugt verbindliche Zeilenumbrüche:

- Jede paid ability steht auf einer eigenen Zeile.
- Jede triggered ability steht auf einer eigenen Zeile.
- Jede static ability steht als eigener Absatz oder eigene Zeile, wenn sie neben paid abilities steht.
- Jede ICE-Subroutine steht auf einer eigenen Zeile.
- Flavor-/Hinweistext steht nie in derselben Zeile wie Kosten oder Subroutines.
- Zwei Leerzeilen trennen nur unterschiedliche Textblöcke, nicht einzelne Subroutines.

Beispiel für eine Programmkarte:

```txt
[1 Credit-Symbol]: +1 Stärke.
[1 Credit-Symbol]: Brich eine Barrier-Subroutine.
```

Beispiel für ICE:

```txt
-> Die Corp erhält 1 Credit.
-> Beende den Run.
```

### Stimmungstexte auf eigenen Karten

`CardSpec.text.flavorText` und seine Sprachfassungen führen den Stimmungstext
getrennt von `rulesText`. Die normale Kartenbildprojektion übernimmt ihn
vollständig. Der gemeinsame Satz setzt ihn unter die Regeln in kleinerer,
kursiver Serifenschrift und berücksichtigt Stärke-, Punkte- und Trashfelder.
Bewusste Zeilenwechsel des Stimmungstexts bleiben erhalten.
Der deutsche Kartenbildbestand liest den vollständigen Text aus
`getPublicCardView`; `localizedFlavorText` im Bildmanifest bindet den Satz
an diese CardSpec-Sprachfassung.
Die Regelschrift bleibt unverändert. Gedruckte Regelhinweise behalten ihren
eigenen Bereich; optionale Einzigartigkeitshinweise nutzen nur den übrigen Platz.
Passt ein vorhandener Stimmungstext nicht vollständig, scheitert das Rendern
sichtbar. Er wird weder weggelassen noch als Regel oder Symbol interpretiert.

### ICE-Subroutines

Jede Subroutine ist ein eigener Block oder eine eigene Zeile.

```txt
-> Beende den Run.
-> Die Corp erhält 1 Credit.
-> Beende den Run.
```

Der sichtbare Marker darf grafisch sein. In Plain Text wird `->` als stabiler Fallback verwendet. Mehrere Subroutines dürfen nicht zu einem ununterscheidbaren Satz verschmolzen werden.

Der gemeinsame Symbolsatz liest die bestehenden CardSpec-Markierungen `*`,
`[Subroutine]`, `->` und `→` am Zeilenanfang direkt als Subroutinensymbol.
Direkt nach einem öffnenden Anführungszeichen wird derselbe Marker als
zitierte Subroutine innerhalb des Satzes gesetzt. Eine solche Referenz
eröffnet weder eine neue Subroutinenzeile noch eine Symbolspalte. Andere
Vorkommen innerhalb eines Satzes bleiben Text. Numerische Credit-Tokens
wie `[0]`, `[2]`, `[12]` und `[X]` werden als vollständige schwarze
Credit-Münzen gesetzt. Die Token behalten ihren originalen Rohtext; weder
die CardSpec noch der Tooltiptext wird für den Bildsatz umgeschrieben.

Das ursprüngliche Aktionskürzel `A` vor Doppelpunkt oder Komma am
Zeilenanfang wird als eine Aktion gesetzt, etwa `A:` oder `A, [3]:`.
Der Rohtext bleibt erhalten; ein Buchstabe A im Fließtext ist kein
Aktionssymbol. Nodes führen im CardSpec den Kartentyp `asset` und verwenden
denselben grünen Platinenrahmen wie die normalen Node-Kartenbilder.
Mehrere `A` in derselben Kostenliste bleiben mehrere Aktionssymbole;
`A, A, A:` druckt drei. Die ursprünglichen Kürzel `T` und `[T]` in einer
solchen Kostenzeile werden als Selbsttrash-Symbol gesetzt. Gemischte
Kostenlisten mit Komma oder Plus erhalten jedes Symbol unabhängig von der
Reihenfolge, etwa `[1], A:` oder `A + [2] + [T]:`. Buchstaben und zitierte
Kostenkürzel im Fließtext bleiben Text; der kanonische Rohtext bleibt erhalten.

Jede Subroutine beginnt links mit ihrem Marker in einer eigenen Symbolspalte.
Die Marker stehen auf derselben linken Achse; der zugehörige Text ist
linksbündig. Umgebrochene Folgezeilen beginnen unter dem Text der ersten Zeile,
nicht unter dem Symbol. Einzelne Subroutinen oder deren Marker werden nicht
horizontal zentriert. Wo ein Zahlenfeld oder eine andere feste Aussparung
Platz beansprucht, gilt die linke Kante der tatsächlich verfügbaren Textspalte;
der gesamte Block aus Marker und Text berücksichtigt diese Aussparung.

Eine bezahlte Fähigkeit, die eine Subroutine hinzufügt, bleibt ein eigener
Absatz mit Kosten und Doppelpunkt. Sie erhält keinen eigenen
Subroutinenmarker. Bei Iceberg gilt dies für die Fähigkeit mit Kosten `[2]`
in EN, DE und FR; die ursprüngliche Schadenssubroutine bleibt separat.

### Gedruckte Erläuterung

Ein abschließender eigener Klammerabsatz im Regeltext wird auf vollständigen
Kartenbildern kleiner und kursiv unter den Hauptregeln gesetzt. Er bleibt
Teil des kanonischen Textes und darf beim Satz nicht entfallen; fehlender
Platz führt zu einer sichtbaren Layoutdiagnose. Haupttext, Hinweis und
Zahlenfelder werden zusammen vermessen. Der optionale zusätzliche
Einzigartigkeitshinweis bleibt davon getrennt.

Bei den klassischen Programmen Virenpipeline und Scaldan gilt die
[Einzigartigkeit nur in Revised Constructed](../deck-library/format-validation.md#unique-während-des-spiels).
Der Programmrenderer leitet aus `engine.unique.onlyInFormats` eine eigene
fettkursive Schlusszeile unter dem Virus-Hinweis ab. Auf Deutsch steht dort
„(Einzigartig nur in Revised Constructed.)“, auf Englisch „(Unique only in
Revised Constructed.)“. Diese Zeile ist verpflichtend. Der Renderer prüft,
dass sie vollständig in eine eigene Zeile passt. Typzeile, kanonischer
Regeltext und Spielmechanik bleiben unverändert.

Der Sentry-Rahmen beginnt Typ und Regeltext bei 90 statt 82 Pixeln auf der
756-Pixel-Karte; die rechte Textkante bleibt erhalten.

### Keywords und Typen

#### Originalset-Upgrades

Die privaten Originaldrucke aller 26 Upgrades (349–374) verwenden Fettdruck
für Karten- und Subtypreferenzen: ICE, Agenda/Agenden, Node/Nodes,
Upgrade/Upgrades, Daemon/Daemons, Worm/Worms, Icebreaker/Icebreaker(n),
Wall/Walls, Stealth und Region/Regionen. Der Einleiter eines numerischen
Traces steht ebenfalls fett. Runner, Run, HQ, Tags, allgemeine Counter,
Schadensarten und Kartenselbstnamen erhalten dadurch keinen Fettdruck.
Der deutsche Satz berücksichtigt die deutschen Plural- und gebeugten Formen.
Die Kartentypreferenzen sind im Corp-Renderer ausdrücklich für Upgrades
aktiviert; daraus entsteht keine globale Hervorhebung normaler Texte.

Alle neun Originalset-Regionen setzen ihre Standardregeln als kleineren,
aufrechten Serifentext unter die eigentliche Kartenfähigkeit. Dieser
Regelhinweis ist vom kursiven Flavor-Text und von gedruckten Klammerhinweisen
zu unterscheiden. Im eigenen Upgrade-Rahmen nutzt er Georgia/Times New Roman,
höchstens 26 px beziehungsweise 76 Prozent der Hauptschrift, mit 18 px
Abstand nach dem Haupttext. „Region“ und „Regionen“ bleiben darin fett.
Er gehört vollständig zum kanonischen Regeltext: strukturierter Region-Subtyp
und passender Schlussabsatz binden ihn; fehlende oder falsche Bindungen
scheitern sichtbar. Der Satz vermisst Haupttext, Hinweis, Fettdruck und
Trashgehäuse gemeinsam. Bildfenster, Textfeld und Regelwortlaut bleiben gleich.
Die Originalreferenzen bleiben im privaten Importbestand; keine Originalbilder
werden in die eigenen Karten oder die versionierten Quellen übernommen.

#### Mechaniküberschriften und definierte Marker

Die Mechaniküberschriften `Überlastung:`, `Wartung:` und `Reparatur:` sowie
`Overload:`, `Maintenance:` und `Repair:` stehen fett. Das gilt auch für
`Surcharge:`, `Maintenance:` und `Réparation:`. Hervorgehoben wird die
Überschrift am Absatz- oder Modusanfang; dieselben Wörter in normalen
Effektsätzen erhalten dadurch keine Fettschreibung. Die Regelbedeutungen
führen [Überlastung und Wartung](maintenance-state.md) sowie
[Verschleiß und Reparatur](ice-strain.md).

Fest definierte Mechanikmarker werden bei jeder Nennung mit ihrem vollständigen
Namen fett gesetzt: `Verschleißmarker` / `wear counter` / `marqueur de tension`
und `Überlastungsmarker` / `overload counter` / `pion Surcharge` sowie
`Wiederaufbaumarker` / `rebuild counter` und
`Chaos-Virusmarker` / `Chaos virus counter`. Das gilt auch
für Plural- und gebeugte Formen sowie für ihre Entfernung im Wirkungstext.
Die zugehörige Zahl bleibt regulär. Allgemeine Wörter wie „Marker“ oder
„Counter“, normale Effektsätze und Kartenselbstnamen bleiben unverändert.
Weitere neue Mechanikmarker erhalten bei ihrer Definition eine ausdrückliche
Glossar- und Satzzuordnung nach demselben Muster. Fettdruck kennzeichnet den
Regelbegriff und erzeugt keine zusätzliche Fähigkeit oder Wechselwirkung.
Die gemeinsame Satzmessung berücksichtigt die Hervorhebung vor dem Umbruch;
kanonischer Plain Text und Engine-Vertrag erhalten keine Formatzeichen.
Vollständige definierte Namen besitzen ihren gesamten Textbereich; enthaltene
Untertypen wie „virus“ werden darin nicht ein zweites Mal tokenisiert.
Das gilt auch in gedruckten Klammerhinweisen: Sie bleiben kleiner und kursiv,
die definierten Markernamen werden darin zusätzlich fett gesetzt und vermessen.

Agenden heben zusätzlich die im Regeltext genannten Zieltypen `Node` und
`Upgrade` samt Pluralformen hervor. Selbstbezüge wie „diese Agenda“ bleiben
regulär. Der gemeinsame Formatter kann Kartentypreferenzen dafür gezielt
auswählen; die vollständige Typauswahl der Originalset-Upgrades bleibt erhalten.

Kartentypen, Subtypen und technische Type-IDs werden nicht direkt aus Rohdaten in Endnutzertext geworfen. Sie laufen durch ein UI-Glossar.

Beispiele:

- `code_gate` erscheint bei RIP und Chrysalid Matrix als `Code Gate`, bei Wartungsfenster als `Code-Tor`.
- `end_the_run` wird nicht als roher ActionType angezeigt.
- `trigger_ability` wird nicht sichtbar als Hauptlabel verwendet.

### Sprache

Normale UI-Texte des Projekts verwenden Deutsch. Bestätigte originale Kartentexte dürfen in ihrer Quellsprache erhalten bleiben, wenn sie als Originaltext gelten. Bei importierten O:NR-Texten ist deshalb zwischen `originalText`, `normalizedDisplayText` und optionaler deutscher UI-Erklärung zu unterscheiden.

Für generierte lokale Demo-Karten ist Deutsch bevorzugt, solange bestehende Testfixtures nicht ohne eigenen Migrationsschritt geändert werden.

### Lokalisierte Regeltexte im Karten-Tooltip

Text-Tooltips zeigen den bestätigten Regeltext in der gewählten Tooltip-Sprache. Diese lässt sich unabhängig von Kartenbild und Oberfläche einstellen. Die Einstellung verändert weder CardSpec noch Matchzustand, Replay, LegalActions oder Engine-Vertrag.

- Kartentitel, Kartentypen, Subtypen und Mechanik-IDs werden dadurch nicht übersetzt.
- Die lokalisierte CardSpec führt den Kartentext. Für ältere Sets berücksichtigt `cardRulesText` nachrangig den Anzeigekatalog. Die UI übersetzt oder interpretiert keinen freien Regeltext zur Laufzeit.
- Englisch ist die kanonische Rückfallebene. Fehlt die gewählte bestätigte Übersetzung, bleibt der englische Regeltext sichtbar.
- Die Option gilt für kompakte und erweiterte Text-Tooltips. Ein Kartenbild-Tooltip bleibt das unveränderte Kartenbild.
- Der lokalisierte Text darf nur verwendet werden, nachdem die Karte in der side-sicheren PlayerView als bekannt vorliegt. Die Übersetzung erweitert keine Hidden-Info-Projektion.

## Sichtbarkeit und Hidden Info

Regeltext darf nur für bekannte Karten angezeigt werden.

Erlaubt:

- eigene Hand-/Rig-/Boardkarten aus der eigenen PlayerView,
- gerezzte Corp-Karten,
- Karten, die durch Access, Reveal, Expose oder öffentliche Ereignisse korrekt bekannt sind,
- Katalogkarten außerhalb eines laufenden Hidden-Info-Matches.

Nicht erlaubt:

- Regeltext verdeckter ICE aus Runnersicht,
- verdeckte Definition-IDs,
- verdeckte Bildpfade,
- unterscheidbare Platzhalter oder CSS-Klassen, die eine verdeckte Karte identifizieren,
- Text aus Full `GameState` im Client.

## Import-zu-Anzeige-Pipeline

Verbindliche Pipeline für zukünftige Import-/Text-Härtung:

1. Quelle aufnehmen: Originaltext oder bestätigter lokaler Text.
2. Import speichern: `displayOnlyText: true`.
3. Textreview durchführen: OCR- und Symbolfehler manuell bestätigen.
4. Normalisiertes Anzeige-AST erzeugen.
5. Formatter erzeugt deterministisch:
   - `plainText`,
   - `screenReaderText`,
   - `compactText`,
   - optionale UI-Segmente.
6. Falls eine Karte spielbar werden soll, separat Engine-Vertrag anlegen:
   - Resolvername,
   - strukturierte Ability/Subroutine/Modifier/Effect-Daten,
   - Tests,
   - Manifeststatus.
7. Tests vergleichen Anzeigeausgabe gegen Snapshot und Engine-Vertrag gegen Gameplay.

## Akzeptanzkriterien

Diese Spezifikation ist erfüllt, wenn:

- derselbe normalisierte Regeltext in Katalog, Board, Preview und Tooltip konsistent dargestellt wird,
- Symbole nicht als offizielle Assets, sondern als semantische generische Tokens gerendert werden,
- grafische Kreditbeträge vollständig und zentriert innerhalb ihrer Münze stehen,
- ICE-Subroutines einzeln erkennbar bleiben,
- Subroutinen links mit dem Marker beginnen und Folgezeilen am Text ausgerichtet sind,
- Kosten und Effekte eindeutig getrennt sind,
- Kartentext niemals Engine-Fähigkeiten erzeugt,
- jede spielbare Karte einen separaten Engine-Vertrag hat,
- Import-only-Karten auch mit vollständig formatiertem Text nicht automatisch spielbar oder decklegal werden,
- Hidden-Info-Tests bestätigen, dass verdeckte Kartentexte nicht leaken.

## Offene Umsetzungsschritte

- `CardRuleTextV1` als Shared-Type ergänzen.
- Formatter mit Snapshot-Tests bauen.
- bestehende `rulesText`-Strings schrittweise in Anzeige-AST migrieren oder daraus bestätigte Legacy-Fixtures erzeugen.
- Katalog, Board, Preview und Tooltip auf denselben Formatter umstellen.
- Manifest um einen klaren `engineContract`-Abschnitt erweitern, ohne freie Scriptsprache einzuführen.
