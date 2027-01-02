# Engine-Architektur

Stand: 2027-01-01

Dieser Ordner enthält die aktuellen Architektur- und Strukturverträge der NETGRID Rules Engine. Abgeschlossene Arbeiten bleiben über Git nachvollziehbar.

## Proper Engine

Die [Gesamtbilanz nach U62](proper-engine.md#gesamtbilanz-nach-u62)
beschreibt die Erstprüfung, den aktuellen Bestand, gemeinsame
Regelfunktionen und gemessene Einsparungen. [U61 und U62](proper-engine.md#lokale-abnahme-von-u61-und-u62)
beheben Abbrüche der Korp-Planung nach Edgerunner und der
Wartungsvorschau bei zwei überlasteten Zielen. Die
[weitere Planung](proper-engine.md#verbleibende-optimierungspotenziale)
trennt den KI-Importzyklus U63 von den nächsten Gegenproben und
möglichen Vereinfachungen beim Aufbau von Optionen und Reparaturfolgen.

Die [Zugarchitektur](turn-runtime-architecture.md) beschreibt unter anderem
gebundene Aktionen und die Rückgabe installierter Programme. Die
[Runarchitektur](run-runtime-architecture.md#öffentliche-vorschau-einer-umleitung)
erklärt, welche Fortbeschränkungen die Vorschau einer Umleitung berücksichtigt.

## Project Lion

- **Wer darf was sehen und entscheiden?** Die [Spielerisolation](player-contract.md) trennt Anzeige, Bedienung und KI von der Regelprüfung. Auch eine Vorschau darf keine verdeckte Reaktion verraten.
- **Was läuft nach einer Antwort weiter?** Die [Stapelverarbeitung](execution-stack.md) beschreibt die Rückkehr zur unterbrochenen Aktion, die [Grenzen der Verschachtelung](execution-stack.md#grenzen-der-verschachtelung) und den Unterschied zu Warteschlangen und Spielphasen.

## Führende Architektur

1. `../central-card-specification-and-registry-target-state-2026-08-09.md`
   - kanonische CardSpec-Architektur und Trennung von Public-, Engine-, Planning- und Editor-Sichten
2. `card-registry-architecture.md`
   - aktuelle Engine-Registry- und Coverage-Grenze auf Basis der CardSpec-Projektionen
3. `ability-contract-structure.md`
   - deklarative Ability-, Effect-, Modifier- und Domain-Vertragsfamilien
4. `runtime-port-architecture.md`
   - statisch typisierte Engine-Runtime-Komposition und Portgrenzen
5. `turn-runtime-architecture.md`
   - Turn-Zustandsmaschinen und deren Modulgrenzen
6. `run-runtime-architecture.md`
   - Run-, Window-, Successful-Run- und Cleanup-Grenzen
7. `access-runtime-architecture.md`
   - Breach-, Access-, Hidden-Info- und Access-Effect-Grenzen
8. `damage-runtime-architecture.md`
   - Damage-, Replacement- und Prevention-Grenzen
9. `public-event-payload-architecture.md`
   - öffentlicher Event-/Payloadvertrag und `ResolvedGameEffect`
10. `engine-source-structure-guard.md`

- ausführbar geschützte Source-, Layer- und Kompositionsgrenzen

11. `pending-choice-registry.md`
    - Kennungen, Owner und Kompatibilität offener Auswahlen

12. `hidden-information-architecture.md`
    - veröffentlichte und interne Angaben, öffentliche Installationsreferenzen, Regeln für neue Karten

`packages/engine/AGENTS.md` enthält die übergeordneten Engine-Invarianten. Der Code und die ausführbaren Struktur-/Typ-/Regressionstests bleiben die letzte Wahrheit über den tatsächlich produktiven Stand.

## Verbindliche Grundsätze

- Die Rules Engine ist die einzige Regelautorität.
- `LegalActions` werden bei `applyAction` vollständig revalidiert.
- Hidden-Info-Grenzen gelten für Views, Events, Payloads, Replay und Fehlerpfade.
- Replay, StateHash und Zufall bleiben deterministisch.
- Kartenspezifische Autorenwahrheit liegt in der CardSpec; Engine-Verträge interpretieren deren mechanische Projektion generisch.
- Fehlende oder mehrdeutige Bindungen scheitern fail-closed statt durch Legacy-Fallbacks kaschiert zu werden.
- Trasht ein Karteneffekt seine eigene installierte Corp-Karte, prüft die
  Engine sofort, ob das Remote noch eine Root-Karte oder ICE hat. Ein
  ungebundenes, vollständig leeres Remote entfällt. Andere Forts behalten
  ihre Nummer. Das nächste Remote erhält die höchste verbliebene Nummer
  plus eins oder die Nummer 1, wenn kein Remote mehr besteht.
- Entfernt `game/state/zone-mutation.ts` ein leeres Remote, entfernt derselbe
  Übergang dessen fortgebundene Einträge und Wirkungen aus
  `purgeableRunnerVirusCounters`.
  Pools anderer Forts sowie Corp- und spielweite Pools bleiben erhalten.
  Das aktuell angegriffene Fort bleibt bis zum regulären Run-Cleanup bestehen.

## Zustandsprüfung nach einer Aktion

[applyLegalAction](../../../packages/engine/src/game/apply-action.ts) führt
die erlaubte Aktion auf einer Arbeitskopie aus. Lehnt eine zuständige
Funktion die Änderung ab, bleibt der Ausgangszustand erhalten. Dasselbe
gilt bei Projektionen und beim Nachspielen von Aktionen.

- Die Engine prüft Angebot, Seite, Zustandsversion und Auswahl vor der
  Ausführung. Die Zahlungsfunktionen und Markerbuchungen prüfen die
  verfügbaren Bestände beim Abbuchen.
- Zonenwechsel und Hosting pflegen die betroffenen Karten und Verknüpfungen.
  Die Regelprüfung für Unique und die Auflösung von Speichermangel bleiben
  eigene Schritte der Aktion. Eine vorübergehende Überschreitung kann eine
  Auswahl zum Entfernen von Programmen erfordern.
- Für Engine und KI gelten die [Regeln für Zufallsnachweise](#zufallsnachweise).

[validateGameState](../../../packages/engine/src/game/validation.ts) dient
gezielten Tests, Diagnosen und der Prüfung von Snapshots beim lokalen
Diagnoseimport. Es gibt keine vollständige Nachprüfung jeder Aktion.
Ein Fehler, der die lokale Regelprüfung umgeht, kann daher erst bei einem
Test oder Audit auffallen. Ein übereinstimmender Replay-Hash belegt die
Reproduzierbarkeit der Ausführung, nicht die Korrektheit jeder Spielregel.

### Kosten der früheren Gesamtprüfung

Lokale Messung mit Node 24.22.3 auf einem i5-14500. Jeweils die ersten 48
Entscheidungen mit dem Seed und den Aufrufen aus
[dem KI-Sichttest](../../../packages/ai/src/runtime/ai-decision-input-hidden-state.native.test.ts)
ohne dessen Variantenvergleiche, mit Standarddecks aus dem Katalog 1.0.0.
Zeitmessung direkt in der Prüffunktion, inklusive interner Projektionen.
Mediane aus drei warmen Durchläufen und 29 warmen Replays, getrennt je Spalte.

| Corp / Runner | Aufrufe je KI-Folge | Prüfzeit / Gesamtzeit KI | Prüfzeit / Gesamtzeit Replay |
| --- | ---: | ---: | ---: |
| Express Shutdown / Bit-Denial Lock | 323 | 30,0 / 1.705 ms | 3,2 / 69,9 ms |
| Cheap Bag of Tricks / Blink Pressure Rig | 334 | 29,0 / 1.787 ms | 3,4 / 78,7 ms |

Die Messung erfasst zwei Eröffnungen mit 92 bzw. 105 Karteninstanzen.
Sie belegt keinen entsprechenden Zeitgewinn beim Entfernen der Prüfung.
Eine getrennte Messung der Teilfunktionen im Replay ergab je Aufruf etwa
31–34 µs für Kartenpositionen einschließlich Reserven und Bindungen,
8–9 µs für Rig, Marker und Hosting und 9–10 µs für den Zugzustand.

## Klassische Formate und Unique

`GameState` und `PlayerView` binden `rulesFormatId` und die Regelrevision.
Der [Formatvertrag](../deck-library/format-validation.md) führt die drei
klassischen Profile, ihre jeweils eigene Agenda-Policy und die Originalquellen.
Formatabhängige Eigenschaften werden zustandsgebunden projiziert; die globale
Kartendefinition wird dabei nicht verändert.

Eine weitere Unique-Kopie wird regulär installiert und bezahlt. Danach bindet
`game/checkpoints/unique-checkpoint.ts` die private Pflichtauswahl, welche
installierte Kopie bleibt. Die normalen Lifecycle-Folgen gelten für die übrigen
Kopien. Eine unterbrochene Auswahl behält ihre ursprüngliche `LegalAction`;
der zuständige Owner prüft nach der Bereinigung die tatsächlich verbliebenen
Ziele und Kosten erneut. `choiceContinuationOriginAction` ist ausschließlich
aktionslokal und wird vor Zustandsprüfung und Hashbildung verbraucht.

## Sichtbare zweckgebundene Corp-Credits

Der Installations-/Rez-Pool ist bereits im angezeigten Gesamtguthaben enthalten.
`game/view/player-view-projection.ts` leitet dessen eingeschränkten Anteil einmal
über `corpGeneralCreditAvailability` ab und veröffentlicht dieselbe Menge im
eigenen Corp-Blick sowie im öffentlichen Gegnerblick des Runners. Eine
seitenabhängig fehlende Menge darf kein Consumer durch vermutete Null oder
einen zweiten Ressourcenleser ersetzen. Die native Auszahlungsregression prüft
beide Sichten; die KI-Sequenz zusätzlich zweckgebundene Finanzierung, tatsächliches
Rezzen und die anschließende Einnahme.

Die privaten Vorschauen für mobile ICE und den temporären Stärkepuls
führen Bewegung, Rez und Aktivierung in der jeweiligen Reihenfolge aus.
`projectFixedDefenseIceRez` erhält den isolierten Zustand nach den bisherigen
Zahlungen, zieht feste Rezkosten und erforderliche Agendapunkte ab und
liefert den Zustand nach dem Rez. Offene Zahlungsalternativen und nicht
abgebildete Einnahmen erlauben keine feste Restprognose. Das aktuelle
Aktionsangebot bleibt davon unabhängig. Die privaten Beträge gehören
weder in öffentliche Ereignisse noch in die Runner-Sicht.

## PlayerView-Stealquotes

Die Runner-PlayerView veröffentlicht vollständige aktuelle Steal-Creditquotes
für bekannte installierte Agenden und öffentlich aufgedeckte Agenden in
Archives. Die Quote bindet StateVersion, tatsächlichen Zugriffsserver und
Agenda-Instanz; Eigenkosten verwenden die tatsächliche Zugriffszone.
Der öffentliche allgemeine Serveraufschlag bleibt davon getrennt. Verdeckte
Archives-Karten erhalten weder Identität noch Quote; Corp-Views erhalten
diese Runner-Kostenquote ebenfalls nicht. Virtuelle Archives-Roots verleihen
entsorgten Karten keine installierten Fähigkeiten.

## Expose-Zielbereiche

`exposeInstalledCorpCardTargets` in
`game/engine-runtime-internal/corp-zone-runtime-hosts.ts` führt den gemeinsamen
Zielbereich für LegalActions, Zielauswahl und erneute Ausführungsprüfung.
`inside_data_fort` erlaubt ausschließlich ungerezzte Karten im Fortinneren
(`server.root`), also Agenden, Nodes und Upgrades. `any_installed` schließt
zusätzlich ungerezztes ICE auf dem Fort ein. Mouse verwendet den ersten
Bereich, SeeYa den zweiten; zusätzliche Kartentypfilter bleiben wirksam.
Die Regression liegt in `index-tests/mechanics/expose-target-scope.test.ts`.

Öffentliches Aufdecken erhält die bekannte Identität an ihrer nachgewiesenen
installierten Position. `game/view/installed-exposure-memory.ts` liest dafür
ausschließlich öffentliche Beobachtungs- und Brettänderungsdaten. Ersetzen,
Verschieben oder Umordnen hebt die betroffene Positionsbindung auf; eine
verdeckte Ersatzkarte erbt keine Identität. Die Karte bleibt ungerezzet.
Die Runner-KI kann eine beim Zugriff beobachtete Root-Karte weiter für ihre
Planung verwenden, solange das Zugriffsereignis die aktuelle Instanz und
Position bindet und ihre Installation fortbesteht. Die Engine verknüpft
dafür öffentliche Fortereignisse mit der an den Runner gebundenen
Zugriffsaktion aus dem Journal.
Alle Mehrfach-Expose-Produzenten, einschließlich des Zugriffs-Triggers,
verwenden `game/mechanics/installed-corp-exposure.ts` für dieselbe vollständige
Instanz-/Fort-/Positionsbindung. Karten, Definitionen und Positionen stammen
aus einer identisch geordneten Beobachtungsmenge; wiederholte Teilwirkungen
duplizieren ihre Einträge nicht. Fehlende Bindungen bleiben ein sichtbarer
Produzentenfehler und werden im PlayerView nicht still übergangen.
Bekanntes ungerezztes ICE erhält aktuelle, bedingte Rezpreis- und
Begegnungsquotes mit `runnerKnownIceRezQuotes`. Dieser öffentliche Vertrag
enthält keine privaten Corp-Aktionsvarianten oder Ressourcentauschpfade.
Fehlende vollständige Quotes bleiben ausdrücklich unbekannt.

## Zufallsnachweise

`RandomDrawRecord.purpose` ist ein Tupel aus dem festen numerischen Code in
`shared/random-purpose.ts` und dessen typisierten Argumenten. Karteninstanzen,
Runs, Subroutinenherkunft und Auswahlindizes binden den konkreten Aufruf.
Private Auswahlquotes verwenden einen festen 32-Bit-Fingerprint und behalten
ihre vollständige Revalidierungsgrundlage im privaten Receipt. Öffentliche
Ereignisse und Replays veröffentlichen nur den Zweckcode.

Bei neuen Partien zwischen zwei Menschen setzt der Server im privaten
Startzustand `randomAlgorithm` auf `hmac-sha256-v1`. Der Schlüssel besteht
aus den 32 hexadezimal gespeicherten Seed-Bytes. Die Engine berechnet
HMAC-SHA-256 über die UTF-8-kodierte JSON-Darstellung von
`[randomAlgorithm, "engine", purpose, counter]` und teilt die ersten 53 Bits
als vorzeichenlose Zahl durch 2⁵³. Die Wahl des Verfahrens gehört zum
gespeicherten Zustand und bleibt bei Wiederaufnahme, Undo und Replay erhalten.

Ohne Verfahrenskennung läuft die bisherige deterministische Berechnung über
`[seed, purpose, counter]` weiter. Das gilt auch für KI-Partien und bestehende
Spielstände. Der getrennte KI-Zufallsstrom verwendet `[seed, 1, purpose, counter]`.
Beide Verläufe verlangen lückenlose Zähler, gültige Tupel ihrer Domäne und
endliche Werte im halboffenen Intervall `[0, 1)`. Vor dem Fortschreiben
und beim Speichern prüft `isRandomCursor` den Zähler, die Länge und bei
nicht leerem Verlauf den letzten Eintrag einschließlich seiner Nummer.
Beim Einlesen aus SQLite und bei der vollständigen Zustandsdiagnose prüft
`isRandomHistory` zusätzlich alle früheren Einträge. Fehler in älteren
Einträgen können daher bis zum nächsten Einlesen oder Audit unentdeckt bleiben.
Shuffle, Markerdraws, Würfel und zufällige Auswahl verwenden denselben
zentralen Producer in `game/state/draw-random.ts`. Schaden zieht erst nach den
Replacement- und Prevention-Fenstern und enthält seine typisierte Quelle im
Zufallszweck.

## Aufwand je Aktion

Die Engine berechnet den StateHash weiterhin über den vollständigen
regelrelevanten Zustand. Die Prozess-Registry ist fest, daher teilt der Hashpfad
den Kartenregel-Fingerprint zwischen Zuständen mit exakt derselben
Snapshot-Identität und derselben sortierten Menge an CardSpec-Definitionen.
Der Prozess hält dafür höchstens 128 Einträge. Replays projizieren bei der
erneuten Anwendung jedes Ereignisses nur das neue öffentliche Ereignis. Der
Replayzustand enthält weiterhin das Journal der nachgespielten Aktionen.

Die Corp-Trace-Zahlwahl bietet je verfügbarer Spezialquelle einen Höchstbetrag
und eine empfohlene Menge an. Das private Angebot enthält das feste Gebot, den
Mindestbetrag aus Spezialquellen und die erforderlichen Trace-Counter. Die Corp
bestätigt die ausgewählten Quellen und ihre Beträge in einer Aktion. Den Rest
bucht die Engine nach der bestehenden Reihenfolge für temporäre Credits,
Fort-Bits und reguläre Credits. Eine Trace-Reaktion aktualisiert ein offenes
Zahlangebot. Beim Bestätigen prüft die Engine die gebundenen Options-IDs und
Beträge sowie die Zahlungsquote am aktuellen Zustand erneut. In Blind-Profilen
bucht sie die Zahlung erst bei der Aufdeckung beider Gebote.

Aktionen und gebundene Verteidigungsvorschauen, die Effekte ausführen, kopieren
die Journal-Liste flach und den veränderlichen Kernzustand tief. Beide behandeln
Journal-Einträge als unveränderlich. Zufallsauswahlen bereiten lediglich den
betroffenen Zufallsverlauf vor. Die nachfolgende Aktionsausführung erstellt die
einzige vollständige Kopie des veränderlichen Zustands. Vorschauen für Corp-
Zahlungen und Punish-Routen verwenden dieselbe Aktionsausführung und projizieren
jeweils nur das neue Ereignis. Vorbereitende Projektionen ändern ausschließlich
die für die Quote relevanten Felder. So kopiert die ICE-Installationsvorschau
die betroffene Hand, Fortposition und Karte. Das Journal und der Zufallsverlauf
werden dabei nur gelesen.

Für die [Aktionskopie](../../../packages/engine/src/game/apply-action-state.ts)
besteht der Kernzustand aus einfachen Objekten, Arrays und Einzelwerten.
Eine Zuordnung von Original zu Kopie gilt jeweils nur für eine Aktion.
Mehrere Verweise auf dasselbe Objekt bleiben innerhalb einer Kopie verbunden.
Geschwisterzweige erhalten voneinander unabhängige Daten. Der
[Hashpfad](../../../packages/engine/src/state-hash.ts) sortiert weiterhin
alle Objektschlüssel und behält die Reihenfolge der Arrays bei. Zeichenketten
mit Steuerzeichen, Anführungszeichen, Backslashes oder UTF-16-Surrogaten
durchlaufen den JSON-Encoder. Den kanonischen Text einschließlich optionaler
Felder prüft der [Vergleichstest](../../../packages/engine/src/state-hash.test.ts).

Bei einer [ICE-Installation](../../../packages/engine/src/game/view/corp-ice-placement-run-projection.ts)
verwenden die Vorschau des Forts und die Rez-Varianten der neuen ICE
dieselbe geprüfte Position und dieselbe Installationszahlung. Jede Variante
berechnet ihre eigenen Folgen. Nur für die soeben gerezzte ICE liegt die
Run-Vorschau im Ergebnis des jeweiligen Zweigs bereits vor. Andere Schichten
können von dieser ICE abhängen und werden nach dem Rez neu berechnet.
Eine andere Aktion, Position oder Auswahl erzeugt eine neue Vorschau.
Die Abwehrmöglichkeiten einer Begegnung werden ausschließlich für die
gerade angetroffene ICE ermittelt, auch bei einer noch offenen Auswahl.

Die Hauptphasen binden den jeweiligen Spielzustand an typisierte Dienste aus
der Runtime-Komposition. Die LegalAction-Generatoren verwenden dieselbe
Dienstkonfiguration für aufeinanderfolgende Abfragen. Innerhalb einer
Runner-Abfrage werden die verfügbaren Credits für Installieren, Runstart,
Events und Kostensupport jeweils höchstens einmal berechnet. Diese Werte
gelten nur für die einzelne Abfrage.

Bei einer reinen [Risikoprognose](../../../packages/engine/src/game/view/corp-action-risk-projection.ts)
in der Corp-Hauptphase und beim [Entwickeln und Werten einer festgelegten Agenda](../../../packages/engine/src/game/view/corp-score-development-quote.ts)
lässt der reguläre Aktionsgenerator weitere Einbauten aus HQ im
Folgezustand aus. Sind Aktionen an besondere Bedingungen gebunden,
prüft er weiterhin auch die Einbauten. Sie können darüber entscheiden,
ob eine andere Aktion zulässig ist. Die Sicht entsteht mit derselben
Projektion wie beim vollständigen Menü. Die eingeschränkte Liste bleibt
privat. Spieler, weitere Planentscheidungen und die ausdrückliche Suche
nach einem Agendaeinbau erhalten das vollständige Angebot.

Bei der Risikoprognose hält die Engine die eingeschränkte Liste innerhalb
der laufenden Berechnung unter einem eigenen Schlüssel. Für die erneute
Prüfung durch `applyAction` darf [die Engine](../../../packages/engine/src/game/legal-actions.ts) daraus
ausschließlich ein passendes Zugende lesen. Dazu muss derselbe Zustand
einschließlich verborgener Zonen und Verlauf unverändert vorliegen.
Ein geänderter Kreditbetrag oder eine neue Aktionsschuld bei gleicher
Versionsnummer macht den Nachweis ungültig. Die [Gegenproben](../../../packages/engine/src/game/view/corp-board-continuation.test.ts)
prüfen auch den Zugang zum vollständigen Menü im selben Rahmen.

**Mehrere Einbauorte derselben Agenda.** Die
[gemeinsame Abfrage](../../../packages/engine/src/game/view/corp-agenda-install-risk-quote.ts)
verwendet die bekannte Kartenmenge der Corp aus einer Ausgangsstellung.
Für jeden Einbau prüft sie Zahlung, Austausch und das mögliche
Zugende über die normale Ausführung. Beim
[direkten Einbaunachweis](../ai/corp-agenda-risk-projection.md#direkter-einbaunachweis-für-maestro)
entfallen die ICE-Reihen der ersten Sicht. Für jede benötigte vollständige
Sicht vergleicht die Engine erst nach dem jeweiligen Übergang die
[Grundlage der ICE-Reihen](../../../packages/engine/src/game/view/agenda-install-ice.ts).
Die beiden Hauptphasen haben getrennte Vergleichsstände. Verglichen wird
der regelrelevante Zustand einschließlich der Karten, aller Mittel und der
Fortreihenfolge. Ausgenommen sind das Ereignisjournal, die Position dieser
verdeckten, inaktiven Agenda und die Liste der Fortaktivitäten. Letztere
bestimmt die Zulässigkeit eines Runstarts. Die ICE-Auskünfte der beiden
Hauptphasen ohne laufenden Run verwenden diese Angaben nicht.

Nur bei Übereinstimmung darf die Engine ICE anderer Forts als unabhängige
Kopien übernehmen. Beide Einbauorte, alle Fortinhalte und Angebote entstehen
jeweils neu. Neue Forts, ein geändertes Archiv, ein Rez-Angebot und offene
Wahlen schließen die Übernahme aus. Werden Ort der inaktiven Agenda,
Fortaktivität oder Verlauf künftig für ICE anderer Forts relevant, muss
der Vergleich diese Abhängigkeit vor der Freigabe berücksichtigen. Beim
[Austausch der Datenmaurer](../../../packages/engine/src/game/view/corp-board-continuation.test.ts)
verteuert sich das ICE vor F&E auch in der gemeinsamen Abfrage.

Bei der [Zuordnung gegnerischer Karten](hidden-information-architecture.md#referenzen-auf-gegnerische-karten)
entfällt das Ersetzen von Text, wenn keine Kartenkennung passt. Die
Prüfung und das Ersetzen verwenden denselben Ausdruck mit Vorrang für die
längste vollständige Kennung. Jede Zeichenkette beginnt an Position null.

Für [Aktionsangebote](../../../packages/engine/src/game/turn/action-builders.ts)
leitet `publicAbilityMetadata` die drei stabilen Felder `abilityFamily`,
`abilityId` und `effectKind` aus dem ursprünglichen Payload ab.
Die Ereignisprojektion ermittelt zusätzlich öffentliche Beträge, Ziele
und Sichtbarkeit. Die Aktions-ID verwendet weiterhin den ursprünglichen
Payload. Die erneute Prüfung durch `applyAction` bleibt vollständig erhalten.

Die [Kartensicht](../../../packages/engine/src/game/view/card-view.ts)
ermittelt für die beiden Darstellungen der Corp-Ablage die Grunddaten
einmal pro Sicht. Beide Listen enthalten eigene Karteneinträge.
Installierte Karten am Archiv bleiben getrennt. Der Runner erhält
ausschließlich die für ihn offenen Abwürfe und seine eigenen Angaben
zum Stehlen. Nach einem [probeweisen Rez](../../../packages/engine/src/game/view/visible-post-rez-run-quote.ts)
genügen der Run-Auskunft Identität, Sichtbarkeit, Aktivierung und die
Stärke im erreichten Zustand. Der bezahlte Vergleich mit dem Brecher
erhält weiterhin die ganze Karte mit den aktuellen Untertypen.

Die Zähleranzeige teilt feste Beschriftungen und deren Reihenfolge. Beträge, Sichtrechte,
Markierungen und Kreditquellen werden für die aktuelle Karte im jeweiligen
Zustand ermittelt. Ein leerer erneuerbarer Pool im Rig kann weiterhin
Kapazität und Auffrischung anzeigen. Jede Sicht erhält eigene Anzeigeobjekte.
Die [Vergleichsmessung](../test-tiers-and-package-boundaries-2026-07-10.md#laufzeitgewichtete-ci-shards)
erfasst auch die KI-Eingaben und Replays.

Zustandsinvarianten für Board, Run, Trace, Zug und Fenster gehören in ihre
jeweiligen Prüfmodule unter `game/state-validation`. Die zentrale Prüfung
führt sie in fester Reihenfolge aus und bündelt ihre Diagnosen. Deckprüfung
und direkte Effektkommandos sind über
`@netgrid/engine/test-fixtures/rules-scenarios` für Engine-Tests erreichbar.

## Mehrzielwartung mit anschließendem Ziehen

**In einem Aufwasch / While We're at It (696, MW-C37)** verwendet die gemeinsame
`repair_maintained_cards`-Mehrzielquote als normale Operation mit 0 Spielcredits und einer Spielaktion.
Ein oder zwei Ziele zahlen ihre vollen gedruckten Wartungscredits. Der
Operationsowner bindet beide Ziele vor der Zahlung an dieselbe Action-ID;
`game/play/corp-maintenance-repair.ts` entfernt danach alle gebundenen
Überlastungsmarker und führt den folgenden `draw_cards`-Effekt genau einmal
über den normalen Korp-Ziehowner aus. Eine Ziehersetzung darf diesen letzten
Schritt mit einer privaten Choice unterbrechen; die Wartung wird nicht erneut
bezahlt oder ausgeführt. Fehlende gedruckte Kosten sind kein Nullpreis.
Andere Marker und der Rezstatus bleiben erhalten. Die Operation löst keine
normale `repair_card`-Zustandsaktion aus.

Die Szenarien in `tests/maintenance-window/while-were-at-it/` prüfen native
Einzel-/Paarzahlung, Nullpreise und fehlende Kosten am generischen Vertrag,
ungültige und veraltete Bindungen, leere F&E, Sichtbarkeit und Replay sowie
native Defense-Auswahl und die anschließende private Ziehersetzung.

## Pflegeprinzip

Neue Dokumente gehören nur dauerhaft in diesen Ordner, wenn sie einen aktuellen Engine-Architektur- oder Strukturvertrag beschreiben, der nicht sinnvoll in eines der bestehenden Dokumente integriert werden kann.

Abgeschlossene Prozesspläne, Paketfortschritte, Statusaudits, Kartenfixes und Implementierungsreviews werden nach Abschluss und Referenzprüfung gelöscht. Git-Historie ersetzt diese Ausführungschronik.

### Freiwillige Aktionen am Runner-Zugende

`appendRunnerTurnEnd` in `runner-main-actions.ts` sammelt die aktuell
ausführbaren Zugende-Fähigkeiten, einschließlich der beiden Runs von Aubrey
und des freiwilligen Trashens von Kredit aus Chiba. Sind noch Aktionen übrig
und ist eine solche Fähigkeit verfügbar, bietet die Engine zunächst nur den
Übergang zum Zugende neben den normalen Aktionen an. Bei verstärktem
[Fensterhalt](hidden-information-architecture.md#persönlicher-fensterhalt)
gilt dieser Zwischenschritt auch ohne Fähigkeit und bei null Restaktionen.
Sonst stehen die Fähigkeiten nach der letzten Aktion direkt zur Verfügung.

Der Übergang lässt die restlichen Aktionen verfallen. Der öffentliche
Beleg `runnerEndTurnActionsForgone` nennt ihre Zahl. Der Übergang und
das erste freiwillige Trashen binden den Runner mit `runnerEndTurnCommitted`
an die verbleibenden Zugende-Entscheidungen. Nach jeder Zahlung wird das
Angebot neu berechnet. Aubreys Runfolge hat eine eigene Fortsetzung.
Danach bleiben ausstehende optionale Abgänge und ein verstärkter Halt
erhalten. Erst der Abschluss löst die automatischen Zugende-Effekte aus.
Der gewöhnliche Wechsel zur Korp bleibt bei Verzicht ohne offene Entscheidung
unverändert.

### Asset-/Upgrade-Rez nach der letzten Corp-Aktion

`turn/corp-main-actions.ts` bietet bezahlbare installierte Assets und Upgrades
auch bei null verbleibenden Klicks über dieselbe Root-Rez-Quote an, bis die
Corp tatsächlich `end_turn` ausführt. Rez verbraucht keinen Klick; die
Klickgrenze darf dieses Fenster nicht entfernen. Grundlage sind „Gaining
Actions“ und „Remote Facility“ in `docs/source/Netrunner Errata 1.70.md`.
Der Regressionstest deckt die zusätzliche Aktion beim Null-Klick-Rez samt
Kostenprüfung und Replay ab; der KI-Integrationstest deckt kostenloses
R&D-Recycling nach letzter-Klick-Installation und das nächste Pflichtziehen ab.

Der gemeinsame Builder für gewertete Agenda-Fähigkeiten arbeitet ebenfalls
bis zum Schließen des Hauptaktionsfensters. Bei null Klicks bleiben seine
klickfreien Angebote verfügbar. Für Bitte niemanden würgen deckt die native
Regression ab, wie der letzte Klick einen PDCA-Counter erzeugt, dessen Einsatz
einen Klick wiederherstellt und dieser für einen Credit verbraucht wird.

### Ersetzung bei der Corp-Installation in einem Remote

Beim regulären Installieren aus HQ kann die Corp eine Node in einem vollen
Remote durch eine neue Node ersetzen. Bei mehreren Nodes bindet die LegalAction
das konkrete Ersatzziel. Die Ersetzung kostet die normale Installationsaktion.
Die alte Node wandert mit ihrem offenen oder verdeckten Status nach Archives.
Dasselbe gilt für die Sichtbarkeit beim Ersetzen einer Node durch eine Agenda.
[Engine-Regressionstest](../../../packages/engine/src/index-tests/releases/card-release-smokes-v105k.test.ts)

Das Originalregelbuch beschreibt das Überschreiben unter „Installing
Corporation Cards“. Marc Schmalz von Wizards of the Coast bestätigte am 30. Juli 1996 auf die Frage nach Node gegen Node, dass die Corp für das
Überschreiben keine Trash-Kosten zahlt.
[Originalregelbuch von 1996](https://www.arasaka.de/content/introduction/playingrules/playingrules.html),
[Netrunner-L 1996, LOG9607E, „Re: Trash Cost“](https://www.arasaka.de/content/download/mailinglist/nrlist1996.zip)

Für das Originalspiel bestätigte TRC-Regelverantwortlicher Holger Janssen am 7. September 2000, dass ein Upgrade eine Agenda oder Node beim Installieren
nur mit ausdrücklicher Kartenregel ersetzen darf.
[Netrunner-L 2000, LOG0009A, „Re: Overwriting and Archives“](https://www.arasaka.de/content/download/mailinglist/nrlist2000.zip)

Regel 8.5.6a von Null Signal Games erlaubt der Corp, beim Installieren einer
Agenda, eines Assets oder eines Upgrades bereits installierte Karten im
selben Root zu trashen.
[Comprehensive Rules v26.03](../../source/Null_Signal_Games_NETGRID_Comprehensive_Rules_v26.03.pdf)

Der aktuelle Vertrag für exklusive gedruckte Modi, Quellenwartung und die
gebundenen KI-Fortsetzungen liegt in [printed-subroutine-modes.md](printed-subroutine-modes.md).
