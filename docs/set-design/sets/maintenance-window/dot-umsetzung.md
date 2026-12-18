# Dot-Auftrag – Wartungsfenster auf 166 Karten erweitern

## Ziel und verbindlicher Stand

Setze den abgestimmten Entwurf in NETGRID vollständig um. Liefere spielbaren Code,
Kartentexte, die zugehörigen Daten und Tests sowie die unten beschriebene Bildarbeit.
Arbeite in einem eigenen Cloud-Checkout auf `codex/wartungsfenster-166` ab dem
übergebenen Auftragscommit auf `main`. Der Entwurf ist auf den Git-Stand
`847233424b09f75f301362ba7086cfe38c5f5eaf` festgelegt. Alle fünf Quellen liegen
neben diesem Auftrag. Der Chatverlauf wird nicht benötigt.

1. [Kartenentwurf](cost-curve-draft.md) führt für Namen, Werte, Kartentypen,
   Texte, Flavour und Wirkungen. Lies auch die Einzelfassung zu MW-C36 und die
   ausführlichen Abschnitte zu den zwölf Neuzugängen. Bei Bestandskarten gelten
   die unerwähnten Werte und Bedingungen ihrer bisherigen CardSpec weiter.
2. [Setbrief](brief.md) führt für die gemeinsamen Mechaniken einschließlich
   [Ersatzteile verwerten](brief.md#ersatzteile-verwerten-im-entwurf).
   Ältere Ausbauziele im Brief sind historisch.
3. [Subtypprüfung](subtype-review.md) ergänzt die neun übernommenen Typzeilen
   und Double bei MW-R70. Die [Tischprüfung](tabletop-review.md) präzisiert
   angenommene Entscheidungen, Zeitpunkte und Grenzfälle.
4. [Funktionsvergleich](functional-comparison.md) liefert Vergleichsfälle,
   die Zuordnung E1 bis E12 und Prüfideen. Offene Alternativen, frühere Fassungen
   und Balancehypothesen in den Analysen bleiben außerhalb der Umsetzung.

Dieser Auftrag gilt mit der Übergabe an Dot für die Umsetzung und Prüfung im
Arbeitsbranch. Die Statuszeile zum Grunddesign dokumentiert den Stand der Vorlage.
Bestehende Freigaben und Gates für den Spielbetrieb bleiben wirksam.
Committe die Etappen und pushe zum Abschluss ausschließlich deinen Arbeitsbranch
`codex/wartungsfenster-166` nach GitHub in `LevelX2/NETGRID`. Dieser Push ist
ausdrücklich beauftragt. Kein Force-Push, kein Pull Request, kein Push oder
Merge nach `main` und kein Release. Codex prüft den Branch lokal.
Die Übernahme nach `main` erfordert eine gesonderte Freigabe.

## Vollständiger Umfang

Das bestehende Set behält seine ID. 154 bisherige Karten ergeben mit zwölf
Neuzugängen 166 Karten, je 83 pro Seite. 92 bleiben unverändert. Bewahre für
alle vorhandenen Karten die Identitäten und Sammlernummern auch bei Umbenennung
oder Typwechsel. Die fünf anderen Sets bleiben in Inhalt, Übersetzung und
Regelwirkung unverändert. Gemeinsame Infrastruktur darfst du gezielt erweitern.

Die Tabelle ist eine Arbeitsliste. C und R stehen für MW-C und MW-R. Bearbeite
bei jeder Karte die **gesamte** Entwurfszeile einschließlich aller Text-,
Namens- und Funktionsänderungen.

| Gruppe | Anzahl | Bestehende Karten |
| --- | ---: | --- |
| Auf 0 Credits | 23 | C16, C27, C32, C34, C70, C63, C76, C57, C31, C20, C67, R26, R24, R27, R45, R60, R63, R07, R34, R58, R67, R74, R75 |
| Auf 1 Credit | 7 | C47, C23, C62, R43, R59, R66, R77 |
| Teurer | 13 | C06, C44, C22, C18, C48, C24, C36, R15, R44, R04, R14, R38, R19 |
| Wirkung bei gleichen Kosten | 16 | C19, C30, C37, C39, C50, C60, C73, R22, R37, C45, R36, R47, R42, R48, R62, R70 |
| Nur Wortlaut | 1 | R53 |
| Nur Subtyp | 2 | R17, R30 |

Vergib für die zwölf neuen Karten freie, eindeutige Definition- und Printing-IDs
sowie Sammlernummern nach dem vorhandenen Setschema. E1 bis E12 dienen nur der
Zuordnung im Entwurf.

- Korp – E1 Jormungand, E2 Tribunal, E3 Möbius, E4 Schrottfresser,
  E5 Wir bauen das Netz neu, E6 Restpostenbörse.
- Runner – E7 Prometheus, E8 Geisterstadt, E9 Elster, E10 Lazarus IX,
  E11 Die zweite Wirbelsäule, E12 Dreibrücken.

## Arbeitsweise und Etappen

Lies `AGENTS.md`, die betroffenen Paketregeln, den
[Cloud-Vertrag](../../../runbooks/cloud-development.md), das
[Runbook zum Setausbau](../../../runbooks/set-introduction-and-expansion.md),
den [Quellenkatalog](../../../architecture/card-rules/card-authoring-sources.json)
mit den jeweils maßgeblichen Originalquellen und vor der Testauswahl die
[Testregeln](../../../runbooks/testing.md). Nutze Node 24, die im Projekt
gebundene pnpm-Version und bei Bedarf `corepack pnpm install --frozen-lockfile`.
Verwende isolierte Testdaten und eigene Ports. Private lokale Daten,
Originalscans und Zugangsdaten sind für diesen Auftrag entbehrlich.

1. Vergleiche die 62 Zeilen mit den CardSpecs und ordne E1 bis E12 ihren neuen
   IDs zu. Prüfe Abweichungen zur Ausgangsbasis, insbesondere bei umbenannten
   Karten. Halte die Zuordnung und den Bearbeitungsstand pro Karte fest.
2. Implementiere die Bestandsänderungen in einzeln prüfbaren Gruppen.
   Bündele gemeinsame Mechaniken wie Wartung, Verhinderung, Runerfolg und
   Ersatzteile. Decke in jeder Gruppe CardSpecs, Engine, Anzeige, KI und
   gezielte Tests zusammen ab.
3. Ergänze die sechs Korp- und sechs Runnerkarten auf denselben Spielwegen.
   Prüfe dabei die Wechselwirkungen mit den geänderten Bestandskarten.
4. Aktualisiere abgeleitete Register, Setübersichten, Deckbau, betroffene
   Testdecks, Bildquellen und aktuelle Regelverträge. Prüfe den Gesamtstand.
   Führe die Etappen selbstständig bis zur Rückgabe aus.

Übernimm vorgegebene Titel, Flavourtexte und Zahlen. Ergänze fehlende DE/EN-Texte
nach dem [Lokalisierungsvertrag](../../knowledge/localization-contract.md).
Begründe Ergänzungen wie eine fehlende Seltenheit kurz in der Rückgabe.
Ändere die Balance nicht eigenmächtig. Bei einer tatsächlich ungeklärten
Regelfrage dokumentiere Karte, konkrete Spielsituation, Auswirkung und offene
Entscheidung. Bearbeite die unabhängigen Karten weiter.

## Prüffälle mit besonderem Gewicht

Diese Fälle ergänzen die vollständigen Kartentexte. Prüfe jeweils auch den
Verzicht auf freiwillige Effekte und unzulässige Ziele.

- **C16, C30, C36.** Altes Serverrack ist mehrfach erlaubt, Rez 0, Guthaben 3.
  Bei Wir kennen deine Freunde sind offener Kontakt oder Cyberpunk und privater
  Handblick getrennte Alternativen. Der Blick geht auch ohne Trashziel.
  Nemesis-Abwehrzentrale ist ein nicht einzigartiger Datenknoten mit normalen
  Rezfenstern. Jede bei Erfolg gerezzte Kopie darf vor dem ersten Zugriff
  einmal reagieren. Prüfe das tatsächlich angegriffene Fort einschließlich
  der Zentralforts, aktuelle Stärke ab 1 und Rezstatus des ICE für jede Kopie
  erneut. Ohne geeignetes ICE gibt es weder Creditverlust noch Aufspüren.
- **C39, C50.** Atlas darf bei Runbeginn auch allein überlasten. Der Bonus
  folgt den anderen ICE am Fort, einschließlich Positionswechseln. Kern & Söhne
  füllt auf 2 auf und finanziert nur die Grundaktion Entwickeln. Prüfe die
  Überlastung mit bereits zu Zugbeginn installiertem Ziel, Zahlung und
  Verzicht auf die erste Aktion.
- **R15, R48, E11.** Wechselschacht gibt nur den Handgrößenbonus, keinen
  zusätzlichen MU-Bonus. Überlastung nimmt den Bonus bis zur Wartung ohne
  sofortigen Abwurf. Nur eine Kleinigkeit bleibt ohne Wartungsziel spielbar.
  Die kostenlose Wiederherstellung löst keine normale Wartungsaktion aus.
  Die zweite Wirbelsäule erlaubt die Installation mit regulären Kosten ohne
  Aktion zu Zugbeginn. Nur unmittelbar danach ist die freiwillige Überlastung
  für eine Zusatzaktion möglich. Wartung eröffnet keinen zweiten Zugbeginn.
- **R22, R42, R53, E10.** Du warst nie hier entfernt nach Erhalt genau einen
  Tag, auch bei zwei Tags. Leibwächter schützt während des eigenen Runs für
  1 Credit und Überlastung auch sich selbst und greift auch bei Hinterhalten.
  Splitterfänger behält seine Wirkung bei kürzerem Text. Prüfe Netzwerk- und
  Fleischschaden, Teilverhinderung und die Handgröße bis zur Wartung.
  Lazarus IX behält +4 MU auch nach Verbrauch aller drei Notstrommarker.
  Entfernt der Runner einen Marker, verhindert er das Trashen eines eigenen
  installierten Programms oder einer eigenen installierten Hardwarekarte
  und beendet den Run. Ein vorheriger Verzicht verbraucht keinen Marker.
  Bei verhindertem Trash als Kosten entfällt der bezahlte Effekt
  gemäß [Errata](../../../source/Netrunner%20Errata%201.70.md#L420).
  Prüfe Kosten und Effekt getrennt, etwa mit Kiefersperre und Blindstecker.
- **R62, R70, R74.** Spindel S-2 erhält kumulativ +2 pro Hardwareinstallation
  bis Zugende. Die Doppel-Prep verbraucht insgesamt zwei aufeinanderfolgende
  Aktionen, die Installationskosten bleiben fällig. Prüfe Umleitung und
  Zusatzkarten am tatsächlichen Erfolgsziel. Wo ist die Lieferung? zahlt bei
  Erfolg 2 Credits. Erst dann darf der Runner ein offenes Ersatzteil beider
  Seiten unabhängig vom Fort verwerten, auch von Reservehalle Delta im
  Punktebereich. Nur bei Verwertung gibt es 1 weiteren Credit. Das Teil
  gelangt offen ins Korp-Archiv bzw. in die Runner-Ablage. Der Träger bleibt
  liegen, es entsteht kein Trashereignis.
- **E1 bis E6.** Prüfe ICE-Reihenfolge und Verschleiß bei Jormungand,
  Zielwahl durch den Runner bei Tribunal, erste und zweite Begegnung mit
  Möbius sowie zwei Kopien im selben Run. Prüfe bei Schrottfresser verbrauchte
  und verbliebene ICE getrennt. Prüfe den Umbau mehrerer Forts mit Rezstatus,
  Reparatur und Rabatt sowie die Zuggrenze der Restpostenbörse.
- **E7 bis E9, E12.** Unterscheide vollständiges Brechen mit Prometheus von
  gemischtem Brechen und prüfe das Zusammenspiel mit Tribunal. Prüfe
  Markerpaare und Umgehen bei Geisterstadt, Kapazität, Wiederinstallation
  und Abgang von Elster sowie die getrennten Guthaben, Wiederholungsruns
  und das Zugende bei Dreibrücken.

## Technische Abnahme

- Verwende den regulären Kartenpool, die gemeinsamen Mechaniken und die
  [Wartungsregeln](../../../architecture/card-rules/maintenance-state.md).
  Die Engine entscheidet über LegalActions. Prüfe in `applyAction` auch
  veraltete oder ungültige Entscheidungen, Ziele, Zeitpunkte und Kosten.
  Belege deterministisches Replay und StateHash. Prüfe die Sichtbarkeit in
  beiden PlayerViews, Ereignissen, Reconnect, Replay und KI-Eingaben.
- Beachte vor KI-Änderungen `packages/ai/AGENTS.md`. Prüfe, dass beide Seiten
  alle neuen Entscheidungen legal treffen und abschließen können. Verwende
  die gemeinsame [Aktionsdarstellung](../../../architecture/ui/ui-structure-guide.md)
  und prüfe die [Spielchronik](../../../architecture/localization/engine-presentation-boundaries.md)
  in DE/EN/FR aus beiden Sichten von der Auswahl bis zum tatsächlichen Ergebnis.
- Erzeuge die betroffenen Indizes, Capability-IDs und KI-Hinweise über die
  Projektskripte. Prüfe die zugehörigen `check:*`-Gegenstücke, Registry,
  Release-Index, Entscheidungsstellen, Engine, KI, ICE-Brecher und Kartentests
  gemäß Testregeln. Führe die betroffenen Paketprüfungen, Typprüfung und Build
  aus. Prüfe Deckbau und exemplarische Spielabläufe mit alten und neuen
  Karten beider Seiten. Frühere Partien gelten nur für den alten Stand.
- Ermittle aus den fertigen CardSpecs einmalig die Kostenkurve. Für 154 Karten
  mit festen Kosten ohne die 12 Agenden müssen auf 0 bis 15 Credits in dieser
  Reihenfolge **39, 22, 27, 20, 16, 9, 6, 5, 2, 3, 0, 2, 2, 0, 0, 1** Karten
  entfallen. Davon kosten bei der Korp 18 von 71 und beim Runner 21 von 83
  null Credits. Prüfe die 92 unveränderten Karten und die fünf anderen Sets
  gegen die Ausgangsbasis. Diese Zahlen sind Abnahmewerte für diesen Stand.

## Bildarbeit und lokaler Kartensatz

**Dot** liefert die vollständigen deutschen und englischen Kartendaten
einschließlich Titel, Regeltext, Werten und vorgesehenem Flavourtext.
Bereite die Layout- und Renderquellen nach dem
[Bildvertrag](../../../architecture/card-asset-retention-2026-07-10.md) vor.
Verwende passende Illustrationen weiter. Erstelle für die zwölf neuen Karten
und für unpassend gewordene Bestandsmotive eigene, sprachunabhängige
Illustrationen ohne Rahmen, Titel, Schrift oder aufgedruckte Spielwerte.
Committe die Rohbilder mit den verwendeten Prompts, Prüfsummen und
Kartenbindungen im bestehenden Studiopfad
`docs/ui-designsets/maintenance-window-studio/art/`. Prüfe, dass die
Quelldateien im Branch enthalten und den richtigen Karten zugeordnet sind.
Fehlt das Bildwerkzeug, liefere für jedes fehlende Motiv ein konkretes
Bildbriefing und kennzeichne die Illustration als offen.

**Codex lokal** rendert die vollständigen DE/EN-Kartenbilder mit Impact,
prüft sie visuell und aktiviert sie über die vorgesehenen Manifestwege.
Dot lässt den Vollkartenrender und die Aktivierung aus. Verwende keine
Ersatzschrift oder Platzhalter und ändere keine aktiven Bildverweise auf
noch fehlende Dateien. Benenne Prüfungen, die erst nach dem lokalen Rendern
möglich sind, und lasse die zugehörigen Prüfregeln intakt.

## Rückgabe an Lui

Prüfe vor dem Push den vollständigen Diff zum Auftragscommit einschließlich
aller Bildquellen. Pushe mit `git push -u origin codex/wartungsfenster-166`.
Vergleiche danach `git rev-parse HEAD` mit der von
`git ls-remote origin refs/heads/codex/wartungsfenster-166` gemeldeten
Commit-ID. Gib den GitHub-Branchlink und die vollständige bestätigte
Commit-ID für die lokale Prüfung zurück. Falls der Push oder die Prüfung
scheitert, melde den konkreten Fehler, den lokalen Commit und den verfügbaren
Diff. Kennzeichne die GitHub-Übergabe in diesem Fall als offen.

Liefere die Etappencommits und eine kompakte Tabelle aller
74 Karten mit bisheriger bzw. neuer ID, Umsetzung, Testnachweis und Bildstand.
Nenne die gemessene Kostenkurve, ausgeführte Befehle mit Ergebnissen und
konkrete Restarbeiten einschließlich lokaler Render- und Prüfschritte.
Kennzeichne fehlgeschlagene, blockierte und ausstehende Prüfungen getrennt.
Bei einem Laufzeitlimit hinterlasse den letzten geprüften Stand und eine
genaue Fortsetzungsliste. Eine Karte mit offener Regelentscheidung oder
fehlendem Nachweis bleibt im betreffenden Punkt offen.
