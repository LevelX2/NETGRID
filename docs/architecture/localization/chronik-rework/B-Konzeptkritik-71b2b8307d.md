# Chronik-Rework · B · Unabhängige Konzeptkritik

26.12.2026 · Geprüft wurde der ursprüngliche Plan mit 96 Blöcken. Das [aktuelle Projektblatt](Projektblatt.md) berücksichtigt die Befunde. Prüfstände sind Pilot D `c567325660` und main `71b2b8307d`.

Dieser Reviewer kannte den Plan und prüfte ihn unabhängig von A. Die Verweise auf D führen zum festgehaltenen Pilotcommit, die übrigen Codeverweise zum lokalen Projekt. Die [praktischen Gegenproben](Vergleich-71b2b8307d.md) wurden nach der statischen Analyse getrennt durchgeführt.

## Hohe Priorität

### 1. Vor dem Pilotabgleich die Identität eines Ereignisses klären

Der [Sammler in D](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/chronicle-sequences.ts#L57) vergleicht bei Wiederholungen unter anderem `stateHashAfter`. Auf main gehört dieser Hash zum [internen Journal](../../../../packages/shared/src/events.ts#L494). Er umfasst auch verdeckte Daten. Die [Serverprojektion](../../../../apps/server/src/event-projection.ts#L42) lässt ihn weg. Ein Rücktransport in den öffentlichen Verlauf würde die geltende Sichtgrenze verletzen.

Nach einer Rücknahme kann die Engine eine Ereignisnummer erneut verwenden. Der [bestehende Vertrag](../../../../packages/shared/src/match-chronicle.ts#L7) unterscheidet Ereignisse anhand von `historyRevision` und `eventId`. Zuerst muss feststehen, welcher Verlauf gilt. Ein unveränderter Anfang bleibt gültig, auch wenn ein neuer Abschluss aus einer jüngeren Revision folgt.

**Abnahme.** Identische Neuzustellung, widersprüchliche Daten zur selben Identität und ein durch Undo ersetztes Ende getrennt prüfen. Der Endhash bleibt für die interne Replayprüfung verfügbar.

### 2. Gleiche Lieferungen müssen vor der ersten Zusammenfassung geklärt sein

In D werden [Ausspielen und Zielwahl](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/forced-rez-presentation.ts#L9) [vor der Gruppierung](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/ChroniclePanel.tsx#L376) zusammengezogen. Doppelte Ereignisnummern werden erst [später verworfen](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/ChroniclePanel.tsx#L680). Bei „Ausspielen, Kopie des Ausspielens, Zielwahl“ kann das zusammengefasste Ergebnis verschwinden, weil der frühere, unvollständige Eintrag dieselbe Nummer hat.

**Abnahme.** Die [vorhandene Kartenprobe](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/chronicle-forced-rez.test.tsx#L67) jeweils mit einer zusätzlichen identischen Lieferung des ersten und des zweiten Ereignisses prüfen. Ziel, Aktion und Anzahl der Zeilen müssen erhalten bleiben. Das Projektblatt nennt Duplikate schon ausdrücklich. Die Ergänzung betrifft den Zeitpunkt der Behandlung und die Vorverarbeitung außerhalb der beiden Pilotfamilien.

### 3. CHR-03 braucht verschiedene Identitäten für Ereignis, Ablauf und Folge

Der [Pilotvertrag](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/packages/shared/src/chronicle-sequence.ts#L10) hat einen Ursprung und einen Schritt je Ablaufbezug. Dass ein Ereignis den alten Ablauf abschließt und einen neuen öffnet, ist im Plan bereits vorgesehen. Zusätzlich prüfen, ob zwei neue Abläufe derselben Quelle im selben Ereignis unterscheidbar bleiben. Die Quelle allein und die Ursprungsversion allein leisten das nicht.

Die [öffentliche Effektkennung](../../../../packages/shared/src/events.ts#L252) gilt innerhalb ihres Ursprungsereignisses. Nach dem Filtern müssen die verbleibenden Folgen ihre Identität behalten. Eine neue Position im sichtbaren Array ist kein verlässlicher Ersatz. Der [Creditgewinn](../../../../packages/engine/src/game/events/public-credit-gain-context.ts#L45) kann bereits in einem Übergang eine Auszahlung abschließen und die nächste Auswahl öffnen.

**Sichtgrenzen.** Die [Engine-Sicht](../../../../packages/engine/src/game/view/public-event-view.ts#L87), der [Serverausschnitt](../../../../apps/server/src/multiplayer-payload.ts#L96) und die [Zuschauersicht](../../../../apps/server/src/spectator-view.ts#L95) behandeln Angaben unterschiedlich. Ein zusätzliches Feld wäre nicht automatisch gleich gefiltert. Für zwei intern unterschiedliche, öffentlich gleich aussehende Stellungen die zulässigen Angaben einschließlich Kartenverweisen über Vollstand, Delta, Wiedereinstieg, Zuschauer und Replay vergleichen.

### 4. CHR-04 muss dieselbe Zahlung in mehreren Belegen erkennen

Bei einer [Brecherzahlung](../../../../packages/engine/src/game/run/run-duration-payment.ts#L579) können wiederkehrende Credits bereits im Kartenguthaben stecken. Dieselbe Ausgabe kann zusätzlich als Markeränderung erscheinen. Ein verdeckter Geldgeber darf vorher unbekannte Informationen nicht preisgeben. Zusammengefasste [Quellenangaben](../../../../packages/engine/src/game/engine-runtime-internal/state-runtime-resolvers.ts#L1391) erlauben nicht immer eine Aufteilung je physischer Kopie.

Umgekehrt können zwei unabhängige Gewinne gleich hoch sein. Der [Publicity-Tausch in D](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/event-supplements.ts#L279) und die [Auswertung der Saldoänderung](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/event-supplements.ts#L1692) können denselben Gewinn zweimal melden. Die vorgeschlagene Kombination ist synthetisch.

**Abnahme.** Gemischte Zahlung mit acht Poolcredits und zwei Kartencredits wie geplant prüfen. Zusätzlich eine wiederkehrende Zahlung mit Markerabgang, einen bereits ausdrücklich gemeldeten Gewinn mit passendem Saldo und zwei echte gleich hohe Gewinne abdecken. Die fachliche Zuordnung erfolgt beim Erzeugen der Angaben. Die Darstellung muss daraus den richtigen Umfang erkennen können.

## Mittlere Priorität

### 5. CHR-05 sollte den produktiven Zwei-Fund-Fall bereits enthalten

Der [Ersatzteilkatalog mit Pico](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/tests/maintenance-window/spare-parts-catalogue/engine.test.ts#L250) verbindet die bekannte Mengenfrage C5 mit einer echten Anschlussentscheidung. Zwei Karten werden gefunden, Pico wird installiert, die andere Karte bleibt auf der Hand. Im selben Übergang beginnt eine private Inspektion. Die Chronik muss den öffentlichen Ausgang auch nach dem Zusammenfassen wiedergeben und die private Folge schützen. Diese Probe gehört bereits zur Abnahme der beiden Piloten. CHR-06 kann anschließend auf weitere Suchwege erweitern.

Der [ältere Webtest](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/app/spare-parts-catalogue.test.tsx#L274) erwartet noch die bisherige Formulierung. Der [neue Formatter](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/chronicle-sequence-format.ts#L50) bildet den ganzen Ablauf ab. Wortlautänderung und fehlendes Ergebnis getrennt bewerten. Eine weitere offene Probe ist die [parametrisierte Installation ohne öffentliches Vorzeigen](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/tests/maintenance-window/spare-parts-catalogue/parameters.test.ts#L97). Eine zusätzliche produktive Karte mit dieser Konfiguration ist hier nicht belegt.

### 6. CHR-01 und CHR-14 müssen den Weg bis zur Bedienung erfassen

Die Bestandsaufnahme sollte auch Vorverarbeitung, Kartenvorschauen, [Einkommensgruppen](../../../../apps/web/features/chronicle/turn-start-income.ts#L56), [Hinweise zu Aktionen](../../../../apps/web/features/actions/useActionCueEvents.ts#L172) und die Zuordnung im Replay enthalten. Vor dem Entfernen der Modi bisher nur dort sichtbare Inhalte, Kartenlinks, Tastaturbedienung und Leseposition einzeln abnehmen. Welche weiteren Run-, ICE-, Zugriffs- und Wertungspakete nötig sind, benennt der Plan selbst als offene Frage.

## Gesamturteil

Kleine Pakete, gemeinsame Ergebnisarten, eine Darstellung und das späte Entfernen der bisherigen Modi sind tragfähig. Vor dem Ausbau müssen Ereignisidentität, Zugehörigkeit jeder Folge und Sichtbarkeit je Empfänger präzisiert sein. Der bisher abgenommene Pilotstand bleibt ein eigenständiger Nachweis. Die Integration auf dem heutigen main braucht eine eigene Prüfung.
