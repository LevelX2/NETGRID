# Corporation G2: Entscheidung zum fortsetzbaren Zwischenstand

**Status: pausiert, weil die Cloud das Arbeitsvolume mehrfach vollständig verloren hat.** Für eine reguläre Trainingsfreigabe fehlen weiterhin 67 vollständig geprüfte Pilotursprünge. Keine Parameter trainiert oder eingefroren; kein Modell aktiviert; unabhängige Prüfung nicht geöffnet.

## Was belegt ist

- Auf der eingefrorenen empirischen Basis erreichten drei getrennte Diagnosen die historischen Runner-ICE-Fenster und beendeten regulär mit gültigem Replay. Das ist kein Nachweis identischer Gesamtspielverläufe und kein Trainingsdatensatz.
- Aus der außerhalb der Cloud gesicherten Serie sind **27 Partien** reproduzierbar: 14 B-Referenzpartien und 13 ausgespielte Alternativpartien. Bei 13 abgeschlossenen Ursprüngen entstanden 12 gültige Vergleichsursprünge, einer ohne freie Alternative und kein Siegerwechsel. Die 14. Ausgangslage besitzt nur die fertig gesicherte Referenzpartie und ist noch nicht abgeschlossen. Ein Ursprung mit zwei Gegenwegen zählt einmal.
- In den 14 B-Partien wurden über alle beobachteten Entscheidungen 90 zusätzliche Verteidigungsangebote gezählt und 11 zusätzliche ICE-Installationen gewählt. In den 13 Gegenpartien waren es 95 zusätzliche Angebote und 13 gewählte Installationen; davon wurden zwei später gerezzt und in zwei Fällen exakt begegnet. Die unterschiedlichen Nenner und die auseinanderlaufenden Verläufe erlauben daraus keinen Vergleich der Spielstärke und keinen Kausalnachweis für Schutzwirkung.
- Nachweisbar sind 2.154,854 Worker-Sekunden auf den vollständig abgeschlossenen Pilotursprüngen, 2.698,478 Worker-Sekunden im gesicherten Gesamtledger inklusive Diagnosen und des gesicherten B-Laufs des offenen Ursprungs. Weitere Arbeit ging mit der Cloud verloren und ist im endgültigen Datensatz nicht enthalten; diese Zeit darf im Gesamtbudget nicht gutgeschrieben werden. Ein früherer Zwischencheck bis Ursprung 20 ist nicht aus dem letzten externen Archiv reproduzierbar und zählt daher nicht als Ergebnis.

## Reproduzierbarkeit und Grenzen

Empirische Basis: 8ddc8722618300180bcd44b3a3499eef849d2aac plus exakt freigegebener ICE-Patch, Git-Baum eb41b45c2ca17a0a7bb88fedc594495a32dab3a4. Der Integrationsstand dieses PRs ist davon getrennt. Das bereinigte Manifest und die Aggregatdatei enthalten keine Auswahl-IDs, Spiele, Seeds oder privaten Rohdaten. Aus den vorhandenen Daten lässt sich weder C gegen B noch B gegen A bewerten.

**Nächster Schritt:** Pilot auf einem stabilen, weiterhin autorisierten Cloud-Rechner aus dem privaten Ledger ab dem offenen Gegenlauf vervollständigen. Externe Sicherung in engerem Takt als bisher; bei ausreichender Reserve zwei Worker kontrollieren, ohne Auswahl und Regeln zu ändern. Vor dem Hauptlauf die vereinbarten Ertrags-, Integritäts- und Zeitkriterien strikt anwenden. Falls der Pilot weiter zu wenige Siegerwechsel liefert, zuerst konkrete Angebots- und Ausführungsverluste analysieren; die Stichprobe nicht blind hochskalieren und keine Modelle auf dieser Grundlage aktivieren.
