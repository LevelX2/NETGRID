# Dot sichert Corp-Trainingsdaten im öffentlichen Draft-PR

Für beauftragte Pilot- und Trainingsläufe gilt ab 19.12.2026 die folgende
Rückgabe. Die [Versuchsregeln](corp-g2-learning.md), die Trennung der
Datengruppen und die Freigabekriterien bleiben bestehen.

## Text für den Dot-Auftrag

> Sichere die synthetischen Pilot- und Trainingsdaten dieser Serie im
> öffentlichen Repository `LevelX2/NETGRID`. Für diesen Auftrag sind
> normale Pushes auf den eigenen Branch `codex/corp-training-<Serien-ID>`
> und das Anlegen und Aktualisieren **eines öffentlichen Draft-PR gegen
> `main`** für diese Sicherungen ausdrücklich freigegeben. Ersetze
> `<Serien-ID>` durch die gebundene Kennung. Nutze bei Fortsetzung denselben
> Branch und PR. Sichere den Ausgangsstand vor der ersten weiteren Partie,
> spätestens alle fünf abgeschlossenen Starts, bei jedem Phasenwechsel
> und vor Pause, Übergabe oder Ende. Bestätige jede Sicherung auf GitHub.
> Halte die unabhängigen Teststellungen bis zu meiner gesonderten Freigabe
> vollständig zurück. Wende die folgenden Auswahl- und Prüfregeln an.
> Kein Force-Push, kein Merge, kein Push auf `main`, keine Aktivierung.

Den Text samt folgenden Abschnitten dem Auftrag beilegen, wenn der
Cloud-Checkout die Vorgabe noch nicht enthält. Er ersetzt ältere
Anweisungen zur ausschließlichen ZIP-Rückgabe von Trainingsdaten.
Er startet keinen Lauf und gibt frühere Archive nicht pauschal frei.

## Wann ein Stand gesichert ist

1. In einem getrennten Checkout für den Datenbranch nur
   `training/corp/<Serien-ID>/` befüllen. Den Code-PR, den gebundenen
   Versuchscheckout und den privaten POSIX-Arbeitsordner getrennt lassen.
   Vor dem ersten Start die Serienbindung und den geprüften bisherigen
   Stand sichern, bei einer neuen Serie zunächst den Startplan.
2. Ein Start zählt einmal, wenn die Referenz und alle vorgesehenen
   Gegenwege abschließend verbucht sind. Auch Ausschlüsse und Starts
   ohne freie Alternative zählen für den Sicherungstakt. Einen fertigen
   Einzelweg eines noch offenen Starts mitsichern und als offen ausweisen.
   Nur vollständig geschriebene, geprüfte Einträge übernehmen.
3. Nach höchstens fünf weiteren abgeschlossenen Starts und vor jedem
   geplanten Stopp die neuen Dateien und den aktualisierten Index in
   einem Commit sichern. Auch einen Rest von ein bis vier Starts und
   neue Auswertungen ohne zusätzliche Partien sichern. Nach einem Fehler
   den letzten zweifelsfrei abgeschlossenen Stand bewahren.
4. Vor dem Push den vollständigen ausgehenden Git-Verlauf, die Dateien
   einschließlich entpackter Inhalte und den PR-Text gegen die Auswahl
   unten prüfen. Nur die geprüften Pfade hinzufügen. Unklare oder gemischte
   Inhalte vor dem ersten Push zurückhalten. Ein späterer Löschcommit
   entfernt sie nicht aus der veröffentlichten Historie.
5. Normal pushen, beim ersten Mal den Draft-PR eröffnen und dann dessen
   Kopf-Commit auf GitHub mit dem lokalen Commit abgleichen. Nur bei
   Übereinstimmung als gesichert zählen. Bei Fehler erneut versuchen,
   keine weiteren Starts einplanen, bis die Sicherung bestätigt ist.
   Bei anhaltendem Fehler den letzten bestätigten Stand und den offenen
   Umfang melden. Kein Ausweichen auf ungeprüfte Anhänge.

**Takt im vorhandenen G2-Controller.** Beim Piloten begrenzt das letzte
Argument den Block auf ein Präfix. Bei 13 abgeschlossenen Starts im ersten
Block sichert Dot zuerst den vorhandenen Stand einschließlich B von
Ursprung 14. Mit `pilot "$PRIVAT" base 1 18` folgen höchstens fünf weitere
Abschlüsse. Danach folgt die Sicherung vor der Grenze 20. Das Kommando
`training` verarbeitet ganze 20er-Blöcke. Für den Hauptlauf zuvor eine
begleitende Sicherung einrichten, die abgeschlossene Einträge mitzählt,
an der Grenze weitere Starts anhält und die Bestätigung abwartet.
Den Takt vor dem langen Lauf mit einem kurzen Durchlauf belegen.
Keine Änderungen an der gebundenen Versuchsdefinition vornehmen.

## Welche Daten in den PR gehören

Maßgeblich sind Herkunft **und** Inhalt. Für G2 jeden Spielbeleg über
das Journal dem freigegebenen Entwicklungsplan zuordnen. Startkennung,
Phase, Variante, Seed, Decks und Prüfsumme müssen übereinstimmen.
Unbekannte Zuordnungen bleiben privat.

| Öffentlicher Bestand | Inhalt |
| --- | --- |
| `index.json` und `SHA256SUMS` | Serien-ID, Quellcommit, empirischer Git-Baum, Manifest- und Definitionshash, Versionen, Phase, Zähler, letzte Journalnummer, verbrauchte Rechenzeit, offene Wege und nächster Arbeitsschritt. SHA-256 für alle Nutzdateien und den Index. |
| Entwicklungsplan | Nur Pilot- und Trainingsstarts mit Deckständen, Familien, Seeds und Konfiguration. Für G2 die geprüfte `development-starts.json` und das [öffentliche Manifest](corp-g2-public-manifest.json) der passenden Serie. |
| Wiederaufnahmedaten | `checkpoints/experiment.json`, abgeschlossene Start-/Endeinträge der Pilot- und Trainingswege in `checkpoints/journal/` und zugehörige `checkpoints/payloads/`. Verweise auf `played/*.json.gz` anhand von Dateiname, Länge, SHA-256 und Inhalt prüfen. |
| Synthetische Partien | Nur zugeordnete `pilot`- und `training`-Partien mit Referenz B und tatsächlich ausgeführten Gegenwegen T1/T2. Einschließlich der Befehle, Planangebote, Bewertungen, Ergebnisse und Replay-Belege für die Offline-Analyse. |
| Lernstand | Geprüfte Trainingszeilen, aggregierte Pilot- und Trainingsergebnisse, interne Validierung, Modellparameter und technische Nullkontrolle C0 auf einem Pilotstart, soweit vorhanden. Für die Fortsetzung auch die geprüften `restore-verified.json` und `approved-budget.json` sichern, sobald sie vorliegen. |

Die drei historischen Diagnosebuchungen bleiben im privaten Basispaket.
Im Index ihre Journalnummern und Zeitkosten berücksichtigen. Danach jede
vollständig verbuchte Reservierung in Reihenfolge erhalten, einschließlich
`interrupted`, Zeitlimit und technischer Fehler. Bei privaten Fehlerdetails
den bytegenauen Eintrag separat sichern und nur die belegte Lücke im Index
vermerken. Ein Abbruch verbraucht sein gebuchtes Budget und liefert keine
gespielte Partie. Eine laufende Reservierung bleibt offen. Bei notwendiger
Wiederherstellung die [Regeln für `recover`](corp-g2-learning.md#reproduktion-und-ablagen)
beachten.

Unveränderte Dateien behalten. Neue Belege einzeln ergänzen und den Index
fortschreiben. So entsteht kein neues Vollarchiv je Sicherung. Die
öffentliche Datenablage ändert keine Spielersicht, KI-Eingabe, Logs oder
öffentliche Replay-Schnittstelle der Anwendung.

## Was privat bleibt

- Die unabhängige Prüfung einschließlich ihrer reservierten Deckzuordnungen,
  Stellungen, Seeds, Startlisten, Einzelpartien, Replays, Auswertungen und
  Ableitungsdaten. Das gilt auch nach dem Einfrieren des Modells. Vor
  `external` die öffentliche Trainingssicherung abschließen. Spätere
  unabhängige Einträge niemals in diesen PR übernehmen.
- Insbesondere `family-plan.json` mit gemischten Deckgruppen,
  `external-seal.json` auch in verschlüsselter Form, `external-admission.json`,
  `independent-starts-frozen.json`, alle `g2-independent-*` und sämtliche
  Schlüssel. Die Variante B allein beweist keine Trainingsherkunft.
- Partien mit Menschen, lokale Datenbanken, Zugangsdaten, private Pfade,
  unbereinigte Fehlertexte, Logs, Debugberichte und komplette Arbeitsordner.
  Diese Grenze gilt ebenso für Dateinamen, Commits, PR-Beschreibungen,
  Kommentare, Anhänge und Ausgaben der Automatisierung.
- Die Ausgabe von `scripts/corp-g2-private-checkpoint.py` und das bisherige
  private ZIP enthalten auch zurückgehaltene Daten. Beide bleiben privat.
  Eine öffentliche Kopie immer aus einzeln geprüften Dateien aufbauen.

## Wiederaufnahme nach einem Cloud-Reset

Die aktuelle G2-Serie benötigt zusätzlich zum öffentlichen PR ein einmal
getrennt gesichertes privates Basispaket. Darin bleiben das bytegenaue
`sealed-manifest.json`, `family-plan.json`, `external-seal.json`, die
ursprüngliche Quellbindung samt Reproduktionspatch und
`empirical-package-trees.json` sowie die getrennten Diagnosebelege und
Budgetbuchungen. Den Öffnungsschlüssel weiterhin getrennt halten.
Vor dem ersten langen Lauf die Verfügbarkeit des Basispakets außerhalb
des flüchtigen Cloud-Rechners prüfen.

1. Den bestätigten Kopf des Draft-PR neu abrufen. Index, Dateiliste,
   Prüfsummen und Serienbindung prüfen. In einem frischen privaten
   Arbeitsordner mit den Originaldateien derselben Serie zusammenführen.
   Bei Überschneidungen Bytegleichheit verlangen. Die ersten drei
   Diagnosebuchungen der bisherigen Serie können aus dem privaten
   Basispaket stammen. Ihre Nummern und Zeitkosten müssen erhalten bleiben.
   Weitere separat gesicherte Einträge anhand des Index ergänzen.
   Journalzeilen niemals umnummerieren oder umschreiben. Bei einer
   verbleibenden Lücke oder abweichender Bindung anhalten.
2. Im passenden empirischen Checkout gemäß [G2-Runbook](corp-g2-learning.md)
   `restore "$PRIVAT"` und `status "$PRIVAT"` ausführen. Replay-Ergebnisse,
   Zeitbudget, abgeschlossene Starts, offene Gegenwege und Status des
   Trainings mit dem Index abgleichen. Abgeschlossene Wege nicht erneut
   spielen. Die bestehende Freigabeprüfung für das Haupttraining bleibt
   erhalten.
3. Die Wiederaufnahme beim ersten Datenstand mit Partiebelegen und vor
   dem Hauptlauf aus einer frischen Kopie nachweisen. Beim bisherigen
   Stand aus PR #45 sind 31 Journalbuchungen zu erwarten. Drei betreffen
   Diagnosen, eine den abgebrochenen Versuch mit 420 Sekunden und 27
   die gesicherten Partien. 13 Starts sind abgeschlossen. Bei Start 14
   ist B gesichert und der Gegenweg noch offen.
4. Im PR und bei der Übergabe den Link, bestätigten Commit, Umfang,
   Prüfergebnis, offene Wege und nächsten Schritt angeben. Abweichungen,
   Fehlversuche und verlorene Rechenzeit gesondert ausweisen.
