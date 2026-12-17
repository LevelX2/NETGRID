# CI-Abgleich zur Basis des Nachtauftrags

Verglichen wurden der unveränderte Basiscommit `a37ca31f5aa621f34784ab519d8b7696eee6049e` ([Lauf auf main](https://github.com/LevelX2/NETGRID/actions/runs/49645816677)) und die veröffentlichte erste Fünfergruppe im Entwurf [#28](https://github.com/LevelX2/NETGRID/pull/28) ([Lauf auf dem Entwurf](https://github.com/LevelX2/NETGRID/actions/runs/49653281111)).

| Prüfung | Basis | Entwurf nach Gruppe 1 |
| --- | --- | --- |
| Statische Typen und Verträge | Grün | Drei neue TypeScript-Diagnosen in zwei KI-Tests. Eigener Korrekturcommit `24a03b23ff`; gezielter Typcheck und betroffene Tests laufen lokal grün. Bestätigung im vollständigen CI-Lauf bleibt offen. |
| KI, Teil 2 von 3 | Elf Fälle aus `human-7521.test.ts` rot: `invalid_canonical_capability_id`. | Dieselben elf Fälle, dieselbe Fehlermeldung. 4197 übrige Tests bestanden statt 4188 auf der Basis. |
| Workspace ohne KI | `card-choice-localization.test.tsx`: `hardware_search_limit_missing`. Zusätzlich zwei Zeitüberschreitungen. | Dieselbe Lokalisierungsdiagnose. Keine wiederholte Zeitüberschreitung in diesem Lauf ausgewiesen. |
| KI, Teile 1 und 3 | Grün | Grün |

Die beiden vorbestehenden Diagnosen sind keine neuen Regressionsbefunde dieses Kartenpakets. Die fremden Komponenten, CI-Workflows und Berechtigungen bleiben unverändert. Bis die vollständigen Abschlussprüfungen grün sind, bleibt #28 im Entwurf.
