# Chronik

`chronicle.ts` ist der öffentliche Modelleinstieg für Ereignisse, Effekte,
Sichtbarkeit und Gruppierung. `ChroniclePanel` und `ChronicleEntry` verbinden
diese Projektion mit den geladenen öffentlichen Kartendetails. Die kleinen
App-Fassaden reichen bestehende App-Aufrufe an diese Feature-Owner weiter.
Innerhalb des Features führen die Importe direkt zum zuständigen Modell.

## Ereignisdarstellung

`model/event-detail.ts` kombiniert eine Basisbeschreibung mit ausdrücklich
geordneten Ergänzungen. Die Funktionen in `model/event-details/` gehören zu
fachlichen Familien: Ziehen, Kartenbewegung, Suche/Enthüllung, Runstart,
Runfortsetzung, Begegnungen, Zugriff, Zahlungen, Trace, Schaden/Tags,
Verhinderung, Advancement, Counter, Wartung und Zugaktionen.

Die Basisfunktionen werden in der dort sichtbaren Reihenfolge aufgerufen.
Der erste Treffer gewinnt; speziell veröffentlichte Ergebnisse oder offene
Auswahlen dürfen allgemeinere Aktionsbeschreibungen übersteuern. Die Funktionen
der Familien interpretieren ausschließlich bereits veröffentlichte Fakten.
Sie berechnen keine Spielregeln und verändern weder Ereignisse noch Kontext.

Messungsänderungen und der Rabatt für den nächsten Rez ergänzen die Basis in
dieser Reihenfolge. Die öffentliche Quellenbindung wird auch dann geprüft,
wenn eine Basis vorhanden ist. Payloadfelder werden dafür weder entfernt noch
rekursiv erneut ausgewertet. Ein Wartungsabschluss mit eigenen vollständigen
Ergebnissen besitzt weiterhin seine eigene Darstellung.

`model/event-supplements.ts` ergänzt gemeinsame öffentliche Folgen und
Detailangaben wie Zahlungen, Ziehfolgen und Counter. Die Wirkung bleibt auch
im einfachen Chronikmodus im Titel sichtbar, soweit der Präsentationsvertrag
dies verlangt. `model/effect-detail.ts` behandelt eigenständige Effekte;
`model/counter-detail.ts` bindet Counter an ihren veröffentlichten Zielort.

## Änderungen

- Neue Präsentation im passenden Familienmodul ergänzen. Den Eintrag in der
  Basisreihenfolge nur anlegen, wenn eine neue fachliche Priorität nötig ist.
- Bei überlappenden Ergebnissen die gemeinsame Darstellung und ihre Reihenfolge
  prüfen. Vorhandene Folgen dürfen nicht durch einen allgemeineren Treffer
  verschwinden.
- Quellen, Ziele, Beträge und Sichtbarkeit aus `PublicGameEvent` beziehungsweise
  `PublicResolvedGameEffect` übernehmen. Keine privaten Zustände nachladen und
  keine Ergebnisse aus Beschriftungen rekonstruieren.
- Öffentliche Kartennamen und Kennungen kommen aus `features/cards`; gemeinsame
  Payloadmerkmale aus `features/actions/action-payload.ts`.

`chronicle-detail-composition.test.ts` prüft die geordneten Ergänzungen,
unveränderte Eingaben und unvollständige Quellenbindungen in DE/EN/FR.
Die bestehenden Korpus-, Lokalisierungs- und nativen Kartenregressionen
bleiben die fachliche Absicherung der einzelnen Darstellungen.
