# Meister B2.1

Neue Entwicklungsserie nach der gemeinsamen Modulprüfung auf der
Spielversion `2c2dd927e92`. Im Hauptcheckout, in den erreichbaren
NETGRID-Berichtsordnern der Worktrees und unter G:/NETGRID-Work waren
das B2-Manifest und die zugehörigen vollständigen Einzelprotokolle nicht
als zusammenhängende Serie auffindbar. Die 80 Starts sind neu. Keine
Gleichsetzung mit früheren Startnummern oder den C3-Daten.

1. In einem sauberen festen Worktree einmal
   `node --import tsx scripts/meister-b21/design.mts` aufrufen. Das private
   Manifest bindet die Deckstände und je zwei Seeds pro Start an diesen
   Commit. Die ersten 80 Paarungen des Entwicklungspools liefern die
   Deckverteilung. Je Liste beginnt jedes Verfahren gleich oft.
2. `node scripts/meister-b21/run.mjs pilot` ausführen. Die beiden
   Ergebnisordner aus den Quittungen an
   `node --import tsx scripts/corp-decision-series.mts` übergeben und
   das einzelne Paar prüfen. Der Pilot geht nicht in die Wertung ein.
3. Am gleichen Commit die Kennungen 001 bis 080 an `run.mjs` übergeben.
   Getrennte Prozesse nur mit disjunkten Kennungen. Beispiel für ein
   Paar ist `node scripts/meister-b21/run.mjs 001`. Der bestehende
   Entscheidungsbericht führt Detail- und Kontrolllauf mit Replay aus.
   Je Verfahren gelten 600 Befehle und 30 Minuten. Eine technische
   Störung hält den betreffenden Prozess an. Fehlende Quittungen erst
   nach Ursachenprüfung nachholen. Keine Ersatzstarts.
4. Die relativen Pfade in `docs/Berichte/Projekt-Meister/B2.1/` verweisen
   auf die privaten Einzelberichte unter `docs/Berichte/`. Beides zusammen
   erhalten. Unvollständige Paare getrennt zählen. Nur vollständige
   Paare mit der Serienprüfung auswerten. Die ursprüngliche Serie B2
   dient als historische Orientierung, auch der Runner wurde verändert.
5. Mit `node --import tsx scripts/meister-b21/auswertung.mts Endstand`
   die Messung lesen. Jede erneute Auswertung benötigt einen neuen Namen.
   Status, Paarvergleich, Sichtung und B1-Antworten bleiben privat.
   Die Prüfung bindet jedes Spiel an die Version im Manifest. Der
   Analysecode kann nach der Messung ergänzt werden. Die Gegenwege in
   `Auswahl.md` samt isolierten Skripten gehören zum privaten Datensatz.
