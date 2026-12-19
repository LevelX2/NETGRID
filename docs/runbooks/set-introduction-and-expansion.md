# Neue Sets einführen und bestehende Sets ausbauen

Der praktische Ablauf ist: **stimmiger Entwurf → kurzer konkreter
Mechanikcheck → normale Implementierung → echte Testdecks und Partien →
anpassen oder verwerfen**. Eine perfekte theoretische Balance wird nicht
vorausgesetzt. Die privaten Version-0-Regeln in [AGENTS.md](../../AGENTS.md)
und die [globalen Designvorgaben](../set-design/knowledge/set-design-defaults.md)
führen diesen Arbeitsmodus.

Normale Kartenaufträge und Studioaufträge lesen dieselben aktuellen Quellen
aus dem [gemeinsamen Katalog](../architecture/card-rules/card-authoring-sources.json).
Die [Quellenbindung](../architecture/card-rules/card-authoring-context.md)
führt Designregeln, Setbrief, Mechanikverträge, Bild-/Rahmenvorgaben und das
vollständige Renderbündel. Die für die jeweilige Phase passenden Originale
verwenden; der Zugangsweg erzeugt keine eigenen Regeln oder Rahmenkopien.

## Ein neues Set beginnen

1. **Den Auftrag knapp festlegen.** Setbrief mit Umfang oder Größenbereich,
   Kartenpool, Zielgruppe, Setrolle und Gestaltungsspielraum anlegen. Der
   Brief überschreibt einzelne globale Defaults ausdrücklich; die übrigen
   gelten weiter. Eine Erweiterung braucht die Grundfunktionen ihres
   Bezugspools nicht vollständig zu duplizieren. Ein eigenständig spielbarer
   Grundpool muss legale, funktionsfähige Decks beider Seiten ermöglichen.
2. **Eine erkennbare Linie entwerfen.** Motiv, gewünschtes Spielerlebnis und
   wenige zusammengehörige Mechaniken festhalten. Themenkarten, Brücken und
   neutrale Funktionskarten bilden gemeinsam das Set. Für etwa 60 Karten sind
   drei bis vier innovative Anker ein Ausgangspunkt: echte Deckideen mit
   Unterstützung, Kosten und Gegenmöglichkeiten. Das Gerüst berücksichtigt
   Kartentypen, Komplexität und Raritäten. Eine Rare ist spezieller, nicht
   automatisch stärker. Die Mischung orientiert sich am passenden Altset.
3. **Die konkrete Mechanik klären.** Ein kurzer zweiter Blick benennt offene
   Kosten-, Timing-, Ziel-, Zustands- und Interaktionsfragen. DE und EN müssen
   dasselbe sagen. Konkrete problematische Kombinationen werden geprüft;
   beantwortete Fragen benötigen vor der ersten Partie keine weitere Serie
   theoretischer Balanceurteile. Die drei Designperspektiven helfen beim
   Gesamtbild, bei Entscheidungen und Gegenargumenten.
4. **Karten regulär implementieren.** Ein brauchbarer Entwurf geht in normale
   CardSpecs und bestehende Engine-/KI-Owner. Regeln und wirklich betroffene
   Fehlerpfade erhalten gezielte Tests. Die KI muss die Karte im vorhandenen
   Plan-, Step-, Routen- und Ausführungspfad verwenden können; fehlende
   strategische Unterstützung wird konkret benannt und bearbeitet.
5. **Mit echten Decks spielen.** Ein frühes spielbares Paket reicht für erste
   Versuche. Anker brauchen passende Decks und Gegner, die ihre Strategie
   beantworten können. Danach werden Kosten, Texte, Unterstützung und
   Kartenbestand anhand der Beobachtungen angepasst. Bilder und Layout
   können dabei parallel entstehen.

Der Koordinator hält den Gesamtentwurf zusammen und organisiert die nächste
Aufgabe mit praktischem Erkenntnisgewinn. Eine Fachrolle wird für die aktuelle
Frage eingesetzt. Ein weiterer Prüflauf braucht eine relevante Änderung,
einen konkreten Befund oder eine neue Spielbeobachtung.

## Normal im Produkt ankommen

Die regulären Quellen sind `packages/cards/src/sets/<set-id>.set-spec.ts` und
`packages/cards/src/specs/<set-id>/*.card-spec.ts`. Eine neue Set-ID bleibt
stabil. Definition-IDs, Printing-IDs und Kollektornummern müssen eindeutig
sein; `printings[].setId` verbindet die Karte mit ihrem Set. Kosten, Typ,
Seltenheit und Sprachfassungen stammen aus derselben aktuellen Kartenfassung.
Entwürfe und Regelwissen werden verlinkt statt als zweite Registry gepflegt.

Die 44 Vital-Karten des Originalsets übernehmen dessen ursprüngliche
Seltenheitskategorie: 22 Korp-Agenden und 22 Runner-Karten. „Vital“ bezeichnet
Grundbausteine des damaligen Kartenangebots, keine Spielstärke. Maßgeblich
für die Anzeige bleibt `printings[].rarity` der jeweiligen CardSpec; die
historische Einordnung beschreibt auch
[Netrunner Central](https://www.arasaka.de/content/introduction/whatisnetrunner.html).

Die SetSpec enthält außerdem `displayNames` mit vollständigen Namen für `de`,
`en` und `fr` sowie `cardPoolRole`. Das Originalset verwendet `base`, normale
Erweiterungen `addon`, technische System- und Testsets `internal`. Die bestehende
Importindex-Generierung erzeugt daraus zugleich die kleine, neutrale Projektion
`packages/shared/src/generated/card-set-metadata.ts`. Diese Datei wird nicht
von Hand gepflegt. Fehlende Sprachfassungen scheitern bei der Generierung
beziehungsweise SetSpec-Validierung.
Auch ein nicht deaktiviertes Set im Entwurfsstatus erhält seine normale
Auswahl. Die tatsächliche Spielbarkeit seiner Karten bestimmen weiterhin
deren reguläre Implementierungs- und Deckverträge.

Katalog und Deckbau verwenden direkte Schalter, der Spielstart eine kompakte
aufklappbare Liste. Alle drei werden aus derselben Set-Projektion aufgebaut.
Auch das Originalset ist in allen drei Flächen unabhängig abwählbar. Beim
Spielstart bleibt mindestens ein Set ausgewählt; im Katalog und Deckbau
dürfen die Anzeigefilter leer sein. Kartenzahlen beziehen sich auf den
jeweiligen Such- und Seitenkontext. Neue normale Sets erhalten keine eigene
UI-Verzweigung oder zusätzliche Aufnahmefreigabe.

Nach dem Anlegen oder Ändern der normalen Specs im eigenen Checkout:

```powershell
corepack pnpm generate:card-spec-import-index
corepack pnpm generate:card-capability-ids
corepack pnpm generate:card-spec-ai-hints
```

Der Importindex kommt zuerst, damit der Capability-Generator die neuen Specs
findet. Die regulären Supportdaten werden mitgeführt. Es entstehen keine
separaten Testkatalog-, Registry- oder Hintadapter für normale Setkarten.
Bei paralleler Arbeit integriert ein Bearbeiter die gemeinsamen Artefakte
und regeneriert sie nach den Kartencommits gesammelt.

Nach dem ersten spielbaren Stand werden die restlichen Karten in fachlichen
Gruppen parallel umgesetzt und im Entwicklungszweig gesammelt. Unterwegs
genügen die konkret nötigen Mechanik- und Regressionsprüfungen. Die breite
Setprüfung und die Übernahme in die laufende Anwendung folgen am gemeinsamen
Paketcheckpoint; nicht erneut nach jeder kleinen Kartengruppe.

Eine Registrierung allein belegt noch keine durchgängige Nutzbarkeit. Den
wirklichen Weg durch die Anwendung prüfen:

| Bereich                   | Praktischer Nachweis                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Katalog                   | Set und Karten erscheinen über die normalen Datenquellen und Filter.                                               |
| Deckbau                   | Das Set lässt sich auswählen; seine Karten lassen sich unter den normalen Deckregeln hinzufügen und speichern.     |
| Deck laden und validieren | Gespeicherte Decks, Imports und die üblichen Validatoren akzeptieren dieselben Set- und Karten-IDs.                |
| Matchstart und Beitritt   | Spielstart, API-Pooltyp und Parser, gespeicherte Präferenzen sowie Einladungen verwenden denselben gewählten Pool. |
| Server und Matchübersicht | Serverseitige Deckfilter und Matchübersichten zeigen und akzeptieren dieselbe Setauswahl.                          |
| Spiel und KI              | Die Engine bietet gültige Aktionen an, die Ausführung revalidiert sie und die KI benutzt ihre bestehenden Owner.   |
| Spielanzeige              | UI-Filter, Titel, Werte, DE/EN-Regeltexte und Bilder zeigen den tatsächlich geladenen Stand.                       |

Der Match-Kartenpool enthält genau die ausgewählten Sets, mindestens eines.
Ist das Originalset gewählt, steht sein Token `originalset` zuerst; die
übrigen kanonischen Set-IDs folgen alphabetisch sortiert und mit `_` getrennt,
etwa `originalset_classic_maintenance-window_proteus`. Ohne Originalset sind
beispielsweise `proteus` und `classic_maintenance-window` gültige Pools.
`matchCardPoolFromSelection` erhält die vollständige Auswahl und ergänzt
kein Set. Deckfilter und serverseitige Validierung schließen Karten aus
abgewählten Sets aus. Set-IDs enthalten selbst keine Unterstriche. Es gibt keine Liste aller Kombinationen.
Parser und Deckfilter leiten die zulässigen IDs aus derselben Set-Projektion
ab; unbekannte, doppelte oder nichtkanonisch geordnete IDs werden abgewiesen.
Account-Vorbelegungen werden auch beim Empfang im Webclient auf diesen
Kartenpool-Vertrag geprüft, bevor sie den Seitenzustand verändern. Ein
ungültiger Serverwert wird als Vorbelegungsfehler gemeldet; er darf weder als
Setliste zerlegt noch durch einen anderen Kartenpool ersetzt werden.
Dasselbe gilt für öffentliche Matchlisten: SQLite prüft den Pool vor dem
Speichern, beim vollständigen Laden und in der begrenzten Listenprojektion.
Der Webclient prüft die empfangene Liste vor der Übernahme in den UI-Zustand.
Ein ungültiger Pool lässt den Abruf sichtbar scheitern, statt beim Rendern
die gesamte Seite abzustürzen. Die lokale Storage-Diagnose nennt Match-ID
und `match.settings.cardPool`; die öffentliche Antwort bleibt seitensicher.
Für Wartungsfenster werden die unabhängigen Kombinationen mit Proteus und
Classic geprüft. Die üblichen Deckregeln
und Profile nach Classic-/Proteus-Auswahl gelten weiter; das neutrale
Zusatzset benötigt kein neues Format. Eine echte API-Deckvalidierung und ein
nativer Server-Deckstart mit Setkarte werden jeweils mit ausgewähltem Set
positiv und mit abgewähltem Set negativ geprüft.

Hart codierte Altset-Listen in Auswahlfeldern oder Validatoren können ein
korrekt registriertes Set weiterhin unsichtbar machen. Solche Listen am
zuständigen normalen Produzenten korrigieren. Ein zweiter Sonderladepfad
würde diese Lücke lediglich verdecken.

## Setbestand für Regressionen abschließen

Vor der Integration eines neuen Sets oder einer größeren Überarbeitung
den [vollständigen Weblauf und die betroffenen Kartentests](testing.md#kartentests-vor-der-integration)
auf dem gemeinsamen Stand prüfen. Das gilt auch für umfangreiche Änderungen
an bestehenden Karten und für die Aktivierung weiterer Sprachen.

Beim ausdrücklichen Abschluss eines Sets die betroffenen Bestandsprüfungen
um eine eigene Teilprüfung für dessen geprüfte Karten-IDs ergänzen.
Neue Karten während der Entwicklung ändern keine globale Sollzahl und
keinen Gesamt-Hash. Die aktive Veröffentlichung eines Sets ist noch kein
Abschluss seines Bestands. Der
[Testvertrag](../architecture/test-tiers-and-package-boundaries-2026-07-10.md#kartenbestand-abgeschlossener-sets)
führt diese Unterscheidung.

Für Icebreaker die vollständige Liste der geprüften Karten-IDs mit der
kanonischen Set-ID in `scripts/lib/icebreaker-set-regressions.mjs` aufnehmen.
Danach `corepack pnpm check:icebreaker-run-semantics` ausführen und die
setbezogenen Mechaniktests für neue Fähigkeiten ergänzen beziehungsweise
prüfen. Der gemeinsame Befehl sichert den Bestand jedes eingetragenen Sets
und die strukturierten Breakfähigkeiten aller aktiven Icebreaker. Zusätzliche
Karten bleiben zulässig; verlorene Bestandskarten oder falsche Setzuordnungen
bleiben Fehler. Bestehende geprüfte Einträge werden bei einem neuen Set nicht
neu aus dem Gesamtinventar abgeleitet.

## Bilder, zehn Typframes und vollständige Karten

Eine grob feststehende Mechanik und Bildidee genügt, um parallel originale
Illustrationen zu entwerfen. Motive und Varianten gehören sichtbar zur
jeweiligen Karte ins Studio. Bilder werden nicht als Bildserie in den Chat
gestellt.

Die vorhandene Wartungsfenster-Layoutbibliothek hat zehn Rahmenvarianten:
Programme und Icebrecher besitzen unterschiedliche Profile. Typframes und
ihre Bildfenster werden passend zur Karte verwendet; tatsächlich benötigte
weitere Profile werden gezielt ergänzt. Ein Set muss nicht alle Typen enthalten.

| Typframe                  | Im vollständigen Layout berücksichtigen              |
| ------------------------- | ---------------------------------------------------- |
| Agenda/Projekt (`agenda`) | Entwicklungsvoraussetzung, Agendapunkte und Text     |
| ICE (`ice`)               | Rez-Kosten, Stärke und getrennt lesbare Subroutinen  |
| Node (`asset`)            | Rez- und Trashkosten, Typ und Text                   |
| Upgrade (`upgrade`)       | Rez- und Trashkosten, Typ und Text                   |
| Programm (`program`)      | Installationskosten, MU und gegebenenfalls Stärke    |
| Icebrecher (`program`)    | Installationskosten, MU, Stärke und Brechfähigkeiten |
| Hardware (`hardware`)     | Installationskosten, Typ und dauerhafte Fähigkeiten  |
| Ressource (`resource`)    | Installationskosten, Typ und dauerhafte Fähigkeiten  |
| Operation (`operation`)   | Spielkosten, Bedingungen und Effekttext              |
| Event/Prep (`event`)      | Spielkosten, Bedingungen und Effekttext              |

Art Brief und Zuschnitt beziehen sich auf das konkrete Bildfenster. Figuren,
Hände und wichtige Verbindungen müssen darin lesbar bleiben. Der vorhandene
Agenda-Rahmen ist keine universelle Vorlage. Ein gemeinsames Rohbildformat
ersetzt die typgerechte Anordnung von Bild, Werten, Symbolen und Text nicht.

Für jeden tatsächlich verwendeten Typ eine vollständige Probekarte in DE und
EN ansehen, auch mit langem Titel und umfangreichem Regeltext. Die echte
Spielgröße und der große Kartendialog müssen lesbar sein. Rohillustration,
gerenderte Karte und geprüfte Mechanik besitzen jeweils einen eigenen Stand.
Eine Bild- oder Satzkorrektur erzeugt ohne Regeländerung keinen neuen
Balanceauftrag. Neue Settitel, Kartennamen und geführte Untertitel sind
zweisprachig; die Übersetzung alter Sets gehört zu einem eigenen Auftrag.

Für neue Setkarten werden **zwei vollständige Kartenbilder** mit Illustration,
Typframe und jeweiligem Regeltext erzeugt. `cardLanguage` wählt die Fassung
der Karten, die getrennte Tooltip-Einstellung `language` die Tooltip-Fassung.
Beide erlauben Deutsch, Englisch und Französisch und verwenden bei fehlender
Fassung Englisch; ein zusätzlicher Set-Schalter ist nicht nötig. Bereits vollständig gerenderte
Karten erhalten keine Demo-Text- oder Kosten-Overlays. Bildfassungen verwenden
ihren Inhalts-Hash für den Browsercache.

Bekannte Aktions-, Credit- und Selbsttrash-Symbole stammen aus derselben gemeinsamen
Symbolquelle wie die bestehenden Karten. Credit-Münzen im Regeltext sind bei
allen Kartentypen mattschwarz mit weißem, zentriertem Betrag; dies gilt auch
für Programme, Icebreaker sowie Kosten und Gewinne. Typfarben und Rahmensilhouetten
bleiben deutliche Erkennungsmerkmale. Operations besitzen eine breite,
braun-gold gemusterte Einfassung mit kleinerem, ruhigem hellem Textfenster
und sichtbarer Innenkante. Eine bloß eingefärbte Textfläche ersetzt diesen
typspezifischen Rahmen nicht. Die Typzeile bleibt im hellen Innenfenster.
Der Textsatz berücksichtigt Punkte-, Stärke- und Trashanzeigen als
Aussparungen und nutzt den übrigen Platz für größere Schrift. Die vollständige
DE-/EN-Probekarte wird nach solchen Änderungen tatsächlich angesehen.
Das Trash-Symbol ersetzt nur eindeutige Selbsttrash-Kosten; andere Trash-Effekte
und fremde Ziele bleiben Text. Der vollständige kanonische Regeltext bleibt erhalten.

Für Wartungsfenster liegt die gemeinsame Vorlage unter
`docs/ui-designsets/maintenance-window/frames.mjs`, einschließlich des
Trash-Symbols. Der Renderer erzeugt mit `--normal-card-images` normale Karten
ohne Entwurfsfußzeile. Anschließend veröffentlicht
`node --import tsx studio/app/scripts/publish-normal-card-images.mjs`
die DE/EN-Paare der aktuell normal registrierten Karten. Er liest Printing-IDs
aus dem normalen Katalog und bindet die Bilder an denselben Kartenstand.
Nach weiteren Implementierungen genügt erneutes Veröffentlichen, solange
die bereits gerenderten Texte und Werte unverändert sind.

Zu lange Texte zuerst redaktionell prüfen. Gemeinsam definierte Grundbegriffe
und technische Ausführungsgarantien müssen nicht auf jeder Karte wiederholt
werden. Die Wartungsfenster-Proben haben gerade dadurch zu kleine Schriften
sichtbar gemacht. Eine Kürzung behält alle besonderen Bedingungen und Kosten;
der Renderer lässt keine Regeln weg und bestätigt keine ungelesenen Kleinsttexte.

## Aus Partien lernen

Jeder Versuch beantwortet eine konkrete Frage: Funktioniert die Deckidee?
Wann war die Karte sinnvoll spielbar? Wurde sie benutzt? Welche Kosten und
welches Gegenspiel waren tatsächlich entscheidend? Bei ausbleibender Nutzung
zwischen fehlendem Ziehen, fehlender Gelegenheit, Deckbauproblem, KI-Lücke
und schwacher Karte unterscheiden.

Decklisten und Änderungen, Kartenfassung beziehungsweise Codecommit,
Spiel-IDs oder Seeds sowie beobachtete Züge festhalten. Berichte liegen unter
`docs/Berichte/`; das [Studio-Runbook](set-design-studio.md) beschreibt die
verfügbare Arbeitsumgebung. Gezielte Kontrollstellungen ergänzen Partien bei
seltenen Regelfällen. Sie werden als Kontrollstellungen bezeichnet.

Die nächste Spielzahl ergibt sich aus der offenen Frage. Es gibt keine
allgemeine Pflichtquote, feste Zahl wiederholter Balanceprüfungen oder
Nutzungsschwelle für jede Karte. Ein Vergleich mit unveränderter Deckliste
hilft, wenn der Beitrag einer Änderung unklar ist. Wenige Partien, Siege,
regelkonformer Code oder ein fertiges Rohbild beweisen keine abschließende
Balance. Spielspaß braucht auch menschliche Rückmeldung.

Ein konkreter Befund erhält eine konkrete Konsequenz: Preis oder Text ändern,
eine Unterstützung oder Antwort ergänzen, ein Deck umbauen, einen Engine-/KI-
Fehler beheben oder die Karte streichen. Danach nur die dadurch betroffenen
Regelfälle, Kombinationen und Spielannahmen erneut prüfen. Der Gesamtblick
achtet auf Motiv, Funktionen, Gegenspiel und Merklast; ein unveränderter
bereits geprüfter Stand benötigt keinen weiteren Pass wegen eines neuen
Phasennamens.

## Ein bestehendes Set ausbauen

Ein Ausbau beginnt mit einer benannten Lücke oder neuen Deckidee und dem
aktuellen Setstand. **Die Set-ID bleibt dieselbe.** Neue Karten erhalten neue
Definition- und Printing-IDs sowie neue, eindeutige Kollektornummern.
Bestehende IDs werden nicht für andere Karten wiederverwendet.

Das Gerüst wird um die neuen Funktionen ergänzt und bei Bedarf innerhalb des
Auftrags angepasst. Erneut betrachten, was sich wirklich ändert: Unterstützung
der Anker, neue Kombinationsmöglichkeiten, Gegenkarten, Kurve, Kartentypen,
Raritätsmischung und gleichzeitige Regelkomplexität. Unveränderte Namen,
Mechaniken und Layouts werden weiter genutzt.

Die neuen Karten nehmen denselben normalen Implementierungs-, Deckbau- und
Spielweg. Testdecks enthalten gezielt alte und neue Setkarten; relevante
veränderte Kombinationen bekommen passende Gegenversuche. Daraus entsteht
kein erneuter vollständiger Setstart mit sämtlichen früheren Theorieprüfungen.
Ein eigenständiges Folgeset mit eigener Set-ID ist eine andere gestalterische
Entscheidung und benötigt einen entsprechenden Auftrag.

## Stand, Betrieb und tatsächliche Arbeit sichtbar halten

Den Quellencheckout und seinen Commit, den integrierten `main`-Stand und den
tatsächlich gestarteten Stand getrennt nennen. Ein Worktree-Commit ändert
eine laufende Anwendung nicht. Der normale Spielbetrieb startet aus dem
primären Checkout über `scripts/start-netgrid.ps1`; getrennte Worktrees
übernehmen weder die Hauptports noch deren Datenbanken. Der
[Studio-Starter](set-design-studio.md#start-und-isolation) ist ein eigener
Prozess mit ausdrücklich benanntem Quellencheckout.

Bei Bildkorrekturen auch den normalen Kartenbild-Endpunkt der laufenden
Spielanwendung prüfen: Das gelieferte Bild muss zur aktuellen Datei und ihrem
Inhalts-Hash im Bildmanifest passen. Eine korrigierte Studiovorschau belegt
noch nicht, dass die Spielanwendung dieselbe Fassung ausliefert.

Vor einem Git-Abschluss müssen alle vom normalen Setbildmanifest gebundenen
Dateien auch im Git-Index enthalten sein. `git status` allein genügt dafür
nicht: `.git/info/exclude` kann selbst erzeugte Bilder lokal ausblenden.
Manifestpfad, Dateiinhalt und SHA-256 zuerst prüfen und ausschließlich die
gebundenen eigenen Setbilder bei Bedarf explizit aufnehmen. Private Scans,
Importbestände und ungebundene Bildvarianten bleiben lokal.

Aktive Jobs mit Rolle und konkreter Aufgabe anzeigen. SDK-Studiojobs und
außerhalb des Controllers arbeitende Kartenautoren oder Tester unterscheiden;
die Studiozahl zählt diese externen Arbeiten nicht automatisch mit. Heartbeat
und Verbindung zeigen Erreichbarkeit. Inhaltlicher Fortschritt zeigt sich an
Kartenfassungen, normaler Implementierung, tatsächlich sichtbaren Karten,
ausgeführten Tests, Partien, Bildern und erledigten Befunden.

Eine Pause oder Störung erhält Ursache und nächste konkrete Handlung. Eine
Oberflächenaktualisierung, ein Controllerneustart und das Laden einer neuen
Anwendungsversion sind verschiedene Vorgänge. Der vorhandene Status wird
abgelesen; es werden keine aktiven Agenten oder bereits gespielten Partien
aus Rollenprofilen, geplanten Aufgaben oder grünen Entwurfsreviews abgeleitet.
