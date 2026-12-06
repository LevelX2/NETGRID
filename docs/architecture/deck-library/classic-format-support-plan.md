# Klassische Netrunner-Formate in NETGRID

Stand: 2026-12-06. Aktive Planung auf Nutzerauftrag; die beschriebenen
Produktänderungen sind noch nicht implementiert.

## Ziel und Produktentscheidung

NETGRID soll Unlimited, Revised Constructed und 1/15 als drei auswählbare
klassische Regelformate unterstützen. Historische Decklisten müssen wegen
ihrer Kopienzahlen nicht auf das bisherige feste Dreierlimit umgebaut werden.
Der passende Regelstand und die tatsächliche Kartenverfügbarkeit bleiben
maßgeblich.

Empfohlen wird: Im Deckeditor alle drei Formate gleichzeitig prüfen, ein
bevorzugtes Format hervorheben und beim Spielstart genau ein gemeinsames
Format für beide Spieler verbindlich auswählen. Ein gespeichertes Deck ist
eine Kartenliste mit Formatpräferenz; seine Verwendbarkeit wird für das
gewählte Matchformat neu berechnet.

Ein Deck benötigt weder drei Dateikopien noch drei unabhängig gepflegte
Prüfer. Kartenpool, Regelformat und Matchablauf sind getrennte Entscheidungen:

- Kartenpool: verfügbare Sets, etwa Originalset, Proteus oder Wartungsfenster.
- Regelformat: Unlimited, Revised Constructed oder 1/15.
- Matchablauf: Einzelspiel, Seitenwechsel oder Serie; das bestehende
  `ApiMatchFormat` beschreibt bereits diesen Ablauf und darf nicht für die
  neuen Regelformate umgedeutet werden.

## Historisch belegte Regeln je Format

Die [lokale Quellenübersicht](../../runbooks/netrunner-periodical-sources.md)
führt Originale und Fundstellen. Für die Formatdefinition führen insbesondere
[TRQ 9: Revised Constructed](https://www.arasaka.de/content/articles/trq/trq09/article1.html),
[TRQ 9: Netrunner in France](https://www.arasaka.de/content/articles/trq/trq09/article7.html)
und das
[ursprüngliche WotC-Regelbuch](../../source/PrivateScans/top-runners-quarterly/rules/original-netrunner-rulebook-v1.txt).

Die [ergänzenden Primärnachweise](../../source/PrivateScans/classic-format-rules/evidence.json)
binden vier unveränderte Netrunner-L-Digests und die daraus erschlossenen
Originalbeiträge: die Unique-Klärung durch den damaligen offiziellen
Netrunner-Netrep Skipper Pickle vom 13./14.04.1998 sowie die
1/15-/Tycho-Einordnung durch Netrunner-France-Chairman Emmanuel Estournet
vom 21./23.01.2000.

| Format | Kopien pro Regelkarte | Agenda-Vorgabe aus den ausgewerteten Quellen | Zusätzliche Formatregeln |
| --- | --- | --- | --- |
| Unlimited | Unbegrenzt | Mindestpunkte aus dem Originalregelbuch. | Reguläre Errata und gedruckte Karteneigenschaften bleiben gültig. |
| Revised Constructed | Unbegrenzt | Die vollständige Sechserliste in TRQ 9 ändert keine Agenda-Deckbauvorgabe des Originalspiels. | Tycho Extension und Enterprise, Inc., Shields verboten; Scaldan und Viral Pipeline erhalten Unique. |
| 1/15 | `floor(Deckkarten / 15)` | Die französischen Originaldarstellungen ändern die Kopienzahl, nicht die Agenda-Deckbauvorgabe. Die zeitgenössische Diskussion beschreibt ausdrücklich Tycho-/Employee-Decks. | Kein automatisch übernommenes Revised-Paket. |

Die zwei weiteren Änderungen des in TRQ 9 beschriebenen Sechserpakets sind
allgemeine Errata für **Code Viral Cache** und **Precision Bribery**: Die
jeweilige von der Korp bezahlte Zerstörung darf nicht verhindert werden. Der
Artikel erklärt sie ausdrücklich für alle Formate gültig. Unlimited bedeutet
deshalb nicht, ohne Errata zu spielen. Andere reguläre Errata werden durch
die Formatwahl ebenfalls nicht zurückgenommen.

Unique beschränkt gleichzeitig im Spiel befindliche Kopien. Mehrere Kopien
von Scaldan oder Viral Pipeline in einem Revised-Deck sind erlaubt.

### Agenda-Vorgaben ohne Vereinheitlichung

Jedes Format erhält seine eigene ausdrücklich gebundene Agenda-Policy.
Unterschiedliche Vorgaben werden weder geglättet noch auf einen gemeinsamen
Zahlenwert umgestellt. Gemeinsam ist nur der parametrisierte Prüfalgorithmus.
Gleiche Werte sind dort zu verwenden, wo sie sich aus den jeweiligen Quellen
ergeben; ein später belegtes anderes Format braucht keine Änderung der
anderen beiden Formatdefinitionen.

Die hier dokumentierten Formate verwenden mindestens 45 Karten pro Seite. Das
Originalregelbuch fordert für Korp-Decks eine Mindestanzahl an Agendapunkten
und nennt dazu die maximalen Deckgrößen: 18–19 Punkte bis 45 Karten,
20–21 bis 50, 22–23 bis 55 und so weiter. Zusammen mit der Mindestgröße
ergibt das `2 * ceil(Deckkarten / 5)` als Mindestpunktzahl. Der vorliegende
Originaltext verlangt keine zusätzliche Obergrenze an Agendapunkten.

| Deckkarten | Klassische Mindestpunkte | Aktueller NETGRID-Validator |
| --- | --- | --- |
| 45 | 18 | 20–21 |
| 46–49 | 20 | 20–21 |
| 50 | 20 | 22–23 |
| 55 | 22 | 24–25 |
| 60 | 24 | 26–27 |

Die aktuelle `official_size_range`-Policy bildet eine andere, aus Android:
Netrunner bekannte Spanne ab. Sie darf nicht allein aufgrund ihres Namens
als klassische Regel übernommen werden. Für die drei konkret recherchierten
Formate wurde keine abweichende Agenda-Punktetabelle gefunden: Revised
ändert laut seiner abschließenden Änderungsliste sechs Karten, 1/15 laut
seiner französischen Beschreibung die Mengen gleicher Karten. Das ist der
Quellenbefund dieser Fassungen, keine Entscheidung, unterschiedliche Regeln
zu vereinheitlichen. Es wird keine zusätzliche Agenda-Obergrenze erfunden.

### Tycho Extension nach Format

Die gesuchte funktionslose Vier-Punkte-Agenda ist **Tycho Extension**:
Schwierigkeit 4, Agendapunkte 4, keine zusätzliche Fähigkeit. Das belegt die
[WotC-Korp-Kartenliste](../../source/Corpspoiler%201.0.txt); die aktuelle
CardSpec verwendet dieselben Werte (`cardDefinitionId` 432).

| Format | Tycho Extension | Beleg und Konsequenz |
| --- | --- | --- |
| Unlimited | Erlaubt, ohne Kopiengrenze. | Das Revised-Verbot wird ausdrücklich als Formatänderung gegenüber Unlimited beschrieben. |
| Revised Constructed | Verboten. | TRQ 9 benennt die Karte ausdrücklich als gebannt; schon eine Kopie macht das Deck ungültig. |
| 1/15 | Erlaubt, nach der normalen Mengenregel begrenzt. | Bei 45 Karten höchstens drei Kopien; Estournet bestätigt am 23.01.2000 die damalige Verwendung von Tycho-/Employee-Decks in 1/15. |

Das Revised-Verbot ist keine Sonderregel „nur einmal pro Spiel werten“.
Der in TRQ 9 erklärte Grund: Zwei gewertete Tycho Extensions bringen bereits
acht Punkte und erlauben mit schneller Entwicklung besonders kurze Spiele.
In der französischen 1/15-Diskussion werden drei Tycho Extensions und zwei
Employee Empowerment genannt. Diese fünf Agenden enthalten zusammen
`3 * 4 + 2 * 3 = 18` Punkte. Das illustriert zugleich, weshalb die heutige
Android-artige Mindestzahl 20 für ein klassisches 45er-Deck nicht ungeprüft
übernommen werden darf.

Klassisches Netrunner hat keine Fraktionen, Einflusskosten oder spielbaren
Identitätskarten. Die vorhandenen neutralen Systemidentitäten sind laut
ihren CardSpecs technische Seitenanker. Sie können intern bleiben, zählen
nicht als Deckkarte und erzeugen keine zusätzliche Deckbauentscheidung.
Einfluss- und Fraktionsregeln dürfen die drei klassischen Formate nicht
einschränken. Andere Grundregeln wie das Tracing werden durch diese
Formatunterstützung nicht nebenbei geändert.

## Befund am bestehenden Code

| Anschluss | Heutiger Zustand | Konsequenz für die Umsetzung |
| --- | --- | --- |
| `packages/decks/src/index.ts` | Ein gemeinsamer Validator; numerisches `maxCopiesPerCard`, zusätzlicher `copyLimit.defaultLimit`, enge Bindung von gespeicherter Profil-ID und Prüfprofil. | Explizite unbegrenzte beziehungsweise deckgrößenabhängige Mengenregel und eine Prüfung gegen ein angegebenes Zielformat einführen. |
| `data/decks/deck-format-profiles-1.3.0.json` | Vier Profile mit fester Dreiergrenze; Profile unterscheiden zugleich Kartenpool und Deckregeln. | Formatdefinition und Set-Auswahl trennen; keine zwölf manuell gepflegten Varianten aus drei Formaten mal vier Pools. |
| `apps/web/features/decks/deck-editor-model.ts` | Eigene Agenda-Berechnung mit alten Profilwerten und Standardwerten. | Gemeinsame Berechnung aus `@netgrid/decks` verwenden; keine zusätzliche Regelformel im Editor. |
| `apps/web/features/decks/deck-table-model.ts`, `DeckTableBoard.tsx` | Feste Konstante 3 und Menüaktion „Auf 3 auffüllen“. | Mengenbedienung und Menü auf das bevorzugte Format abstimmen; unbegrenztes Bauen zulassen. |
| `apps/web/app/api/decks/deck-data.ts` | Eine Prüfung und höchstens ein Snapshot; aus dem Matchkartenpool wird ein Profil abgeleitet. | Drei Prüfergebnisse anbieten und Format explizit mitgeben; der Pool bestimmt das Format nicht mehr. |
| `apps/web/app/page.tsx` | Account-Prüfung speichert aktuell erst das Deck und erzeugt danach einen Snapshot. | Vergleichen/Prüfen ohne implizites Speichern ermöglichen; Snapshot-Erzeugung ist eine eigene Operation. |
| `apps/server/src/account-decks.ts` | Regelwidrige Entwürfe können gespeichert werden; ungültige Snapshots werden abgewiesen. | Dieses Verhalten für alle drei Formatberichte beibehalten; ein einzelner gespeicherter `validationStatus` genügt nicht mehr als Aussage für alle Formate. |
| `apps/server/src/deck-setup.ts`, `deck-match-filters.ts` | Pool- und Profilfilter, Snapshot-Revalidierung sowie Standard-/KI-Deckwahl sind bereits vorhanden. | Gegen das gemeinsame Matchformat prüfen; Formatpräferenz des Decks nicht mit seiner Gültigkeit verwechseln. |
| `packages/shared/src/index.ts`, `api-contracts.ts`, `apps/server/src/multiplayer.ts` | Match-Einstellungen enthalten Pool, Ablauf und Traceprofil; ein gemeinsames klassisches Regelformat fehlt. | Ein eigenes Regelformat mit Revision bis in Lobby, Engine und gespeicherte Matches binden. |
| CardSpecs für Scaldan und Viral Pipeline | Aktuell ohne Unique. | Formatabhängige mechanische Eigenschaften benötigen einen gemeinsamen, deterministischen Anschluss. |

## Prüfung und Editoren

### Eine Prüflogik mit drei Ergebnissen

Im reinen Deckpaket werden zunächst strukturelle Daten und Kartenfakten
ausgewertet, danach dieselben normalisierten Deckinhalte gegen jede der drei
Formatdefinitionen einschließlich ihrer eigenen Agenda-Policy. Pool, Format
und Regelrevision sind ausdrückliche Eingaben. Gemeinsamer Code bedeutet
keine Pflicht zu identischen Regeln.

Die Formatpräferenz eines bearbeitbaren Decks ist keine Ablehnungsbedingung
bei einem Vergleich mit anderen Formaten. Eine als Unlimited gespeicherte
Liste kann auch Revised-legal sein. Bei einem eingefrorenen Match-Snapshot
bleibt die verbindliche Formatbindung dagegen Teil der Validierung und des
Deckhashs.

Die Mengenregel ist eine geschlossene Datenstruktur für „unbegrenzt“ oder
„eine Kopie je 15 Karten“. Keine künstliche Ersatzgrenze wie 999 und keine
Auswertung von Kartennamen oder Regelprosa. Kopien derselben Regelkarte
werden auch über mehrere Importzeilen und Druckfassungen hinweg gemeinsam
gezählt. Maßgeblich ist die vollständige ursprüngliche Deckliste, nicht der
im laufenden Spiel verbleibende Ziehstapel.

Für 1/15 wird die Gesamtgröße vor der Prüfung einzelner Mengen berechnet.
Bei 59 Karten sind drei, bei 60 vier Kopien zulässig. Das Entfernen einer
anderen Karte aus einem 60er-Deck kann deshalb mehrere Mengen gleichzeitig
ungültig machen. Ein Auffüllbefehl erhöht nicht selbstständig die Deckgröße
bis zur nächsten Grenze; er verwendet den aktuell berechneten Wert.

Ein Formatbericht unterscheidet „gültig“, „ungültig“ und „nicht prüfbar“.
Fehlende Karten- oder Regeldaten dürfen keinen grünen Status erzeugen.
Ladezustand und veraltete Antworten werden gesondert dargestellt. Neue
Prüfergebnisse sind an Deckinhalt, Kartenpool und Regelrevision gebunden.

Formatlegalität und technische Spielbarkeit bleiben erkennbar: Eine Karte
kann im klassischen Format erlaubt sein, obwohl ihre Engine-Unterstützung
fehlt. Der Matchstart braucht beides; der Bericht nennt die tatsächliche
Ursache. KI-Verfügbarkeit wird nur für die tatsächlich KI-gesteuerte Seite
zusätzlich berücksichtigt.

Die Ergebnisstruktur führt deshalb die Formatregeln pro Format und die
technische Verfügbarkeit getrennt. „Für dieses Match verwendbar“ ergibt sich
aus beiden Ergebnissen für das gewählte Format, den Pool und die konkrete
Steuerungsart. Eine fehlende Regeldefinition ist „nicht prüfbar“; eine bekannte,
erlaubte Karte ohne Engine-Unterstützung ist ein benennbares
Spielbarkeitshindernis.

### Gemeinsame Anzeige für Listen- und Tischansicht

Beide Ansichten erhalten dieselbe kompakte Übersicht aus drei Formatstatus.
Ein bevorzugtes Format bestimmt Hervorhebung, Detailtext und die
formatbezogene Kartenanzeige. Ein Klick auf eine andere Zeile zeigt deren
Begründung, ohne das Deck zu verändern. Die Aktion „Formate prüfen“ prüft
alle drei Formate; der Nutzer muss keinen Prüflauf pro Format starten.

Schematisches Beispiel: 45 Karten, davon sechs Cloak; alle übrigen Regeln
und die technische Spielbarkeit seien erfüllt.

| Format | Ergebnis | Begründung |
| --- | --- | --- |
| Unlimited | Gültig | Keine Kopiengrenze. |
| Revised Constructed | Gültig | Cloak ist von den Revised-Sonderregeln nicht betroffen. |
| 1/15 | Ungültig | Sechs Kopien vorhanden; bei 45 Karten sind drei erlaubt. |

Weitere wichtige Fälle: Ein ansonsten gültiges Deck mit Tycho Extension ist
unter Unlimited und 1/15 möglich, unter Revised nicht. Drei Scaldan machen
ein Revised-Deck nicht ungültig; dazu erscheint der Hinweis „In Revised
einzigartig: höchstens eine Kopie gleichzeitig im Spiel“.

Tatsächlich für alle drei Formatberichte identische Probleme, etwa
„44 Karten; mindestens 45 erforderlich“, erscheinen einmal oberhalb der
Formatdetails. Unterschiedliche Agenda-Vorgaben bleiben in der jeweiligen
Formatzeile sichtbar. Formatfehler nennen Karte, tatsächliche
Menge, erlaubte Menge und gegebenenfalls die Deckgröße. Bestehende
strukturierte Validation-Issues und die DE-/EN-/FR-Lokalisierung werden
erweitert; UI und Server bauen keine eigenen Regeln aus Fehlermeldungen.

Im Katalog und in den Kartenlisten bleiben verbotene beziehungsweise aktuell
regelwidrige Karten sichtbar und mit ihrer Ursache gekennzeichnet. Ein
Formatwechsel entfernt weder Karten noch Kopien. Plus/Minus, Duplizieren,
Import und freie Mengenwahl dürfen auch einen ungültigen Entwurf herstellen.
Im unbegrenzten Format wird aus „Auf 3 auffüllen“ eine freie Mengenwahl; bei
1/15 kann „Bis zum Formatlimit auffüllen“ mit der errechneten Zahl erscheinen.

### Entwurf speichern und Spielbereitschaft

Ein strukturell lesbarer Entwurf darf trotz Formatverstößen gespeichert,
kopiert und exportiert werden. Ungültige IDs, unlesbare Daten oder nicht
ganzzahlige Mengen sind dagegen Datenfehler. Speichern bedeutet keine
Freigabe zum Spiel.

Lokale Dateibibliothek und Account-Decks verwenden dieselben Prüfergebnisse.
Importe bleiben mit ihren ursprünglichen Kartenzahlen erhalten; ohne
ausdrücklich mitgeliefertes Format wird keine historische Formatzugehörigkeit
aus Deckname oder Mengen geraten. Die Oberfläche lässt eine Formatpräferenz
wählen und zeigt die drei Ergebnisse.

### Formatsymbole und ihre Position

Empfehlung für die drei durchgehend verwendeten Zeichen:

| Format | Kompaktes Zeichen | Ausgeschriebene Bedeutung |
| --- | --- | --- |
| Unlimited | `∞` | Unlimited |
| Revised Constructed | `RC` | Revised Constructed |
| 1/15 | `1/15` | Ein-Fünfzehntel-Format |

Dies sind eigene NETGRID-Anzeigezeichen. Sie benennen ein Format; Häkchen,
Fehlerzeichen und Ladeanzeige benennen dagegen ein Prüfergebnis. Die
Reihenfolge ist immer Unlimited, Revised, 1/15. Eine kurze gemeinsame Legende
und vollständige zugängliche Namen machen die Zeichen verständlich.

| Oberfläche | Darstellung |
| --- | --- |
| Aufgeklappter Deckselektor beim Start/Beitritt | Vor dem Namen bleibt das bestehende Stapel-/Personensymbol. Rechts hinter dem Namen erscheinen kompakt die Zeichen aller nachweislich gültigen Formate. Ein für alle drei gültiges Deck zeigt alle drei Zeichen. |
| Zugeklapptes Auswahlfeld | Dieselben Zeichen bleiben am ausgewählten Deck sichtbar. Man muss den Selektor nicht öffnen, um seine Formatgültigkeit zu erkennen. |
| Deckbibliothek und Auswahl beim Bearbeiten | Alle Entwürfe bleiben erreichbar. Die Zeile zeigt die gültigen Formate; der geöffnete Entwurf enthält die vollständige Dreierprüfung. |
| Kopf des Listen- und Tischeditors | Alle drei Zeichen mit Formatnamen und Status, einschließlich ungültig oder ungeprüft. Das bevorzugte Format ist zusätzlich hervorgehoben. |
| Ausführliche Prüfung | Drei ausgeschriebene Formatzeilen mit konkreten Gründen und den jeweils geltenden Mengen-/Agenda-Vorgaben. |

Die Startauswahl zeigt damit im Normalfall nur positive Formatzeichen.
Fehlende Zeichen gelten nicht automatisch als Fehlerbeweis: Für noch nicht
vollständig geprüfte beziehungsweise veraltete Daten wird der Prüfzustand
ausdrücklich angezeigt. Sie erzeugen keine bestätigte Verwendbarkeit.
Alle Zeichen beziehen sich auf denselben Deckinhalt, Kartenpool und
Regelstand. „In allen Formaten gültig“ bedeutet nicht „in jedem beliebigen
Kartenpool verfügbar“ oder „für jede KI spielbar“.

Die aktive Matchformat-Markierung und das bevorzugte Editorformat sind
verschiedene Kontexte. Die Matchwahl ändert keine gespeicherte
Deckpräferenz. Auch drei gültige Zeichen machen ein Deck nicht grundsätzlich
besser; sie zeigen nur seine Verwendbarkeit in diesen drei Formaten.

Beim Tastaturfokus und auf Touch müssen die vollständigen Bedeutungen
erreichbar sein. Farbe allein trägt weder Formatidentität noch Fehlerstatus.
Die Zeichen in einer Auswahlzeile sind Information und erhalten keine
zusätzlichen verschachtelten Buttons. Lange Decknamen bleiben lesbar;
bei wenig Platz können die Zeichen gesammelt unter dem Namen stehen.

Ein gemeinsamer Präsentationsbaustein für diese Formatzeichen wird in
`DeckSelectionControls.tsx`, Bibliothek und beiden Editoransichten
wiederverwendet. Er rendert ausschließlich die gemeinsamen Prüfergebnisse
und enthält keine zweite Regellogik.

## Spielstart, Lobby und tatsächliche Verstöße

Der Host wählt ein Regelformat und einen Kartenpool. Beides ist für beide
Spieler sichtbar und gilt auch in Serien, beim Seitenwechsel und bei
KI-Deckauswahl. Der Joiner erhält das Format aus derselben autorisierten
Lobbyfreigabe wie den Pool; lokale Startpräferenzen überschreiben es nicht.

Die Deckauswahl zeigt standardmäßig nur Decks, die für das gewählte Format,
den Kartenpool und die tatsächliche Steuerungsart aktuell verwendbar sind.
Das gilt gleichermaßen für Standarddecks und gespeicherte eigene Decks;
die bestehenden getrennten, einklappbaren Gruppen bleiben erhalten. Die
Formatpräferenz eines Decks ist keine Vorfilterung: Ein als Unlimited
gespeichertes Deck wird bei gültigem Ergebnis auch für Revised angeboten.

Ein optionales „Nicht passende Decks anzeigen“ macht ausgeschlossene Decks
mit konkretem eigenem Grund sichtbar, aber nicht auswählbar. Das unterstützt
die Korrektur, ohne die normale Startauswahl mit Fehlerfällen zu füllen.
Die Bibliothek zum Bearbeiten filtert ungültige Entwürfe dagegen nicht weg.

Wird die bereits getroffene Wahl nach einem Format- oder Poolwechsel
ungültig, bleibt sie im Auswahlfeld samt Grund erkennbar. Sie wird weder
gelöscht noch durch das erste verbleibende Deck ersetzt. Die normale
aufgeklappte Liste bietet die nun passenden Alternativen an; bis zu einer
bewussten gültigen Wahl bleiben Ready und Start blockiert. Auch bei einer
gefilterten Optionsliste muss der Anzeigename der bisherigen Auswahl
erhalten bleiben; der heutige Selektor leitet seine Anzeige noch aus den
sichtbaren Optionen ab und braucht dafür einen ausdrücklichen Anschluss.

Zufallsauswahl berücksichtigt ausschließlich geeignete Decks für Pool,
Format und Steuerungsart. Ihre Würfelzeile erhält nicht scheinbar die
Gültigkeitszeichen eines noch unbekannten konkreten Decks. Ist die Auswahl
leer, bleibt der Start mit einer erklärenden Meldung blockiert. Laufende
Prüfungen werden dabei von einer tatsächlich leeren gültigen Auswahl
unterschieden.

Vor Ready/Start berechnet der Server die Legalität beider Decks erneut aus
den vollständigen Listen und dem gewählten Format. Er vertraut weder einem
grünen UI-Status noch einem gespeicherten `validationStatus`. Nur gültige
Decks erhalten für dieses Match eingefrorene Snapshots. Ein Formatwechsel in
der Lobby hebt Ready und einen laufenden Countdown auf und prüft die
Deckauswahl neu. Nach Spielbeginn ist das Format unveränderlich.

Verstöße beim Bauen oder Starten sind normale, korrigierbare Zustände. Es
gibt keine nachträgliche Disqualifikation oder automatische Niederlage.
Eine im Spiel unzulässige Aktion wird durch LegalActions und die erneute
Prüfung in `applyAction` verhindert. Eine inkonsistente Regelbindung ist ein
sichtbarer technischer Fehler; sie löst keinen stillen Formatwechsel aus.
Ausführliche Deckfehler sind nur dem Eigentümer sichtbar; der Gegner erhält
keine verbotenen oder versteckten Kartennamen aus dessen Deckprüfung.

## Revised in Engine, Kartenanzeige und KI

Die zwei Verbote sind Deckbauregeln. Die zusätzlichen Unique-Eigenschaften
sind dagegen echte Spielregeln und müssen bis in die Engine reichen.

Formatabhängige mechanische Angaben gehören in den typisierten
CardSpec-/Registry-Vertrag, nicht in Weblabels, KI-Heuristiken oder
`rules`-Provenienz. Der gewählte Formatkontext löst daraus deterministisch
die wirksamen Karteneigenschaften auf. Der Resolver ist rein und verändert
keine globale Registry: Gleichzeitig laufende Unlimited- und Revised-Partien
dürfen einander nicht beeinflussen. Die allgemeine Formatdefinition führt
Kopienregel, Mindestgröße und verbotene Karten; sie enthält keine zweite
Kopie der Kartenmechanik.

Engine, PublicCardView und PlanningCardView erhalten passende Projektionen
aus demselben aufgelösten Stand. Reguläre und besondere Installationen,
Suche, Wiederinstallation und temporäre Installationen verwenden dieselbe
Unique-Regel. Der normale Katalog zeigt die Grundfassung und weist beim
Formatvergleich auf Änderungen hin; im Match ist das gewählte Format
maßgeblich. Eine pauschale globale Umwandlung von Scaldan und Viral Pipeline
in Unique-Karten wäre falsch für Unlimited und 1/15. Bereits auf der
Originalkarte vorhandenes Unique gilt dagegen auch in diesen Formaten.

### Geklärte klassische Unique-Auflösung

Der [Original-Kartentext von Precision Bribery](../../source/Proteusspoiler.txt)
erlaubt nur eine gleichnamige Unique-Karte im Spiel und verlangt bei mehreren
Kopien das Trashing aller bis auf eine. Der Text allein muss nicht mehr
zwischen Installationsverbot und anschließender Bereinigung interpretiert
werden: Der damalige offizielle Netrunner-Netrep beantwortet genau diese
Frage am 14.04.1998 ausdrücklich.

In [„Re: A test & a question -Reply“](../../source/PrivateScans/classic-format-rules/messages/unique-1998-04-14-pickle.txt)
erklärt Skipper Pickle, dass Unique das Installieren einer weiteren Kopie
nicht verbietet. Bei Bargain with Viacox muss der Runner eine gezogene
installierbare Unique-Kopie sogar installieren und danach sofort eine der
Unique-Kopien trashen. Der
[Beitrag vom 13.04.1998](../../source/PrivateScans/classic-format-rules/messages/unique-1998-04-13-pickle.txt)
bestätigt die sofortige Bereinigung am Beispiel von zwei Crash Everetts.
Beide Antworten sind als „Netrunner Netrep“ signiert. Die unveränderten
Digestdateien, Archiv-URLs, Datums-/Autorenbindung und Prüfsummen liegen im
Primärnachweis neben den lesbaren Einzelbeiträgen.

Daraus folgt für den zu implementierenden Ablauf:

1. Mehrere Kopien im Deck sind zulässig, soweit das konkrete Format seine
   normale Kopiengrenze nicht überschreitet.
2. Eine weitere Unique-Kopie darf bei erfüllten übrigen Anforderungen
   installiert werden. Eine pauschale Unique-Installationssperre ist falsch.
3. Die Installation wird tatsächlich ausgeführt und bezahlt. Unmittelbar
   danach bereinigt der kontrollierende Spieler die gleichnamigen Kopien
   auf eine. Die Unique-Regel schreibt nicht automatisch vor, immer die
   alte oder immer die neue Kopie zu behalten.
4. Bei einer erforderlichen Auswahl darf weder eine freie Folgeaktion noch
   die Fortsetzung einer unterbrochenen Installationsfähigkeit vor der
   Bereinigung ausgeführt werden. Eine durch eine Karte erzwungene
   Installation wird nicht mit „wegen Unique nicht installierbar“ übersprungen.
5. Bei mehr als zwei Kopien bleiben ebenfalls genau eine und ihr tatsächlicher
   Instanzzustand erhalten. Zonenwechsel, Hosting, Memory und ausgelöste
   Leave-Play-Folgen laufen über ihre bestehenden gemeinsamen Engineowner.

„Im Spiel“ bedeutet im Originalregelbuch „installiert“, nicht „gerezzed“.
Eine bloß ungerezzte Korp-Karte umgeht Unique daher nicht. Die Regel betrifft
die tatsächliche Installation; getrennte Karten in HQ, R&D oder Ablage sind
keine installierten Kopien.

Die heutige Engine weist im normalen `installCard`-Pfad eine zweite Unique-
Kopie vor der Installation ab. Dieser Pfad und die entsprechenden Sonder-
installationsprüfungen müssen auf die belegte klassische Auflösung gebracht
werden. Das betrifft auch schon gedruckte Unique-Karten in allen drei
Formaten, nicht nur die beiden zusätzlichen Revised-Programme.

Die Unique-Bereinigung ist nicht mit der normalen freiwilligen Abwahl einer
Installationsaktion gleichzusetzen. Der Primärbeleg erklärt auch keine
pauschale Ausnahme von allen sonstigen Trash-/Schutzregeln. Solche
Interaktionen werden anhand ihrer konkreten Texte an den vorhandenen
Trash- und Regelprüfungsowner gebunden; ein erfundenes globales
`cannot_be_prevented` allein wegen Unique wäre nicht durch diesen Beleg gedeckt.

### Allgemeine Errata und Darstellung

Die zwei allgemeinen Trash-Errata werden formatübergreifend an ihren
CardSpec-/Trash-Anschlüssen geprüft. Die heutigen Code-Viral-Cache- und
Precision-Bribery-Texte nennen den Zusatz noch nicht. Ob die vorhandenen
nativen Pfade bereits das richtige Verhalten ausführen, wird durch konkrete
Gegenfälle mit Time to Collect geprüft; die fehlende Textzeile allein ist
kein Nachweis eines Engine-Fehlers. Eine erforderliche nicht verhinderbare
Zerstörung ist als gebundener mechanischer Parameter umzusetzen, nicht als
globales Abschalten von Schutzfähigkeiten. Andere Zerstörungen behalten
ihre jeweils zutreffende Verhinderbarkeit.

Betroffene Regeltexte, Karten-Tooltips, aktive Kartenmenüs und tatsächliche
Chronik erhalten die gleiche Aussage in DE/EN/FR. Gedruckte Grundfassungen
und formatabhängige Hinweise müssen erkennbar zusammenpassen. Wenn die
allgemeinen Errata die kanonischen Kartentexte ändern, sind die betroffenen
Kartenbilder über den bestehenden Assetpfad zu aktualisieren.

Die KI unterliegt denselben Angeboten und Regeln. Vor einem späteren
Verhaltenspatch gilt der Preflight aus `packages/ai/AGENTS.md`. Für die
Formateinführung werden vorhandene Engine-/Planning-Fakten ergänzt und
native legale Entscheidungen belegt; ein neues Strategietuning oder eine
große Metaserie ist dafür kein eigener Pflichtauftrag.

## Speicherung, Replay und vorhandene Decks

Das Match speichert Format-ID, Regelrevision und den gebundenen
Regelstand; diese Bindung geht in Anfangszustand und StateHash ein. Dieselbe
Information wird für Wiederaufnahme, Undo und Replay verwendet. Ein Replay
darf weder aus dem aktuellen UI-Standard noch aus einer aktuellen
Kartenpoolauswahl ein anderes Format ableiten. Gegner sehen das öffentliche
Format, nicht den vollständigen Deckbericht.

Die drei Prüfberichte sind abgeleitete Daten. Sie werden bei geänderten
Decks oder Regelständen neu berechnet. Ein Cache muss Deckinhalt, Pool und
Regelrevision binden; drei unversionierte dauerhafte „gültig“-Booleans sind
kein ausreichender Vertrag.

Standarddecks und eigene Listen werden gegen alle drei Formate neu
eingestuft. Das erzeugt keine automatische Mengenänderung. Standarddeck-
Snapshots und die Zufallsauswahl müssen für das tatsächlich gewählte Format
erzeugt werden. Anleitungen und Strategieprofile binden auch den wirksamen
Regelstand, damit ein Guide mit anderer Unique- oder Agenda-Grundlage nicht
unbemerkt als aktuell erscheint.

Interne Kleindecks bleiben explizite Fixtures außerhalb der drei normalen
45-Karten-Formate. Neue Schemata werden direkt umgesetzt; keine Legacy-Aliasse,
Dual-Read-Pfade oder historischen Replay-Reparaturen. Ob lokale Runtime-Daten
für die Umsetzung neu initialisiert werden müssen, wird am konkreten Stand
geprüft. Persönliche Quelldecklisten werden dabei nicht pauschal gelöscht.

## Umsetzung in sechs zusammenhängenden Schritten

| Schritt | Inhalt und betroffene Bereiche | Abnahme |
| --- | --- | --- |
| 1. Regelverträge | Die hier belegten Formatdefinitionen, je eigene Agenda-Policy, allgemeine Errata und die geklärte Unique-Auflösung in die typisierten Verträge überführen. Quellenbindung aus dieser Planung erhalten. | Keine erfundenen Agenda-Anpassungen; weitere Unique-Installation mit sofortiger Bereinigung einschließlich erzwungener Installation ist eindeutig beschrieben. |
| 2. Gemeinsamer Prüfer | `packages/decks`, Formatdaten, Runtime-Exports, Validation-Issues. Formatpräferenz von Zielformatprüfung unterscheiden. | Ein gemeinsamer Kern liefert reproduzierbar drei Berichte und bindet Snapshots an genau ein Zielformat. |
| 3. Spielregeln | `packages/cards`, `packages/shared`, `packages/engine`, gemeinsame Registry-/View-Anschlüsse und allgemeine Trash-Errata. | Formate wirken auf tatsächliche LegalActions, Revalidierung und Zustandsänderungen; simultane Matches bleiben unabhängig. |
| 4. APIs und Start | Lokale Deck-API, Account-Deck-API, `deck-setup.ts`, Lobby-/Einladungsverträge, Präferenzen und Serien. | Keine implizite Speicherung beim Prüfen; Serverstart und Join prüfen das gewählte Format verbindlich. |
| 5. Oberflächen | Listen- und Tischedition, Katalog, Bibliothek, Standarddeckauswahl, `DeckSelectionControls.tsx`, Host/Join-Konsole und DE/EN/FR. | Gemeinsame Formatzeichen in Optionsliste und Auswahlfeld; standardmäßig nur verwendbare Decks; im Editor drei vollständige Statusanzeigen. Entwürfe bleiben erreichbar und speicherbar; keine Kartenverluste oder stillen Ersatzdecks. |
| 6. Integration | Standarddeck-Snapshots, Guides/Strategieprofile, native KI-Beispiele, Replay/Undo/Resume, Current-State-Dokumentation. | Betroffene thematische Tests, Paket-Typechecks und Strukturgates bestehen; anschließend bewusster Integrationslauf. |

Die gemeinsamen Verträge von Schritt 2 und 3 sind zusammen zu entwerfen.
Revised wird erst als spielbar angeboten, wenn auch seine Engine-Wirkung
vorhanden ist. Es entsteht kein eigener Freigabe- oder Publikationsprozess.

## Konkrete Prüfungen für die spätere Implementierung

- Deckgrößen 44/45 und 1/15-Grenzen 59/60/61 sowie 74/75; Mengenwechsel nach
  Entfernen einer anderen Karte; identische Regelkarten über mehrere Zeilen.
- Agenda-Vorgaben je Format an 45/46/50/51/55/60; die aktuell recherchierten
  Fassungen verwenden die ursprünglichen Mindestpunkte. Ein isolierter
  Test mit absichtlich unterschiedlichen Agenda-Policys muss nachweisen,
  dass der gemeinsame Prüfer keine Werte zwischen Formaten vereinheitlicht.
  Neutrale Systemidentität zählt nicht mit.
- Mehr als drei Kopien unter Unlimited und Revised; beide verbotenen Karten
  unter Revised; mehrere Scaldan im Deck trotz Unique; unvollständige
  Katalogdaten ergeben keinen gültigen Bericht.
- Derselbe Inhalt ergibt in Datei- und Accountbibliothek dieselben drei
  Ergebnisse. Reines Prüfen schreibt keine Deckdatei und keinen Accountstand.
- Mengen und Tischlayout über Listenwechsel, Speichern, Export/Import und
  Formatwechsel erhalten; „Auf 3 auffüllen“ ist keine verborgene Grenze mehr.
- Lobby-Formatwechsel setzt Ready/Countdown zurück; Join, Serien und alle
  KI-Deckrichtlinien verwenden denselben Kontext. Ein abgelehnter eigener
  Start lässt die konkrete Auswahl zur Korrektur stehen.
- Standard- und persönliche Deckgruppen filtern nach demselben Format-/Pool-
  und Spielbarkeitsbericht. Ein für alle drei Formate gültiges Deck zeigt
  alle drei Zeichen in Optionsliste und Auswahlfeld. Teilgültige Decks zeigen
  genau ihre bestätigten Formate; der Editor zeigt auch negative und noch
  ungeprüfte Zustände mit ausgeschriebenen Gründen.
- Wird ein ausgewähltes Deck herausgefiltert, bleiben sein Name und der
  Ablehnungsgrund im Feld sichtbar; kein Ersatzdeck wird gewählt. Der
  optionale Blick auf nicht passende Decks erlaubt keine Auswahl dieser
  Zeilen. Ungeprüfte Daten und ein leeres gültiges Ergebnis sind unterscheidbar.
- Gemeinsame Formatzeichen bleiben in Listen-/Tischedition und Selektor
  identisch, bei Tastatur/Touch verständlich und bei schmalen Feldern ohne
  überdeckte Decknamen bedienbar.
- Native Unique-Fälle in Unlimited/Revised/1/15: zweite Installation ist
  erlaubt, danach wahlweise alte oder neue Kopie trashen; zwei Crash Everetts
  und die erzwungene Bargain-with-Viacox-Installation als Originalgegenfälle.
  Vorhandene gedruckte Unique-Karten in allen Formaten sowie zusätzliche
  Revised-Unique-Eigenschaften prüfen. Eine Installation wird nur einmal
  bezahlt; nach der Auswahl wird die richtige Fortsetzung einmal ausgeführt.
  Memory, Hosts und Zonenfolgen verwenden den tatsächlichen verbleibenden Stand.
- Nicht verhinderbare bezahlte Korp-Zerstörung der zwei Errata-Karten sowie
  weiterhin verhinderbare andere Zerstörungen. Native Aktion, Ereignis und
  sichtbare Chronik aus beiden Spielersichten in DE/EN/FR prüfen.
- Gleichzeitige Matches mit verschiedenen Formaten; Formatbindung nach
  Wiederaufnahme/Undo/Replay und identischer StateHash bei gleichem Replay.
- Zwei native KI-Gegenfälle: mehrfache normale Karte sinnvoll einsetzen und
  unter Revised die tatsächliche Unique-Regel beachten. Keine neuen
  kartennamenbasierten Sonderheuristiken.

Während der Umsetzung kleinste belastbare Regressionen; Paket-Typechecks bei
geänderten Typoberflächen, die jeweils betroffenen Struktur- und
Lokalisierungsgates bei den gemeinsamen Verträgen. Am Integrationscheckpoint
die betroffenen thematischen Suiten und den regulären Build ausführen. Bei
produktiven KI-Verhaltensänderungen gilt dort auch der vollständige lokale
AI-Gatepfad `corepack pnpm test:ai:shards`. Diese Planung selbst ändert keine
ausführbaren Quellen und benötigt keinen Test-/Buildlauf.

## Umsetzungsgrundlage und Produktvorgaben

Die Planung empfiehlt Unlimited als erste Produktvorgabe für neue klassische
Decks und Matches, weil es die gesicherten historischen Listen unmittelbar
erschließt. Revised ist die bewusste Auswahl für seine Eingriffe in die vier
formatabhängigen Karten; 1/15 ist die bewusste Auswahl für Mengenvielfalt.
Eine andere Standardauswahl ist möglich und verändert weder die gemeinsame
Prüfung noch die Kartenlisten.

Die Unique-Frage ist durch den Original-Netrep-Beitrag geklärt. Agenda-
Vorgaben werden je Format aus den dokumentierten Quellen übernommen und
nicht als Produktentscheidung vereinheitlicht. 1/15 erhält kein zusätzliches
Revised-Verbotspaket. Technische Parametrisierung und die gemeinsame
Statusübersicht müssen diese Formatunterschiede bewahren.
Highlander, Sealed, neue Karten, Metaserien und allgemeine KI-Optimierung
gehören nicht zum geplanten ersten Umsetzungslauf.
