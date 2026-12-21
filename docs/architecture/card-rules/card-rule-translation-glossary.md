# Glossar für lokalisierte Kartenregeltexte

Stand: 20.12.2026
Status: verbindlich für Kartenregeltexte, Aktionslabels und Oberfläche in DE/EN/FR

## Zweck

Dieses Glossar hält die Regelbegriffe der englischen `CardSpec.text.rulesText`-Quelle, ihrer Übersetzungen und der Oberfläche stabil. Es ist eine reine Anzeigekonvention und keine Regelautorität.

## Stil

| Vorgabe            | Deutsch                    | Französisch                               |
| ------------------ | -------------------------- | ----------------------------------------- |
| Spieleransprache   | `du`, Imperativ Singular   | `vous`, Imperativ Plural/Höflichkeitsform |
| Korp-Perspektive   | `du` bezeichnet die Korp   | `vous` bezeichnet die Corpo               |
| Runner-Perspektive | `du` bezeichnet den Runner | `vous` bezeichnet le Runner               |
| Kartennamen        | gebundener Kartentitel     | gebundener Kartentitel                    |
| Zahlen und Marker  | unverändert                | unverändert                               |

## Vollständige Spielanweisungen

Für neue und überarbeitete Texte gilt diese Vorgabe auch bei importierten
Sets. Lies vor der Übersetzung die vollständige Quellenfassung und die
Mechanik der CardSpec. Ein gekürzter englischer Drucktext kann Angaben
auslassen. Kläre widersprüchliche Bedeutungen vor dem Satz.

1. Formuliere den Effekt mit einem Verb. Nenne Ziel, Bedingung, Zeitpunkt
   und Dauer, soweit die Karte sie festlegt. Kosten und eindeutige
   Zahlenmodifikatoren wie „[1]: +1 Stärke.“ dürfen kompakt bleiben.
2. Halte gleiche Wirkungen im Set gleichlautend. Bewahre die Anzahl und
   Reihenfolge der Subroutinen. Eine Bedingung einer Subroutine gilt nur
   für diese. Stelle dauerhafte Effekte und Fähigkeiten nach der Begegnung
   in eigene Zeilen. Halte freiwilligen Runabbruch und erzwungenes Ende,
   Brechen und Verhindern sowie Trashen und Abwerfen auseinander.
3. Nenne bei Aufpreisen die Einheit. „Je Bruch“ oder „par neutralisation“
   allein lässt offen, ob der Einsatz des Icebreakers oder jede gebrochene
   Subroutine kostet. Benenne bei Markern die betroffenen Karten und
   unterscheide „mindestens ein Marker“ von „für jeden Marker“.
4. Vergleiche jede beauftragte Sprachfassung mit derselben Quelle, einschließlich aller Kosten,
   Mengen und Wahlrechte. Prüfe den gesetzten Text im normalen Rahmen,
   den Tooltip und die zugehörigen Aktionslabels. Wenn Platz fehlt, straffe
   Wiederholungen und prüfe erneut. Die Mindestschrift und die vollständige
   Wirkung bleiben erhalten.

| Englische Wirkung | Deutsch | Französisch |
| --- | --- | --- |
| End the run. | Beende den Run. | Mettez fin au piratage. |
| Break a code gate subroutine. | Brich eine Code-Gate-Subroutine. | Neutralisez une routine d’une Porte de code. |
| Do 1 Net damage. | Verursache 1 Netzwerkschaden. | Infligez 1 dégât réseau. |

„Am Runende“ kann einen Zeitpunkt bezeichnen. Als eigenständige
Anweisung ist „Runende.“ unvollständig. „Schalte eine Subroutine aus“
verschleiert die Regelhandlung. [Der Katalogtest](../../../apps/web/i18n/card-rule-translation-catalogs.test.ts)
prüft die deutschen und französischen Texte aller Karten aus Repeat Intrusion Patterns
und Chrysalid Matrix auf wiederkehrende Verkürzungen, Creditbeträge und gedruckte
Subroutinen. Er prüft außerdem das Wahlrecht auf CM-C003 und die Kosteneinheit
auf CM-R003. Bei CM-R003 kostet jeder Einsatz der Fähigkeit zusätzlich, auch wenn
er mehrere Subroutinen bricht. Bei RIP-C028 fällt der Aufpreis für jede einzelne
Subroutine an. Der Test ergänzt die inhaltliche Prüfung.

## Kanonische Begriffe

Die CardSpec führt die beauftragten deutschen und französischen Titel.
Bei Repeat Intrusion Patterns verwenden französische Regeltexte für namentliche
Selbstbezüge den französischen Titel. Eigennamen und in beiden Sprachen
gleichlautende Wörter können dabei mit dem Original übereinstimmen.
Bei älteren Übersetzungen akzeptiert die statische Textprüfung den Originaltitel
oder den ausdrücklich gebundenen lokalisierten Titel derselben Karte.

Zur historischen Einordnung führt der [Netrunner Online Hub](https://nrohub.blogspot.com/p/card-sets.html)
die französische Ausgabe *French Unlimited* beim Grundspiel und *Repeat Intrusion
Patterns* separat als v2.24. Die [Kartenliste zu v2.0 fr](https://www.scribd.com/document/874431068/Netrunner-CCG-Card-Lists)
belegt unter anderem die Bezeichnungen „Brise glace“, „Tueur“ und „Bruyant“.
Für die vollständigen französischen Regelsätze von RIP liegt hier keine
historische Druckfassung vor. Die folgenden Begriffe sind die NETGRID-Fassung.
Für „neutraliser une routine“ und „mettre fin au piratage“ gibt es auch
Belege im späteren [französischen Regelheft von Android: Netrunner, S. 18](https://cdn.1j1ju.com/medias/38/bc/00-android-netrunner-regle.pdf#page=18).

| Englisch             | Deutsch                     | Französisch                |
| -------------------- | --------------------------- | -------------------------- |
| Corp                 | Korp                        | Corpo                      |
| Runner               | Runner                      | Runner                     |
| agenda / agendas     | Agenda / Agendas            | Agenda / Agendas           |
| agenda point         | Agendapunkt                 | point d’Agenda             |
| score an agenda      | eine Agenda werten          | marquer un Agenda          |
| steal an agenda      | eine Agenda stehlen         | voler un Agenda            |
| run                  | Run                         | piratage                   |
| make a run           | einen Run durchführen       | effectuer un piratage      |
| successful run       | erfolgreicher Run           | piratage réussi            |
| jack out             | den Run abbrechen           | se déconnecter             |
| end the run          | den Run beenden             | mettre fin au piratage     |
| ICE / piece of ice   | ICE                         | glace                      |
| icebreaker           | Icebreaker                  | brise-glace                |
| Stealth (subtype)    | Tarnung                     | Furtivité                  |
| Noisy (subtype)      | Auffällig                   | Bruyant                    |
| subroutine           | Subroutine                  | routine                    |
| break a subroutine   | eine Subroutine brechen     | neutraliser une routine    |
| prevent a subroutine from taking effect | die Wirkung einer Subroutine verhindern | empêcher une routine de produire son effet |
| rez / rezzed         | rezzen / gerezzt            | rezzer / rezzé             |
| derez / derezzed     | derezzen / derezzt          | dérezzer / dérezzé         |
| trash (verb)         | trashen                     | effacer                    |
| trash cost           | Trashkosten                 | coût d’effacement          |
| discard from hand    | aus der Hand abwerfen       | défausser depuis la main   |
| remove from the game | aus dem Spiel entfernen     | retirer de la partie       |
| bit / bits           | Credit / Credits            | crédit / crédits           |
| trace                | Trace                       | Trace                      |
| tag / tagged         | Tag / getaggt               | tag / tagué                |
| advancement counter  | Entwicklungsmarker          | pion Avancement            |
| Virus counter        | Virus-Counter               | pion Virus                 |
| counter              | Counter                     | pion                       |
| Overload (keyword)   | Überlastung                 | Surcharge                  |
| overload counter     | Überlastungsmarker          | pion Surcharge             |
| Maintenance (state action) | Wartung               | Maintenance                |
| wear counter       | Verschleißmarker            | marqueur de tension        |
| rebuild counter      | Wiederaufbaumarker          | noch nicht festgelegt      |
| Chaos virus counter  | Chaos-Virusmarker           | noch nicht festgelegt      |
| Repair (wear removal) | Reparatur                | Réparation                 |
| Net damage           | Netzwerkschaden             | dégâts réseau              |
| brain damage         | Hirnschaden                 | dégâts cérébraux           |
| meat damage          | Fleischschaden              | dégâts physiques           |
| prevent damage       | Schaden verhindern          | prévenir des dégâts        |
| avoid a tag/counter  | einen Tag/Counter vermeiden | éviter un tag/pion         |
| action               | Aktion                      | action                     |
| turn                 | Zug                         | tour                       |
| hand / grip          | Hand                        | main                       |
| stack                | Stack                       | pile                       |
| heap                 | Ablage                        | tas                        |
| Archives             | Archiv                      | Archives                   |
| HQ                   | HQ                          | HQ                         |
| R&D                  | F&E                         | R&D                        |
| data fort            | Datenfort                   | fort de données            |
| subsidiary data fort | Neben-Datenfort             | fort de données secondaire |
| strength             | Stärke                      | force                      |
| link                 | Link                        | Lien                       |
| base link            | Basis-Link                  | Lien de base               |
| MU                   | MU                          | MU                         |

Die deutsche Typzeile führt **Tarnung** und **Auffällig**. Im Regeltext
bezeichnen „Karten mit Tarnung“ und „Quellen mit Tarnung“ den Untertyp
Stealth. Für den Untertyp Noisy steht natürlich flektiert „auffällige
Icebreaker“. Kataloglisten und eigene deutsche Vollkarten verwenden
dieselben Untertypnamen.

Für Chrysalid Matrix und Repeat Intrusion Patterns gelten auch im Kartenbild
die Typbezeichnungen „Node“, „Prep“, „Icebreaker“, „Wall“, „Sentry“ und
„Code Gate“. Im zusammengesetzten Wort steht „Code-Gate-Subroutine“.
Die Kennzeichnung „Einzigartig“ bzw. „Unique“ gilt auch dann, wenn
die CardSpec die Eigenschaft über `engine.unique.kind` festlegt.
Der [Menütest](../../../apps/web/i18n/card-capability-action-translations.test.ts)
vergleicht die festen deutschen und französischen Aktionslabels beider Sets
mit den zugehörigen Einträgen der CardSpecs.

## Deutsche Begriffswahl für Wartungsfenster

Für die deutschen Regeln und Typzeilen von Wartungsfenster gelten die
folgenden Begriffe. Der Kartensatz und die Kataloganzeige verwenden dabei
dieselben Typbezeichnungen.

| Englischer Begriff | Deutsch in Wartungsfenster |
| ------------------ | -------------------------- |
| Icebreaker         | ICE-Brecher                |
| Wall               | Mauer                      |
| Code Gate          | Code-Tor                   |
| Sentry             | Wächter                    |
| Node               | Datenknoten                |
| Prep               | Vorbereitung              |
| Trace              | Aufspüren, Aufspürversuch  |
| Net damage         | Netzwerkschaden            |

Numerische Anweisungen verwenden „Aufspüren 3“. Wenn der Regeltext einen
laufenden Versuch meint, verwendet er „Aufspürversuch“. Der Plural von
ICE-Brecher lautet „ICE-Brecher“, der Dativ Plural „ICE-Brechern“.

## Wertungsauslöser

Bezieht sich der Wertungsauslöser auf die Agenda selbst, lautet der deutsche
Satzanfang in allen Sets „Wenn du diese Agenda wertest, …“.

## Auslöser beim Stehlen

Bezieht sich der Stehl-Auslöser auf die Agenda selbst, lautet der deutsche
Satzanfang „Wenn der Runner diese Agenda stiehlt, …“. Stehlkosten werden vor
dem Stehlen bezahlt. Dafür lautet der Satzanfang „Um diese Agenda zu stehlen, …“.

## Bedeutungsgrenzen

- `trash`, `discard` und `remove from the game` sind unterschiedliche Regelhandlungen und dürfen nicht vereinheitlicht werden.
- `prevent` und `avoid` bleiben unterscheidbar.
- `score` ist für die Korp nicht dasselbe wie `steal` für den Runner.
- `access`, `reveal`, `expose` und `show` werden nicht gegenseitig ersetzt.
- `may`, `must`, `cannot` und `only` behalten ihre Verbindlichkeit.
- Zeitpunkte wie `at the start`, `after`, `when`, `whenever`, `until end of turn` und `during` bleiben explizit erhalten.
- Singular, Plural, Zielseite und Besitzerbezug werden pro Karte gegen die englische Quelle geprüft.

## Runner-Ablage und Trash: aktueller Begriffsstand

### Herkunft und Bedeutung

Das originale Netrunner von 1996 verwendet `trash` sowohl für die Handlung als
auch für den Runner-Ablagestapel. Das steht ausdrücklich in den
[Originalregeln, Quick Definitions](https://www.arasaka.de/content/introduction/playingrules/playingrules.html).
Die heutige englische Terminologie nennt die Zone `heap` und die Handlung
weiterhin `trash`; die Korp-Ablage heißt `Archives`. Siehe
[NSG-Regeln, 1.19 und 4.4](https://rules.nullsignal.games/?r=subsec_heap).
Diese Quellen erklären die Wortwahl; sie führen keine zusätzliche
Regelautorität oder Mechanikänderung in NETGRID ein.

### Verbindliche Anzeige

| Bedeutung | Deutsch | Englisch | Französisch |
| --- | --- | --- | --- |
| Runner-Ablagestapel | Ablage | heap | tas |
| Korp-Ablagestapel | Archiv | Archives | Archives |
| Trash-Handlung | trashen | trash | effacer |
| gedruckte Trashkosten | Trashkosten | trash cost | coût d’effacement |
| aus der Hand abwerfen | abwerfen | discard | défausser |
| aus dem Spiel entfernen | aus dem Spiel entfernen | remove from the game | retirer de la partie |

Die Oberflächenkataloge `apps/web/messages/{de,en,fr}.json`, die
Aktionspräsentation, die englischen CardSpec-Texte und die bestätigten
DE-/FR-Übersetzungen verwenden diese Belegung. Die deutsche Zonenbeschriftung
lautet „Ablage“. Wenn der Text die Seite ausdrücklich nennen muss, steht
„Runner-Ablage“. Für die Hand des Runners steht in der Oberfläche und im
Kartentext „Hand“. Wo die Seite ausdrücklich genannt wird, steht „Runner-Hand“.
Die Korp-Zonen heißen „F&E“ und „Archiv“.
Französisch `effacer`, `tas` und `coût d’effacement` folgen den
[französischen FFG-Spielunterlagen, FAQ 4.0](https://cdn.1j1ju.com/medias/79/2c/36-android-netrunner-faq.pdf).

Eine Änderung erfolgt an der verantwortlichen Textquelle. Eigene
Wartungsfenster-Kartenbilder werden daraus neu gerendert und mit ihrem
aktuellen Inhalts-Hash im Bildmanifest gebunden. Historische Originalquellen
unter `docs/source/` und importierte Originalbilder behalten ihre originale
Wortwahl. Die Anzeige verwendet keine nachgelagerten Regex-Ersetzungen.
Technische IDs und ausführbare Mechanik bleiben sprachneutral.

Oberflächen-, Karten- und Tooltip-Sprache sind unabhängig. Ein Wechsel der
Oberfläche ändert die beiden Kartenpräferenzen nicht. Fehlende Sprachfassungen
zeigen gemäß Produktvertrag Englisch. Der vollständige Auswahlvertrag steht
in [Übersetzbare Oberfläche](../localization/translatable-ui.md#karten--und-tooltip-sprache).

`apps/web/i18n/trash-terminology.test.ts` prüft die Produkttexte aller vier Sets,
Zonennamen, Aktionslabels und Kostenanzeigen in DE/EN/FR. Die Regression
unterscheidet ausdrücklich Trashen der Hand (Boostergang Connections),
Abwerfen aus HQ (Get Ready to Rumble), Entfernen aus dem Spiel (MIT West Tier
und Nachbild) und Brechen von Subroutinen (Superglue). Die bestehenden
Übersetzungsgates prüfen ergänzend alle 582 Einträge je Sprache auf
Abdeckung, Zahlen, Regelmarker und Kartennamen.

## Format

- Jede mit `→`, `*` oder `[Subroutine]` markierte Subroutine bleibt eine eigene Zeile.
- Bezahlte Fähigkeiten behalten Kosten und `A:`-Marker am Anfang der Fähigkeit.
- Bracket-Tokens wie `[1]`, `[T]` oder `[X]` werden wörtlich erhalten.
- Namentliche Verweise verwenden den gebundenen Titel der jeweiligen Sprache.
  Für ältere Kataloge gilt die oben beschriebene Prüfung der Selbstbezüge.
- Flavor-Text wird nicht ergänzt.
