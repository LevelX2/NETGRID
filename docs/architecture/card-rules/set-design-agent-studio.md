# Agentengestütztes NETGRID-Designstudio

Stand: 2026-12-12

Status: Lokales Designstudio mit dauerhaften Setaufträgen, versionierten
Entwurfsfassungen, unabhängigen Reviews, Controller, Leitstand, dreizehn
Rollenprofilen und Skills. Illustrationen sind im Kontext ihrer Karten
sichtbar; native Implementierungsarbeiter ergänzen CardSpec, Engine und KI.
Implementierte Karten stehen als normales Zusatzset `maintenance-window`
in Katalog, Deckbau und Spiel zur Verfügung. Der [Entwicklungsstatus](../../entwicklungsstatus.md)
führt zu den laufenden Projekten. Den Implementierungs- und Prüfstand hält der
[Kartenvertrag](maintenance-window-pilot-contract.md) fest. Der operative Einstieg liegt im
[Studioverzeichnis](../../set-design/README.md), der Betrieb im
[Runbook](../../runbooks/set-design-studio.md).

Die Studioquellen liegen versioniert unter `studio/app/`. Der normale
Controller läuft aus der installierten Fassung `studio/runtime/active/`;
seine Daten liegen dauerhaft unter `studio/data/`, getrennt von Logs und
Cache. Produktionsarbeitskopien liegen im normalen NETGRID-Worktreeverzeichnis,
ihre Auftragsdateien unter `studio/data/jobs/<Auftrags-ID>/`. Eine
`CardProduction` bindet Quellenrepository, Arbeitskopie, Programmfassung,
Datenverzeichnis und Auftragsverzeichnis ausdrücklich. Der Server liest
Kartenproben und externe Kartennachweise aus seinem Datenverzeichnis.
Renderer und gemeinsame Kartenquellen führt weiterhin der Quellenkatalog
des gewählten Set-Checkouts. Ein eingefrorener Setstand bleibt dadurch auch
während eines Studio-Updates unabhängig vom aktuellen `main`.

## Zuständigkeiten im Studio

`studio/app/src/store.ts` hält die SQLite-Transaktionen, die Bindung an
den Controller und den gemeinsamen Einstieg für Befehle und Abfragen.
Die Fachmodule nutzen jeweils die benötigten Teile dieser Schnittstelle.

| Modul unter `studio/app/src/` | Aufgabe |
| --- | --- |
| `worker-dispatch.ts` | Wartende Aufgaben auswählen, Abhängigkeiten, Wiederholungen und freie Plätze prüfen |
| `worker-input.ts` | Versuch starten, Quellen und Nachweise binden, Eingabe speichern |
| `worker-policy.ts` | Lokale Workerfehler und überholte Prüfaufträge einordnen, Prüfauftrag für das Gesamtset vorgeben |
| `card-editions.ts` | Registrierte Karten aus Git lesen und den Entwicklungsstand zusammenführen |
| `studio-workspace.ts` | Arbeitsansicht, Archivseiten, Kartenauswahl und Setprüfung |
| `studio-commands.ts` | Kartenfassungen und Befehlsziele prüfen, Aufträge zuordnen und Läufe anlegen |
| `run-commands.ts` | Bestehende Läufe steuern, Wiederholungen und Reviews zuordnen |
| `basic-design-commands.ts` | Grunddesign auswählen, überarbeiten, steuern und freigeben |
| `basic-design-start.ts` | Set und Karten für einen neuen Grunddesignauftrag binden |
| `basic-design-orders.ts` | Zielauswahl, Auftragsumfang, Iterationen und Ausarbeitung |
| `production-orders.ts` | Produktionsbindung, Übernahme bestehender Aufträge, Pause und Fortsetzung |
| `production-queue.ts` | Wartezeiten je Modell und Beobachtung der Warteschlange |
| `project-acceptance.ts` | Projektabnahmen, Rückgaben, offene Befunde und Freigabestand |
| `worker-acceptance.ts` | Prüfziele, Abgabeentscheidungen und Nachweise abgelehnter Versuche |
| `studio-inspection.ts` | Laufdetails, Verbrauchsnachweise und Abfragen zu Kartenreviews |

Die Vergabe läuft innerhalb der Transaktion von `StudioStore.claim`.
Ein Versuch und seine Eingabe werden gemeinsam gespeichert. Scheitert
der SQLite-Schreibvorgang, bleibt der Schritt für den nächsten Versuch
verfügbar. Parallele Aufträge behalten ihre bisherige Bindung.
`StudioStore.commandResult` speichert die Befehlsquittung in derselben
Transaktion wie die Freigabe. Eine Wiederholung mit gleicher Kennung und
gleichem Inhalt liefert die bestätigte Revision und löst keine weitere
Ausarbeitung aus.

Unter `web/` bindet `app.js` die Ansichten an den aktuellen Studiostand.
`card-resources.js` lädt Kartennachweise und verwirft Antworten überholter
Verbindungen. `card-views.js` zeigt die Setlinie und die Studiohistorie.
`catalog.js` führt durch die Karten und die eigenständige Setprüfung.
`activity-views.js` stellt Übersicht, Team, Qualität, Läufe und Ereignisse
dar. `task-dialogs.js` enthält die Dialoge für Läufe, Aufträge und Reviews.

`web/production-panel.js` zeigt die Produktionssteuerung aller Sets.
`web/app.js` stellt Navigation, Karten und Produktionspanel denselben
Verbindungsstatus bereit. Die Aktivität gilt nur bei bestehender Verbindung
und einem als online bestätigten Controller als aktuell.

## Kartenstand und Verarbeitung

`card-editions.ts` liest die registrierten Quellen über Git-Objekte, ohne
den Checkout zu wechseln oder fremden TypeScript-Code auszuführen. Ein
Commit wird einmal eingelesen und im Arbeitsspeicher wiederverwendet.
Die Entwicklungsansicht vergleicht die Commits mit der gemeinsamen Basis
und ergänzt offene Fassungen anhand der Set- und Kartenbindung. Ein
Auftrag speichert den gemeinsamen Stand einmal unter seiner Kennung in
`card_editions`. Für Setprüfungen liest `card-editions.ts` auch den
Quellenkatalog und die Fachtexte aus den gebundenen Git-Objekten.
`review-numbers.ts` erstellt die gemeinsame Kartenauswahl, Kostenkurven,
Verteilungen und Vergleichsindizes. Der Start speichert diese zusammen mit
den Texten und ihrem Herkunftsnachweis je Fassung und Set in `meta`.
Die Transaktion umfasst auch die vier Aufgaben. Wiederholungen und
historische Prüfungen verwenden dieselben Unterlagen. Aktuelle Karten
benötigen keinen Import in die Entwurfshistorie.

`review-recommendations.ts` bildet die Empfehlungen aus den angenommenen
Koordinationsberichten abgeschlossener Setprüfungen. Der Index enthält
Kategorie, Lauf, Aufgabe und Position. Der Browser lädt ältere Berichte
erst beim Öffnen. Entscheidungen in `state.recommendationDecisions` binden
Lauf, Aufgabe, Eingabe, Versuch und Befund. `decide_recommendation` setzt
den Bearbeitungsstatus. Mit `recommendationId` speichern `start_basic_design`
und `approve_basic_design_card` die Übergabe zusammen mit dem Folgeauftrag in
derselben Transaktion. Der ursprüngliche Prüfbericht bleibt an seine
Kartenfassung gebunden.

Neue Setberichte enthalten pro Befund `affectedCards`, `comparison` und
`options`. Die geordnete Liste enthält drei Alternativen, bei eindeutigen
Korrekturen bleibt sie leer. `observation` enthält das Urteil, `evidence`
die Begründung. Nur `recommendation` enthält die zur Übergabe bestimmte
Maßnahme samt Begründung. Die Arbeitsansicht ergänzt redaktionelle Fassungen aus
`review-edits.json` neben der lokalen Datenbank. Die Zuordnung läuft über
die vollständige Empfehlungskennung. Maßgeblich für diese Kennung, das
Urteil, die Belege und den Verlauf bleibt der unveränderte Originalbericht.

In der Prüfungsansicht stammen Werte und Regeltexte aus der gebundenen
Katalogabfrage. Erst der Bilddialog lädt über
`/api/review-card/<edition>/<definitionId>.webp` den deutschen Druck.
Der Server liest Bildmanifest und WebP aus demselben Git-Stand wie die
Karte und prüft die Druckkennung. Entwürfe erhalten kein Druckbild.

Der Browser fordert mit `X-Studio-View: workspace` offene Arbeit und
Archivzähler an. `/api/archive` liefert die angeforderte Seite.
`task.activity` bleibt ein gespeichertes Ereignis und erhält eine eigene
Live-Meldung ohne fachliche Revisionsänderung. Im Leerlauf erneuert der
Controller die Besitzbindung. Auch eine allein laufende Setprüfung kann
zwischen Ergebnissen warten, solange weder ein Zeitbudget noch ein
Wiederholungszeitpunkt abgefragt werden muss. Die Vergabe lädt dafür
keine Produktionshistorie. Ergebnisse, Fehler und Befehle wecken die
Vergabe. Laufende Budgets und terminierte Wiederholungen bleiben überwacht.
Bei neuen parallelen Codeaufträgen berücksichtigt der Controller nach der
Auslastung zuerst gemeinsame Quellpfade aus den Umsetzungsberichten, dann
Seite und Kartentyp. Abhängigkeiten, Wiederaufnahme und kombinierte
Prüfungen bleiben verbindlich.

## Führender Phasenablauf

Grunddesign, menschliche Freigabe und Ausarbeitung sind getrennte Stufen.
Grunddesignaufträge binden ein neues Set oder eine feste Auswahl bestehender
Karten mit Direktiven. Drei unabhängige Designperspektiven und anschließende
Konsolidierung entwickeln Arbeitsfassungen iterativ. Arbeitsnamen, grobe
Effekte und vorläufige Werte sind eigene Entwurfsdaten und benötigen keine
vollständigen zweisprachigen Kartenartefakte oder Produktionsreviews.

Die angezeigte Grundentwurfsfassung wird ausschließlich durch eine
ausdrückliche menschliche Entscheidung für ihre konkrete Auswahl zur
Ausarbeitung freigegeben. Agentenannahmen ersetzen diese Entscheidung nicht.
Gezieltes Zurückschicken etwa aller Upgrades eröffnet nur diese Karten neu;
andere Karten und deren Freigaben bleiben erhalten. Revisionen, Direktiven,
Perspektiven und Freigabeumfang bleiben im bestehenden Studio gespeichert.
Die Steuerung und Persistenz verwenden weiter denselben Controller, dieselben
Aufträge und dieselbe SQLite-Datei.

Grunddesignkarten besitzen pro Set und Karten-ID einen gemeinsamen aktuellen
Stand mit Status und Kartenverlauf (`basic-design.cards`). Designaufträge
beschreiben Arbeitsanlässe und können dieselbe Karte betreffen. Der neuere
Auftrag übernimmt die aktuelle Bearbeitung der ausgewählten Karten, während
alle Auftragsverknüpfungen erhalten bleiben. Unveränderte übrige Karten und
deren Freigaben bleiben bestehen. Perspektiven und frühere Runden sind
Arbeitsnachweise und keine konkurrierenden offenen Kartenfassungen.
Die Ansicht zeigt Karten einmal; Aufträge führen Auswahl und Direktiven.
Der Chat ist der primäre Steuerungsweg, Formulare bleiben optional. Details
und die ausdrückliche Übernahme älterer lokaler Aufträge beschreibt der
[Studiovertrag](../../set-design/studio-contract.md#karten-aufträge-und-steuerung).

Ausarbeitung präzisiert den genehmigten Spielansatz zu DE/EN-Karten mit den
nötigen Fachprüfungen. Mechanische Neuentwürfe gehen in die Grunddesignphase
zurück. Bildproduktion, Implementierung und echte Partien bleiben konkrete
Ausführungsaufträge mit eigenen tatsächlich erbrachten Ergebnissen.

Eine einzelne Karte kann direkt mit **Zur Umsetzung freigeben** samt kurzem
verbindlichem Hinweis weitergegeben werden. Ein verknüpfter Folgeauftrag
übernimmt diese eine gemeinsame Karte; unveränderte Geschwisterkarten und
ihre Designrunden bleiben erhalten. Entwurfsfassung und Hinweis gehören zur
selben gebundenen menschlichen Entscheidung. Weitere Freigaben warten während
laufender Arbeit auf den nächsten freien Arbeitsblock; Pause und Fehler
bleiben wirksam. Nach Textausarbeitung und Fachprüfung folgen automatisch
Regelcode, Illustration und Kartenlayout als gebundene Produktionsaufträge.
Ein eigener Checkout, echte fokussierte Prüfungen und die genaue
CardSpec-/Revisionsbindung belegen die Codeübernahme. Das native Bildwerkzeug
erzeugt bei Bedarf eine eigene Illustration; der bestehende Renderer liefert
geprüfte DE/EN-Kartenbilder. Fertige Schritte sind separat an der Karte sichtbar.

Die Ansichten **Grunddesign** und **Umsetzung** filtern denselben Kartenbestand.
Freigabe verschiebt die Karte in die Umsetzung; Wiedereröffnung führt sie
zurück. Fertige Karten behalten dort Verlauf, Bilder und einen Kartenpoollink.
Eine Implementierung bezeichnet geprüften, lokal integrierten und regulär
registrierten Quellcode, keinen Neustart einer bereits laufenden Spielinstanz.

Der ausgewählte Sichtkontext (`basic-design.currentId`) besitzt nicht die
Ausführung. Mehrere unabhängige Kartenaufträge teilen drei Worker. Der
Controller berücksichtigt alle laufenden Kartenblöcke und bevorzugt den mit
weniger laufenden Aufgaben. Freie Plätze werden auch für andere Karten und
vorgemerkte Grunddesignrunden genutzt. Aufgaben, Ergebnisse, Verbrauch,
Produktionsübernahme und Wiederaufnahme bleiben an die jeweilige `runId`
gebunden. Eine Pause oder ein Fehler hält nur diesen Auftrag an; bereits
laufende Worker belegen ihren Platz bis zum Ende. Überlappende laufende
Kartenziele erzeugen `BASIC_DESIGN_CARD_BUSY`. Designrunden verbleiben im
Grunddesign und benötigen weiterhin ihre eigene menschliche Freigabe.

Vor der ersten Codevergabe reserviert der Controller eine eindeutige
Definition-ID anhand des kanonischen CardSpec-Registers und der anderen
Kartenproduktionen. Printing-ID und seitige Sammlernummer werden gleichzeitig
reserviert. Vorhandene registrierte Karten behalten ihre Druckfassung. Der
Produktionsinput und die Übernahme prüfen diese Bindung; voneinander
unabhängige Worker dürfen keine identischen neuen IDs wählen. Die Stufen
Regelcode, Illustration und Layout bleiben innerhalb jeder Karte abhängig.

`production-runtime.ts` betreut Checkout, Tests und Übernahme.
`production-tools-server.mjs` stellt ausschließlich dem freigegebenen
Produktionsclaim die Projektwerkzeuge bereit. Die Lesequelle bleibt getrennt
und unverändert. Die SDK-Konfiguration genehmigt nur diesen gebundenen lokalen
Server für die beauftragte Ausführung; andere MCP-Server und Agentenwerkzeuge
bleiben deaktiviert. Dateizugriffe und Befehle verwenden den zugewiesenen
Checkout; fertige Ergebnisse werden vor der Übernahme erneut gegen die noch
aktive menschliche Freigabe geprüft. Regelcode, Illustration und Layout haben
eigene belegte Ergebnisse. Fehlende Dateien, fehlgeschlagene Prüfungen oder
Git-Konflikte erzeugen eine sichtbare Diagnose.

Die Codeübernahme prüft den Kartenpatch getrennt gegen Arbeitsbaum und Index.
Unabhängige uncommittete Änderungen in anderen Abschnitten derselben Datei
bleiben erhalten und werden nicht mitcommittet. Überlappende Änderungen und
ein bereits belegter Git-Index werden konkret diagnostiziert.

Für diese private Einpersonen-Anwendung gibt es keine zusätzliche
Quarantäne, Veröffentlichungserlaubnis oder Aufnahmeprüfung pro Karte.
Fachliche Reviews benennen Regel-, Balance- und Gestaltungsprobleme und
können eine Überarbeitung verlangen. Sie sind keine technische Sperre für
das normale Implementieren und Erproben eines Entwurfs. Aus einem
erfolgreichen Regeltest folgt weiterhin keine Aussage über die Balance.

## Aktueller Zuschnitt des Arbeitsbereichs

Der Controller führt je Arbeitsbereich einen aktuellen Setauftrag. Seine
kanonischen Kartenrevisionen und Reviews sind über `projectId` gebunden.
Ein weiterer Auftrag kann erst nach Abschluss oder Abbruch des bisherigen
Auftrags angelegt werden. Eine sichtbare Auswahl mehrerer gespeicherter
Setprojekte ist noch nicht vorhanden.

Der Quellenimport ist weiterhin auf die beiden Wartungsfenster-Dokumente
und den Wartungsfenster-Setbrief festgelegt; auch die Bild- und
Implementierungsprojektionen verwenden diesen Setbezug. Die 24 importierten
Vorentwürfe sind deshalb Anregungsquellen dieses Auftrags und noch kein
allgemeiner, frei einem anderen Set zuweisbarer Importbestand. Ein neues
Set benötigt durchgehend auswählbare Bindungen für Brief, Quellen, Karten,
Bilder und Läufe. Die vorhandene Projektbindung allein stellt diese
Bedienung nicht bereit.

`Übernommen` zählt belegte aktive Gerüstplätze des aktuellen Projekts.
Neue Vorschläge und importierte Vorentwürfe besitzen eigene Zähler; die
Summe aller vorgeschlagenen Karten ist nicht die Zielgröße des Sets.
Ein voller Kartenbestand bestätigt weder einen abgeschlossenen Lauf noch
aktuelle Fachprüfungen. Konkrete offene Betriebspunkte stehen im
[Runbook](../../runbooks/set-design-studio.md#bekannte-offene-anzeige--und-nachweispunkte).

## Gemeinsame Informationsgrundlage

Der [Quellenkatalog](card-authoring-sources.json) und der
[gemeinsame Quellenvertrag](card-authoring-context.md) führen dieselben Regeln,
Bild-/Rahmenfestlegungen und Renderquellen für normale Kartenaufträge und
Studioarbeit. Der Quellcheckout führt die fachlichen Inhalte; der
Werkzeugcheckout führt Rollenprofile, Skills, SDK und Controller. Aktuelle
Dokumente werden vollständig und per Hash in die Aufträge gebunden.

## Ziel und Anschluss an den aktuellen Entwurf

Ein kleines Designteam soll über längere Zeit Karten entwerfen, voneinander
unabhängig prüfen, überarbeiten, illustrieren und nach entsprechender
Beauftragung in echten Partien untersuchen können. Seine Ergebnisse müssen
auch nach dem Ende eines Chats, einem Prozessabbruch oder einem Rollenwechsel
verfügbar und überprüfbar bleiben.

Die fachliche Grundlage wird aus dem im [Runbook](../../runbooks/set-design-studio.md)
konfigurierten `SourceRepository` geladen. Dort liegen unter
`docs/architecture/card-rules/` der Setdesign-Rahmen
`custom-expansion-design-framework.md`, die zwölf ersten Pilotkarten in
`wartungsfenster-pilot-card-designs.md` und die zwölf zusätzlichen
Redline-/Override-Funktionsentwürfe in
`maintenance-window-redline-failsafe-card-concepts.md`.
Die eigenen Illustrations- und Layoutstudien liegen im Quellcheckout unter
`docs/ui-designsets/maintenance-window/`. Diese Entwurfsquellen werden
nicht als zweite manuell gepflegte Fassung ins Studio-Checkout kopiert.
Diese 24 ursprünglichen Kandidaten bilden den Ausgangsbestand. Die aktuellen
Kartenfassungen des ungefähr 60 Karten großen Sets werden im Studio geführt;
sie sind nicht durch die ursprünglichen Konzeptdokumente auf 24 begrenzt.

Der gemeinsame Zyklus aus Grundfunktion, Leistungsspitze, Ausfall und Reparatur
ist als Entwurfsbasis bestätigt. Namen, Seitenzuschnitt und einzelne Funktionen
der zusätzlichen Gruppe sind Vorschläge. Der Gesamtauftrag erlaubt die
eigenständige Entwicklung und Erprobung innerhalb seiner Leitplanken.
Bild-, Code- und Spielschritte werden erst über tatsächlich ausführende
Adapter belegt. Die ausdrückliche Freigabe des Grunddesigns ist der
menschliche Übergabepunkt. Zusätzliche Bestätigungen für jeden regulären
Arbeitsschritt innerhalb der freigegebenen Ausarbeitung sind nicht vorgesehen.

Eine neue Umgebung soll diese Grundlagen fortführen. Deutsche und englische
Texte für neue Sets, geringe Merklast, eigenständige Motive und vorhandene
Antwortmöglichkeiten bleiben maßgeblich. Eigennamen können in beiden Sprachen
gleich bleiben. Der Nutzer hat ungefähr 60 Karten mit Spielraum von 50 bis 70
für den gemeinsamen Pool aus Originalset, Proteus und Classic bestätigt.
Die führenden Leitplanken stehen im [Setbrief](../../set-design/sets/maintenance-window/brief.md).
Die [globalen Designvorgaben](../../set-design/knowledge/set-design-defaults.md)
führen die allgemeinen Gestaltungsprofile. Spezifische Setfestlegungen
ersetzen nur die betroffene Defaultvorgabe; die übrigen gelten weiter.

## Empfohlene Systemgrenze

Das Studio besteht aus vier Teilen:

1. **Ein versionierter Wissens- und Entwurfsbestand** enthält Setbrief,
   aktuelle Kartenfassungen, Namensregeln, offene Einwände und geltende
   Entscheidungen.
2. **Ein lokales Steuerprogramm** verwaltet Aufträge, Abhängigkeiten,
   Ressourcen, Wiederanlauf und zulässige Statusübergänge.
3. **Fachagenten in getrennten Sitzungen** bearbeiten begrenzte Aufträge mit
   einem genau gebundenen Eingabestand. Ihre Sitzungen können fortgesetzt oder
   aus dem gespeicherten Arbeitsstand neu aufgebaut werden.
4. **Werkzeugadapter** verbinden Engine, Deckvalidierung, Selbstspiel,
   Evidence-Registry, Illustration und Kartenrendering mit dem Arbeitsprozess.

Das fachliche Wissen liegt in Dokumenten und geprüften Daten. Chatverläufe
helfen beim Arbeiten, besitzen aber keine ausschließliche Steuerungsfunktion.
Eine Rolle kann später von einer neuen Sitzung übernommen werden, ohne
Entscheidungen aus alten Unterhaltungen rekonstruieren zu müssen.

Das Steuerprogramm ist gewöhnlicher, prüfbarer Code. Der Meta-Koordinator ist
ein Agent, der Prioritäten und nächste Schritte vorschlägt. Seine Vorschläge
laufen durch dieselben Status-, Revisions- und Gateprüfungen wie andere
Ergebnisse. Er kann weder einen fehlgeschlagenen Regeltest wegstimmen noch
seine eigenen Abnahmekriterien während eines Bestätigungslaufs lockern.

## Rollen und Entscheidungsrechte

| Rolle                             | Auftrag und besondere Perspektive                                                                        | Ergebnis und Grenze                                                                                                                        |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Studioleitung / Meta-Koordinator  | Setbrief, Setgerüst, Prioritäten, offene Risiken und sinnvolle Arbeitsverteilung zusammenhalten.         | Begründeter Arbeitsplan und integrierter Stand; keine Selbstabnahme eigener Entwürfe.                                                      |
| Designer für Systeme und Deckbau  | Kostenkurven, Deckplätze, Kombinationen, bestehende Strategien und Gegenmittel untersuchen.              | Kartenentwürfe mit Vergleichskarten und überprüfbaren Stärkebehauptungen.                                                                  |
| Designer für Spielerlebnis        | Entscheidungsqualität, Bluff, Rhythmus, Verständlichkeit, Frust und Merklast untersuchen.                | Entwürfe und konkrete Spielsituationen; Aussagen über Spielspaß bleiben bis zu menschlichen Partien Hypothesen.                            |
| Designer für Welt und Setkohärenz | Eigenständigkeit, historische Anschlüsse, Motive und Zusammenhang des gesamten Sets prüfen.              | Entwürfe mit belegten Bezügen; erfindet keine angeblich bestehende Hintergrundgeschichte.                                                  |
| Regelredaktion                    | Timing, Kosten, Ziele, Choices, Kopien, Zonen und vollständige Auflösung prüfen.                         | Präziser Text, Gegenfälle und Regelvotum; offene Widersprüche sperren den Übergang zur Spielabnahme.                                       |
| Balanceprüfung / Gegenentwurf     | Die stärksten missbräuchlichen Kombinationen und gewöhnliche Antworten suchen.                           | Angriffsdecks, Rechenvergleiche und widerlegbare Risikobehauptungen.                                                                       |
| Playtest und Auswertung           | Legale Decks bauen, Versuche planen, echte Partien ausführen und Befunde erklären.                       | Gebundene Decklisten, Testaufträge, Registry-Verweise und Auswertung mit Unsicherheit.                                                     |
| Namensredaktion                   | Englische Titel, Klang, Motivfamilien, Verwechslungsgefahr und Kollisionen prüfen.                       | Titelvorschlag mit Begründung und geprüfter Reichweite der Kollisionssuche.                                                                |
| Art Direction und Illustration    | Bildsprache, Motive, Lesbarkeit, Wiedererkennbarkeit und technische Bildbindung sichern.                 | Art Brief, eigene Illustration und geprüftes Assetmanifest für eine freigegebene Fassung.                                                  |
| Experimentelle Implementierung    | Freigegebene Mechaniken generisch in CardSpec, Engine, Views und gegebenenfalls KI abbilden.             | Spielbarer Prototyp mit passenden Nachweisen innerhalb der bestehenden Owner-Grenzen.                                                      |
| Unabhängige Setabnahme            | Den Gesamtstand gegen Setbrief, Belege und weiterhin nötige Komplexität prüfen.                          | Abnahme oder konkrete Rückgabe; streicht auch einzeln plausible, im Set überflüssige Karten.                                               |
| Umgebungsprüfung und Verbesserung | Zuverlässigkeit, Zusammenarbeit, Monitoring und Aufwand des Studios anhand tatsächlicher Abläufe prüfen. | Belegte Befunde, priorisierte Vorschläge und im vereinbarten Umfang geprüfte Ursachen-Fixes; Änderungen erhalten eine unabhängige Abnahme. |
| Unabhängige Review-Abnahme        | Vorgelegte Ergebnisse gegen Auftrag, Eingabefassung, Quellen und Belege prüfen.                          | Gebundene Annahme oder konkrete Rückgabe an den ursprünglichen Autor; keine Selbstabnahme und keine Produktfreigabe.                       |

Das sind fachliche Rollen, keine Forderung nach dreizehn gleichzeitig laufenden
Prozessen. Rollen mit unterschiedlichen Prüffragen können nacheinander
aktiviert werden. Kritische Abnahmen erhalten einen anderen Bearbeiter als
der zugehörige Entwurf; die unabhängige Setabnahme bleibt von der
Studioleitung getrennt.

Die drei Designer erhalten zunächst denselben Brief und bilden unabhängig
voneinander Vorschläge beziehungsweise Einwände. Erst danach sehen sie die
anderen Begründungen. Anschließend gehört jede Karte genau einem Autor, der
die Rückmeldungen verarbeitet. Unterschiedliche Rollen allein garantieren
keine unabhängigen Erkenntnisse; gemeinsame Modellfehler bleiben möglich.
Messbare Gegenproben und menschliche Rückmeldung sind deshalb eigene Quellen.

Autorenrevisionen und Arbeitspläne erhalten einen eigenen unabhängigen
Inhaltsabnahmeauftrag. Fach- und Gesamtprüfungen stammen bereits von einer
anderen Rolle und Sitzung als der Entwurf; sie werden nach Validierung ihrer
Originalbindung direkt übernommen und erhalten keine weitere Metaabnahme. Eine Rückgabe nennt Schwächen, Belege und
ein überprüfbares Überarbeitungsziel. Sie geht an den ursprünglichen Autor,
der eine neue gebundene Fassung einreicht. Nach höchstens drei erfolglosen
Autorenversuchen eskaliert der Lauf sichtbar. Frühere Abnahmeentscheidungen
bleiben mit ihrer tatsächlichen Fassung nachvollziehbar. Der Abnahmeagent
erzeugt keine unendliche Kette von Abnahmen seiner eigenen Entscheidungen.

Der Nutzer verantwortet Spielvision, grundlegende Scopeentscheidungen und
die abschließende Freigabe. Ein hinreichend konkreter Phasenauftrag erlaubt
autonome Arbeit innerhalb seiner Grenzen, ohne jede Karte einzeln vorzulegen.

## Zusammenarbeit und Gesamtprüfung

Eine Diskussion beginnt mit einem konkreten Gegenstand: Karte und Fassung,
Behauptung, Beleg, Einwand und vorgeschlagene Änderung. Aufgaben wie „noch
einmal alles kritisch betrachten“ werden in benannte Prüffragen aufgeteilt.

Ein Review unterscheidet verbindliche Verletzungen, belegte Risiken,
noch offene Hypothesen und Geschmackspräferenzen. Ein Ausschlussgrund aus
dem Setdesign-Rahmen kann durch Thema, Namen oder Illustration nicht
ausgeglichen werden. Bei kreativen Alternativen entscheidet die Studioleitung
mit Bezug auf den Brief; offene fachliche Risiken bleiben sichtbar.

Nach jeder zusammenhängenden Entwurfsrunde findet eine Gesamtprüfung statt:

- Erzeugt die neue Mechanik tatsächlich andere lohnende Entscheidungen?
- Lassen sich aktive Wirkungen aus Kartenlage und wenigen Markern erkennen?
- Welche Karten erfüllen fast dieselbe Aufgabe und können entfallen?
- Welche Deckideen erhalten Unterstützung und welche gewöhnlichen Antworten
  bleiben gegen sie wirksam?
- Wird eine Karte praktisch zur Pflichtauswahl in vielen fremden Decks?
- Bleiben Korp und Runner eigenständig, ohne unnötige Spiegelkarten?
- Rechtfertigt die zusätzliche Tiefe die gesamte Regel- und Bedienlast?
- Welche Beurteilungen sind durch neue Befunde widerlegt oder veraltet?

Ein Problem darf zur Vereinfachung oder Streichung führen. Die Lösung muss
nicht immer eine weitere Karte, eine weitere Ausnahme oder ein neues
Schlüsselwort sein. Nach einer vorab begrenzten Zahl erfolgloser Überarbeitungen
wird die Karte zurückgestellt oder eine konkrete Richtungsentscheidung
vorbereitet. Das verhindert endlose gegenseitige Reviews.

## Prüfung und Weiterentwicklung der Arbeitsumgebung

Auf Nutzerwunsch erhält das Team einen eigenen Agenten für die Qualität und
Weiterentwicklung des Studios. Die Rolle arbeitet unabhängig vom
Meta-Koordinator und kann auch dessen Aufgabenverteilung, Übergaben und
Entscheidungsabläufe beanstanden. Ihr Auftrag umfasst technische
Zuverlässigkeit, Qualität der Zusammenarbeit und Brauchbarkeit des Leitstands.

Sie untersucht insbesondere:

- verlorene, doppelt vergebene, hängende oder auf veraltete Eingaben gebundene
  Aufgaben sowie Fehler bei Wiederaufnahme und Ergebnisübernahme;
- Rollenlücken, widersprüchliche Aufträge, unklare Übergaben und Reviews,
  deren Begründungen keine überprüfbaren Belege liefern;
- Überarbeitungsschleifen ohne neue Erkenntnisse, wiederholte identische
  Befunde und unnötige Konkurrenz um Dateien oder Rechenressourcen;
- Abweichungen zwischen tatsächlichem Zustand und Anzeige im Leitstand,
  einschließlich irreführender Fortschrittswerte und unbemerkter Wartezustände;
- Aufwand und Verbrauch im Verhältnis zu aktuellen, unabhängig angenommenen
  Ergebnissen sowie Möglichkeiten zur Vereinfachung von Abläufen und Skills;
- fehlendes oder widersprüchliches Wissen und die zuverlässige Rückführung
  bestätigter Erkenntnisse in die führenden Quellen.

Der Controller führt gewöhnliche Zustands- und Heartbeatprüfungen aus. Der
Qualitätsagent wird an abgeschlossenen Arbeitsrunden, bei relevanten
Fehlersignalen oder gezielt durch den Nutzer beauftragt. Er benötigt keine
ständig laufende eigene Modelldiskussion. Sein Prüf- und Verbesserungsaufwand
erhält einen begrenzten Anteil am Laufbudget, damit die Weiterentwicklung der
Umgebung den Setauftrag nicht verdrängt.

Jeder Befund benennt beobachtetes Verhalten, betroffene Aufträge und
Umgebungsrevision, Ursache beziehungsweise offene Ursachenhypothese,
Auswirkung und vorgeschlagene Abhilfe. Die Priorisierung unterscheidet
technische Fehler, Qualitätsprobleme und mögliche Effizienzverbesserungen.
Weniger Laufzeit oder weniger Tokens allein beweisen keine Verbesserung;
erforderliche Prüfqualität und Korrektheit bleiben erhalten.

Im vereinbarten Arbeitsumfang darf der Agent Ursachen-Fixes und Verbesserungen
an Controller, Monitoring, Rollenprofilen, Skills und Werkzeuganbindungen in
einem isolierten Arbeitszweig ausarbeiten und passend prüfen. Die Übernahme
erfolgt durch einen anderen zuständigen Bearbeiter an einem kontrollierten
Integrationspunkt. Auch eine kleine autonome Verbesserung braucht damit keine
Einzelentscheidung des Nutzers, sofern sie vom Phasenauftrag gedeckt ist.
Grundlegende Änderungen an Setzielen, Befugnissen, Budgets oder verbindlichen
Qualitätskriterien werden als begründete Vorschläge vorgelegt.

Aufträge binden die verwendete Umgebungs-, Rollen- und Skillrevision.
Änderungen werden für eine neue Revision vorbereitet und laufenden Aufträgen
nicht unbemerkt untergeschoben. Nach der Übernahme werden betroffene Aufträge
und Nachweise ausdrücklich auf weitere Gültigkeit geprüft. Der Agent nimmt
seine eigenen Änderungen nicht selbst ab, lockert keine fehlgeschlagenen
Gates und behebt Ursachen ohne stille Ersatzpfade. Ein Fehler in einer
Selbstspielauswertung bleibt beim zuständigen Evidence-Owner; das Studio
führt dafür keine konkurrierende Ergebniswahrheit ein.

Der Leitstand zeigt eine eigene Ansicht für Studioqualität: offene Befunde,
Priorität, verantwortlichen Bearbeiter, Verbesserungsvorschlag,
Umsetzungsstand und Nachweis der Wirkung. Bestätigte Erkenntnisse werden in
aktuelle Verträge, Runbooks oder Skills zurückgeführt. Erledigte Einzelreviews
und ersetzte Vorschläge folgen der bestehenden Current-State-Retention.

## Kartenstand und Qualitätsnachweise

Jeder Kandidat braucht eine stabile redaktionelle ID und eine aktuelle
Fassung. Sein Dossier erweitert die Unterlagen aus dem Setdesign-Rahmen um:

- zugehörigen Platz im Setgerüst und verantwortlichen Autor;
- deutsche und englische Textfassungen einschließlich geführter Untertitel,
  Namensbegründung und aktueller Kollisionsprüfung; Eigennamen dürfen gleich bleiben;
- bestätigte Anforderungen, offene Behauptungen und nicht erfüllte Kriterien;
- unabhängige Reviews mit Eingabefassung und Belegen;
- Bindungen an Mechanikvertrag, CardSpec, Decklisten, Quell- und KI-Stand;
- Art Brief und Assetverweise, sobald diese Phase beauftragt ist;
- nächsten konkreten Prüfschritt und dessen Abnahmebedingung.

Ein einziger Fortschrittswert genügt nicht. Entwurf, Regelpräzision,
Implementierung, KI-Nutzbarkeit, Balance, Name und Illustration haben getrennte
Prüfstände. Ein Wert wie `bestanden`, `offen`, `fehlgeschlagen`, `nicht
aussagekräftig` oder `veraltet` benennt zusätzlich den Beleg beziehungsweise
die noch fehlende Arbeit. Eine ausgelassene Prüfung braucht einen fachlichen
Grund. Ein schönes Bild bedeutet keine spielerische Abnahme.

Ein typischer Ablauf ist:

```mermaid
flowchart LR
    B[Setbrief und Setgerüst] --> D[Drei unabhängige Designperspektiven]
    D --> R[Regeln, Gegenmittel, Komplexität und Namen]
    R --> K[Überarbeiteter Kandidat]
    K --> P[Beauftragter spielbarer Prototyp]
    K --> A[Beauftragte Illustration]
    P --> T[Echte Tests und Auswertung]
    T --> S[Unabhängige Gesamtprüfung]
    A --> S
    S --> F[Vorlage zur Nutzerabnahme]
    S --> D
```

Für frühe Partien genügen funktionale Testkarten. Illustrationen können nach
der ersten Funktions-, Namens- und Regelprüfung parallel entstehen, wenn dies
beauftragt ist und ihr Motiv hinreichend stabil ist. Sie müssen nicht auf
jedes abschließende Balancing warten. Ihre Kosten begründen keinen Anspruch,
einen schwachen Entwurf zu behalten.

Prüfungen werden an ihre tatsächlichen Eingaben gebunden. Eine Regeländerung
entwertet betroffene Regel-, Ausführungs- und Balancenachweise. Eine reine
Namensänderung verlangt eine erneute Namens- und Darstellungsprüfung und
entwertet nicht automatisch einen mechanisch unveränderten Spielversuch.
Änderungen am gemeinsamen Mechanikvertrag erfassen alle abhängigen Karten.
Der Lauf speichert die vollständigen Bindungen; die erneute Prüfung richtet
sich nach den betroffenen Abhängigkeiten.

### Externe native Implementierungsnachweise

Der Betreiber kann unabhängig geprüfte Native-Prototypen aus isolierten
Entwicklungsbereichen im Studio anzeigen. Der Importowner ist
`externalCardEvidence` mit `native-card-evidence.ts`. Neben direkt lesbaren
lokalen Testset-Quellen unterstützt er ausdrücklich gebundene Native-Exporte;
eine ungültige Native-Bindung weicht nicht auf den lokalen Quellenleser aus.

Ein Native-Export enthält die echte aufgelöste CardSpec, ihre normale
PublicView, den nativen `cardRulesFingerprint`, einen SHA256 der vollständigen
Mechanikbytes und den vollständigen Anzeigedatensatz. Letzterer umfasst
Kartenrevision, technische Prüfungen, gegebenenfalls abgeschlossene Partien
und Einschränkungen. Der erzeugende Testcode, die physischen Modulbytes und
das eingefrorene Spielquellenmanifest liegen hashgebunden neben dem Export.
Das Manifest muss die tatsächlich verwendete Quelldatei mit Hash und Länge
enthalten. Testsetaktivierung und lokale KI-Zulassung erweitern keine
produktiven Freigaben.

Eine separate, angenommene Exportprüfung bindet exakt diesen Snapshot,
Quellencommit, Manifesthash, Archivhash und die mechanischen Fingerprints.
Autor und Abnehmer sind verschieden. Der native Prüfer verantwortet die
Quellarchiv-, Ausführungs- und Ergebnisprüfung; der Studioimport führt weder
CardSpecs noch Exporte aus. Er prüft die lokalen Dateibytes, Quellzugehörigkeit,
Peerbindung und exakte DE-/EN-/Header-/Studio-Provenienz gegen die gespeicherte
Entwurfsrevision. Seine Dateiverweise bleiben auf reguläre Dateien im
Nachweisverzeichnis beschränkt. Fehlende oder geänderte Bindungen scheitern
sichtbar. Hashes sind lokale Nachweisbindungen, keine digitale Identitätsprüfung
eines externen Abnehmers.

Eine Darstellung als implementiert oder mit abgeschlossenen Partien versehen
ist keine automatische Regel-, Nutzungs-, Balance- oder Poolfreigabe. Partien
ohne tatsächlichen Karteneinsatz nennen diese Grenze ausdrücklich. Ein
fehlgeschlagener Lauf erhält keinen abgeschlossenen Spielnachweis.

## Echte Spieltests und ihre Aussagekraft

Nicht implementierte Kartentexte sind für die Rules Engine nicht spielbar.
Agenten können dazu Rechenbeispiele, hypothetische Züge und Deckideen liefern;
diese Ergebnisse werden als Theorie gekennzeichnet. Tatsächliche Spieltests
setzen freigegebene CardSpecs, die nötige generische Ausführung und gültige
LegalActions voraus. Es gibt keine improvisierte zweite Regelausführung im
Designerchat.

Die Testfolge übernimmt den bestehenden
Balancingrahmen im gebundenen `SourceRepository`
(`custom-expansion-design-framework.md`, Abschnitt „Belastbare Balancingvergleiche“):

1. Gezielte Regel- und Mechanikstellungen prüfen Kosten, Timing, Kopien,
   Zustandswechsel, Verlassen des Spiels, Informationsschutz und Schleifen.
2. Fähigkeitsprüfungen belegen, dass die KI die neue Entscheidung tatsächlich
   nutzen und beantworten kann. Eine nicht verstandene Karte wird in ihrer
   Stärke als noch nicht bewertbar geführt.
3. Legale Trägerdecks und gezielte Angriffsdecks untersuchen die vorgesehenen
   Anwendungen und ihre Gegenmittel.
4. Alte und neue Karten werden auf beiden Seiten getrennt verglichen:
   Alt gegen Alt, neue Korp gegen alten Runner, alte Korp gegen neuen Runner
   und beide neuen Hälften gegeneinander.
5. Entwicklungsseeds dienen zur Suche; zuvor unberührte Bestätigungsseeds
   prüfen die festgelegten Aussagen. Kontroll- und Kandidatenläufe verwenden
   denselben KI-Stand und einen vergleichbaren Deckbauaufwand.
6. Menschliche Partien ergänzen Verständnis, Bluff, Frust und Spielspaß.
   Ohne diese Rückmeldung bleibt dieser Teil der Abnahme offen.

Siegquoten werden zusammen mit Gelegenheit, Einsatz, Wirkung und
Gegenspiel gelesen. Technische Abbrüche und Aktionsgrenzen bleiben eigene
Diagnosen. Die Grenze zulässiger Stärkezuwächse und die nötige Evidenz werden
vor dem Bestätigungslauf festgelegt. Eine pauschale Zielquote von 50 Prozent
ist keine ausreichende Balanceprüfung.

Die [Selbstspiel-Evidence-Registry](../../runbooks/ai-selfplay-evidence-registry.md)
bleibt die einzige operative Ablage der Selbstspielergebnisse. Das Studio
speichert Verweise und Aufgabenstatus, keine konkurrierende Ergebnisdatenbank.
Paarungs- und Selbstspielberichte gehören lokal nach `docs/Berichte/`; ein
Mailversand entsteht daraus nicht.

Designer und Auswerter dürfen privilegiert vollständige Testverläufe
analysieren. Die tatsächlich spielenden KIs erhalten weiterhin ausschließlich
ihre zulässigen Informationen. Ein Testagent darf keine vorberechneten
Entscheidungen aus der vollständigen gegnerischen Hand einspeisen.

Engine-, Replay-, StateHash-, Zufalls- und Hidden-Info-Verträge bleiben
unverändert bindend. Vor jeder produktiven KI-Verhaltensänderung gilt der
[KI-Architektur-Preflight](../../../packages/ai/AGENTS.md). Testbefunde führen
zu Ursachenbehebung im verantwortlichen Owner, zu einem geänderten Entwurf
oder zur Streichung; fehlende Fähigkeiten werden nicht durch Fallbacks kaschiert.

## Monitoring und Eingriffe

Für den Nutzer wird eine lokale Verwaltungsoberfläche im Browser empfohlen.
Sie zeigt den Studiostand unabhängig davon, welche Agentensitzung gerade
geöffnet ist. Firefox bleibt der vorgesehene Browser. Die Oberfläche ist ein
implementierter Teil des ersten lokalen Studioausbaus.

| Ansicht                     | Sichtbare Informationen                                                                                                                                   |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leitstand                   | Aktueller Lauf, beauftragte Phase, letzte Aktualisierung, aktive und wartende Aufgaben, offene Entscheidungen, aktuelle Prüfzähler und Verbrauch.         |
| Team                        | Rolle, konkreter Auftrag, betroffene Karte und Fassung, Laufzeit, letzter Heartbeat, letzte beobachtete Aktivität und letzter bestätigter Arbeitsschritt. |
| Kartenübersicht             | Filterbare Galerie mit getrennten Ständen für Entwurf, Regeln, Name, Implementierung, KI-Nutzbarkeit, Balance und Illustration.                           |
| Kartenakte                  | Aktuelle Regeln und Werte, konkrete Änderungen zur vorherigen Fassung, Reviewargumente, Gegenargumente, Entscheidung, Belege und nächste Aufgabe.         |
| Playtests                   | Deck- und Kartenfassungen, KI-Stand, Versuchsplan, laufende und abgeschlossene Partien, technische Abbrüche, Auswertung und Replay-/Registry-Verweise.    |
| Entscheidungen und Probleme | Offene Einwände, Sperrgründe, zurückgegebene Karten, fällige Nutzerentscheidungen und wiederholt erfolglose Überarbeitungen.                              |
| Studioqualität              | Befunde zur Umgebung und Zusammenarbeit, priorisierte Verbesserungsvorschläge, laufende Korrekturen und Nachweise ihrer Wirkung.                          |

Die Übersicht zählt konkrete aktuelle Nachweise, etwa Regelreviews für die
gegenwärtige Kartenfassung. Ein neu vorgeschlagener Kandidat oder eine
entwertete Prüfung verändert den Nenner beziehungsweise Prüfstand sichtbar.
Eine pauschale Prozentanzeige für das kreative Gesamtziel wird nicht aus der
Zahl erledigter Aufgaben abgeleitet. Der Nutzer kann zwischen zuletzt
eingereichtem Vorschlag und tatsächlich angenommenem Kartenstand unterscheiden.

Eine Rolle kann zu einem Auftrag mehrere Sitzungen oder Versuche besitzen.
Die Teamansicht bindet deshalb jede Aktivität an Lauf, Task-ID, Versuch und
Eingabefassung. Sie unterscheidet den zuletzt gespeicherten Zustand von einer
frischen Laufzeitmeldung. Ein Heartbeat bestätigt Prozessverfügbarkeit; er
ist kein Beleg für inhaltlichen Fortschritt. Fehlende Zwischenmeldungen eines
noch laufenden Modell- oder Testaufrufs beweisen umgekehrt keinen Stillstand.
Ungewöhnliche Laufzeiten werden anhand des Aufgabentyps zur Prüfung markiert.

Der Verlauf zeigt beobachtbare Aktionen, ausdrücklich ausgegebene
Arbeitszusammenfassungen, Prüfungen und Ergebnisse. Begründungen entstehen als
Review- und Entscheidungsartefakte. Für die Monitoringfunktion wird weder ein
vollständiger interner Gedankenstrom vorausgesetzt noch eine nicht vorhandene
Sitzungseinsicht behauptet.

Kommentare werden mit ihrem Karten- oder Setbezug gespeichert. Sie ändern
derzeit keinen laufenden Auftrag und werden noch nicht automatisch als
Richtungsvorgabe an den Koordinator weitergegeben. Für einen verbindlichen
Eingriff übernimmt die Chatleitung den Kommentar in eine ausdrücklich
gebundene Aufgaben- oder Briefänderung. Folgende weitere Eingriffe sind
vorgesehen:

- Eine Karte zurückstellen, eine gezielte Überarbeitung verlangen oder eine
  vorgeschlagene Fassung im vereinbarten Umfang annehmen.
- Prioritäten oder den Setbrief ändern; betroffene laufende Aufträge und
  Nachweise werden ausdrücklich auf ihre Gültigkeit geprüft.
- Neue Aufträge pausieren und aktive Arbeit an einem sicheren Übergabepunkt
  auslaufen lassen. Ein sofortiger Abbruch ist ein eigener Befehl mit klarer
  Kennzeichnung noch unvollständiger Arbeit.
- Den Lauf aus dem gespeicherten Stand fortsetzen oder seine Grenzen bewusst
  anpassen. Ein Klick darf keine fachlich erforderliche Prüfung als bestanden
  markieren oder einen ungeprüften Entwurf in den normalen Kartenpool übernehmen.

Alle Änderungen gehen als Befehle durch den Controller und dessen
Revisionsprüfung. Das Dashboard ist eine Projektion derselben Zustände und
Ergebnisse, keine zweite manuell gepflegte Wahrheit. Eine kurze lesbare
Statusausgabe aus derselben Quelle kann zusätzlich im Terminal und für
Statusabfragen des Koordinators bereitgestellt werden.

Benachrichtigungen konzentrieren sich auf erreichte Meilensteine, konkrete
Nutzerentscheidungen, relevante Fehler und erreichte Laufgrenzen. Normale
Einzelaktionen bleiben im Verlauf. Die Integration der Benachrichtigungen
in den tatsächlichen Ausführungspfad ist vor einem unbeaufsichtigten Lauf
zu prüfen; ein externer SDK-Prozess erzeugt nicht allein durch seine Existenz
die vollständige Aktivitätsanzeige der Desktop-App.

Das Studio-Monitoring ist eine privilegierte lokale Entwicklungs- und
Analysefläche. Sein Zugriff folgt einer ausdrücklich geprüften lokalen
Verwaltungsgrenze. Optionaler LAN-Zugriff bindet eine tatsächliche private
Schnittstelle, Subnetz, Host und Origin. Geräte im freigegebenen Heimnetz
öffnen das Studio direkt; ihre Browsersitzung mit CSRF-Kennung entsteht
automatisch. Eine Kopplung oder Zugangscode-Eingabe ist nicht vorgesehen.
Der konkrete Start- und Sitzungsvertrag steht im
[Runbook](../../runbooks/set-design-studio.md#zugriff-vom-handy-im-heimnetz).
Private Testdaten, vollständige Analysen und interne
Agentenartefakte werden nicht Teil der normalen Spieler-, Zuschauer- oder
öffentlichen Replay-Oberflächen. Gespeicherte Playtest-Sichtbarkeit ändert
weiterhin nicht die zulässigen Eingaben der spielenden KI.

## Technischer Aufbau für längere Läufe

Für die erste Umsetzung wird ein schlankes lokales Steuerprogramm in
TypeScript mit dem Codex SDK empfohlen. Das SDK kann Sitzungen beginnen,
fortsetzen und anhand ihrer ID wieder aufnehmen. Es liefert damit einen
Baustein für die Agentenausführung; Queue, Fachzustände und Wiederanlauf des
Studios müssen zusätzlich implementiert werden.
Quelle: [Codex SDK](https://learn.chatgpt.com/docs/codex-sdk).

Für einen späteren eigenen interaktiven Client mit detailliertem
Ereignisstrom und Genehmigungsdialogen kommt der App Server infrage.
Für den ersten auftragsorientierten Controller reicht die SDK-Anbindung.
Quelle: [Codex App Server](https://learn.chatgpt.com/docs/app-server).

Der Controller braucht mindestens:

- eine persistente Auftragsqueue mit Abhängigkeiten und getrennten Zuständen
  für wartend, ausführbar, laufend, eingereicht, angenommen und gescheitert;
- atomare Claims mit Lease, Heartbeat und einem Versuchstoken, das verspätete
  Ergebnisse eines überholten Workers zuverlässig zurückweist;
- begrenzte Arbeitspakete mit Eingaberevision, erlaubtem Schreibbereich,
  erwarteter Ausgabe, Abnahmekriterien und Ressourcenbudget;
- strukturierte, schema-validierte Ergebnisse mit Task-ID, Versuchstoken,
  Eingabebindung, Befunden und Artefaktverweisen;
- eine serielle Annahme und Integration: erneutes Einreichen desselben
  Ergebnisses darf keine zweite Zustandsänderung auslösen;
- gespeicherte Sitzungs-IDs als Fortsetzungshilfe und einen expliziten
  Wiederanlauf aus Dossier, Auftrag und letzter bestätigter Eingabe;
- getrennte Grenzen für Agentenparallelität, lokale Rechenlast,
  Bildgenerierung, Laufzeit und Verbrauch;
- Statusanzeige, Pause, Abbruch und Wiederaufnahme auf Basis gespeicherter
  Zustände sowie eine Prüfung hängender oder widersprüchlicher Aufträge.

Mehrere Designer dürfen Vorschläge parallel einreichen. Kanonische
Kartenstände werden jeweils durch einen Integrationsowner verändert.
Reviewer schreiben ihre eigenen Befunde und ändern nicht nebenbei die von
ihnen geprüfte Karte. Technische Schreibgrenzen müssen über isolierte
Arbeitsbereiche und die verfügbare Ausführungsumgebung abgesichert werden;
ein Rollenprompt allein erzwingt keine Dateiberechtigungen.

Bei einem Neustart werden offene Claims und der tatsächliche Prozessstand
geprüft. Bereits bestätigte Ergebnisse bleiben bestätigt; unklare oder
unvollständige Ergebnisse werden nicht als Erfolg behandelt. Begrenzte
Wiederholungen sind für diagnostizierte vorübergehende Infrastrukturfehler
möglich. Fachliche Fehlschläge erzeugen konkrete Überarbeitungsaufträge.
Fehlende Daten und widersprüchliche Bindungen scheitern sichtbar und fail-closed.

Ein späterer Laufauftrag bindet Ziel, erlaubte Phasen, Änderungsrechte,
Prüfkriterien, verfügbare Werkzeuge und Budgets. Vor jeder neuen Aufgabe prüft
der Controller, ob dafür noch Spielraum besteht. Aktive Aufgaben und
Verbrauchsmessung werden berücksichtigt; harte Verbrauchsgrenzen dürfen erst
zugesagt werden, wenn ihre Durchsetzung im konkreten Ausführungspfad geprüft ist.

Für mehrtägige lokale Arbeit muss der Ausführungsrechner samt erforderlicher
Laufzeit verfügbar bleiben. Ein dauerhaft verfügbarer separater Host ist
eine mögliche spätere Betriebsform. Wiederaufnahme nach Unterbrechung ist
ein eigener Nachweis, keine angenommene Eigenschaft eines langen Prompts.
Für einen unbeaufsichtigten Betrieb gehört außerdem ein Prozesswächter mit
begrenzter Neustartpolitik zum Aufbau. Er startet den Controller nach einem
technischen Ausfall erneut; dieser prüft anschließend den gespeicherten
Auftragsstand. Eine ausdrückliche Pause, ein verbrauchtes Budget oder eine
ausstehende Nutzerentscheidung dürfen durch den Neustart nicht aufgehoben
werden. Solche Zustände erscheinen mit konkretem Grund in der Statusanzeige.

Die im Chat angezeigten nativen Unteragenten unterstützen den Studioaufbau
und begrenzte Umsetzungs- oder Prüfaufträge. In der hier geprüften Sitzung
stehen vier solcher Agentenplätze einschließlich Hauptagent bereit. Die
Studioworker sind dagegen eigene, vom lokalen Controller gestartete
Codex-SDK-Sitzungen. Sie belegen keine dieser Chat-Unteragentenplätze und
können bei laufendem Rechner und Controller nach Ende des Chats
weiterarbeiten. Ihr eigener aktueller Pool erlaubt höchstens sechs parallele
Aufträge. Gemeinsame Nutzungs- und technische Grenzen gelten weiterhin.
Fachrollen laufen bei Bedarf in mehreren Wellen; Rollenanzahl, Sitzungsanzahl
und gleichzeitige Ausführung bleiben unterscheidbar.

## Werkzeuge, Isolation und Autorität der Quellen

Vor dem ersten längeren Lauf ist im tatsächlichen Workerpfad zu prüfen:
Authentifizierung, Modellzugriff, erlaubte Parallelität, strukturierte
Ausgaben, Sitzungsfortsetzung, Dateizugriff, Prozessabbruch und benötigte
Bildwerkzeuge. Die im Desktopchat sichtbaren Werkzeuge sind kein Beleg, dass
ein separat gestarteter SDK-Worker dieselben Apps und Bildfunktionen besitzt.
Eine nicht verfügbare Fähigkeit wird als fehlend ausgewiesen.

Tests verwenden die vorhandenen Engine- und Selbstspielwerkzeuge. Agenten
führen Versuchsplanung und Analyse aus; die Spielzüge entstehen durch die
normale Engine-/KI-Integration. Dafür benötigt nicht jede Rolle einen Browser.
Für technische Änderungen arbeiten Worker in eigenen Branches und Worktrees;
ihre Integration bleibt seriell. Ein reiner Textreview benötigt keinen
eigenen laufenden Spielserver.

Worktree-Server erhalten freie eigene Ports und getrennte SQLite-Dateien.
Die Standardports 3100 und 8787 sowie die laufende Hauptinstanz bleiben dem
primären Checkout vorbehalten. Startpfad, Tests, lokale Isolation und
Prozesseigentum folgen dem [Projektvertrag](../../../AGENTS.md).

Ein Laufmanifest bindet außerdem den tatsächlich gelesenen Inhalt seiner
Quellen. Ein Git-Commit allein genügt bei vorhandenen uncommitteten oder
unversionierten Entwurfsdateien nicht. Solche Eingaben müssen ausdrücklich
einbezogen und per Inhalt gebunden sein. Ein fremder Arbeitsstand wird dabei
weder überschrieben noch stillschweigend als eigener Integrationsstand ausgegeben.

Für Karten gilt eine eindeutige Autorenquelle:

- Im heutigen Entwurfsstand führen die vorhandenen Kartendokumente.
- Bei einer späteren strukturierten Entwurfsverwaltung wird die Autorenquelle
  einmalig umgestellt; daraus erzeugte Tabellen und Kartenseiten sind Ausgaben.
  Zwei unabhängig gepflegte vollständige Regeltexte entstehen nicht.
- Bei implementierten Karten besitzt CardSpec die kartenspezifischen Regeln
  und Projektionen. Das Dossier hält Zweck, Einwände und Evidenzverweise.
- Illustration, Rahmen und gesetzte Beschriftung bleiben getrennt. Die
  bestehende Maintenance-Window-Studie bietet bereits Assetbindungen,
  Prüfsummen, Prompts und ein Rendering aus der Entwurfsquelle.

Eigene Bilder und Rahmen folgen weiterhin dem Asset-/Rechts-Gate. Eine lokale
Namenskollisionsprüfung ist keine weltweite Titel- oder Markenfreigabe.

## Ablage, Rollenprofile und Skills

Der erste Ausbau verwendet folgende Struktur. Kartendossiers als eigenständige
strukturierte Autorenquelle bleiben ein späterer Schritt; aktuell werden
Quellsnapshots und Änderungsvorschläge klar getrennt gespeichert.

```text
docs/architecture/card-rules/set-design-agent-studio.md  Architekturvorschlag
docs/set-design/README.md                              Einstieg und Zuständigkeiten
docs/set-design/AGENTS.md                              kurze lokale Arbeitsregeln
docs/set-design/knowledge/                             aktuelles Designwissen
docs/set-design/sets/maintenance-window/                Brief, Setgerüst, Dossiers
.codex/agents/netgrid-set-*.toml                        ausführbare Rollenprofile
.agents/skills/netgrid-set-*/SKILL.md                   wiederverwendbare Abläufe
studio/app/                               Controller, Schemas, Adapter
data/local/set-design-studio/studio.sqlite             lokaler Auftragszustand
docs/ui-designsets/maintenance-window/                  bestehende eigene Gestaltung
docs/Berichte/                                         lokale Spielberichte
```

Rollenprofile beschreiben Perspektive, Verantwortung und erlaubte Werkzeuge.
Skills beschreiben wiederholbare Tätigkeiten wie Kartenentwurf, Regelreview,
Namensprüfung, Versuchsplanung oder Art Brief. Gemeinsame Regeln werden
referenziert und nicht in jedes Profil kopiert. Die vorhandenen
`agents/*.md` sind fachliche Rollenhinweise; allein durch ihre Existenz
entstehen keine ausführenden Agenten.
Eine `AGENTS.md` unter `docs/set-design/` gilt für ihren Verzeichnisbereich.
Worker, die in anderen Bereichen arbeiten, erhalten den verbindlichen
Studiovertrag deshalb zusätzlich ausdrücklich als zu lesende Auftragsquelle.
Studiointerne Delegation wird in diesen Aufträgen gezielt erlaubt; daraus
entsteht keine allgemeine Delegationspflicht für andere NETGRID-Arbeit.

Codex unterstützt projektbezogene benutzerdefinierte Agentenprofile unter
`.codex/agents/`. Deren Einstellungen und Verfügbarkeit müssen zum verwendeten
Client passen. Quelle:
[Subagenten und eigene Rollenprofile](https://learn.chatgpt.com/docs/agent-configuration/subagents).
Der Controller lädt die Rollenprofile selbst und übergibt ihre Modell- und
Reasoningwerte ausdrücklich an getrennte SDK-Sitzungen. Er prüft die Werte
gegen den Clientkatalog und anschließend gegen die tatsächlich beobachteten
Sitzungsmetadaten. Der [Betriebsvertrag](../../runbooks/set-design-studio.md)
führt den aktuellen Zuschnitt.

Für neue Sets werden DE und EN von Anfang an getrennt geführt und auf dieselbe
Mechanik geprüft. Fehlende Fassungen bleiben ausdrücklich offen; eine Sprache
ersetzt keine fehlende andere. Die spätere Spieleransicht folgt ihrer
Oberflächensprache. Alte Sets werden in diesem Auftrag nicht übersetzt.

Wiederverwendbares Wissen unterscheidet verbindliche Entscheidungen,
beobachtete Muster und offene Hypothesen. Eine Regel erhält Quelle,
Geltungsbereich, Begründung und gegebenenfalls eine Bedingung für ihre
erneute Prüfung. Die gemeinsame DE/EN-Vorgabe ist vereinbart, während eine
Motivfamilie im Bestand zunächst nur eine Beobachtung ist.

Die Namensredaktion pflegt ein aktuelles Vokabular und prüft gegen Registry
und Kandidatenpool, einschließlich leicht verwechselbarer Varianten.
Sie beurteilt außerdem Bedeutung, idiomatisches Englisch, Klang, Motiv und
Eignung für den Kartentyp. Die Präferenz für als Programme, Wesen, Rätsel
oder Hindernisse vorstellbare ICE folgt dem Setdesign-Rahmen. Ihr Titel
muss die Regelwirkung nicht nacherzählen. Prozessbezeichnungen passen dort
eher zu Operationen.
Die Weltperspektive hält belegte Anschlüsse und neu vorgeschlagene Motive
auseinander. Die Komplexitätsprüfung bewertet sowohl einzelne Karten als
auch gleichzeitig aktive Wirkungen des Sets.

Neue allgemeine Regeln werden aus einem benannten Befund abgeleitet,
gegenprüft und vom zuständigen Owner übernommen. Der Meta-Koordinator darf
Grundannahmen nicht allein zur Erleichterung seines Abschlusses ändern.
Gültige Erkenntnisse in die führenden Dokumente übernehmen. Erledigte
Reviews, ersetzte Entwürfe und Rohlogs erst nach Referenzprüfung und
ausdrücklicher Löschfreigabe für den betroffenen Umfang entfernen.
Aktuelle Nachweise, Registry und erforderliche Backups gemäß
[Aufbewahrungsrichtlinie](../../decisions/documentation-retention.md) erhalten.

## Dauerhafter Auftrag und Ausführungsumfang

`set-project.ts` hält Setauftrag, Slotgerüst, Kartenrevisionen und explizite
Designentscheidungen in derselben lokalen Datenbank. `workflow.ts` definiert
begrenzte Autorenpakete, Fachprüfungen, offene Befunde und Folgepläne. Der
bestehende Controller führt diese Arbeit über mehrere Läufe aus. Eine
unabhängige Prüfleistungsannahme und eine Inhaltsübernahme sind verschiedene
Entscheidungen. Autor, Abnehmer, Originalinput und Revisionshash bleiben
gebunden; eine Kartenübernahme öffnet keine Produktgates.

Nach der gemeinsamen Übernahme einer Runde plant der Koordinator gegen den
neuen Stand. Ein unabhängig angenommener Plan bindet seine expliziten
Kartenziele im kanonischen Planvertrag. Checkpoint, Folgerunde und Aufgaben
werden atomar angelegt; Wiederholung erzeugt keine zweite Vergabe. Konkrete
Rückgaben führen zu einer neuen Autorenfassung. Ein positiver Teilreview
schließt keine unpassenden älteren Einwände. Lösungen brauchen eigene
Belege gegen den tatsächlich betroffenen aktuellen Stand.

Der Meilenstein `design_ready` bezeichnet einen vollständigen theoretischen
Entwurf mit aktuellen Regel-/DEEN-, Namens- und theoretischen Balanceprüfungen
je Kartenrevision sowie einer unabhängigen Gesamtprüfung. Bilder, ausführende
CardSpec-/Enginearbeit und tatsächliche Partien sind weitere Adapterstufen
des übergeordneten Auftrags. Die [normale Setintegration](maintenance-window-pilot-contract.md)
führt die implementierten Karten im regulären Katalog, Deckbau und Spiel;
der native Nachweispfad liegt außerhalb der lesenden Studioworker.

Das Studio weist für jede Stufe die tatsächlich vorhandenen Fähigkeiten und
Nachweise aus. Rechner und Controller müssen für die fortlaufende Arbeit
laufen; nach einem Neustart bleibt der Auftrag zur bewussten Wiederaufnahme
pausiert. Der Nutzer hat das verfügbare Kontingent für die Arbeit freigegeben.
Eine technische Einzelantwortgrenze, fachlicher Fortschritt und verbleibendes
Kontingent sind verschiedene Größen. Verstrichene Zeit oder die Zahl erzeugter
Karten bilden kein Abnahmekriterium.
