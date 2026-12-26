# Chronik-Rework · Arbeitsstand

**Vorlage für den neuen Worktree.** Beim ersten Start als `docs/Berichte/Chronik-Rework/Arbeitsstand.md` im Arbeitsbranch anlegen. Vorhandenes Protokoll fortschreiben. Keine geheimen Daten oder privaten Spielprotokolle aufnehmen.

## Wiederaufnahme

| Feld | Eintrag |
|---|---|
| Goal und letzter Abgleich | Noch nicht gestartet |
| Worktree und Branch | Offen |
| Festgelegte Basis und ggf. Releasebezug | Offen |
| Letzter geprüfter Commit | Offen |
| Aktuelles Paket und Phase | Offen |
| Nächste konkrete Handlung | Basis und eigenen Worktree prüfen |
| Zugehörige Migrationskarte und Verträge | Offen |
| Offene Entscheidungen, Blocker und abhängige Schritte | Keine eingetragen |

## Fortschritt je Schritt

Pro Teilpaket eine Zeile anlegen. Größere Schritte vor Beginn aufteilen. Bei einer Unterbrechung auch laufenden Diff, letzte Prüfung und ausstehenden Review festhalten.

| ID | Ergebnis und Abhängigkeiten | Phase | Ausgangscommit | Geprüfter Baum | Review und Befunde | Commit | Nächster Schritt |
|---|---|---|---|---|---|---|---|

## Migrationskarte

Die fachliche Karte im versionierten Projektbereich des Arbeitsbranches führen und hier verlinken. Ausgangsbasis und Pilot D getrennt ausweisen. Keine unzugeordneten Restfälle still auslassen.

| Bisheriger Weg | Erzeuger und Fakten | Empfänger und Sichtgrenze | Live, Delta, Wiedereinstieg, Replay | Bisherige Ausgabe und Detailmodus | Künftiger Platz | Paket | Gegenprobe und Nachweis |
|---|---|---|---|---|---|---|---|

## Nachweis je Paket

- ID, Ziel, Eingangsstand, betroffene Dateien und tatsächliche Umsetzung
- Geprüftes Verhalten und Gegenfall, native oder kontrollierte Eingabe
- Befehle, Exitcodes, Ergebnisse, übernommene Nachweise und Grenzen
- Unabhängiger Reviewer, geprüfte Fassung, Befunde mit Fundstelle und Auswirkung
- Entscheidung je Befund, Nacharbeit, erneute Prüfung, abschließendes Urteil
- Commit und übereinstimmender geprüfter Baum, nächste konkrete Handlung

## Etappen und Abschluss

- [ ] CHR-03c · Ereignis-, Ablauf- und Folgenidentität sowie Sichtgrenzen geprüft
- [ ] CHR-05c · beide Piloten, alle Ergebnisarten des Beispiels und private Folge geprüft
- [ ] Vor CHR-14b · alle zusätzlichen Familien und bisherigen Detailinhalte zugeordnet und abgenommen
- [ ] CHR-15 · unabhängiger Schlussabgleich, Befunde nachgeprüft, Messvergleich und Dokumentation vollständig
- [ ] Sauberer Arbeitsbranch, übergebener SHA, aktuelle Überschneidungen mit main und Integrationshinweise dokumentiert

Ein Haken setzt einen prüfbaren Nachweis voraus. Der Abschluss umfasst ausschließlich den Arbeitsbranch.
