# Installierte Hardware als zusätzliche Spielkosten

Stand: 2026-12-12

Der generische On-play-Vertrag erlaubt für Runner-Preps
`costs.additionalInstalledCardTrash: { cardType: "hardware", amount: 1 }`.
Die CardSpec führt Preis und Wirkung. Die Kosten binden genau eine eigene,
vom Runner kontrollierte, installierte Hardware. Restguthaben, Wartungszustand
und weitere installierte Hardware ändern diese Zulässigkeit nicht.
Handkarten, Heapkarten und Programme sind keine Kostenalternativen.

Die Kostenform ist unabhängig von gedruckten Credits, zusätzlicher Aktion
und unverhinderbarem Netzschaden. Die Engine bietet das Kreuzprodukt der
Hardwareziele mit vorhandenen Eventvarianten an, einschließlich gewählter
Runforts. Jede Variante besitzt eine eigene native Action-ID sowie
`payload.onPlayTrashCardId` und `ActionCost.trashInstalledCardId`.

## Reihenfolge und Fortsetzung

Vor Zahlung revalidiert die Engine die genaue Quelle und Hardwarebindung.
Ein notwendiges Zahlungssupportfenster öffnet zuerst und erhält diese
Bindung. Nach seiner Auflösung werden Aktions- und Creditkosten bezahlt,
die Prep entsprechend ihrem Ablagevertrag bewegt und die gebundene Hardware
über den normalen Leave-play-Owner getrasht. Erst danach folgen weitere
On-play-Kosten und die geordneten Wirkungen.

Der bestehende Trash-Owner verarbeitet Hosts, gesicherte Programme, Counter,
passive Modifikatoren und Zonenwechsel. Speicherüberschuss wird am normalen
Checkpoint aufgelöst. Unterbrechungen innerhalb der Wirkungsfolge verwenden
die bestehenden On-play-Fortsetzungen; weder Hardwarepreis noch vorherige
Erträge werden wiederholt. Ein leerer Stapel reduziert das tatsächliche
Ziehen, nicht den bereits gezahlten Preis oder andere Wirkungen.

## Engine-Fakten und Bewertung

`RunnerInstalledCardCostQuote` bindet Quelle, Ziel, Action-ID, StateVersion
und die Annahme `after_printed_and_installed_card_costs_before_effects`.
Sie verwendet für den isolierten Kostenübergang dieselben Zahlungs- und
Trash-Owner wie die Ausführung. Das gemeinsame
`visibleRunnerRunContinuationBoard` leitet anschließend das gesamte
sichtbare Rig, MU, Handlimit, Schutz- und Tracefunktionen sowie alle Forts
mit ihren effektiven ICE-Fakten neu ab. Die Ausgangsquote ist kein
Nachherbeweis. Verdecktes ICE bleibt unbekannt; private Kartenreihenfolgen
werden nicht untersucht.

Eine unterbrochene Zahlung, zufällige Kosten oder nicht geschlossene
Leave-play-Folgen liefern `complete: false` mit Grund und ohne
Vorher-/Nachherzahlen. Die geordnete Ressourcen-/Ziehsteuerquote beginnt
hinter denselben vollständigen Kosten. Beide Quotes bleiben private
Planungsfakten; das nummerierte Spielerangebot entfernt sie.

`runner/economy/installed-card-cost-assessment.ts` bewertet die gebundenen
Verkaufsvarianten. Der bestehende MU-Überschussnachweis darf eine erschöpfte,
nicht wiederkehrende, nur bei Installation geladene Hardware einschließen,
wenn alle übrigen Funktionen erhalten bleiben und die tatsächliche
Restkapazität den vollständigen unveränderlichen eigenen Programmpool deckt.
Nicht erschöpfte Vorräte, zusätzliche Funktionen, Hostkarten, veränderte
Empfänger oder unvollständige Sicht begründen keine sichere Verwertung.

Die Kostenunion bleibt in Hint, Semantik und aktueller Zugprojektion
sichtbar. Economy-Zulassung wird vor Funding und planübergreifender Auswahl
angewandt. Ein Abdeckungsplan darf den tatsächlichen Zieheffekt nutzen,
übernimmt aber keine eigene Hardwarebewertung. Die aktuelle Projektion
endet an der Informationsgrenze und behauptet keine spätere Wiederholung.

## Gemeinsamer Umsetzungs- und Prüfvertrag

| Gegenstand               | Owner und Aufrufpfade                                                                                                                                             | Ausführbarer Nachweis                                                                                                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deklaration und Semantik | Cards-Kostenvertrag → Validierung → Hintcompiler → gemeinsames Semantikprofil                                                                                     | `packages/cards/src/installed-hardware-play-cost.test.ts`; Hintgeneratprüfung                                                                                                |
| Angebot und Zahlung      | `mechanics/on-play-installed-card-cost.ts` → `turn/on-play-installed-card-cost-offers.ts` → `play/play-card-execution.ts` → `play/on-play-installed-card-cost.ts` | `on-play-installed-card-cost-parameters.test.ts`: Zusatzaktionen × Credits × Schaden × gewöhnliches Event/Run-Event, Gegenfälle und Zahlungsfortsetzung                      |
| Wirkung und Grenzen      | normaler Trash-/Lifecycle-Owner, geordnete On-play-Effekte, Speichercheckpoint und Ziehsteuer                                                                     | `maintenance-window-still-worth-something.test.ts`: leere/volle Hardware, ungültiges Ziel, Hostfolgen, Wartung, Handlimit, MU, Replay und nummerierte Ausführung             |
| KI                       | Enginequote → DTO → Kostenprofil → Economy-Bewertung → aktueller Plankopf/Zugrestsuche → native Aktion; Speicherchoice beim bestehenden Fachowner                 | `runner/economy/installed-card-cost.native.test.ts`: tatsächlicher Verkauf, begründeter Erhalt trotz Geld, aktuelle Choice und erfolgreiche Anwendung                        |
| Anzeige                  | gemeinsame zielgebundene Aktionspräsentation und öffentliche Ergebnisereignisse                                                                                   | `hand-card-action-targets.test.tsx` und `still-worth-something-chronicle.test.tsx`: native/nummerierte Ziele, DE/EN/FR, beide Sichten, tatsächliches Ziehen und Folgezahlung |

Die Prüfdateien liegen im jeweiligen Paket unter `src/index-tests/mechanics/`
beziehungsweise `src/`; die Anzeigeprüfungen unter `apps/web/`.
Neue Karten verwenden dieselben Owner. Ein Kartenname oder eine Definition-ID
dient außerhalb der CardSpec und ihrer Tests nicht zur Mechanikerkennung.
