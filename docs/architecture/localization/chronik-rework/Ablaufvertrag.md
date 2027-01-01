# Öffentliche Abläufe der Spielchronik

Technischer Vertrag für öffentliche Abläufe und ihre geprüften Belege.
Projektstand, Paketfolge und Gesamtabnahme führt das
[Chronik-Rework](Projektblatt.md).
[Migrationskarte](Migrationskarte.md) ·
[Öffentliche Ereignisse](../../engine/public-event-payload-architecture.md) ·
[Präsentation](../engine-presentation-boundaries.md).

## Drei Bindungen

| Gegenstand | Bindung und Gültigkeit | Maßgebliche Stelle |
|---|---|---|
| Lieferung | Pro Partie und erlaubter Sicht die Revision des aufgezeichneten Ereignisses und seine Nummer. Ein neuer angenommener Stand ersetzt den vorherigen. | Shared `match-chronicle.ts`, Web `chronicle-deliveries.ts` vor Verdichtung, auch für den Zugkontext |
| Ablauf | Innerhalb dieses Verlaufs die öffentliche Zustandsversion **nach** der eröffnenden Aktion und eine dort fest vergebene lokale Startnummer. Bei vorhandenem Anfang dessen öffentliche Ereignisidentität als Anker behalten. | Engine am Beginn, Übernahme derselben Bindung in den typisierten Fortsetzungsdaten. Shared `chronicle-sequence.ts` für die Struktur. |
| Folge | Identität des tatsächlich erzeugenden Ereignisses und dessen unveränderte `effectId` für `resolvedEffects`. Für eine eigenständige öffentliche Quittung außerhalb der Effektliste der typisierte Belegplatz im erzeugenden Ereignis. | `game/events/build-event.ts`, `public-card-bindings.ts`, fachlicher Belegerzeuger und Sichtprojektion |

Die Versionsbindung gilt für Übergänge durch `applyAction`. Erzeugung und
Zeitablauf eröffnen keine solchen Abläufe. Der Zeitablauf kann dieselbe
Zustandsversion wie die letzte Aktion besitzen. Für die spätere Anzeige
bleibt seine Ereignisidentität eigenständig. Der Server vergibt die Revision.
Die Engine benötigt weder die Revision noch einen Zugriff auf alte
Journaleinträge, auch bei Simulation und Replay mit gekürzter Vorgeschichte.

Beispiel mit einem gültigen Anfang in Revision 0 und einem Ende in Revision 2.
Der Anfang bleibt derselbe, die neue Folge hat die Identität des Endes aus
Revision 2. Die Lieferung aus Revision 1 gehört nach der Rücknahme nicht zum
angenommenen Verlauf. Beim Ausschnitt ohne Ursprung bleibt die Bindung der
vorhandenen Belege erhalten. Eine unbekannte Revision des Anfangs wird nicht
ergänzt. Keine Auswahl nach der höchsten Revision, kein öffentlicher Hash.

## Was transportiert wird

Der Engine-Erzeuger kann an einem öffentlichen Ereignis mehrere geordnete
Bezüge veröffentlichen. Das optionale Feld `PublicEventPayload.chronicleParts`
ist bei Verwendung eine nichtleere Liste. Jeder Bezug enthält nur

- `originStateVersion` als positive sichere Ganzzahl und `startId` als
  nichtnegative sichere Ganzzahl, beide über den Ablauf konstant,
- `step` ab 0, lückenlos je Ablauf und höchstens einmal je Ereignis und Ablauf,
- `status` aus `open`, `completed`, `declined` und `aborted`,
- `owner` für die zuständige Spielseite und nur bei bereits öffentlicher
  Quelle deren `sourceDefinitionId`,
- einen typisierten Verweis `receipt` auf den zugehörigen Beleg in **diesem**
  Ereignis. Beispiele sind die Plätze für geöffneten oder abgerechneten
  Creditgewinn und eine bereits nummerierte öffentliche Wirkung.

Schritt 0 gehört genau zu `stateVersionAfter === originStateVersion`.
Alle höheren Schritte haben eine strikt größere Version als der Ursprung
und der jeweilige Vorgänger. Eine Verletzung ist ein Widerspruch, auch
wenn der Anfang fehlt.

Ein einzelner Schritt 0 kann bereits abgeschlossen sein. Die Rolle aus
Pilot D folgt eindeutig aus Schritt und Status. Die Reihenfolge in der Liste
folgt der Auflösung durch die Engine. Zwei gleichzeitige Starts der gleichen
Quelle erhalten verschiedene Startnummern. Der Erzeuger reserviert diese
anhand der öffentlichen Starts der Aktion und übernimmt sie in die Fortsetzung.
Für eine Mechanik mit garantiert höchstens einem Start in der Aktion ist
0 ausreichend. Bei Kombination mit weiteren Starts in derselben Aktion
vergibt ein gemeinsamer Erzeuger die Nummern vor dem Speichern der
Fortsetzungen. Eine doppelte Vergabe ist ein Bindungsfehler.
Private Entscheidungen und nachträglich gefilterte Positionen beeinflussen
diese Nummern nicht.

Der Kern des Piloten `8506e00d45` liefert die Positivliste für Struktur,
Zahlen, Seiten und Status. Der allgemeine Ablaufbezug führt Koordinaten,
Quelle und einen geschlossenen typisierten Beleg. Er enthält keine frei
gewählten Feldnamen, Pfade oder allgemeinen Nutzdatencontainer. Für einen
neuen Beleg prüft der zuständige fachliche Leser Existenz, Sicht und alle
für seinen Übergang erforderlichen Bindungen.

Bereits vorhandene Wirkungen werden über `resolvedEffects` und ihre
`effectId` referenziert; Preis, Menge und Ziel werden hierfür nicht nochmals
in einen zweiten Beleg kopiert. Geschlossene fachliche Receipt-Varianten
dürfen dagegen ausschließlich die in ihrem Vertrag ausdrücklich definierten
öffentlichen Übergangsfakten tragen. Bestehende Beispiele sind die Fundliste
beziehungsweise Fundzahl von `RevealedSearchInstallReceipt` und bei
`ExposureReceipt` die tatsächlich gezahlten Credits der Auswahlöffnung sowie
die geordneten Definition-/Positionspaare des tatsächlichen Abschlusses.
Diese Fakten stammen aus demselben nativen Mutations- oder Zahlungsowner;
sie begründen keine zweite Regel-, Preis- oder Ergebnisautorität. Vorhandene
flache Projektionsfelder sind gebundene Spiegel, keine weiteren Folgen.
Der fachliche Leser prüft ihre erforderliche vollständige Übereinstimmung,
bevor der gemeinsame Besitzer den Beleg übernimmt. Keine freie Kopie aus
Aktionseingaben, privaten Angaben, späteren Salden oder Anzeigetexten.
Bei mehreren Beweisen für dieselbe Zahlung ordnet CHR-04 diese am Erzeuger
**einer** Folge zu.

Ein Belegplatz oder eine `effectId` darf innerhalb seines Ursprungsereignisses
nur einmal beansprucht werden. Mehrfachbeanspruchung sperrt die konkurrierenden
Zuordnungen, auch bei verschiedenen Startnummern. Die gültige Originalquittung
bleibt einmal als Einzelbeleg erhalten. Unabhängige Belege bleiben zugeordnet.

Die Engine baut öffentliche Bezüge aus tatsächlich ausgeführten Übergängen.
Sie übernimmt keine Liste aus Eingabepayloads. Nur für alle Empfänger erlaubte
Belege dürfen über diese Liste referenziert werden. Eigene private Einblicke
bleiben auf dem jeweiligen privaten Sichtweg. Ein verdeckter Quellname, die
physische Kartenkennung, interne Auswahl- oder Aktionskennungen und private
Anzahlen sind als Bindung ausgeschlossen. Kartennamen und erlaubte Verweise
entstehen weiterhin aus der Empfängersicht des Originalbelegs. Eine neu
sichtbare Karte kann im Abschlussbeleg stehen, ohne die Quellenbindung des
Anfangs zu ändern.

### Zuständigkeiten in Shared

`chronicle-sequence.ts` definiert die geschlossene Struktur und liest die
Bindungen. Der fachliche Leser `chronicle-receipt.ts` löst sie am
öffentlichen Beleg auf. `projectChronicleSequences` in
`chronicle-sequence-projection.ts` erhält den bereits abgeglichenen,
sichtgefilterten Verlauf und liefert Abläufe, Schritte je Ereignis und
Diagnosen. Der Index über Ereignisnummern gilt nur innerhalb dieser Eingabe.
Jeder Schritt behält die vollständige öffentliche Identität. Eine erkennbare
Doppelbelegung sperrt beide Zuordnungen auch bei einem beschädigten Schritt.
Der Sammler verändert weder die Belege noch deren Reihenfolge.

## Gegenprobe mit zwei Auszahlungen

`tests/maintenance-window/anika-pell/fixture.ts` mit `fixture(2, true, true)`,
`run`, `redirect_1`, `redirect_0` ist der native Prüfeinstieg. Der Engine-Test
`packages/engine/src/index-tests/mechanics/chronicle-credit-gain.test.ts`
prüft beide Sichten nach jedem Schritt, die wiedergegebenen Ereignisse und
den Endhash jedes Teilverlaufs. Er prüft auch den Abschluss nach gekürzter
Historie. Der Web-Test `chronicle-credit-gain-window.test.tsx` prüft
im gerenderten Panel Beginn, Zwischenstand und Ende, Ausschnitte mit und
ohne zusätzlichen Zugkontext, Versionswechsel und beschädigte Belege.

| Aktion | Öffentliche Belege und Reihenfolge | Erwartung |
|---|---|---|
| Runende mit ausstehendem Gewinn | A(0, open) → `creditGainReplacement.opened` | Auswahl für 2, noch keine Auszahlung. Die auslösende Seite ist der Runner, die Verteilung gehört der Korp. |
| Erste Wahl | A(1, completed) → `.resolved`, danach B(0, open) → `.opened` | 1 in den Pool, 1 umgeleitet und 2 auf Investment Firm gelegt. Die nächsten 2 sind offen. |
| Zweite Wahl | B(1, completed) → `.resolved` | 2 in den Pool, insgesamt 3 liquide und 2 gehostet. Verzicht auf Umleitung schließt den Gewinn regulär ab. |

`game/economy/credit-gain.ts` erzeugt die öffentliche Choice bereits mit
`bindChoiceSource("investment_firm.credit_gain", { stateVersion })`.
`game/events/public-credit-gain-context.ts` liest die Version mit
`readCompleteChoiceBindings` aus der vorherigen und der aktuellen Auswahl.
Es gibt je Zeitpunkt höchstens eine solche Auswahl. Der Abschluss bezieht
seine feste Quelle aus dem Zustand vor der Auflösung. Eine erst durch die
Auflösung veröffentlichte Quelle bleibt auf den Abschlussbeleg beschränkt.
Der Text der `choiceId` wird nicht zerlegt. Der Leser prüft die öffentliche
Auswahl und den angeforderten Betrag bei vorhandenem Anfang. Er vergleicht
keine Positionsnamen von Karten über mehrere Ereignisse hinweg.
Tatsächliche Beträge führen die vorhandenen Felder der Auflösung.
Der Web-Test `model/credit-gain-labels.test.ts` variiert die Quellen und
Fortangaben beider Gewinne in `model/event-details/payments.ts`. Fehlen
sie bei A, dürfen die Angaben der gleichzeitig eröffneten Wahl B nur bei B
erscheinen. Die Karteninformationen für A dürfen nur bei übereinstimmender
Kartenkennung aus der Haupthandlung stammen. Die Verteilung gehört auch bei
Auslösung durch den Runner der Korp.

## Entnahme von Kartenguthaben zu Zugbeginn

Die optionale Entnahme der Korp verwendet `withdrawalOpened` und
`withdrawalResolved`. Der Ursprung ist die Version der offenen Wahl. Am
Ende einer Aktion kann jeweils eine Wahl ausstehen, deshalb genügt die
Startnummer 0. Bei einem Wechsel zwischen Auszahlungswahl und Entnahme
steht der Abschluss vor dem neuen Start. Die interne Auswahl-ID enthält
eine physische Kartenkennung und bleibt in der privaten Aktion.

Bei der Auflösung reserviert der Erzeuger die Position der einzelnen
Entnahmewirkung vor dem Anfügen weiterer Zugbeginneffekte. Sie wird beim
Aufbau des öffentlichen Ereignisses zur `effectId`. Der Abschluss belegt
denselben Platz wie diese Wirkung. Ein zweiter Anspruch auf die Wirkung
ist ein Konflikt. Das Maximum und der Anfangsbestand müssen zum vorherigen
Angebot passen. Null bedeutet Verzicht. Der gemeldete Poolstand gilt am
Ende der Aktion, auch wenn noch weitere Einkünfte angefallen sind.
Gleich hohe Entnahmen und unabhängig getrashte Karten bleiben eigenständig.

## Öffentliche Bindung einer privaten Ziehersatzwahl

`drawReplacementOpened` und `drawReplacementResolved` belegen die
Eröffnung und die bestätigte Ablageentscheidung. Der Erzeuger liest
die typisierte Fortsetzung `runner_hidden_draw_keep_or_top_replacement`.
Ihre Erstellversion stimmt mit der Version der offenen Wahl überein.
Für den Abschluss führt die vorherige Wahl, für die Eröffnung die neue.
Am Übergang kann jeweils eine Wahl ausstehen, deshalb genügt Startnummer 0.

Die Bindung trägt die öffentliche Quelle, die Zuständigkeit des Runners
und den Übergang von Schritt 0 mit `open` zu Schritt 1 mit `completed`.
Sie enthält weder private Auswahlkennungen noch Kartenidentitäten oder
Kandidatenzahlen. Der bestätigte Trash veröffentlicht den vorhandenen
`trash_card`-Ergebnisrecord. `drawReplacementTrashEffectId` bindet dessen
ursprünglichen Ereignisplatz vor dem Sichtfilter. Die Quittung beansprucht
denselben Effektplatz wie ein gewöhnlicher Effektbezug. Shared prüft den
genau bezeichneten öffentlichen Runner-Trash mit passender Quelle und
tatsächlicher Zieldefinition. Der gemeinsame Effektformatter zeigt ihn im
Abschluss einmal. Unabhängige gleiche Trashfolgen bleiben eigenständig.
Das Ziel wird nicht Teil der Bindung zwischen Angebot und Antwort.
Bei einer privaten Rücklage fehlt der Effektverweis zwingend. Ein fehlender
oder widersprüchlicher Effekt oder ein Verweis bei Rücklage macht die
Abschlussquittung ungültig. Bei einem Familienwechsel führt der gemeinsame
Choice-Erzeuger den älteren Ursprung vor dem neuen auf. Bei gleichem
Ursprung bleibt die Reihenfolge der Erzeuger erhalten.
Die Anzeigenprojektion entfernt ausschließlich den geprüften, kontinuierlich
abgeschlossenen Eröffnungsmarker aus ihrer Anzeigekopie. Die Rohereignisse,
Ziehmengen, Zahlungen und weitere Folgen bleiben erhalten. Bei Lücken oder
widersprüchlicher Zuordnung bleibt die Frage eigenständig. Ungültige Marker
bleiben für die strukturierte Diagnose erhalten und dürfen keine andere
Folge verdecken.

Die gemeinsame Ersatzdarstellung steht außerhalb der Auswahl eines ersten
passenden Fachtexts. Der Abschluss steht vor daraus folgenden weiteren
Ergebnissen, das neue Angebot nach den bestätigten Folgen. Installation,
Wartung und normale Ziehungen verwenden dafür denselben Leser. Eine reine
Ersatzfrage gehört dem Runner, auch wenn sie auf die Antwort der Korp folgt.

## Projektion und Fehler

Nach dem Lieferabgleich die Bezüge in Originalreihenfolge auswerten, bevor
ein Formatter zwei Schritte zusammenfasst. Der Sammler erhält pro Bezug
dessen Herkunft sowie die geprüfte fachliche Quittung. Er gruppiert nur nach
Ablaufbindung und kennt weder Karten noch Mechaniknamen noch Sprachtexte.
Unabhängige Einträge behalten ihre Herkunft, auch wenn sie im selben Ereignis
wie ein ersetzter Schritt entstanden sind. Die Eins-zu-eins-Zuordnung
`presentationByEventId` aus D entfällt. Ein Ereignis hat eine geordnete
Liste von Ergebnissen. Ein nachfolgender Filter darf nur nachweislich
ersetzte Belege ausblenden. Die Aktionsmarke bleibt bei der zugehörigen
Handlung und wird höchstens einmal dargestellt.
Verworfene Gruppen melden lediglich ihren öffentlichen Ablaufbezug, die
individuell geprüften beanspruchten Schritte und ihre Diagnosen, gegebenenfalls
den ersten fehlerhaften Übergang mit Vorgänger. Sie erteilen keine Freigabe zur
Verdichtung. Wie konkurrierende Quittungen zu behandeln sind, entscheidet nur
der zuständige fachliche Leser; der Sammler kennt keine Familienpolitik.

| Kontrollierter Verlauf | Prüfung und Folge |
|---|---|
| A0, B0, B1, A1 | Zwei getrennte Abläufe. Eigenständige Reaktion B bleibt in ihrer Reihenfolge sichtbar. |
| A0 und B0 in demselben Ereignis mit gleicher Quelle, verschiedene Startnummern | Zwei unabhängige Anker, beide Abschlüsse bleiben zuordenbar. |
| A0 und B0 beanspruchen die Wirkungen 0 und 2 desselben Ereignisses | Zwei Anker. Beanspruchen beide Wirkung 2, gibt es eine Bindungsdiagnose und die Wirkungen 0 und 2 bleiben je einmal sichtbar. Das gilt auch bei zweimaliger Beanspruchung von `.opened`. |
| A0, A1 offen | Die Entscheidung bleibt offen. Erst der Abschluss liefert das Ergebnis. |
| A0, A1 abgelehnt oder abgebrochen | Beide Endzustände sind unterscheidbar. Keine nachträgliche Ausführung. |
| Erstes sichtbares Stück A2 mit Ursprung vor dem Fenster | Ein Hinweis je Ablauf, nur vorhandene Belege. Keine erfundene Aktionsmarke oder Eröffnungszahlung. |
| A0, A2 oder ein Loch in der Ereignis- oder Versionskette zwischen A0 und A1 | Einzelquittungen, keine vollständige Zusammenfassung. Ein zusätzlich fehlender Anfang erzeugt keinen zweiten Hinweis. |
| Ursprung innerhalb des Fensters ohne entsprechenden Start bei vollständiger Kette, Zukunftsursprung, erneuter Start mit gleicher Kennung, doppelte Schrittnummer, Rücksprung, Fortsetzung nach Abschluss, anderer Besitzer oder abweichende feste Quelle | Widerspruch. Keine Zuweisung zum fremden Ablauf. Sichtbare sichere Diagnose mit Fehlercode und öffentlicher Herkunft. Unabhängige Belege bleiben erhalten. |
| Unzulässiger Belegplatz oder fehlendes Pflichtfeld | Getrennte Diagnose am zuständigen Leser. Keine allgemeine Erfolgsmeldung. |
| Effekte 0, 1, 2 mit privater 1 | Bleiben 0 und 2 sichtbar, lauten ihre Kennungen weiter 0 und 2. Derselbe Index in einem anderen Ereignis ist eine andere Folge. |

Aus `c567325660` stammen die Behandlung des abgeschnittenen Anfangs und
die Einzelbelege bei Schrittlücken. D sortiert die Gruppe nach Version
und prüft dann die Schrittnummern. Die neue Projektion wahrt die angenommene
Reihenfolge, erkennt auch fehlende Zwischenereignisse bei lückenloser
Schrittnummerierung und wertet doppelte Schritte und Rücksprünge als
Widersprüche. Die Übertragung der Hauptmeldung in
`ce13ac0f89` wird in CHR-05a auf Belege begrenzt. Ein neuer Mechanismus
benötigt einen Erzeuger, geprüfte Sicht und fachliche Bindung, bei neuen
Fakten einen typisierten Ergebnisleser mit Übersetzungen sowie native Tests.
Eine weitere Kombination bereits unterstützter Belege braucht keinen
Kartenzweig im Sammler. CHR-05b.1 bindet die bezahlte private HQ-Durchsicht
im zuständigen `runner-discard-price-hq-inspection.ts`: Nach tatsächlicher
Klickzahlung und Grip-Ablage startet Slot 6. Die bestehende private Choice
trägt nur den zusätzlichen Präsentationscursor; `choose`, `shown`, `done`
oder der einzelne terminale `empty`-Beleg verwenden dieselbe Herkunft.
Die Belegfamilie prüft öffentliche Quelle, bezahlte Definition, Druckpreis,
Anzahl, Phase und tatsächlichen Actor; die Ablauf-Eigentümerin bleibt Runner.
Auswahl, private HQ-Definitionen und interne Karten-/Choice-/Aktionskennungen
bleiben außerhalb der öffentlichen Bindung. Der mechanische Hash lässt
nur diesen zusätzlichen Cursor innerhalb der beiden gebundenen Choices aus.
Die aktuelle Herkunft ist verbindlicher Bestandteil beider Choices. Der
zuständige Fortsetzungsowner lehnt fehlenden oder widersprüchlichen Ursprung,
Slot, Schritt oder Versionsbindung vor Choice-Verbrauch, Offenlegung und
Abschluss ab. Es gibt keinen historischen Ersatzpfad; eine tatsächlich
ausgeführte HQ-Folge erzeugt ihren eigenen Pflichtbeleg.

Der gemeinsame Sammler entscheidet Identität, Reihenfolge, Versionsfolge,
Segment und akzeptierte Revisionswechsel. Nur die vollständige, fachlich
gebundene und kanonisch darstellbare Folge ersetzt ihre eigenen früheren
Quittungen und verschiebt die bezahlte Aktionsmarke genau einmal. Eine
isolierte gültige Quittung bleibt sichtbar, fehlende oder widersprüchliche
Belege werden diagnostiziert; unabhängige Wirkungen bleiben erhalten. Es
entsteht weder ein separater Verlaufsscan noch eine neue Ergebnisliste.
Der historische Pilot `revealed-search-install-chronicle.ts` ist keine
aktuelle Datei. Die eigene CHR-05c.1-Migration verwendet den gemeinsamen
Owner; Familien- und Phasenvergleiche bleiben in den fachlichen Lesern.

## Umsetzung im sichtbaren Fenster

`ChroniclePanel` gibt den abgeglichenen Ausschnitt vor der ersten
Zusammenfassung an `chronicleSequencePresentation`. Ein längerer
Zugkontext liefert keine zusätzlichen Belege. Für Entnahmen und Gewinne
bestimmt `projectChronicleSequences` je Ereignis die geordneten Bezüge.
Nur eine durchgehend belegte Auflösung entfernt genau die zugehörige
Frage aus der Anzeigekopie. Bei null entnommenen Credits schließt auch
der Verzicht die Frage ab.

`creditDecisionDetail` gibt jeden vorhandenen Beleg einmal in dieser
Reihenfolge aus. Gleiche Quelle und gleicher Betrag begründen keine
Zusammenfassung. Eine neue Frage und weitere Ergebnisse behalten ihren
eigenen Platz. Wenn eine erledigte Frage wegfällt, bleiben eine weitere
öffentliche Folge und die Aktionsmarke bei der auslösenden Handlung.
Die Gegenproben in `chronicle-withdrawal-window.test.tsx` vertauschen
zwei Abschlüsse und kombinieren sie mit einem neuen Angebot und weiteren
öffentlichen Folgen. Bei einem neuen Verlauf nach Undo entscheidet nur
dessen sichtbarer Ausschnitt.

Die öffentliche Herkunft einer Diagnose besteht aus Revision und
Ereignisnummer. Das Panel unterscheidet einen fehlenden Anfang, eine Lücke
und einen Widerspruch. Bei ungültiger Zuordnung prüft der vorhandene
Shared-Leser den ursprünglichen Beleg einzeln. Eine unmögliche Aufteilung
liefert keine Erfolgsmeldung. Kartenverweise stammen aus den erlaubten
Quittungen des Empfängers. Ablaufbezüge liefern keine zusätzlichen Namen.

## Prüfschritte und Überschneidungen

1. **03b.2** nach Entwurfsreview · Shared-Vertrag, neutraler Sammler und
   kontrollierte Gegenproben der Tabelle, einschließlich Filterung und Undo.
2. **03b.3** · Geöffnete und abgeschlossene Creditgewinne nativ mit Mehrfachbezug
   aus der Engine. Zwei echte Gewinne, unterbrochener Gewinn und Replay-Endhash.
3. **03b.4.1** · Getrennte Quellen, Forts und Kartendetails bei Abschluss
   und Neueröffnung in DE/EN/FR aus beiden Sichten.
4. **03b.4.2** · Web-Projektion beider Belege vor bestehender Choice-Verdichtung.
   Vollständige und abgeschnittene Ausschnitte in DE/EN/FR für beide Sichten.
   Alle unabhängigen Belege müssen erhalten bleiben.
5. **03c** · Empfänger und Kartenverweise einschließlich Beobachter, KI-Eingabe,
   Vollstand, Delta, Wiederaufnahme und Replay. Die KI-Positivliste
   `packages/ai/src/input-dto/public-event.ts` hat keinen Bedarf an neuen
   Darstellungsdaten. Keine Erweiterung ihrer Entscheidungen.

Die privaten `actorReferences` im [Engine-Ereignis](../../../../packages/engine/src/game/events/build-event.ts)
und die [internen Fortsetzungen](../../engine/execution-stack.md) bleiben
außerhalb der öffentlichen Chronik. Für jeden Empfänger gelten die
[Sichtregeln der Engine](../../engine/player-contract.md).


## Kumulative Zieh- und Installationsbeiträge

Der echte Ablauf „Ziehen, dann optional aus der Hand installieren“ speichert
seine öffentliche Herkunft im vorhandenen Pending. `ChronicleFlowCursor`
zählt nur tatsächlich berichtete Übergänge; wiederholte Meldungen innerhalb
desselben Übergangs aktualisieren denselben Schritt. Nicht berichtete
Unterstützungsaktionen erzeugen keine künstlichen Schrittlücken. Sein letzter
Berichtszeitpunkt bleibt intern im typisierten Ergebnisfeld der LegalAction.
Private Aktionskennungen und gezogene Kartenlisten gelangen nicht in den Bezug.

`CHRONICLE_START_SLOTS` reserviert bei den heutigen Erzeugern Platz 0 für
die aktuelle Auswahl, Platz 1 für den Zieh-/Installations-Elternablauf und
Platz 2 für das FirstDamage-Angebot. Letzteres kann schon öffentlich berichtet
sein, bevor dieselbe Aktion es für eine neue Korp-Einkommenswahl auf Platz 0
suspendiert. Die festen Plätze verhindern diese belegte Kollision. Je Familie
beginnt höchstens ein Ablauf pro Aktion; weitere gleichzeitige Starts erfordern
vor ihrer Einführung eine gemeinsame Reservierung.
Die gemeinsame Ereigniskomposition wahrt die Reihenfolge der Ursprünge.
Für die optionale Zugstart-Würfelfolge ist Platz 5 reserviert (nach den
bereits bestehenden Plätzen 3 für Exposure und 4 für FreeMaintenance).
`turnStartTagRoll` referenziert Angebot, Verzicht, offene Serie oder den
tatsächlichen terminalen Effekt per Effekt-ID; nur die gemeinsam geprüfte
Gruppe darf Frage und laufenden Zwischenstand ablösen. Der tatsächliche
Angebotsursprung bleibt in seiner nativen Fortsetzung; kein zweiter Tracker.
Ein tatsächlicher Tagempfang vor einer noch offenen unabhängigen Schadens-
oder Rewardfolge hat einen einzelnen öffentlichen Empfangsmarker, keinen
zusätzlichen Ablaufschritt. Der fachliche Leser bindet ihn an die tatsächliche
ursprüngliche oder sichtbare offene Serie. Die gemeinsame Projektion stellt
im selben Sammlerdurchlauf die genaue Ereignisidentität, Reihenfolge und
Kontinuität innerhalb ihres Segments bereit; ein gültiger Revisionswechsel
zwischen bereits akzeptierten Ereignissen unterbricht das Segment nicht.
Eine bei Bedarf verlangte gemeinsame Zugzugehörigkeit ist eine neutrale
Intervallbedingung. Die fachliche Herkunft, Würfe und tatsächliche Menge
bestimmt allein der Belegadapter, ohne einen zweiten Kontinuitätsscan.
Nur der genau passende Terminalbeleg ersetzt den Empfang; im regulären
Ausschnitt mit offenem Schritt und Terminal gilt derselbe nachgewiesene
Übergang. Ohne diese Bindung bleiben tatsächliche generische Folgen eigenständig.


Der geschlossene Beleg `drawInstall` verweist auf die vorhandenen Felder
`drawInstallStatus`, Quelle und tatsächlich gezogene Menge, beim Abschluss
zusätzlich öffentliches Installationsziel und tatsächliche Credits. Er kopiert
keine Nutzdaten. Zeichnen, Angebot und laufende Installation sind offen,
Installation und Verzicht terminal. Suchinstallation, Hardwarebündel und
Installation mit anschließendem Run erhalten damit keinen erfundenen Abschluss.

CHR-05c.1 hat dafür den eigenen geschlossenen Beleg
`revealedSearchInstall` auf Startslot 7 zunächst für öffentlich
vorgezeigte Stack-Suche auf die Hand mit installFoundCard. Der echte
Sucherzeuger bindet vor der ersten Auswahl die aktuelle Herkunft. Der
Suchabschluss belegt tatsächliche öffentliche Funde (einschließlich
Mehrfachdefinitionen), Handbewegung und Mischen; Angebot oder
Unverfügbarkeit derselben Transition bleibt ein Beleg. Die bestehende
Installationsfortsetzung bindet genau diese Funde und die tatsächlich
bezahlten Installationscredits und schließt erst bei eigenem Abschluss
oder Verzicht. Bei legitimer Zahlungsunterbrechung wird die notwendige
aktuelle Provenienz beim tatsächlichen Öffnen am bestehenden nativen
Zahlungsfenster einmal gebunden. Die Fortsetzung prüft vor der Zahlung
genau dessen mechanische Fensterkennung, ausgewählten Installationsvorgang,
Quelle, aktuelle Herkunft und autorisierte Funddefinitionen. Ein älterer
öffentlicher Journaleintrag ist hierfür weder nötig noch zulässig;
gekürzte Historie, JSON und Replay dürfen dieselbe zulässige Fortsetzung
nicht verlieren. Fehlende, beschädigte oder widersprüchliche Bindung wird
vor Wahlverbrauch, Zahlung oder Folge abgelehnt, kein rekonstruierter
Ersatz. Nur das zusätzliche reine Präsentationsfeld bleibt im konkret
gebundenen Fenster außerhalb des mechanischen Hashes; dessen tatsächliche
Kosten-, Fenster-, Ziel- und Installationsdaten bleiben hashwirksam.
Der gemeinsame Shared-Sammler und seine history entscheiden Kontinuität
und Revision. Die vorhandene Ergebnisliste ersetzt die entsprechende
projectSearch-Fortschreibung; kanonische Darstellung und gültige
Kontinuität sind Voraussetzungen für Ablösung. Ein Ausschnitt darf
tatsächliche Terminalfakten, aber nicht eine erfundene frühere Zahlung
oder Fundbewegung zeigen. Unabhängige Effekte und Picos getrennte private
Durchsicht bzw. tatsächlich öffentliche Folge bleiben erhalten.

CHR-06a.1 erweitert denselben Beleg und Cursor als Parameterfall ohne
Installationsgrant: `opened` mit `searchOnly` bindet die aktuelle
native Quelle und Fähigkeit, `searched` ist der tatsächliche terminale
Suchabschluss. Ausspielen verwendet die vorhandenen Zahlungseigentümer;
bei Aktivierung liefert deren nativer Kostenowner den tatsächlichen
Creditbetrag, auch null. Quellentrash bleibt am zuständigen Effektowner.
Die bestehende Ergebnisliste führt null/einen/mehrere öffentlich bewegte
Funde, einschließlich Wiederholungen einer Definition, und das tatsächliche
Mischen; kein erfundener Installationsschritt. Nacharbeit 1 trennt die
aktuelle native Herkunft (tatsächliche Quelle, gebundene Fähigkeit,
Suchparameter und erzeugtes Auswahlmaximum) vom reinen Präsentationscursor.
Die Herkunft ist mechanisch hashwirksam; allein der Präsentationscursor
des ausdrücklich öffentlichen Profils wird vom Hash ausgenommen. Die
Profilwahl folgt der tatsächlich gebundenen Suche, nicht irgendeiner
anderen Fähigkeit derselben Definition. Aktuelles JSON und Replay ab
regulär gebundener Öffnung benötigen kein früheres Journal; historische
bereits geöffnete Zustände ohne neue mechanische Bindung oder historische
Hashkompatibilität sind nicht als migriert belegt. Private Suchvarianten
und die bestehende installFoundCard-Fortsetzung bleiben getrennt. Der vorhandene Shared-Sammler bleibt die einzige Quelle
für Identität, Kontinuität und Revision.

CHR-06a.2 erweitert denselben Suchowner um den privaten Sichtparameter
für Stack→Griff ohne Installationsgrant und mit Mischen. Die aktuelle
mechanische Bindung enthält die tatsächlich laufende Fähigkeit, das
Suchprofil und die Sicht; nur der Präsentationscursor bleibt außerhalb
des Hashs. Der private Abschluss auf Slot 7 belegt ausschließlich die
tatsächlich öffentlich erlaubte Anzahl bewegter Karten und das Mischen,
niemals Funddefinitionen, physische Kennungen oder verdeckte Reihenfolge.
Die bezahlte Quelle wird nur aus der tatsächlichen öffentlichen Öffnung
abgeleitet. Öffnung und Abschluss müssen dieselbe Sichtvariante tragen;
abgeschnittene oder widersprüchliche Verläufe erfinden weder Zahlung noch
Aktionsmarke. Mantis bleibt ein Ausspielen mit verpflichtend genau einem
Fund, kein freiwilliger Nullfund. Der sichtbare gemeinsame Ablauf löst die
Altprojektion dieses Profils ab, ohne private Choice/Hand auszuweiten.
Look- und Installationsprofile bleiben getrennt.
Aktuelle JSON-Fortsetzung und aktuelles Replay sind geprüft; keine
Migration alter offener Choices oder historischer Hashes behauptet.

CHR-06a.3 schließt die native on-play Heap→Grip-Suche ohne Installationsgrant
an denselben Slot 7 an. Die gegenwärtige mechanische Herkunft bindet
Quellzone Heap und Nichtmischen zusätzlich zu Quelle, tatsächlicher
Fähigkeit, Filter und genau einer Pflichtauswahl. Der private Choice-
Sichtparameter bleibt unverändert: Erst die tatsächliche Bewegung aus dem
öffentlichen Heap liefert die Funddefinition, ohne physische Kennung.
Öffnung und Abschluss belegen die Zone und das Nichtmischen gemeinsam;
der Shared-Sammler lehnt eine Fortsetzung mit einem Stack-Beleg ab.
Die Ergebnisliste verwendet die Heap-Auswahlmeldung und den vorhandenen
Heap-Rücknahmetext mit tatsächlicher Zahlung (auch null), ohne Stack-
oder Mischmeldung. Eigenständige Folgen bleiben getrennt. Native Piloten
299 und 301 sowie deren jeweils zwei echte Ausspielvorgänge sind der
Beleg; die sofortige Heap-Rücknahme durch Junkyard BBS bleibt unverändert.
Aktuelle JSON-Fortsetzung, Replay und Hashgrenzen bleiben wie beim
bestehenden Suchowner; keine historische Migration.

Die bestehende semantische Vorstufe „Grip trashen, dann privat suchen“
verwendet denselben Suchowner und Slot 7. Die aktuelle mechanische Herkunft
bindet die kanonische Longtail-Capability, tatsächliche vorgelagerte
Trashmenge und daraus folgende Pflichtmenge. Zahlung und Trash stammen
aus dem ausgeführten Übergang; der bloße Beginn eines Zahlungsfensters
eröffnet die Suche noch nicht. Der öffentliche Öffnungsbeleg enthält
`gripTrashedCount`; der Sammler vergleicht den privaten Abschluss mit
der tatsächlich eröffneten Suchpflicht `searchedCount`.

Bei null Suchmenge gibt es keine Choice. Derselbe geschlossene private
`searched`-Beleg schließt in Schritt 0 ab und enthält `foundCount: 0`
sowie die tatsächliche Trashmenge. Das echte Ausspielen liefert Zahlung
und Aktionsmarke. Es entstehen weder künstliche Öffnung noch
`resolve_choice`. Bestehende RNG-Zwecke bleiben erhalten. Positive
Abschlüsse nennen weiterhin nur die öffentlich erlaubte Fundanzahl.
Ein Ausschnitt ab Schritt 1 ergänzt keine frühere Zahlung oder Trashmenge.
Die Ergebnisliste beansprucht eine Mischmeldung nur mit gültigem
lokalem Beleg auf dem tatsächlichen Suchschritt; unabhängige spätere
Installationsfolgen und Effekte bleiben bestehen.

Bei durchgehend belegtem Abschluss markiert `chronicleSequencePresentation`
alle vorherigen offenen Beiträge als abgelöst. Die Anzeigekopie trägt nur die
Belegarten in `settledReceipts`; Originalereignisse bleiben unverändert.
Tax, Rez, MU-Verlust, Credit- und Ersatzfolgen stehen unabhängig neben dem
Parenttext. Die ursprüngliche Aktion und ihre Aktionsmarke bleiben erhalten.
Lücke, fehlender Anfang oder widersprüchliche Bindung lösen keinen Beitrag ab;
die bisherige Nachbarunterdrückung greift bei behaupteten neuen Bezügen nicht.


## Gemeinsame Folgeziehungen nach Abschlussaktionen

Wartung und Wiederinstallation teilen den bestehenden Completion-Owner.
Der Cursor entsteht am tatsächlichen öffentlichen Ziehangebot auf dem
Choice-Startplatz 0. Bei Annahme geht er in den vorhandenen drawing-Zustand
über; Verzicht schließt ihn ab. Ein späterer Ersatz oder eine Creditwahl
besitzt einen jüngeren Ursprung und kollidiert damit nicht. Der echte
Zieh-/Installations-Parent behält Platz 1.

Der geschlossene Beleg `completionDraw` nennt nur das Profil maintenance,
installation oder damage und die Phase opened oder result. Der gemeinsame
Shared-Leser ordnet diese Kombination den vorhandenen kanonischen Feldern
zu. Ergebnis A und neues Angebot B dürfen im selben Ereignis vorkommen,
auch bei gleicher Kartendefinition. Ihre kanonischen Belegplätze bleiben
durch Profil und Phase getrennt. `ChronicleStep.slot` übernimmt den bereits
geprüften Platz aus der Projektion; kein zweiter Identitätsweg entsteht.

Die Anzeige unterscheidet Fragen, kumulativen Fortschritt, eigenständige
Ergebnisse und Effekte. Eine Frage entfällt nach der ersten kontinuierlich
gebundenen Antwort, während die Ziehung noch unterbrochen sein kann.
Frühere kumulative Ergebnisse entfallen erst beim tatsächlichen Abschluss.
Bei fehlendem Anfang, Lücke oder Widerspruch bleiben die sicheren
Einzelbelege erhalten. Eine spätere Antwort auf B entfernt niemals das
Ergebnis A im selben älteren Ereignis. Die Anzeigekopie speichert nur
Belegplätze; keine Mengen, Ziele oder Preise werden kopiert.

Completion-Fakten werden unabhängig zum primären Ergebnis komponiert.
Reparatur, Installation, Gebühren, Rez und Credit haben weiterhin ihre
zuständigen Ergebnisdarsteller. Der zweite Installationsleser und die
beiden alten Completion-Nachbarregeln sind entfernt, ebenso das nur zur
Verteilung zwischen den Lesern genutzte Decision-Flag. Die Wartungsziehung wird mangels einer aktuellen
Karte mit diesem Effekt ausdrücklich als kontrollierte Regelvariante
geprüft; ihre Registry-Variante bleibt auch während aller Replays aktiv.


FirstDamage verwendet denselben Leser, Beleg und Darstellungszusatz.
Sein Cursor entsteht erst beim ersten kanonischen Angebotsbericht, bleibt
bis zur Antwort am Reward und wandert bei unterbrochenem Ziehen in den
vorhandenen FirstDamage-Frame. Der minimale drawing-Zustand behält seine
Zähl- und Sequenzbindung; eine zweite Cursoruhr entsteht dort nicht.
Eine wiederhergestellte Frage erhält weiterhin ihre neue regelgültige
choiceId und stateVersion, aber keinen neuen öffentlichen Ursprung und
keinen wiederholten Angebotsbericht. Schadenskennung, physische Quelle,
Antwortreihenfolge, Ziehsequenz und Caller bleiben private Regelbindungen.

Die nativen Proben in `first-damage-followups-chronicle.test.tsx` prüfen
Geschwisterangebote, Korp-Zuteilung, Gebühren, beide Ersatzantworten,
Nullziehung und Verzicht sowie die einmalige Rückkehr zur Auszahlung.
`first-damage-offer-restoration-chronicle.test.tsx` verbindet Lucidrines
Run-Endschaden mit zwei Einkommen und Investment Firm: zwei Starts im
selben Ereignis bleiben getrennt, das restaurierte Angebot behält seinen
Ursprung. Eine zusätzliche native Folge mit Hourglass prüft die Unterbrechung
vor dem ersten öffentlichen Angebot: erst nach der Maintenance-Zuteilung
entsteht dessen Cursor, die spätere Antwort ist Schritt 1.
Beide Proben prüfen Replay, Hash und DE/EN/FR in beiden
Spielersichten und als Zuschauer.

Eine abgelöste reine Annahme-Choice erzeugt keine leere Bestätigungszeile.
Ablaufmetadaten allein gelten nicht als sichtbares Ergebnis. Die vorhandene
Sichtbarkeitsentscheidung berücksichtigt den tatsächlich formatierten Inhalt;
ursprüngliche Kosten, Aktionsmarken und unabhängige Folgen bleiben erhalten.

## Ein Ergebnisentscheid für öffentliche Choices

`formatChronicleEvent` verwendet für jedes `resolve_choice` den gemeinsamen
Sprachpfad. `hasProjectedOutcome` bezeichnet dessen tatsächliches primäres
Ergebnis; bloße Ablaufmetadaten und der generische Platzhalter sind kein
Ergebnis. Frühe Rig- und Hardware-Darsteller liefern dieselbe Aussage.
`shouldSuppressChronicleEventItem` erhält den Entscheid ausdrücklich neben
der bereits bestimmten Projektionsunterdrückung. Er liest weder
`prepareEvent` noch einen zweiten Choice-Darsteller. Die bestehenden
Sichtregeln für private Inspektion und verdeckte Betragswahl bleiben zuständig.

Die Effektanzeige verlangt die fertige primäre Unterdrückungsentscheidung.
Panel und Aktionshinweise verwenden dafür ihren bereits vorbereiteten
Eintrag. Eine reine Effektprobe kann ausdrücklich ohne primäre Zeile
arbeiten; ein produktiver Aufrufer darf die Aussage nicht durch erneutes
Formatieren oder einen Standardwert ersetzen.

Öffentliche Aufdeckungen behalten ihre veröffentlichten Zielbindungen.
Einzelziele nennen Fort, Bereich und Position; Mehrfachziele verbinden
jeden Namen mit seinem veröffentlichten Ort. Teilkataloge dürfen gelieferte
öffentliche Namen nicht verkürzen oder ihre Reihenfolge verschieben.
Archivrückholung und Archivaufdeckung veröffentlichen Titellisten mit
Pipe-Trennung. Der gemeinsame Titelleser behandelt einzelne und doppelte
Pipe-Trenner wie der bestehende Review-Verbraucher; Kommas sind Bestandteil
eines Titels. Öffentliche Agenda-IDs bestimmen einen ausstehenden
Gypsy-Folgeschritt unabhängig davon, ob dessen Katalogtitel bereits geladen ist.
Widersprüchliche Listen und fehlende erforderliche Zielbindungen führen
zur strukturierten Diagnose. Verdeckte Suchziele erscheinen auch bei
vorhandenen fremden Kontextnamen nicht in Chips oder Kartenverweisen.

## CHR-05a.2 · Öffentliche Ergebnisliste für gebundene Fortsetzungen

Die Einzel-Aufdeckung reserviert ihren Cursor im Expose-Owner vor der ersten
Prävention (Startplatz 3). Sonder-Rez, Wiedereröffnung, Pass/Review und
technischer Abschluss behalten dieselbe Herkunft. `exposure` referenziert die
Phase und bei tatsächlich ausgeführter Vorbereitung den unveränderten Index
in `iceMeasurementChanges`. Der native aktivierte Zahlungseigentümer meldet
den gezahlten Betrag; erfolgreicher Präventions-Rez meldet unabhängig davon
seine eigene bereits öffentliche Quelle und den revalidierten Preis.
Der Shared-Leser fordert die tatsächlich zulässigen Phasen, den ursprünglichen
Messort im kontinuierlichen Verlauf, bei Reviewabschluss dieselbe veröffentlichte
Zieldefinition und Position sowie bei Verhinderung den tatsächlichen use-Entscheid.
`exposePreventionDecision: "use"` ist ausschließlich in Phase `prevented` gültig.
Der Beleg fordert dann zusätzlich die öffentliche Präventionsquelle
`sourceDefinitionId` und tatsächlich bezahlte nichtnegative `paidCredits`,
einschließlich 0. Fehlende oder ungültige Quelle beziehungsweise Zahlung führen
zur Diagnose; die eigenständige Reaktion darf nicht still entfallen.
Fehlender Anfang oder eine Lücke sind keine zusätzliche Quelle von Wissen.

Die gewöhnliche gewählte Mehrfachaufdeckung verwendet denselben Startplatz 3
und `exposure`-Belegtyp, aber die getrennten Phasen selection (offen) und
selected (abgeschlossen). `chosenExposureProfile` prüft die tatsächliche
öffentliche on-play-Fähigkeit für den jeweiligen Parameter; min/max bleiben mechanische
Parameter. Der native Start schreibt den Cursor auf die vorhandene gebundene
Choice, die Report-Koordinate ist hashneutral. Der Play-Zahlungsowner meldet
`exposurePlayPaidCredits`, die Eröffnung trägt denselben bezahlten Betrag und
keine vorzeitigen Targetdaten. Der Abschluss enthält eine geordnete Liste aus
`definitionId`, `serverId`, `area`, `index`, exakt gegen tatsächlich emittierte
Anzahl und Positions-/Definitionsfelder geprüft. Bei zulässiger leerer Wahl ist
die Menge leer; es wird kein Reviewfenster oder Sofortabschluss ohne zulässige
Aktion erfunden. Der Shared-Leser trennt diese Bindung von skalaren Einzelphasen
und überprüft die Herkunft und Aktionsart. Der bestehende ResultList-Owner
ersetzt nur die aktuelle native gewählte Primärquittung; fehlerhafte Claims
diagnostizieren, geschnittene Historie liefert nur einzeln belegte Quittungen,
keine geerbte Aktion oder Zahlung. Gleichartige unabhängige Ergebnisse bleiben
bei gültiger und ungültiger Hauptquittung separat. Rohinstanzkennungen und
ungewählte Kandidaten sind nicht Bestandteil des typisierten Ergebnisbelegs.

Bei `scope=single_data_fort` führt derselbe Exposure-Beleg die tatsächliche
Fortvorwahl (`fortSelection`, Schritt 0), entweder den nativen Verzicht
(`fortDeclined`, Schritt 1, Anzahl null, ohne Fort-/Zielangaben) oder den
wirklichen Übergang zur Zielwahl (`fortSelected`, Schritt 1) und den
Abschluss (`fortTargetsSelected`, Schritt 2). Die bereits öffentlich
emittierte Fortkennung bindet Übergang und Abschluss, einschließlich leerer
Zielwahl. Keine private Auswahloption, Rohinstanz oder ungewählte Karte
legitimiert öffentliche Fakten. Die zwei native Choice-Quellenfelder binden
die beim tatsächlichen Play festgelegte Instanz/Definition unabhängig vom
bestehenden mechanisch gehashten Quellenstring; Überleitung und Abschluss
prüfen beide vor Mutation zusammen mit Version, Parameter, legalem Fort und
Zieloptionen. Der Hash kanonisiert ausschließlich die exakt gleichen
redundanten Spiegel der vollständigen Quellenbindung; widersprüchliche
Spiegel bleiben hashwirksam. Nur einerseits der zusätzliche Cursor und
andererseits die nachweislich gleichen redundanten Spiegel werden so
behandelt. Die Actor-Sicht behält ihre vorige Form und den privaten
Quellenstring. Alte bereits offene Snapshots ohne Cursor/Spiegel bleiben
hashgleich, aber sind ohne neue Herkunft nicht auflösbar: keine Migration
und keine Rekonstruktion aus History. Der ResultList-Owner schließt die
wirklich beantworteten Fragen und zeigt nur die aktuelle öffentliche
Fort-/Zielquittung, Kosten und Aktionsmarken exakt einmal. Ein bei beschädigter
Primärquittung bereits erkannter aktueller Claim erhält die echte lokale
Aktionsmarke auch nach Entfernung ihrer alten Darstellungsspiegel; keine
geerbte Marke. Skalare und andere Scope-/Breach-Familien bleiben getrennt.


Die optionale freie Wartung reserviert den Cursor vor dem ersten On-play-Effekt
(Startplatz 4), im vorhandenen `pendingRunnerOnPlay`. Der tatsächliche
Play-Zahlungsowner belegt die Kosten. Bei Ziehunterbrechungen bleiben die
ursprüngliche Herkunft und tatsächlich berichteten Effektplätze erhalten.
`freeMaintenance` referenziert die Phase (pending/offered/repaired/declined/
unavailable) und die bereits nummerierten öffentlichen Gewinn-/Zieheffekte.
Die Auflösung beansprucht zusätzlich genau diese Effektplätze. Andere
Effekte und unabhängige Gegenreaktionen bleiben getrennt. Unverfügbare
Wartung verspricht keinen Abschluss einer nie angebotenen Wahl.

`chronicleReceiptSlots` bildet die typisierten Belegplätze desselben Ereignisses
ab; eine konkurrierende Zuweisung sperrt alle beteiligten Ansprüche. Der
bestehende Sammler bestimmt nach Lieferabgleich die durchgehende Herkunft,
nicht Web-Text oder Karten-ID. `sequence-presentation.ts` reicht nur seine
geprüften durchgehenden Schritte an `result-list.ts` weiter. Dieser
Präsentationsowner liefert geordnete Beiträge, deren offener Listenpunkt
über den gebundenen Abschluss ersetzt bzw. entfernt wird. Nur beanspruchte
Belege werden aus der Anzeigekopie entfernt; unabhängige Wirkungen und
Reaktionen verbleiben im normalen Pfad. Der vollständige Originalverlauf
und Replay bleiben unverändert. Eingeschränkte und widersprüchliche
Verläufe liefern Diagnosen und vorhandene Einzelquittungen, keine erfundene
Vollständigkeit. `ChronicleEntry` zeigt die Ergebnisliste als semantische
Liste in allen bisherigen Detailmodi, Quelle und Aktionsmarke einmal.

Eine weitere Kombination bereits unterstützter öffentlicher Gewinn- und
Ziehbelege benötigt nur echte Ergebnisreferenzen; der synthetische
Mischfall in `chronicle-bound-result-list.test.tsx` trägt zwei unterschiedliche
Abläufe derselben Quelle und ein Ereignis mit Abschluss und neuer Öffnung.
Native Proben `chronicle-bound-continuations.test.ts` und
`chronicle-bound-result-list.test.tsx` prüfen LegalActions, beide Sichten,
Beobachter, JSON, Replay-Endhash, DE/EN/FR und simple/medium/full. Eine
vollständige Migration aller Chronikfamilien ist nicht Teil dieses Pakets.


## CHR-06b.1c · Öffentliche Stack-Inspektionsliste

Die vier geschlossenen Phasen werden aus `readStackInspectionReceipt`
in derselben Ergebnisliste formatiert: betrachtete Anzahl, echte
öffentliche Funde, Zahlung einschließlich null bei Fund, Verzicht, Mischen
und tatsächlicher öffentlicher Reststatus. Die offene Auswahl bzw. Restordnung
wird erst durch einen akzeptierten passenden Abschluss ersetzt. Im Ausschnitt
erscheinen vorhandene gültige lokale Fakten ohne rückwirkende Zahlung oder
Fundliste. Der Sammler erzeugt weiterhin Diagnosen für fehlenden Anfang,
Lücken, konkurrierende und beschädigte Ansprüche. Fehlende kanonische Titel
führen zusätzlich zur bestehenden Belegdiagnose. Keine neue Gruppierung,
keine Rekonstruktion aus flachen Alttexten, keine Änderung der Originalereignisse.
Unabhängige gleiche Effektplätze bleiben unabhängig und reale spätere
Aktionsmarken bleiben am tatsächlichen Ereignis. Eigene aktuelle
Aktionskosten/-ordinale und der gebundene Akteur sind unabhängig von der
Gültigkeit des Inspektionsprimärclaims. Auch bei fehlendem oder
widersprüchlichem Claim bleibt eine tatsächlich lokal bezahlte Aktion mit
eigener Marke erhalten; bei Direktdiagnose bleiben separat durch den
bestehenden semantischen Owner belegte Gebühren/Folgen sichtbar. Es wird
keine Marke aus einem früheren Ereignis oder aus einer bloßen Choice
übernommen; auch eine gültige direkte Fortsetzung darf keine im
Formatierungskontext geerbte Marke statt ihrer eigenen tatsächlichen Marke
verwenden. Kein beschädigter Inspektionswert wird als Zahlung übernommen.
Der ehemalige, produktiv ungenutzte Fortsetzungsindex der Primärbindung ist
entfernt, lokale exakte `matchesPrimary`-Bindung bleibt. Eine exakt gebundene
Eigeninstallation erhält die Zeilen an ihrer normalen öffentlichen
Installationsmeldung. Falls eine gleichzeitig eröffnete Inspektionswahl
die gewöhnliche Ereignis-Sicht redigiert, darf ausschließlich der schon
öffentlich belegte kanonische Installationstitel aus der positiv gebundenen
Liste im Titel erscheinen; kein Ausweiten der Sichtklasse/Kartendetails.
Ein fehlender Claim kann gültige lokale Öffnungsfakten erhalten; ein
verbleibender Claim ohne Beleg kann dagegen die identifizierte Gruppe durch
Shared verwerfen. Ein widersprüchlicher flacher Altwert beansprucht keinen
Primärtext, auch wenn der unabhängige geschlossene öffentliche Beleg gültig
ist. Automatische Resultatlisten ohne diese Bindung sind
keine eigene Spieleraktion. Private Top-/Restkarten und ihre Reihenfolge sind
kein Präsentationsinput.

### Tatsächliche HQ-Breach-Aufdeckung (CHR-06b.8)

Die bestehende Fähigkeit am tatsächlichen Breachbeginn meldet im selben
Exposure-Slot die öffentliche Menge in nativer Reihenfolge. `breachReview`
ist offen, wenn die wirkliche native Bestätigung erstellt wurde;
`breachObserved` ist ohne diese Bestätigung abgeschlossen.
`breachClosed` schließt ausschließlich die durch Run/Breach/Quelle,
aktuelle Zielreihenfolge, Choice und Version gebundene Review. Kein
erneuter Exposure-Bericht, Play-Poolpreis oder Klick. Die wirklichen
unabhängigen Run-/Access-Aktionen und Folgen bleiben bei ihrem eigenen
lokalen Owner. Der Leser bindet Run/Breach sowie das tatsächliche
Fort-/Pile-Paar und dessen effektiven HQ-Zugang; bloßes HQ-Label genügt
nicht. Die öffentliche Ergebnisliste unterscheidet native Exposureziele
von gegebenenfalls zuvor vorhandenen öffentlichen Beobachtungen, die
nicht neu als eigene Aufdeckung zugerechnet werden. Gleichartige
Definitionen an verschiedenen Positionen bleiben einzelne Ergebnisse.
Ein Abschluss ohne Anfang erzeugt keine neue Quellen-/Ergebnisliste.
Die mechanisch bereits im Run und alten Choice-Source gehashte
Originbindung bleibt erhalten. Der unabhängig vom Review-Owner belegte geschlossene Run/Breach-Spiegel
enthält seit N1 ausdrücklich das tatsächliche ursprüngliche Breach-Fort
und den optionalen Pile-Server; vor Choice-Verbrauch muss das ganze
Paar exakt erhalten sein, auch wenn das geänderte Paar weiterhin HQ
effektiv erreicht. Nur bei exakter Übereinstimmung aller Herkunftsfelder
ist der Spiegel redundant kanonisiert; widersprüchlicher oder
unvollständiger Ursprung bleibt mechanisch wirksam. Cursor ist Präsentation.
Alte bereits offene Reviews ohne Herkunftsbindung sind nicht zur
Fortsetzung freigegeben (keine Migration).


### Scope-Batch (CHR-06b.10)

Ein gemeinsamer Batch für `all_ice_single_fort` und
`one_card_each_of_distinct_forts`, nicht ein Exposure-Beleg je Ziel. Die
native tatsächliche Play-Herkunft (Quellinstanz/-definition, Turn, Action-ID,
Origin-Version und tatsächlicher bezahlter Preis) sowie ursprüngliche Slots,
genau ausgewählte geordnete Positionen und processed/remaining/current/revealed
werden privat beim bestehenden Owner gehalten. Der vorhandene reguläre
Heap-Play-Grant-Owner prüft die tatsächliche Wahl vor Zahlung. Bei einem
Heap-Play bleibt das gebundene Paar aus Grant-Instanz und -Definition
privat/hashwirksam; die öffentlich entfernte Prep muss den aktuellen
Spielzug und denselben aktiven Grant belegen. Ein normaler Grip-Play
behält die tatsächlich gespielte Prep im Heap; beliebige RFG-Karten
sind keine zulässige Quelle. Die jeweilige aktuelle Choice muss Herkunft, ursprüngliche Auswahl und Cursor exakt bestätigen,
bevor pass/use/rez, Zielwechsel oder Review/done verbraucht wird. Nur
wirklich neue Aufdeckungen werden als öffentliche Definition-/Fort-/Bereich-/
Positions-Tupel ausgegeben; keine privaten Instanzen, Kandidaten oder
verhinderten Definitionen. Bereits bekannte oder verhinderte Ziele werden
nicht als neue Aufdeckung gezählt. Gleiche Definitionen an unterschiedlichen
Positionen bleiben einzelne Ergebnisse. Echte mechanische Herkunft und
Slots sind hashwirksam; exakt passende redundante Choice-Spiegel und
Cursor werden kanonisiert, Widersprüche nicht. Alte offene Scope-Fortsetzungen
ohne diese Herkunft werden nicht repariert oder als neue Zustände migriert.

`scopeSelection` step 0 besitzt den tatsächlichen Playpreis; ein wirklich
kandidatenloser Distinct-Play kann stattdessen unmittelbar als `scopeResolved`
mit Preis und null Zielen enden. Nach tatsächlicher Auswahl folgen
`scopePrevention` (offen), `scopeReview` (positive neue Ziele, Review offen)
oder `scopeResolved` (null, abgeschlossen). Eine Korp-Antwort `pass`, `use`
oder Sonder-Rez `rez` wird in derselben Phase als eigene tatsächliche
Reaktion mit Quelle/Preis für use/rez quittiert; keine zusätzliche
Runner-Aktionsmarke. `scopeClosed` ist ausschließlich der wirkliche Abschluss
einer positiven Review ohne erneut gemeldete Ziele. Der öffentliche
Scope-/Reaktionsspiegel ist vom Primärclaim getrennt und prüfbar; tatsächliche
lokale Aktionen und unabhängig gemeldete Effekte bleiben erhalten, auch
bei beschädigtem Primärclaim. Shared prüft Phasen/Status, Scope, Quelle,
Actor, Version, tatsächliche Positionspaare und Reaktionsbindung. Der
Ergebnisquellspiegel gehört ausschließlich zu `scopeReview` und
`scopeResolved` und muss dort exakt der gebundenen Quelle entsprechen;
auch ein gleichlautender zusätzlicher Spiegel in Auswahl, Prävention oder
Abschluss ist ungültig. Die vom Scope beanspruchten `publicRevealKind` und
`revealKind` sind gemeinsam nur bei einem Ergebnis nach der Eröffnung
`expose`; beide fehlen sonst. Der gemeinsame Sammler/ResultList/Formatter/Panel
verwendet diese eine Folge.
Kein früherer Preis/Quelle/Ergebnis aus einem fehlenden Anfang rekonstruieren;
kein historischer Fallback für beschädigte aktuelle Marker. Andere Exposure-
Profile behalten ihre eigene bereits gebundene Phase am selben gemeinsamen
Owner. Kein neues Layout, Modusrückbau, Regelfork oder Replay-Reparatur.


### Öffentliche Agenda-Vorlage (CHR-06b.11)

Die vorhandene Score-Fähigkeit `reveal_top_rd_install_and_rez_ice_trash_rest`
verwendet den tatsächlichen CardSpec-Parameter für den R&D-Präfix. Quelle
ist die wirklich gewertete Korp-Agenda; bei der regulären verzögerten
Score-Reaktion beginnt die Vorlage erst nach dem tatsächlichen Runner-Pass.
Eine bezahlte Verhinderung erzeugt keine neue Vorlage. Native Score-Herkunft,
Quellinstanz/-definition, Turn, Action-ID, Score-Version, ursprünglicher
R&D-Präfix und aktuelle Wahl- und Ziel-/Variantenbindung bleiben am privaten
Owner. Widersprüche werden vor Verbrauch/Mutation am bestehenden Owner
abgelehnt; keine Rekonstruktion aus History, sichtbarem Titel oder Saldo.
Der gemeinsame Cursor führt einen Beleg für den ganzen Ablauf. Nur passende
redundante Präsentationskoordinaten sind hashneutral.

`agendaPurge` unterscheidet den wirklichen Runner-Reviewbeginn, die offene
obligatorische Ziel-/Rez-Variantenwahl und den wirklichen Abschluss. Leeres
R&D endet direkt; Nicht-ICE oder tatsächlich nicht legal installierbares ICE
bleiben getrennt von einer ausgeführten Installation, auch wenn ein nativer
Installationshook sie unterbricht. Die tatsächlichen geordneten Definitionen,
Ergebnispositionen, Fort-ID (einschließlich tatsächlich erzeugtem Remote)
und gezahlten Zusatzkosten stammen vom vorhandenen Mutations-/Zahlungsowner.
Keine neuen Regel- oder Zufallsmechanismen, keine private angebotene
Zielvariantenliste, rohe Instanz-ID oder unaufgedeckte Karte im neuen
öffentlichen Beleg.

Shared-Leser/Sammler und dieselbe ResultList/Formatter/Panel übernehmen
nur den eigenen aktuellen Primärbeleg und seine gebundenen Spiegel. Score
und Agendapunkte, tatsächliche lokale Aktionsmarken, unabhängige Effekte
und tatsächliche Zusatzkosten bleiben erhalten. Ein defekter aktueller
Primärbeleg erzeugt eine Diagnose statt eines erfundenen Abschlusses;
fehlende Anfangsschritte oder Mittellücken werden nicht rekonstruiert.
Unbeanspruchte historische Meldungen und andere Receiptprofile bleiben
getrennt erhalten. Kein Layout-/Modusrückbau und keine Migration alter
offener Zustände.


### Direkte private Stack→Rig-Programminstallation (CHR-06b.12)

Der gemeinsame native `p3_38.search_stack_install` führt beide wirklichen
Aktivierungsstarts mit Normalpreis und die bestehende vorbereitete Reserve.
Am ursprünglichen tatsächlichen Play bzw. der bezahlten Aktivierung wird die
Quellinstanz/-definition, Capability, Aktion, Turn, Version, tatsächliche
Zahlung und Ablage gebunden. Der Heap-Grant ist nur gültig mit dem konkreten
aktiven Grantpaar, dem öffentlichen entfernten Prep und dem passenden
Turnmarker. Beim vorgelagerten RSC-Schritt bleiben tatsächliche zwei
Deinstallationen und Mischen erhalten; dieselbe Bindung wandert zur privaten
Suchwahl. Keine pauschale Zulassung älterer RFG-Quellen. Das kanonische vollständige
Choice-Quelltupel gilt auch für den MU-Elternauftrag; eine Umkodierung in
`free` entbindet keinen ausführbaren aktuellen Auftrag von der Herkunftsprüfung.

Die aktuelle Wahl, der ausgewählte Stack-Programmtyp, die bestehende
Preis-/Reservequote, echtes MU-Freimachen und Zielvariantenauswahl werden
vor Verbrauch am vorhandenen Owner geprüft. Nach realem MU-Trash wird der
Preis am bestehenden Installationsowner erneut geprüft. Die Phasen des
`directStackInstall`-Belegs sind Vorbereitung, Auswahl, MU-/Zielweiterführung
und Abschluss bzw. tatsächlicher Reserve-Nichterfolg. Öffentliche Fakten
enthalten keine Kandidaten, private Auswahl-ID oder privaten ICE-Namen;
bei echter Installation erst Definition und tatsächliches zulässiges Ziel,
Zahlung, verbrauchte/ungenutzte Reserve und Mischen. Mechanische Bindung
bleibt Bestandteil des Zustands. Ausschließlich der vollständige, am
aktuellen nativen Auftrag erneut validierte redundante Präsentationscursor
wird im Regelhash kanonisiert; Herkunft, Auswahl und widersprüchliche
Spiegel bleiben hashwirksam. Ein fehlender Cursor ist nicht ausführbar.
Keine nachträgliche Replay-Reparatur alter ungebundener Fortsetzungen.

Shared-Leser, gemeinsamer Sammler, ResultList und Panel übernehmen denselben
Receipt. Der vorhandene native Report erzeugt einen lokalen typisierten
Beleg derselben tatsächlichen Quelle, Turn-/Versions-/Phasenbindung und
Zahlung sowie die tatsächlich zurückgegebenen zwei Programmdefinitionen
mit erfolgtem Mischen am vorgelagerten Owner. Er enthält keine private
Auswahl oder Quote. Die Shared-Prüfung
bindet aktuelle Phase, Preisprofil und erforderliche bzw. unzulässige
eigene Flat-/Nested-Spiegel; nur bestätigte eigene Primärfakten werden
aus der allgemeinen Darstellung übernommen. Poolzahlung und verbrauchte/
ungenutzte Reserve werden getrennt am tatsächlichen lokalen Beleg geprüft;
kein widersprüchlicher eigener Betrag dient als Ersatzbeweis. Auch die
echte Rückgabe und ihr Mischen überleben einen anderen kaputten Primärteil
nur mit ihrem unabhängig bestätigten lokalen Beleg. MU-Trash,
Quellentrash und sonstige unabhängige Effektfolgen sowie tatsächliche lokale
Aktionsmarken bleiben sichtbar. Fehlende oder widersprüchliche eigene Teile
werden diagnostiziert; eine enge Ansicht darf keinen früheren Preis
hinzuerfinden. Das ungenutzte typisierte `free`-Profil bildet keine weitere
aktive Fähigkeit. Andere Such-/Installationsfamilien, Spielregeln,
KI und RNG bleiben außerhalb.


### Temporäre Stack-/Heap-Programminstallation (CHR-06b.13 N2)

Der vorhandene `choose_stack_or_trash_program_install`-Owner bleibt für
beide Zonen und die tatsächliche kostenlose Installation zuständig.
Die gewöhnliche Play-Zahlung (ggf. Pool plus für Preps nutzbares Kartenguthaben)
ist getrennt davon. Am tatsächlichen Play-Owner werden die vollständige
mechanische Herkunft einschließlich Action-ID, Quellinstanz/-definition,
Fähigkeit, Turn, Version, tatsächlichem Preis und Disposition sowie das
aktuelle echte Heap-Grant-Paar gebunden. Ein privater aktueller
Quellmarker an der tatsächlich bewegten Prep ermöglicht die eindeutige
Prüfung auch nach zwei echten gleichnamigen Plays in demselben Zug über
die beiden verschiedenen Ablagewege. Der Marker erlischt mit dem Abschluss
oder der tatsächlichen Zonenabreise; er bleibt in der laufenden Mechanik
hashwirksam und wird nicht in Spielersichten oder öffentliche Ereignisse
übernommen.

Die Pflichtquellenwahl bietet ausschließlich Zonen mit tatsächlich legal
installierbaren Programmen. Der aktuelle gemeinsame Ziel-Leser führt
Aktivierung, Fortsetzungsprüfung und Cursor-Kanonisierung über denselben
reinen `hidden-zone-program-admission.ts`-Zulassungsowner, unabhängig von
der Runtime-Komposition; bloße
Quell-/Zielanzahl ersetzt keine Optionsbindung. Programmauswahl und ggf.
der vor der Installation tatsächlich notwendige MU-Trash tragen dieselbe
Herkunft mit den erwarteten privaten Spiegeln, der aktuellen Choice-ID und
Version. Die native Prüfung verwirft widersprüchliche oder fehlende
aktuelle Bindungen vor Verbrauch bzw. Mutation. Nur ein vollständiger,
gültiger redundanter Präsentationscursor ist hashneutral; Auswahl,
Herkunft, Marker und beschädigte Spiegel bleiben wirksam. Kein Altchoice-
oder historischer Replay-Reparaturpfad.

Der gemeinsame ChronicleFlowCursor führt `source`, `selection`, `memory`
und `installed`. Die private Auswahl verrät weder die gewählte Definition
noch zuvor nicht öffentlich bekannte Kandidaten; auch die gewählte Zone
wird erst zusammen mit dem tatsächlich installierten Programm ausgewiesen.
Für den aktuellen CardSpec wird der Stack auch nach Heap-Installation wie
bisher gemischt. Der öffentliche Stackfund wird nur im tatsächlich
vorgelegten Stackfall bezeichnet. Ein eigenständiger lokaler typisierter
Beleg desselben nativen Owners verknüpft die tatsächlichen Kosten und
Ergebnisse mit ihren Flat-/Nested-Spiegeln. Actor und Aktion sind mit
der aktuellen nativen Phase gebunden; ein Heap-Abschluss besitzt keinen
eigenen Kartenalias, auch nicht mit scheinbar passender Definition.
In beiden Installationszonen führt der aktuelle Owner ausschließlich
`installedProgramDefinitionId`; der zusätzliche `installedCardDefinitionId`
ist in keinem der drei Spiegelorte zulässig, selbst bei identischem Wert.
Dasselbe gilt für den bereits in früheren Phasen ausgeschlossenen, vom
nativen Abschlussowner ebenfalls nicht emittierten `searchedZone`-Alias;
die tatsächliche Zone bleibt an der typisierten Receipt-Bindung.
Der gemeinsame phasenbezogene lokale Leser diagnostiziert diesen
Primärwiderspruch vor der Übernahme; der unabhängige tatsächliche
Installations- und MU-Beleg bleibt davon getrennt.
Beschädigte Primärteile dürfen unabhängig belegte Kosten, MU-Folgen, tatsächliche Installation oder
spätere Rückgabefolgen nicht verschlucken.

Die bestehende Rückgabepflicht bleibt an der tatsächlich installierten
physischen Karte gebunden. Ein privater Installationsanker an dieser Karte
bindet tatsächliche Ursprungs- und Installationsversion und erlaubt die
Prüfung der einzigen vorhandenen Pflicht auch dann, wenn ihr eigener
Kontext oder die gesamte Pflicht fehlt. Der Anker ist hashwirksam, keine
zweite Rückgabeliste, und wird nicht veröffentlicht. Vor einer fälligen
Rückgabe müssen alle noch bestehenden Pflichten ihre gültige Kontext-
und Ankerbindung besitzen. Deren gemeinsamer Verlust gilt nicht als
Beweis eines historischen Zustands. Auch eine einzelne beschädigte
Pflicht in einer Gruppe wird vor jeder Lifecycle-Mutation strukturiert
abgelehnt; kein ungruppiertes Abarbeiten. Die gemeinsame
Zonenabreise beendet Anker und Pflicht; eine
spätere Neuinstallation erbt sie nicht. Die vorhandenen Turn-end-/Lifecycle-
Owner liefern geordnete tatsächliche Rückgaben und tatsächlich mit ihnen
getrashte gehostete Karten einschließlich verschachtelter Gäste einmalig.
Bei einer unterbrochenen Zugendfolge bleibt der Beleg bis zum wirklichen
Fortsetzungsabschluss aus. Der native Rückgabeowner bindet endenden
Runner-Zug, Turnserial, tatsächlichen Abschlussaktionstyp und deren Actor
auch bei Tag- oder Schaden-/Belohnungsfortsetzung; keine Liste spezieller
Fähigkeitskennungen entscheidet über die Rückgabe. Der spätere `returned`-Beleg ist ein eigener abgeschlossener Ergebnisstart,
keine offen gehaltene Spielerwahl, kein weiterer gezählter Play und keine
Rekonstruktion aus History. Die tatsächliche Quellenfähigkeit und die
Installationsversion (normale Auswahl oder wirklicher MU-Zwischenschritt)
bleiben an der bestehenden Pflicht gebunden. Wenn die primäre
Quell-/Hostzuordnung beschädigt ist, überleben unabhängig belegte
Rückgabedefinitionen und gehostete Trashdefinitionen als unzugeordnete
Fakten, nicht als erfundene neue Zuordnung. Wenn der tatsächliche
Lifecycle die Karte nicht auf die Hand bewegt, entsteht keine erfundene
Rückgabe und kein Präsentationsfehler darf diese native Auflösung verhindern. Shared-Leser/Sammler und dieselbe ResultList
verarbeiten beide Belege mit den allgemeinen Diagnose-/Claimgrenzen und
unveränderten übrigen lokalen Aktionen, Marken und Folgen. Kein neuer
allgemeiner Hosting-/Suchowner, keine neue kostenlose B12-Familie und keine
Übertragung auf Test Spin. Lokale Integration/Abnahme bleibt eine separate
Prüfung.

### Archives→HQ-Rücknahme

Der bestehende mechanische Owner `corp_archives_to_hq` behandelt
Operations- und installierte Aktivierungsquellen über dasselbe Profil.
Die tatsächliche HQ-/Agenda-Herkunft bzw. Serverplatzierung, tatsächliche
Zahlung, Quellaktion und private gebundene Wahl werden an den zuständigen
nativen Einstiegspunkten erfasst; `corp-archives-recovery-origin.ts`
prüft die aktuelle Phase, Disposition und vollständige Optionsbindung.
Die Wahl verbraucht ihren Kontext erst nach der wirklichen Bewegung.
Der öffentliche Beleg kennt keine private Quellinstanz, Grant-IDs oder
Kandidaten. Eine freiwillige Nullwahl ist ein geschlossener Beleg,
kein zweiter Primärverbrauch. Die tatsächliche Zahlung wird unabhängig
vom Netto-Creditdelta berichtet; der Aktionsmarkenbereich muss zu seiner
belegten Klickzahl passen. Der bestehende gemeinsame Cursor, Shared-Leser,
Sammler und ResultList-Owner übernehmen nur die verifizierten eigenen
Primärinformationen. Bei widersprüchlichen Familienbelegen bleiben nur
jeweils unabhängig bestätigte Quellen-, Zahlungs- und Bewegungsfakten
und sonstige gültige Folgen erhalten. Private Identitäten werden nie aus
Mengen, späteren Kartenpositionen oder vermeintlich gleichwertigen
Aliasfeldern abgeleitet. Die tatsächliche öffentliche Reveal-Reihenfolge
wird nur durch den vorhandenen Bewegungsowner veröffentlicht.

### Unmittelbare Runner-Rücknahme nach Grip

Zwei native Top-Quellen (Heap oder gehostetes Programm an der
Aktivierungsquelle) sind Parameter eines atomaren `runnerGripReturn`
Belegs mit abgeschlossenem Schritt 0. Die echte aktuelle physische
Topinstanz, Quellplatzierung und öffentliche Autorität führen vor der
Zahlung. Der bestehende Zahler berichtet die tatsächlich verbrauchten
Credits einschließlich echter Null und Aktionen; keine Saldoableitung.
Die Bewegung und ggf. Auflösung ausschließlich ihrer Hostbindung liegen
beim vorhandenen Mutationsowner. Shared-Leser und Sammler prüfen die
jeweils emittierten eigenen Spiegel, und die vorhandene Ergebnisliste
führt Quelle, echte Zahlung/Aktionsmarke und öffentlich belegte
Rückgabeidentität zusammen. Fehlende/inkonsistente eigene Belege werden
diagnostiziert. Unabhängige Belege für einzelne fachliche Folgen werden
am gemeinsamen Shared-Leser separat gebunden; ein fehlendes oder
ungültiges Feld in einer anderen Belegquelle ist kein Gegenbeleg.
Tatsächlich widersprechende, fachlich gebundene Werte verhindern die
betroffene Folge, nicht die übrigen unabhängigen Fakten. Eine fehlende
Primärquittung wird nicht rekonstruiert. Nicht emittierte Kartenaliase
und private Instanz-IDs liefern keine zusätzliche öffentliche Identität.
Fremde Runner-Belege sind keine Autorität für Archives-Zahlungsfakten.
Die gemeinsame Web-Claim-Erkennung bindet das ursprüngliche Ereignis
(auch bei bereits projizierter Anzeige) und lässt fremde Local-only-
Belege keinen positiv gebundenen Archives-Owner verdrängen. Die
vorhandene Aliasquarantäne bleibt unabhängig vom Ergebnisanspruch
wirksam; tatsächliche Archives-Identitäten stammen weiter aus ihrem
Shared-Leser. Native Runner-Marker und -Parts behalten ihre Diagnose. Aus der atomaren
Rücknahme entsteht keine neue Such- oder Auswahlhistorie.

### Atomare öffentliche Heap→Rig-Programminstallation (CHR-06b.16)

Der vorhandene aktivierte Fähigkeitseffekt für offene Heap-Programme
verwendet denselben `directStackInstall`-Beleg, mit geschlossenem
Profil `heap_discount` und ausschließlich abgeschlossenem Schritt 0.
Die LegalAction bindet die aktuelle physische Quelle, das offene
Heap-Programm, Host, Zielparameter und bestehende Preis-/Zahlungsoption.
Der Aktivierungsowner prüft Aktion, Seite, Version, Quelle und das
erneuert ermittelte gebundene Angebot vor der Zahlung. Der native
Installationsowner führt den tatsächlichen Rabatt (zwei Credits,
Minimum null); die durch das Entfernen der Quelle freigewordene MU
zählt. Keine neue MU-Auswahl, Suche, Mischung oder Nullwahl. Eine
öffentliche Installationsidentität ist physisch gebunden und kein
nachträglich interpretierter Listenindex.

Die Aktivierung meldet den tatsächlichen Quellenabgang nach RFG und
verbrauchten Klick am Kosten-/Mutationsowner. Das Ergebnis des inneren
Installationszahlers führt echte Zahlung einschließlich null, getrennt
von tatsächlichen Aktivierungskosten und späteren Creditgewinnen.
Gehostete Credits enthalten gegebenenfalls wiederkehrende Anteile;
diese werden nicht zusätzlich summiert. Öffentliche Zahlungsquellendefinitionen
stammen aus tatsächlichem gehostetem Verbrauch. Die physische Installation
wird vor OnInstall erfasst, einschließlich öffentlicher Position des
Hosts und unabhängiger ICE-/Subtypebindung. Host oder Ziel kann
ausdrücklich null sein; fehlende oder illtypisierte Werte sind davon
zu unterscheiden. Quellen-/Hostabgang und tatsächliche OnInstall-Folgen
bleiben separat, auch eine noch offene Pflichtaktion. Keine private
Instanz- oder Zahlungsquellenkennung im öffentlichen Receipt.

Die bestehenden Stackprofile behalten ihre Such-, Choice-, Shuffle- und
Fortsetzungsverträge. Shared prüft den atomaren eigenen Beleg und bindet
unabhängige einzelne Folgen jeweils an ihren tatsächlichen Local- oder
Part-Zeugen; fehlende/illtypisierte innere Angaben verdrängen keinen
gültigen anderen Zeugen, echte gebundene Widersprüche betreffen nur die
eigene Folge. Die Primärquittung bleibt bei Defekt diagnostiziert und wird
nicht rekonstruiert. Die vorhandene Ergebnisliste kann Quell-RFG,
tatsächlich bezahlte Installation, Platzierung und Aktionsmarke genau
einmal darstellen. Die gemeinsame Claim-Erkennung bindet das
Originalereignis, auch wenn bereits projiziert; fremde ungebundene
Locals werden nicht zur Autorität für andere Fakten. Die öffentliche
Referenzsammlung bewahrt gebundene öffentliche Identitäten und unabhängige
Effekte, nicht private oder fremde Aliaswerte. Kein eigener Kartenowner,
neues Receipt-Kind, Such-/Shuffle- oder Historien-Fallback. Geltungsumfang
und geprüfte Grenzen: [Messung](Messung.md).
