# Chronik-Rework · A · Unabhängiger Entwurf aus dem Spielablauf

26.12.2026 · NETGRID · `71b2b8307d4671cd2eba5ed682c177437dc9bf73`

Der Reviewer kannte den heutigen Code und die geltenden technischen Verträge. Er erhielt weder das Projektblatt noch die bisherigen Pilotberichte oder das zweite Review. Seine statische Analyse ist hier redaktionell zusammengefasst. Die [praktischen Gegenproben und die Einordnung beider Reviews](Vergleich-71b2b8307d.md) stehen getrennt.

## Befunde

### Hoch · Ein Zug kann zu früh enden

Der Runner bezahlt bei Aubrey zwei Runs am Zugende. Die Engine verwendet bereits zum [Bezahlen](../../../../packages/engine/src/game/run/runner-end-run-pair.ts#L315) die Aktion `end_turn`. Den [wirklichen Abschluss](../../../../packages/engine/src/game/engine-runtime-internal/turn-end-runtime-resolvers.ts#L263) löst sie später aus.

Der [Server](../../../../apps/server/src/chronicle-turn-context.ts#L40) schaltet bei jeder solchen Aktion zum nächsten Zug. Das [Webmodell](../../../../apps/web/features/chronicle/model/projection.ts#L451) kennt den Unterschied zwischen Zahlung und Abschluss. Beim Zusammentreffen beider Angaben verwendet das [Panel](../../../../apps/web/features/chronicle/ChroniclePanel.tsx#L320) vorrangig die Nummer und Seite des Servers. Der [bestehende Aubrey-Test](../../../../apps/web/features/chronicle/chrysalid-matrix-aubrey-run-pair.test.tsx#L82) verwendet die Ereignisse aus der Engine-Sicht.

**Prüfidee.** Zwei Credits, kein regulärer Klick, Aubrey aktiviert, erster Run auf das Archiv. In der [vorhandenen Stellung](../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture.ts#L104) müsste dieser Run zu Runner-Zug 2 gehören. Prognose für den Server ist Korp-Zug 3. Auch den nächsten Pflichtzug und eine nachgelagerte Abwurfentscheidung berücksichtigen.

### Mittel · Die Sprache bestimmt, welche Überschriften erscheinen

Der [Gruppenschlüssel](../../../../apps/web/features/chronicle/ChroniclePanel.tsx#L595) enthält übersetzten Text. Die [Erkennung bereits gezeigter Zugköpfe](../../../../apps/web/features/chronicle/ChroniclePanel.tsx#L621) kennt die Wörter „Zug“ und „Turn“. Die [französische Vorlage](../../../../apps/web/messages/fr.json#L3646) verwendet „Tourner“. Damit können vor und nach einem Run zwei gleichlautende Schalter für denselben Zug entstehen. Auch der gespeicherte Klappzustand hängt von der Sprache ab. Die [Run-Zuordnung](../../../../apps/web/features/chronicle/ChroniclePanel.tsx#L883) greift teilweise auf geladene Kartendetails und Textmerkmale zurück.

**Prüfidee.** Im gleichen Runner-Zug einen Credit nehmen, HQ angreifen, den Run abbrechen und wieder einen Credit nehmen. Die gerenderten Schalter aus beiden Spielerperspektiven in DE, EN und FR zählen. Ein Zug und ein Run sollten jeweils einen Schalter haben. Als Kontrolle dieselben beiden Geldaktionen direkt aufeinanderfolgen lassen.

### Mittel · Eine Zusammenfassung kann die Leseposition verlieren

Der [Live-Ausschnitt](../../../../packages/shared/src/match-chronicle.ts#L5) enthält höchstens 80 Ereignisse. Eine [Zusammenfassung](../../../../apps/web/features/chronicle/model/projection.ts#L611) kann eine gerade gelesene Zeile ersetzen. Findet die [Wiederherstellung der Leseposition](../../../../apps/web/features/match-rail/reading-position.ts#L37) das Element nicht wieder, bleibt der Pixelabstand. Eine nach Undo erneut belegte Ereignisnummer kann außerdem zu einer anderen Handlung gehören.

Das ist ein Risiko aus dem Code. Ob und wie weit die Anzeige im Browser springt, bleibt offen.

## Eigener Entwurf

Beim Wiedereinstieg sollte die Chronik drei Fragen beantworten. Wer war am Zug? Was hat jemand entschieden? Was folgte daraus?

- **Zug.** Die Gruppe hat eine sprachunabhängige Identität. Der Zug des handelnden Spielers und der Besitzer des laufenden Zuges dürfen voneinander abweichen.
- **Run.** Jede Ausführung erhält ihren eigenen Kopf mit Fort, offenem oder abgeschlossenem Zustand und belegtem Ergebnis. Zwei Runs auf dasselbe Fort bleiben unterscheidbar.
- **Handlung.** Eine knappe Zeile zeigt Akteur, Quelle, Ziel und tatsächliche Wirkung. Öffentliche Reaktionen des Gegenübers bleiben eigenständig. Eine offene Auswahl bleibt bis zum zugehörigen Ergebnis sichtbar. Zusätzliche Angaben können sich direkt an der Zeile öffnen, ähnlich den [Einnahmen zu Zugbeginn](../../../../apps/web/features/chronicle/turn-start-income.ts#L56). Die drei heutigen Detailstufen würde dieser Entwurf zunächst für den anfänglichen Umfang verwenden.

Live und Replay verwenden dieselbe reine Projektion aus den jeweils sichtbaren Ereignissen. Sie liefert die geordneten Einträge samt Herkunft, bevor die Übersetzung beginnt. Nach einer Rücknahme unterscheiden [Ereignisnummer und Revision](../../../../packages/shared/src/match-chronicle.ts#L7) die alten von den neuen Ereignissen. Wenn eine Zeile in einem Ergebnis aufgeht, kann die Leseposition diesem Ergebnis folgen. Bei einem nachweislich abgeschnittenen Anfang ist ein Hinweis „Frühere Ereignisse nicht geladen“ hilfreich. Unbekannte Ursachen und Ergebnisse bleiben offen.

## Kleinster sinnvoller Einstieg

Die Fortschreibung von Zugnummer und Zugseite zwischen Server und Web vereinheitlichen. Aubrey und die Abwurfphase bilden die ersten Gegenfälle. Dann Gruppierung und Klappzustand von übersetzten Beschriftungen lösen. Für die Darstellung kann der [bestehende React-Schlüssel](../../ui/ui-structure-guide.md#L1321) mit dem ältesten Eintrag erhalten bleiben.

Eine Alternative wäre ein ausdrücklich von der Engine gemeldeter Zugwechsel. Der [Ereignisbau](../../../../packages/engine/src/game/events/build-event.ts#L439) übernimmt `turnSerial` aus dem Zustand nach der Aktion. Dasselbe Ereignis kann bereits [Auswirkungen des Folgezugs](../../../../apps/web/features/chronicle/model/grouping.ts#L39) enthalten. Eine einzelne Nummer für sämtliche Folgen reicht deshalb nicht aus.

**Gesamturteil.** Zuerst muss dieselbe Handlung auch nach Wiedereinstieg und im Replay zum selben Zug gehören. Darauf lässt sich eine lesbare Hierarchie aus Zug, Run und Handlung aufbauen.
