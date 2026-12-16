# Chrysalid Matrix und Repeat Intrusion Patterns: Kartenübernahme

Stand: 2026-12-16

Beide Sets sind reguläre Zusatzsets in der gemeinsamen Set-Auswahl für Katalog,
Deckbau und Matchkonfiguration. Von den **169 in diesem Stand vorhandenen Karten** stammen
**15 aus Chrysalid Matrix und 154 aus Repeat Intrusion Patterns**. Die erste
Übernahme umfasste 13 Karten mit vorhandenen Engine-Bausteinen. Die vier Matrix-Upgrades Mother Hen,
lady@butterfield.bm, Remote Retinal Scan und Berlin City Grid ergänzen generische
Regelanschlüsse und ihre nativen KI-Fachowner. Alle vier Studioaufträge sind
einschließlich Codeübernahme, KI und persönlichem Originalbild abgeschlossen.
Auch die zehn weiteren Studio-Karten von Chrysalid Matrix sind abgenommen und
in `main` übernommen. Für alle 15 Matrix-Karten gibt es deutsche und englische
CardSpec-Texte und NETGRID-Vollbilder.
CardSpecs und daraus erzeugte Katalog-, Capability- und Hintdaten führen den
spielbaren Stand. Alle 154 RIP-Karten haben eigene Illustrationen. Für 124 davon sind
Vollkarten mit der endgültigen Titelschrift in Deutsch und Englisch aktiv. Die [Bildproduktion](../architecture/card-asset-retention-2026-07-10.md#repeat-intrusion-patterns)
führt Quellen und Renderbefehl.

Die Quellen umfassen 74 beziehungsweise 154 Karten. In diesem Branch sind
alle 154 RIP-Quellen abgedeckt (77 Korp, 77 Runner). Die verbleibenden 59
Chrysalid-Matrix-Quellen stehen unten im statischen Abgleich; deren
separater Entwicklungsbranch ist hier nicht mitgezählt.

## Übernommene Karten

| Quelle   | App-ID | Karte                                                                                                                                       | Typ       | Regelanschluss                                                                                                                                                             | Kartenbild                                      |
| -------- | -----: | ------------------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| CM-C015  |   1015 | [Mother Hen](../../packages/cards/src/specs/chrysalid-matrix/cm_c015_mother-hen.card-spec.ts)                                               | Upgrade   | HQ-/R&D-Trashschutz für gespeicherte und installierte Nodes/Upgrades einschließlich der Quelle; aktive Wirkung bleibt beim Quellentrash bis zum Runende erhalten.          | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C016  |   1016 | [lady@butterfield.bm](../../packages/cards/src/specs/chrysalid-matrix/cm_c016_lady-butterfield.card-spec.ts)                                | Upgrade   | Gehostete Credits aus tatsächlichen erzwungenen Runner-Verlusten; volle Fünfergruppen des Creditpools als Aktionsgewinn und gebundene Zugbeginnentnahme bis 2.             | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C017  |   1017 | [Remote Retinal Scan](../../packages/cards/src/specs/chrysalid-matrix/chrysalid_matrix_cm-c017_remote-retinal-scan.card-spec.ts)            | Upgrade   | Zugriff sperrt weitere Runstarts auf dasselbe Fort für den restlichen Zug, auch aus zentralen Speicherzonen; der laufende Run bleibt erhalten.                             | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C018  |   1018 | [Berlin City Grid](../../packages/cards/src/specs/chrysalid-matrix/cm_c018_berlin-city-grid.card-spec.ts)                                   | Upgrade   | 4 Credits und lokale installierte Karte einschließlich ICE als Preis für einen Entwicklungsmarker; Ziel nach Kosten sowie verpflichtender Regionsrez und Regionsersetzung. | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C023  |   1023 | [Accounting Firewall](../../packages/cards/src/specs/chrysalid-matrix/cm_c023_accounting-firewall.card-spec.ts)                             | ICE       | Zwei normale corp_gain_credit-Subroutinen mit je 2 Credits; vollständig im gedruckten Subroutinenvertrag.                                                                  | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C021  |   1021 | [Chinesische Fingerfalle](../../packages/cards/src/specs/chrysalid-matrix/cm_c021_chinese-finger-puzzle.card-spec.ts)                       | ICE       | Übertragbarer Rätselmarker und Selbsttrash                                                                                                                                 | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C025  |   1025 | [Säurewand](../../packages/cards/src/specs/chrysalid-matrix/cm_c025_acid-wall.card-spec.ts)                                                 | ICE       | Übertragbarer Säuremarker und Selbsttrash                                                                                                                                  | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C026  |   1026 | [Juniper Samurai](../../packages/cards/src/specs/chrysalid-matrix/cm_c026_juniper-samurai.card-spec.ts)                                     | ICE       | Stärke und Subroutinen aus installierten Programmen und Hardware                                                                                                           | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C027  |   1027 | [Kleines Blinklicht](../../packages/cards/src/specs/chrysalid-matrix/cm_c027_little-blinking-light.card-spec.ts)                            | ICE       | Stärkemarker auf einem installierten Icebreaker und Runende                                                                                                                | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-C029  |   1029 | [Blutegel](../../packages/cards/src/specs/chrysalid-matrix/cm_c029_leech.card-spec.ts)                                                      | ICE       | Übertragbarer Egelmarker und Selbsttrash                                                                                                                                   | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-R004  |   1041 | [Geduld](../../packages/cards/src/specs/chrysalid-matrix/cm_r004_patience.card-spec.ts)                                                     | Programm  | Tarnungscredits zu Zugbeginn und nach erfolgreichem Brechen                                                                                                                | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-R007  |   1044 | [Snowball (Beta)](../../packages/cards/src/specs/chrysalid-matrix/cm_r007_snowball-in-beta.card-spec.ts)                                    | Programm  | Runbezogene Stärke aus gebrochenen Subroutinen und Tarnungsreserve                                                                                                         | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-R008  |   1045 | [Spiegel](../../packages/cards/src/specs/chrysalid-matrix/cm_r008_looking-glass.card-spec.ts)                                               | Programm  | Stärkeangleichung und wiederauffüllbare Tarnungsreserve                                                                                                                    | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-R009  |   1046 | [Das Klatschen einer Hand](../../packages/cards/src/specs/chrysalid-matrix/cm_r009_one-hand-clapping.card-spec.ts)                          | Programm  | Wiederauffüllbare Tarnungsreserve für den Subroutinenbruch                                                                                                                 | DE/EN-NETGRID-Vollkarte und englisches Original |
| CM-R016  |   1053 | [TENEBRUM™ Runabout](../../packages/cards/src/specs/chrysalid-matrix/cm_r016_tenebrum-runabout.card-spec.ts)                                | Hardware  | Zusätzliche MU und zweckgebundener Credit je Run                                                                                                                           | DE/EN-NETGRID-Vollkarte und englisches Original |
| RIP-C002 |   1102 | [Beneficial Merger](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c002_beneficial-merger.card-spec.ts)                       | Agenda    | Fester zusätzlicher Agendapunkt beim Werten ist als fixed_bonus_agenda_points_on_score vorhanden.                                                                          | Eigene Vollkarte in DE und EN                   |
| RIP-C008 |   1108 | [Research Technology](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c008_research-technology.card-spec.ts)                   | Agenda    | Optionale Ziehwahl beim Werten ist mit maximum: 5 im bestehenden Scored-Agenda-Owner ausdrückbar.                                                                          | Eigene Vollkarte in DE und EN                   |
| RIP-C010 |   1110 | [Synthetic Intelligence](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c010_synthetic-intelligence.card-spec.ts)             | Agenda    | Entwicklungsbedarf 2, Punkte 2; im Installationszug nicht wertbar. Jede echte Wiederinstallation setzt die Sperre neu.                                                     | Eigene Vollkarte in DE und EN                   |
| RIP-C013 |   1113 | [Arena Champion](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c013_arena-champion.card-spec.ts)                             | ICE       | Programmtrash, 1 unverhinderbarer Hirnschaden und 1 unverhinderbarer Netzschaden als getrennte, normal brechbare Subroutinen.                                              | Eigene Vollkarte in DE und EN                   |
| RIP-C019 |   1119 | [Electric Tripwire](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c019_electric-tripwire.card-spec.ts)                       | ICE       | Zwei normale Net-Schaden-Subroutinen mit je 1 Schaden passen vollständig.                                                                                                  | Eigene Vollkarte in DE und EN                   |
| RIP-C026 |   1126 | [Legionnaire](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c026_legionnaire.card-spec.ts)                                   | ICE       | Drei Traces mit gedruckten Grenzen 3/4/5, je 1 Netzschaden und eine normale Runende-Subroutine.                                                                            | Eigene Vollkarte in DE und EN                   |
| RIP-C027 |   1127 | [Magnetic Grapple](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c027_magnetic-grapple.card-spec.ts)                         | ICE       | 1 unverhinderbarer Netzschaden, anschließend Runende; beide Subroutinen normal brechbar.                                                                                   | Eigene Vollkarte in DE und EN                   |
| RIP-C033 |   1133 | [Padlock](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c033_padlock.card-spec.ts)                                           | ICE       | Feste ICE-Werte und eine normale ETR-Subroutine; kein neuer Regelbaustein.                                                                                                 | Eigene Vollkarte in DE und EN                   |
| RIP-C039 |   1139 | [Pretty Boy](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c039_pretty-boy.card-spec.ts)                                     | ICE       | Programmtrash, 1 Net-Schaden und Runende als drei vorhandene gedruckte Subroutinen.                                                                                        | Eigene Vollkarte in DE und EN                   |
| RIP-C053 |   1153 | [Short Development Cycle](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c053_short-development-cycle.card-spec.ts)           | Operation | Normale Operation mit gain_actions: 1, danach draw_cards: 1; vorhandene Effektsequenz.                                                                                     | Eigene Vollkarte in DE und EN                   |
| RIP-C063 | 1163 | [Lingering Brain-Death](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c063_lingering-brain-death.card-spec.ts) | Node | Wahl beim Zugriff außerhalb des Archivs: je vier Credits erhöhen einen verhinderbaren Core-Schadenseffekt um eins | Eigene Vollkarte in DE und EN |
| RIP-C064 |   1164 | [Microkernal](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c064_microkernal.card-spec.ts)                                   | Node      | Vor/nach Rez entwickelbar; advancement_counter-Kosten plus draw_cards: 2 in corp_paid sind vorhanden.                                                                      | Eigene Vollkarte in DE und EN                   |
| RIP-C073 |   1173 | [Long Island City Grid](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c073_long-island-city-grid.card-spec.ts)               | Upgrade   | Die gerezzte Region senkt lokale Rezpreise von ICE, Nodes und Upgrades; andere Forts bleiben unverändert.                                                                  | Eigene Vollkarte in DE und EN                   |
| RIP-C066 | 1166 | [Remote Development Station](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c066_remote-development-station.card-spec.ts) | Node | Entwickelbar vor und nach Rez; Überschreiben zieht drei Karten, Runner-Trash erzwingt privaten HQ-Abwurf je altem Entwicklungsmarker | Eigene Vollkarte in DE und EN |
| RIP-C067 |   1167 | [Remote Research Center](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c067_remote-research-center.card-spec.ts)             | Node      | Aktivierung zieht über den regulären Korp-Ziehvorgang von der Unterseite von F&E. Zusatzziehungen aus Ziehersatz bleiben am oberen Ende.                                   | Eigene Vollkarte in DE und EN                   |
| RIP-C060 |   1160 | [Grabwächter / Gravekeeper](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c060_gravekeeper.card-spec.ts)                     | Node      | Zugriff bindet Entwicklungsmarker an genau einen installierten Icebreaker.                                                                                                                | Eigene Vollkarte in DE und EN                   |
| RIP-R001 |   1178 | [AutoCyph™ Prototype](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r001_autocyph-prototype.card-spec.ts)                    | Programm  | Nach bezahlter Installation verpflichtender Run auf ein zulässiges Fort ohne weiteren Aktionsverbrauch. Normaler Decoder mit Standardkosten.                               | Eigene Vollkarte in DE und EN                   |
| RIP-R003 |   1180 | [AutoPing™ Prototype](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r003_autoping-prototype.card-spec.ts)                    | Programm  | Normaler Killer mit bezahltem Sentry-Bruch und verpflichtendem Run nach erfolgreicher Installation.                                                                        | Eigene Vollkarte in DE und EN                   |
| RIP-R004 | 1181 | [Camouflage](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r004_camouflage.card-spec.ts) | Programm – Stealth | Aktuelles ICE nur bei ausreichender Stärke passieren; beide Aktivierungen ausschließlich aus Tarncredits | Eigene Vollkarte in DE und EN |
| RIP-R010 | 1187 | [Kamikaze](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r010_kamikaze.card-spec.ts) | Programm – Icebreaker / Noisy | Opfert sich für den Gesamtbruch und leert die Tarnquellen | Eigene Vollkarte in DE und EN |
| RIP-R012 | 1189 | [Ninja](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r012_ninja.card-spec.ts) | Programm – Icebreaker / Killer | Gewählte Tarnkarte opfern und aktuelles ICE bei ausreichender Stärke trashen; nur Tarncredits | Eigene Vollkarte in DE und EN |
| RIP-R015 | 1192 | [Redirector](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r015_redirector.card-spec.ts) | Programm – Icebreaker / Stealth | Brüche je ICE-Typ bepreist, Verstärkung und Bruch ausschließlich aus Tarncredits | Eigene Vollkarte in DE und EN |
| RIP-R019 | 1196 | [Bypass Code](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r019_bypass-code.card-spec.ts) | Prep | Startet einen Run; nur das gewählte ICE darf in diesem Run nicht gerezzt werden | Eigene Vollkarte in DE und EN |
| RIP-R023 | 1200 | [Electronic Interference](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r023_electronic-interference.card-spec.ts) | Prep | Nach erfolgreichem HQ-Run wählt der Runner bis vier Grip-Karten; Korp wirft entsprechend aus HQ ab | Eigene Vollkarte in DE und EN |
| RIP-R024 | 1201 | [Electronic Registration](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r024_electronic-registration.card-spec.ts) | Prep | Dasselbe Programm wirklich zurücknehmen, kostenlos einbauen und erst dann einen Tag geben | Eigene Vollkarte in DE und EN |
| RIP-R027 | 1204 | [Hit on HQ](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r027_hit-on-hq.card-spec.ts) | Prep | HQ-Zugriff wächst pro Cop-Cyberpunk; pro Solo ein optionaler Gratis-Trash | Eigene Vollkarte in DE und EN |
| RIP-R028 | 1205 | [Hit on R&D](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r028_hit-on-rd.card-spec.ts) | Prep | F&E-Zugriff wächst je Tech-Cyberpunk; pro Solo ein optionaler Gratis-Trash | Eigene Vollkarte in DE und EN |
| RIP-R030 | 1207 | [Raldo's Request](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r030_raldos-request.card-spec.ts) | Prep – Sabotage | Privater HQ-Einblick ersetzt Zugriff; echte Operationen für je einen Credit trashen | Eigene Vollkarte in DE und EN |
| RIP-R047 | 1266 | [Angel Gibson, Police Chief](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r047_angel-gibson-police-chief.card-spec.ts) | Ressource – Cyberpunk / Cop / Unique | Gedruckter Preis der abgeworfenen Karte bestimmt die private HQ-Einsicht; bezahlte Korp-Rückgabe. | Eigene Vollkarte in DE und EN |
| RIP-R050 | 1267 | [Bootstrap, Rogue Sysop](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r050_bootstrap-rogue-sysop.card-spec.ts) | Ressource – Cyberpunk / Netrunner / Unique | Entfernt sichtbares Black ICE bis zum gedruckten Kostenwert des Abwurfs; bezahlte Korp-Rückgabe. | Eigene Vollkarte in DE und EN |
| RIP-R057 | 1268 | [Hardwired, Ripperdoc](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r057_hardwired-ripperdoc.card-spec.ts) | Ressource – Cyberpunk / Medtech / Unique | Bezahlte Entfernung eines Kernschadens, Rabatt auf kybernetische Hardware und bezahlter Korp-Trash. | Eigene Vollkarte in DE und EN |
| RIP-R066 | 1269 | [Poppy, Concert Rocker](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r066_poppy-concert-rocker.card-spec.ts) | Ressource – Cyberpunk / Rockerboy | Je tatsächlichem Runner-Trash einer Node oder eines Upgrades 2 Credits pro Exemplar; bezahlter Korp-Trash. | Eigene Vollkarte in DE und EN |
| RIP-R069 | 1270 | [Thane Kent, Senior Engineer](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r069_thane-kent-senior-engineer.card-spec.ts) | Ressource – Cyberpunk / Tech / Unique | Nur abgeworfene Hardware zahlt den aufgerundeten halben Druckpreis; bezahlte Korp-Rückgabe. | Eigene Vollkarte in DE und EN |
| RIP-R070 | 1271 | [The EuroTheater](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r070_the-eurotheater.card-spec.ts) | Ressource – Territory | Sucht eine Ressource einmal pro Zug; Unterhalt und gemeinsamer Territoriumswechsel. | Eigene Vollkarte in DE und EN |
| RIP-R071 | 1272 | [The Rustbelt](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r071_the-rustbelt.card-spec.ts) | Ressource – Territory | Sucht Hardware einmal pro Zug; Unterhalt und gemeinsamer Territoriumswechsel. | Eigene Vollkarte in DE und EN |
| RIP-R073 | 1274 | [Tokyo-Chiba](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r073_tokyo-chiba.card-spec.ts) | Ressource – Territory | Drei Karten für eine Aktion, einmal je Runnerzug; ersetzt das ältere Territorium ohne Unterhalt. | Eigene Vollkarte in DE und EN |
| RIP-R077 | 1275 | [Wu, Staff Reporter](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r077_wu-staff-reporter.card-spec.ts) | Ressource – Cyberpunk / Media | Private F&E-Vorschau nach Kopienzahl mit bezahlter Korp-Mischreaktion und eigenem Korp-Trash. | Eigene Vollkarte in DE und EN |
| RIP-R072 |   1273 | [Das Ödland](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r072_the-wasteland.card-spec.ts)                                  | Ressource – Territory                      | Automatisch die ersten zwei Fleischschadenspunkte pro Zug verhindern und Handkartenlimit senken                                                                                           | Eigene Vollkarte in DE und EN                   |
| RIP-R002 |   1179 | [AutoGrynd™ Prototype](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r002_autogrynd-prototype.card-spec.ts)                  | Programm  | Kostenloser Einbau, verpflichtender Run; Wall-Bruch kostet 1 und verliert danach 1 verfügbaren Tarnungscredit je gebrochener Subroutine.                                   | Eigene Vollkarte in DE und EN                   |
| RIP-C030 | 1130 | [Maze of Thorns](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c030_maze-of-thorns.card-spec.ts) | ICE | Verhinderbares Netzschadenspaket je späterer aufzulösender ungebrochener Subroutine im selben Run | Eigene Vollkarte in DE und EN |
| RIP-C031 |   1131 | [Observed Doorway](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c031_observed-doorway.card-spec.ts)                         | ICE       | Beendet den Run nur bei RIP-Marker auf einem Icebreaker. Markiert benutzte Icebreaker nach der Begegnung; einzelne Marker sind gegen Aktion und Credit entfernbar.         | Eigene Vollkarte in DE und EN                   |
| RIP-C032 |   1132 | [Oral Exam](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c032_oral-exam.card-spec.ts)                                       | ICE       | Gleiche öffentliche RIP-Bedingung und Begegnungsmarkierung wie Observed Doorway; Rez 4 und Stärke 3.                                                                       | Eigene Vollkarte in DE und EN                   |
| RIP-C035 |   1135 | [Picket Fence](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c035_picket-fence.card-spec.ts)                                 | ICE       | Wall mit Stärke 0, Rez 2 und derselben RIP-Bedingung samt öffentlicher Begegnungsmarkierung.                                                                               | Eigene Vollkarte in DE und EN                   |
| RIP-C037 |   1137 | [Pop Quiz](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c037_pop-quiz.card-spec.ts) | ICE | Code Gate, Rez 1, Stärke 0; bedingtes Runende und RIP-Markierung tatsächlich verwendeter Breaker nach der Begegnung. | Eigene Vollkarte in DE und EN |
| RIP-C016 |   1116 | [Combination Lock](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c016_combination-lock.card-spec.ts) | ICE | Runende; laufender Stärkebonus pro öffentlichen RIP-Marker auf installierten Icebreakern. | Eigene Vollkarte in DE und EN |
| RIP-C034 |   1134 | [Palisade](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c034_palisade.card-spec.ts) | ICE | Skalierende Wall mit unbedingtem Runende und Begegnungsmarkierung. | Eigene Vollkarte in DE und EN |
| RIP-C018 |   1118 | [Disassembler](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c018_disassembler.card-spec.ts) | ICE | Skalierende Sentry mit unbedingtem Runende und Begegnungsmarkierung; nur passende Icebreaker. | Eigene Vollkarte in DE und EN |
| RIP-C028 | 1128 | [Maze of Contortions](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c028_maze-of-contortions.card-spec.ts) | ICE | Ungestoppte Subroutine erhöht Bruchkosten um [1] pro Bruch bis zum Runende, solange ein RIP-Marker auf einem Icebreaker liegt | Eigene Vollkarte in DE und EN |
| RIP-C029 |   1129 | [Maze of Deceptions](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c029_maze-of-deceptions.card-spec.ts) | ICE | Stärkebonus nach Gesamtsumme und bedingtes Runende nach vorhandenem RIP-Marker; markiert verwendete Breaker. | Eigene Vollkarte in DE und EN |
| RIP-C014 |   1114 | [Barbed Wire Fence](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c014_barbed-wire-fence.card-spec.ts) | ICE | Skalierende Wall mit unabhängig brechbarem Netzwerkschaden und Runende. | Eigene Vollkarte in DE und EN |
| RIP-C020 |   1120 | [Gladiator](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c020_gladiator.card-spec.ts) | ICE | Skalierende Sentry mit festem 1 Netzwerkschaden und separatem Runende; nicht Gladiator 2.0. | Eigene Vollkarte in DE und EN |
| RIP-C021 |   1121 | [Gladiator 2.0](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c021_gladiator-2-0.card-spec.ts) | ICE | Ein Netzwerkschaden je RIP-Marker auf den installierten aufgedeckten Icebreakern; getrenntes Runende und RIP-Vergabe nach der Begegnung. „Gladiator“ im Original ist eine Selbstreferenz. | Eigene Vollkarte in DE und EN |
| RIP-C024 | 1124 | [Jack the Ripper](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c024_jack-the-ripper.card-spec.ts) | ICE | Getrennte verhinderbare Netz- und Kernschadenspakete je RIP-Marker; separates Runende und Begegnungsmarkierung. | Eigene Vollkarte in DE und EN |
| RIP-C023 | 1123 | [House of Wax](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c023_house-of-wax.card-spec.ts) | ICE | Für [2] Stärke eines gerezzten ICE bis zum Begegnungsende übernehmen | Eigene Vollkarte in DE und EN |
| RIP-C025 | 1125 | [Labyrinth](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c025_labyrinth.card-spec.ts) | ICE | Zwei getrennte Runenden nur bei vorhandenen RIP-Markern und öffentlicher RIP-Aufschlag je gebrochener Subroutine; Begegnungsmarkierung erst danach. | Eigene Vollkarte in DE und EN |
| RIP-C036 | 1136 | [Poodle](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c036_poodle.card-spec.ts) | ICE | RIP-Stärke, öffentlicher Stärkebonus auf spätere Begegnungen und verlorene Tarnungscredits je aktiver Quelle. | Eigene Vollkarte in DE und EN |
| RIP-C040 | 1140 | [Signal Lock](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c040_signal-lock.card-spec.ts) | ICE | Runweiter Jack-out-Aufschlag aus der jeweils aktuellen RIP-Summe; unabhängig brechbares Runende und Begegnungsmarkierung. | Eigene Vollkarte in DE und EN |
| RIP-C038 | 1138 | [Possibility Vortex](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c038_possibility-vortex.card-spec.ts) | ICE | Gezielte RIP-Markierung nur bei vorhandenen öffentlichen RIP-Markern; getrennte Vergabe am Begegnungsende und Stärke aus der Markersumme. | Eigene Vollkarte in DE und EN |
| RIP-C043 | 1143 | [Virtual Firestorm](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c043_virtual-firestorm.card-spec.ts) | ICE | Gemeinsame Programmwahl bis zur aktuell öffentlichen RIP-Summe; Auswahlmenge und jede Zielinstanz werden erneut geprüft. | Eigene Vollkarte in DE und EN |
| RIP-C049 | 1149 | [Fortress Restructuring](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c049_fortress-restructuring.card-spec.ts) | Operation | Kostenfreie Installation eines HQ-ICE als innerstes ICE an einem bestehenden Fort | Eigene Vollkarte in DE und EN |
| RIP-C054 | 1154 | [Statistical Analysis](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c054_statistical-analysis.card-spec.ts) | Operation–Research | Ziehe drei, ordne danach zwei beliebige HQ-Karten privat an der Spitze von F&E | Eigene Vollkarte in DE und EN |
| RIP-C055 | 1155 | [Technology Sell-Off](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c055_technology-sell-off.card-spec.ts) | Operation | Verdeckter Abwurf bis fünf; zwei Credits pro tatsächlich abgelegter Karte | Eigene Vollkarte in DE und EN |
| RIP-C056 | 1156 | [Underworld Resources](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c056_underworld-resources.card-spec.ts) | Operation | Offene einzigartige Ressource oder Karte aus der Runner-Ablage; zwei schlechte Publicity | Eigene Vollkarte in DE und EN |
| RIP-C059 | 1159 | [Falsified Debit](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c059_falsified-debit.card-spec.ts) | Node | Nur getaggt rezzen; nur gerezzt entwickeln; Abbuchung je Marker zum Runner-Zugbeginn | Eigene Vollkarte in DE und EN |
| RIP-C041 |   1141 | [Sparticus](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c041_sparticus.card-spec.ts) | ICE | Skalierende Sentry mit drei Hirnschaden-Subroutinen; das Runende gehört ausschließlich zur dritten. | Eigene Vollkarte in DE und EN |
| RIP-C007 |   1107 | [Pattern Development](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c007_pattern-development.card-spec.ts) | Agenda | Beim Zugriff erhält jeder öffentliche installierte Icebreaker genau einen RIP-Marker. | Eigene Vollkarte in DE und EN |
| RIP-C001 | 1101 | [Admission of Guilt](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c001_admission-of-guilt.card-spec.ts) | Agenda | Bei Installation exponieren; Zugriff entfernt alle Bad-Publicity-Marker, Wertung fügt einen hinzu. | Eigene Vollkarte in DE und EN |
| RIP-C003 | 1103 | [Brazen AI](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c003_brazen-ai.card-spec.ts) | Agenda | Exponiert bei Installation und bei R&D-Zugriff; [5] nach tatsächlich abgeschlossenem Zugriff ohne Stehlen. | Eigene Vollkarte in DE und EN |
| RIP-C004 | 1104 | [Employee-Owned Franchise](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c004_employee-owned-franchise.card-spec.ts) | Agenda | Bei Wertung sechs Franchisemarker; am Zugbeginn optional einen für das Auslassen des Pflichtziehens ausgeben. | Eigene Vollkarte in DE und EN |
| RIP-C005 | 1105 | [Malicious AI](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c005_malicious-ai.card-spec.ts) | Agenda | Beim Zugriff: 1 Core-Schaden; Verhinderung erfordert zusätzlich zur Quelle [3]. | Eigene Vollkarte in DE und EN |
| RIP-C006 | 1106 | [Net Matrix Technology](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c006_net-matrix-technology.card-spec.ts) | Agenda – Research | Scored: am Runstart je einen Credit pro Tag zahlen oder Run beenden. | Eigene Vollkarte in DE und EN |
| RIP-C045 | 1145 | [Bio-Feedback](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c045_bio-feedback.card-spec.ts) | Operation – Black Ops | Bei mindestens zwei Tags bis zu zwei Cybernetics-Hardwareziele trashen und danach zwei unverhinderbaren Fleischschaden verursachen. | Eigene Vollkarte in DE und EN |
| RIP-C050 | 1150 | [Net-Psychosis](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c050_net-psychosis.card-spec.ts) | Operation | Bei getaggtem Runner und zwei Runs im letzten Zug setzt die Korp einen Marker. Die aktuelle Runzahl entscheidet am Runner-Zugende über einen unverhinderbaren Schadenspunkt. Marker für einen Klick und ein installiertes Programm entfernbar. | Eigene Vollkarte in DE und EN |
| RIP-C058 | 1158 | [ESA Quality Organization](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c058_esa-quality-organization.card-spec.ts) | Node | Ein Qualitätsmarker beim Rezzen, als frei verfügbarer Credit ohne Klick auszahlbar. Nur verbrauchte Marker werden zum nächsten Korp-Zug ersetzt. | Eigene Vollkarte in DE und EN |
| RIP-C062 | 1162 | [LDL Router](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c062_ldl-router.card-spec.ts) | Node | Wahlweiser Rez am Runbeginn; ein speicherbarer LDL-Marker je begonnenem Run, auch beim Rez dieses Runs. Jeder Marker ergibt ohne Aktion einen regulären Credit. | Eigene Vollkarte in DE und EN |
| RIP-C011 | 1111 | [Think Outside the Box](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c011_think-outside-the-box.card-spec.ts) | Agenda | Wertungszonenrabatt von 1 Credit für ICE, solange keine andere gleichnamige Kopie gerezzt ist. | Eigene Vollkarte in DE und EN |
| RIP-C077 |   1177 | [Simon Graves](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c077_simon-graves.card-spec.ts) | Upgrade | Markiert alle installierten Icebreaker beim Zugriff ausschließlich auf die gerezzte Quelle. | Eigene Vollkarte in DE und EN |
| RIP-C009 |   1109 | [RIP Technology](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c009_rip-technology.card-spec.ts) | Agenda | Gewertet: globale Senkung der Rezkosten für RIP-ICE, Mindestpreis null. | Eigene Vollkarte in DE und EN |
| RIP-C069 |   1169 | [RIP Database](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c069_rip-database.card-spec.ts) | Node | Globaler RIP-ICE-Stärkebonus und beim Zugriff auf die gerezzte Node eine gebundene Markerauswahl. | Eigene Vollkarte in DE und EN |
| RIP-C070 | 1170 | [Bender Harlow](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c070_bender-harlow.card-spec.ts) | Upgrade | Nur zum Brechen gewählte Trace-Subroutinen auf dem geschützten Fort erhalten die zusätzlichen Kreditkosten. | Eigene Vollkarte in DE und EN |
| RIP-C015 |   1115 | [Beagle](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c015_beagle.card-spec.ts) | ICE | Trace-Limit skaliert öffentlich mit RIP-Markern; nur ein erfolgreicher Trace gibt einen Tag. | Eigene Vollkarte in DE und EN |
| RIP-C017 |   1117 | [Concentric Walls](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c017_concentric-walls.card-spec.ts) | ICE | Eine feste und pro öffentlichem RIP-Marker eine zusätzliche, getrennt brechbare Runende-Subroutine. | Eigene Vollkarte in DE und EN |
| RIP-C044 |   1144 | [Wall of Electrons](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c044_wall-of-electrons.card-spec.ts) | ICE | Deterministischer W6; der Run endet ausschließlich bei einem Wurf strikt unter der RIP-Gesamtzahl. | Eigene Vollkarte in DE und EN |
| RIP-C042 | 1142 | [Variable Access Code](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c042_variable-access-code.card-spec.ts) | ICE | Ein Credit pro öffentlichem RIP-Marker auf den installierten Icebreakern je Subroutinenbruch; Markierung erst nach der Begegnung. | Eigene Vollkarte in DE und EN |
| RIP-C071 | 1171 | [Ghost](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c071_ghost.card-spec.ts) | Upgrade | Beim Zugriff auf die gerezzte Quelle wählt die Korp genau ein installiertes Programm mit RIP-Marker zum Trashen. Kein RIP-Untertyp. | Eigene Vollkarte in DE und EN |
| RIP-C072 | 1172 | [JI3](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c072_ji3.card-spec.ts) | Upgrade | HQ/F&E-Installation. Bezahlt drei Credits für genau einen öffentlichen Virusmarker, fortübergreifend. | Eigene Vollkarte in DE und EN |
| RIP-R005 |   1182 | [Code-Net™ Prototype](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r005_code-net-prototype.card-spec.ts)                    | Programm  | Installationscredit und Einziel-Programmschutz gegen kostenlose Quellenrückgabe passen zu vorhandenen Verträgen.                                                           | Eigene Vollkarte in DE und EN                   |
| RIP-R007 | 1184 | [Icepick™ Prototype](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r007_icepick-prototype.card-spec.ts) | Programm | Gibt beim Installieren einen Credit und kehrt nach dem bezahlten Bruch auf die Hand zurück. | Eigene Vollkarte in DE und EN |
| RIP-R006 |   1183 | [Encryption Algorithm](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r006_encryption-algorithm.card-spec.ts)                 | Programm  | Code-Gate-Bruch, bezahlter Basislink und Linksteigerung sind vorhandene aktivierte Bausteine.                                                                              | Eigene Vollkarte in DE und EN                   |
| RIP-R011 |   1188 | [Misdirection](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r011_misdirection.card-spec.ts)                                 | Programm  | on_install lädt 2 Bits, on_runner_run_start lädt 1; endlicher nicht verrauschender Breakervorrat kann akkumulieren.                                                        | Eigene Vollkarte in DE und EN                   |
| RIP-R013 | 1190 | [Programmer's Toolkit](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r013_programmers-toolkit.card-spec.ts) | Programm | Entfernt einen RIP-Marker gegen eine Aktion oder legt für eine Aktion und sechs Credits einen +1-Stärkemarker auf die gewählte Kopie. | Eigene Vollkarte in DE und EN |
| RIP-R017 | 1194 | [Überwachung / Surveillance](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r017_surveillance.card-spec.ts) | Programm | Zahlt beim eigenen Zugende einen Credit je tatsächlich gestartetem Run; mehrere Läufe aufs gleiche Fort zählen einzeln. | Eigene Vollkarte in DE und EN |
| RIP-R018 | 1195 | [Amateur Hack](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r018_amateur-hack.card-spec.ts) | Prep | Drei Hackmarker auf genau einen unmarkierten Icebreaker; nach jedem Run wird genau einer auf einer installierten Kopie entfernt. | Eigene Vollkarte in DE und EN |
| RIP-R021 |   1198 | [Charity Work](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r021_charity-work.card-spec.ts)                                 | Prep      | 6 Credits bei höchstens 2 Credits, sonst 2; Zustand nach tatsächlichen Spielkosten und vor der Auszahlung.                                                                 | Eigene Vollkarte in DE und EN                   |
| RIP-R022 |   1199 | [Data Fort Technical Readouts](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r022_data-fort-technical-readouts.card-spec.ts) | Prep      | Run mit festem Rezaufschlag von 1 Credit auf jedes ICE während dieses Runs, unabhängig vom Fort.                                                                           | Eigene Vollkarte in DE und EN                   |
| RIP-R032 | 1209 | [Sanfter Neustart / Soft Reset](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r032_soft-reset.card-spec.ts) | Prep | Füllt nur erneuerbare Tarnungsvorräte nach ihrer gewöhnlichen Zugbeginnregel auf. | Eigene Vollkarte in DE und EN |
| RIP-R035 | 1212 | [True-Value Hardware Bundle](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r035_true-value-hardware-bundle.card-spec.ts) | Prep | Optionale Installationen und einmalig gebundener Preisnachlass; normale Zahlungs- und Installationsstrecke | Eigene Vollkarte in DE und EN |
| RIP-R036 | 1213 | [Word on the Street](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r036_word-on-the-street.card-spec.ts) | Prep | Bis drei Cyberpunk-Ressourcen im Stack suchen, gemeinsam zeigen, auf die Hand nehmen und danach in jedem Fall mischen | Eigene Vollkarte in DE und EN |
| RIP-R037 | 1214 | [Adaptekt 2100](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r037_adaptekt-2100.card-spec.ts) | Hardware–Deck | Deck und +1 MU; dreifacher Preisnachlass ausschließlich für nichtkybernetische Chip-Hardware | Eigene Vollkarte in DE und EN |
| RIP-R045 | 1259 | [WuTech Memory Prototype](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r045_wutech-memory-prototype.card-spec.ts) | Hardware–Chip | Zwei zusätzliche MU und Installationscredit; reagiert auf tatsächlichen Abgang einer anderen installierten Hardware oder eines Programms | Eigene Vollkarte in DE und EN |
| RIP-R046 | 1260 | [ZZ37 Speed Chip Prototype](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r046_zz37-speed-chip-prototype.card-spec.ts) | Hardware–Chip | Ein Installationscredit, ein erneuerbarer Killer-Credit; gemeinsamer Abgangstrigger mit WuTech | Eigene Vollkarte in DE und EN |
| RIP-R049 | 1261 | [Blackball, Major Rocker](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r049_blackball-major-rocker.card-spec.ts) | Ressource | Zugbeginneinkommen je gerezzter Node oder Upgrade; bezahlte Korp-Rückgabe | Eigene Vollkarte in DE und EN |
| RIP-R051 | 1262 | [Chuck Lie, Police Detective](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r051_chuck-lie-police-detective.card-spec.ts) | Ressource | Private HQ-Einsicht je Kopie und bezahlter Korp-Trash | Eigene Vollkarte in DE und EN |
| RIP-R052 | 1263 | [Clyton, Elite Solo](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r052_clyton-elite-solo.card-spec.ts) | Ressource | Gedruckte Abwurfkosten strikt größer als Trashpreis; öffentliches Ziel und bezahlte Rückgabe | Eigene Vollkarte in DE und EN |
| RIP-R056 | 1264 | [Gwen Pyro, Media Personality](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r056_gwen-pyro-media-personality.card-spec.ts) | Ressource | Zwei zusätzliche Credits auf Operationen; bezahlte Korp-Rückgabe | Eigene Vollkarte in DE und EN |
| RIP-R074 | 1265 | [Weasel, Street Punk](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r074_weasel-street-punk.card-spec.ts) | Ressource | Private Stack-Vorschau je Kopie ohne Änderung der Reihenfolge; bezahlter Quellentrash | Eigene Vollkarte in DE und EN |
| RIP-R034 |   1211 | [Teamwork](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r034_teamwork.card-spec.ts)                                         | Prep      | Installierte Cyberpunk-Ressourcen bestimmen die tatsächliche Creditmenge und den gebundenen Finanzierungswert.                                                             | Eigene Vollkarte in DE und EN                   |
| RIP-R038 |   1215 | [Bio-Status Implants](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r038_bio-status-implants.card-spec.ts)                   | Hardware  | T: Draw 2 ist Quellen-Trash als Aktivierungskosten plus normaler Draw; keine Aktionskosten hineinlesen.                                                                    | Eigene Vollkarte in DE und EN                   |
| RIP-R054 |   1258 | [Derek, Street Ronin](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r054_derek-street-ronin.card-spec.ts)                    | Ressource | Trashkosten von Nodes/Upgrades um 1 senken, mindestens 0; mehrere Kopien addieren sich. Korp darf 1 Aktion und 1 Credit für einen verhinderbaren Quellentrash zahlen.      | Eigene Vollkarte in DE und EN                   |
| RIP-R008 | 1185 | [Insidious Bug](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r008_insidious-bug.card-spec.ts) | Programm – Virus | Marker auf passierten ungerezzten ICE verhindern ab dem zweiten Marker das Rezzen. | Eigene Vollkarte in DE und EN |
| RIP-R009 | 1186 | [Invalidator](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r009_invalidator.card-spec.ts) | Programm | Erlaubt den Trash einer Agenda, die beim Zugriff nicht gestohlen werden kann. | Eigene Vollkarte in DE und EN |
| RIP-R020 | 1197 | [Celeritine™ Booster](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r020_celeritine-booster.card-spec.ts) | Prep | Gibt 6 Credits für den Run und fordert danach 6 Credits und 1 unverhinderbaren Fleischschaden. | Eigene Vollkarte in DE und EN |
| RIP-R025 | 1202 | [Exposure Run](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r025_exposure-run.card-spec.ts) | Prep | Ein AP-ICE oder Hinterhalt beim Run auf ein Nebenfort löst die Auszahlung für Media und Rockerboy aus. | Eigene Vollkarte in DE und EN |
| RIP-R033 | 1210 | [Status Report Request](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r033_status-report-request.card-spec.ts) | Prep | Erfolgreicher HQ-Run ersetzt den Zugriff durch −2 Stärke für ICE an F&E bis Zugende. | Eigene Vollkarte in DE und EN |
| RIP-R039 | 1277 | [Celeritine™ Auto-Inject](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r039_celeritine-auto-inject.card-spec.ts) | Hardware | Gibt zu Runbeginn 3 Credits und verlangt sie am Ende zurück. Ab dem zweiten Run entsteht Fleischschaden. | Eigene Vollkarte in DE und EN |
| RIP-R041 | 1278 | [Interface Upgrade](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r041_interface-upgrade.card-spec.ts) | Hardware | Vier erneuerbare Credits für Deckinstallationen. Eigener Trash trifft Deck und nicht kybernetische Hardware. | Eigene Vollkarte in DE und EN |
| RIP-R043 | 1276 | [Remote Video Interface](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r043_remote-video-interface.card-spec.ts) | Hardware | Erlaubt den Verzicht auf den Diebstahl und eine Creditaktion nach einem Zugriff ohne Diebstahl. | Eigene Vollkarte in DE und EN |
| RIP-R044 | 1279 | [Skin Inductance 'Trodes](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r044_skin-inductance-trodes.card-spec.ts) | Hardware | Ignoriert AP-Subroutinen, Netzwerk- und Hirnschaden während des Runs. Begegnungen haben +2 ICE-Stärke. | Eigene Vollkarte in DE und EN |
| RIP-R048 | 1281 | [Arasaka License](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r048_arasaka-license.card-spec.ts) | Ressource – License | Beim Run entweder −1 Stärke für alle ICE oder Grundstärke 0 für Code Gates oder Walls. | Eigene Vollkarte in DE und EN |
| RIP-R053 | 1282 | [Danshi License](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r053_danshi-license.card-spec.ts) | Ressource – License | Entfernt einzelne oder alle Tags und lässt bei Korp-Trash Karten ziehen. | Eigene Vollkarte in DE und EN |
| RIP-R059 | 1283 | [Infocomp License](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r059_infocomp-license.card-spec.ts) | Ressource – License | Wählbarer Agendatyp mit einem zusätzlichen Punkt bei passender Agenda. | Eigene Vollkarte in DE und EN |
| RIP-R061 | 1280 | [Life is Good](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r061_life-is-good.card-spec.ts) | Ressource – BBS | Mischt den Stack zur privaten Vorschau der obersten Karte und erlaubt das Mischen des Heaps. | Eigene Vollkarte in DE und EN |
| RIP-R064 | 1284 | [Microtech License](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r064_microtech-license.card-spec.ts) | Ressource – License | Nach erfolgreichem F&E-Run die oberste Karte verdeckt trashen. Trasht die Korp die Lizenz, darf sie alle Archivkarten in F&E mischen. | Eigene Vollkarte in DE und EN |
| RIP-R076 | 1285 | [WorldSat License](../../packages/cards/src/specs/repeat-intrusion-patterns/rip_r076_worldsat-license.card-spec.ts) | Ressource – License | Einmal pro Zug alle Subroutinen gegen die nächste Aktion brechen. | Eigene Vollkarte in DE und EN |

Originaltitel und vorhandene Untertypen bleiben in der kanonischen Untertypen-Schreibweise erhalten. Die CardSpecs führen
den englischen Regeltext und eine deutsche Fassung. Microkernal behält die
Schreibweise des Originals. Code-Net™ Prototype schützt genau ein Programm, auch
sich selbst, und kehrt für null Credits auf die Hand zurück. Misdirection erhält
einen endlichen, anwachsenden Vorrat; es wird weder auf eine feste Kapazität
aufgefüllt noch als freie allgemeine Credits behandelt. Die Tracekarten nutzen
die vorhandenen wählbaren Traceprofile. Für klassische Traces gelten die
gedruckten Gebotsgrenzen und die bezahlten Verbindungsschritte.

## Bildzuordnung

Alle 15 übernommenen Chrysalid-Matrix-Karten besitzen vollständige englische
Originalbilder einschließlich vorhandener Credits und Urheberangaben. Mother Hen,
lady@butterfield.bm, Remote Retinal Scan und Berlin City Grid stammen von Seite 2
des illustrierten Korp-PDFs; Accounting Firewall von Seite 3, Zeile 2, Spalte 2.
Sie sind über ihre stabilen Printing-IDs an die lokale persönliche Collection
gebunden (`kind: personal`). Die PNG-Quellen und die wiederverwendbare
CSV-Zuordnung liegen unter
[docs/source/PrivateScans/expansions/chrysalid-matrix/](../source/PrivateScans/expansions/chrysalid-matrix/).
Diese Originale gehören zum persönlichen Bildspeicher. Alle 15 übernommenen
Karten besitzen zusätzlich eigene NETGRID-Illustrationen und Vollbilder in
beiden Sprachen. Die fünf nachträglich illustrierten Karten sind über ihre
registrierten Druckfassungen an die aktuellen CardSpecs gebunden.

Alle 154 RIP-Karten verwenden eigene NETGRID-Illustrationen. Die 248
aktiven Bilder der bisherigen 124 Karten behalten ihre geprüfte
Impact-Titelschrift. Für die neuen 30 Karten bleiben die 60 DE/EN-Vorlagen
ohne Titel separat; die Referenz-Vollbilder dieses Pakets sind keine
registrierten Spielflächen. Die Aktivierung folgt erst nach lokalem Setzen
und Prüfen der endgültigen Titelschrift.

## Prüfstand

- Alle vier Upgradeaufträge sind im Studio als `implemented` abgeschlossen.
  Ihre CardSpecs entsprechen der freigegebenen Originalfassung einschließlich
  Titel, Rez-/Trashwerten und Rarität. Der aktuelle Katalog führt sie als
  `human_playable` und `ai_supported`.
- Die realen Produktionsprüfungen decken Enginewirkungen, Kosten, Varianten,
  Zugbeginn- und Zugriffstiming, native KI-Entscheidungen, Hidden Info und Replay
  sowie die gerenderte Chronik in DE/EN/FR aus beiden Spielersichten ab.
  Alle Prüfungen laufen vor der Übernahme im tatsächlich zusammengeführten Projektstand.
- Die gemeinsame Abschlussprüfung der vier Upgrades besteht mit 105
  Engine-/KI-Tests und 21 UI-/Chroniktests auf dem integrierten Stand.
- CardSpecs, Capability-IDs, Importindex und Hintartefakt sowie die betroffenen
  Typoberflächen werden durch die nativen Produktionsaufträge validiert.
- Die persönlichen Originale sind über ihre Printing-IDs gebunden und
  durch ihre PNG-Hashes und normalisierten Bildassets geprüft. Die
  NETGRID-Vollkarten folgen der gewählten Bildquelle und Sprache.

### Ergänzung vom 14. Dezember 2026

Synthetic Intelligence, Arena Champion und Magnetic Grapple nutzen zwei generische
[Regelverträge](../architecture/card-rules/score-timing-and-printed-damage.md).
Die Engine prüft die Wertungssperre im Angebot und erneut bei der Ausführung.
Installation, Rücknahme, erneute Installation, Fortwechsel, Trashing und Diebstahl
halten denselben Lebenszyklus ein. Die KI erhält zeitgebundene Score-Prognosen,
keinen internen Installationsmarker.

Unverhinderbarer gedruckter Schaden bleibt über Regelprojektion, tatsächliche
Begegnung, unterbrochene Fortsetzung, sichtbare ICE-Fakten und KI-Datenübergabe
erhalten. Kraftschild und Schadensvorräte werden dafür nicht verbraucht; normale
Schadenssubroutinen bleiben verhinderbar. Die Chronik zeigt den Unterschied in
DE/EN/FR aus beiden Spielersichten. Native Entscheidungen und Replaytests begleiten
die drei Karten.

Die Regeln und Werte wurden mit den bereits kuratierten Einträgen der
[Spoilerliste](../spoiler/repeat-intrusion-patterns.md) abgeglichen. Die privaten
Original-PDFs waren bei dieser Ergänzung nicht verfügbar; eine erneute visuelle
Prüfung der Originalkarten wird daher nicht behauptet.

### Weitere Runner-Karten

Charity Work bestimmt den aktuellen Creditstand nach tatsächlichen Spielkosten
und vor der Auszahlung: höchstens 2 Credits ergeben 6, sonst 2. Reguläre
Creditmodifikatoren wirken anschließend über denselben Auszahlungsowner. Die KI
vergleicht diesen tatsächlich quotierten Ertrag mit den übrigen Einkommenswegen;
ein ausführbarer Development-Kopf wird nicht zugleich durch die Reserve blockiert.

Data Fort Technical Readouts bindet einen festen Rezaufschlag an den gestarteten
Run. Er gilt für jedes ICE, auch außerhalb des angegriffenen Forts. Nodes und
Upgrades erhalten keinen Aufschlag. Rabatte und ausdrücklich kostenfreie Rezzes
bleiben beim gemeinsamen Preisowner; mit dem Run endet auch der Zuschlag.

Derek, Street Ronin senkt die Trashkosten von Nodes und Upgrades auf mindestens
null. Mehrere installierte Kopien addieren sich mit bestehenden Korp-Aufschlägen;
der Rabatt entfällt beim Verlassen des Spielfelds. Die Korp darf ohne Tags eine
Aktion und 1 Credit zahlen, um Derek zu trashen. Dieser Versuch erlaubt normale
Trashverhinderung; bereits gezahlte Kosten werden dabei nicht erneut erhoben.
Die gemeinsame Aktionsdarstellung benennt den Quellentrash in DE/EN/FR; im
Quellenkartenmenü entfällt der eigene Kartenname, während die Aktionsliste das
Ziel nennt. Native und nummerierte Angebote verwenden denselben Pfad.
Die KI erhält für die Installation gebundene Vorher-/Nachherpreise ausschließlich
für öffentlich bekannte installierte Ziele. Beim tatsächlichen Zugriff gilt die
frische Enginequote. Dereks freie App-ID 1258 vermeidet die belegte ID 1231.

Native KI-Gegenfälle vergleichen die angebotenen Wege mit weiterhin legalen
Alternativen. Katalog, gültige Decks, Serverauswahl und DE-/EN-Kartenbilder führen
die drei Karten; die Chronik prüft ihre tatsächlichen Ergebnisse in DE/EN/FR aus
beiden Spielersichten. Die gemeinsamen Verträge führen
[zustandsabhängiges Einkommen](../architecture/card-rules/current-credit-income.md),
[Run-Rezaufschläge](../architecture/card-rules/run-rez-surcharges.md) und
[Runner-Trashrabatte](../architecture/card-rules/runner-trash-cost-reductions.md).
Die Quellenprüfung nutzt auch hier die kuratierte Spoilerliste; die privaten
Original-PDFs waren für eine erneute Sichtprüfung nicht verfügbar.

## Nummerierung für spätere Übernahmen

Die bereits übernommenen Karten behalten ihre App-IDs. Bei der ersten Übernahme
wurden sie aus `1000 + Quellindex` für Chrysalid Matrix (Korp 1–37, Runner 38–74)
und `1100 + Quellindex` für RIP (Korp 1–77, Runner 78–154) abgeleitet.
Diese Bereiche sind im aktuellen Kartenregister nicht reserviert; inzwischen
liegen dort auch neuere Wartungsfenster-Karten. Vor jeder weiteren Übernahme
deshalb die tatsächliche Belegung prüfen und eine freie App-ID verwenden.
Quellkennungen wie `CM-C023` und `RIP-R005` sowie die Printing-IDs binden
CardSpec, Druckkennung und Originalposition unabhängig von dieser App-ID.

## Noch offene Karten

**E** bedeutet gezielte Engine-Erweiterung, **G** einen größeren Ablauf oder
Zustandsvertrag. Diese Gründe stammen aus dem dokumentierten statischen Abgleich;
sie behaupten keine native Umsetzung oder durchgeführten Partien.
Die [Originalquellen und Quellenprüfung](netrunner-expansion-sources.md) sowie
die [vollständige lokale Matrix](../source/PrivateScans/expansions/implementation-review-20261205/card-matrix.json)
enthalten die Seitenpositionen und den Vergleich mit eigenen Karten.

### Chrysalid Matrix: 59 offen

| Quelle  | Karte                                 | Klasse | Fehlender Anschluss                                                                                                      |
| ------- | ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------ |
| CM-C001 | Project Metaframe                     | E      | Fortwahl vorhanden; bezahlter Endzug-Schub mit ICE-Anzahlpreis und Dauer bis Ende des nächsten Runnerzugs fehlt.         |
| CM-C002 | Critical Path Maintenance             | G      | Wahlkosten, Agendapunkt, Zufallsdiscard und dauerhafte Handgrößenreduktion atomar vor R&D-Suche verbinden.               |
| CM-C003 | Contingency Plans Storage Vault       | G      | Operationen aus HQ/Archives auf gewerteter Agenda hosten und aus dieser Zone ausspielen.                                 |
| CM-C004 | Lobe Yank                             | E      | Runner-Marker erzeugt Runbeginn-Kernschaden und verfällt am Zugende; eigener Markerlebenszyklus fehlt.                   |
| CM-C005 | Tangled Web                           | E      | Wie Lobe Yank, mit Net-Schaden; Runbeginnfolge und zugweiter Markerabbau ergänzen.                                       |
| CM-C006 | Targeted Obsolescence                 | E      | Runner-MU nach Markerpaaren sowie bezahlte einzelne Markerentfernung ergänzen.                                           |
| CM-C007 | Background Profiler                   | E      | Rez nur bei Tag, bedingte Tag-Aktivierung und gezieltes Expose einer Hidden-Ressource ergänzen.                          |
| CM-C008 | Golden Master Security                | G      | Korp-Rez-/Prevention-Fenster beim ICE-Trash; Schutz eigener ICE statt vorhandener Runner-Prevention.                     |
| CM-C009 | Interleaved Data Integrity            | E      | Globaler Node-Trashaufschlag einschließlich der Quelle; aktueller Trashmodifier ist örtlich und schließt die Quelle aus. |
| CM-C010 | Figure in the Shadows                 | G      | Sysop aus HQ bei Runbeginn installieren und rezzen; anderes Sysop derezzen, bewegen und optional neu rezzen.             |
| CM-C011 | A Fist in the Jar                     | E      | Fortmarker erzwingt künftige Runziele bis zu einem Erfolg auf genau diesem Fort.                                         |
| CM-C012 | Bride of Krumz                        | E      | Trace-Vorrat vorhanden; Stärkeprädikat für ausschließlich traceführendes ICE ergänzen.                                   |
| CM-C013 | Word on the Street                    | E      | Runner-Ressourceninstallation bei Tag verteuern; vorhandener Runner-Installmodifier reduziert nur Programmkosten.        |
| CM-C014 | Department of Plausible Deniability   | G      | Bad-Publicity-Rezfenster mit Sonderpreis und Prevention gegen gewähltes gerezztes Sysop als Preis.                       |
| CM-C019 | Deus Ex Machina                       | G      | Variabler Rez-Vorrat, Würfelzahl aus diesem Vorrat, Begegnungsbeginn-Runende und zwingender Vorratsabbau.                |
| CM-C020 | Hecate                                | E      | ICE-Subtype bei jeder Begegnung würfeln; vorhandener alternativer Subtype ist anders ausgelöst.                          |
| CM-C022 | Turnstile                             | E      | Positive Eigenstärke ignorieren, Mehrfach-Subtype und Credit bei vollständigem Bruch plus Passage ergänzen.              |
| CM-C024 | Voicemail                             | E      | Bezahlte Subroutine mit zufälligem anderem Fort und Jack-out-Alternative; normaler Deflect wählt das Fort.               |
| CM-C028 | Gargoyle                              | E      | Mobile-ICE-Owner vorhanden; Zielfort muss zusätzlich einen gerezzten Wall enthalten.                                     |
| CM-C030 | Perpetual Motion Machine              | E      | Freiwillig bezahlte Entwicklungsplatzierung während ICE-Subroutine mit örtlicher Zielwahl ergänzen.                      |
| CM-C031 | Quick and Dirty Media Wipe            | G      | Bis zwei einzelne Virusmarker; alternativer Operationsspielpfad bei Zugbeginn ohne Aktion gegen 6 Credits.               |
| CM-C032 | Top-Down Micromanagement              | E      | Beliebige zwei ICE tauschen, auch ungerezzt/auf demselben Fort; anschließend getrennte optionale Rezzes.                 |
| CM-C033 | Isolated Partition Scheme             | E      | Variable Zahlung bis 2, persistente Zielmarker und Trashpreis pro Marker; kein bloßer aktiver Quellbonus.                |
| CM-C034 | Voluntary Recall                      | E      | Variable Agendapunktzahlung gegen Bad-Publicity-Abbau; zusätzliche Aktionsschuld.                                        |
| CM-C035 | Outsourced Multicompile               | G      | Bis fünf gleichnamige HQ-Karten mit vollständiger Installations-/Rez-Zahlbarkeit als zusammenhängende Sequenz.           |
| CM-C036 | Forced Recall                         | E      | Titelgebundene Mehrfachrückgabe von Programmen/Hardware mit Ausschlussfiltern, Variablenpreis und Spielhistorie.         |
| CM-C037 | Selective Power Spike                 | G      | Nach bezahltem Bruch Trace einschieben, ersten Bruch verhindern, Wiederholungsaufschlag und spätere ICE-Vernichtung.     |
| CM-R001 | AI Template                           | E      | Bypass vorhanden; Entfernen der Quelle plus gewählte installierte Ressource als atomaren Preis ergänzen.                 |
| CM-R002 | Diagnostic Agent                      | E      | Zugbeginnwürfel lädt nur für Hardware nutzbaren Vorrat, ungenutzter Rest verfällt am Zugende.                            |
| CM-R003 | Infinity Jest                         | E      | Passive Begegnungsschwächung vorhanden; absolutes Trashverbot und Stückfunktion nach verschiedenen Breakern fehlen.      |
| CM-R005 | Muzzle-to-Puzzle                      | E      | Nach quellengebundenem vollständigem Bruch und Passage ICE-Subtype bis Installationsende ersetzen.                       |
| CM-R006 | Rainmaker                             | E      | Einmalige Wahl eines beliebigen Nebenkeywords als dauerhaftes Break-Matching ergänzen.                                   |
| CM-R010 | Martyr                                | E      | Kernschaden verhindern mit einmaligem Runend-Stärkeverlust; Trashschutz auf andere Breaker und Begegnungen eingrenzen.   |
| CM-R011 | Dumpster Cam                          | E      | Viruszähler auf Korp vorhanden; ab Schwelle alle HQ-Discards offen statt bisheriger anderer Discardwirkung.              |
| CM-R012 | Surge Suppressor                      | G      | Net-Schaden aus Korpquellen automatisch stunden und am Zugende aus eigener Quelle gesammelt nachholen.                   |
| CM-R013 | Hardwired Customization               | G      | Pflichtaktion nur für Runs je Zug und dauerhaftes Verbot, beim Zugriff Korp-Karten zu trashen.                           |
| CM-R014 | TENEBRUM Roundhouse                   | G      | Zwei Deck-Hosts mit Face-up-/Face-down-Aktivität und verpflichtendem Wechsel statt normaler Deckersetzung.               |
| CM-R015 | TENEBRUM Jukebox                      | G      | Geordneter Programmhost mit nur einem aktiven Programm und bezahlter/erzwungener Rotation.                               |
| CM-R017 | TENEBRUM Sidecar                      | G      | Automatische Tagvermeidung mit Korp-Gegenzahlung; Connection plus Quelle als Net-Schadenschutzpreis.                     |
| CM-R018 | Private Kelp Tank                     | E      | Alternierendes Laden/Auszahlen und Selbsttrash beim Verlassen einer anderen Ressource ergänzen.                          |
| CM-R019 | Archive Storage Service               | G      | Leeres Archives prüfen; fortbestehender Archives-Marker ändert alle Korp-Trashvorgänge und zahlt Runnercredits.          |
| CM-R020 | Beta-of-the-Month Club                | E      | Drei beschränkte Programminstallationen statt festem Valu-Pak-Profil; verzögerter Rückgabewurf.                          |
| CM-R021 | Aubrey, Apprentice Cowboy             | G      | Zwei aufeinanderfolgende Runs am Zugende, danach erfolgsabhängige Aktionsschuld.                                         |
| CM-R022 | Markus, Apprentice Sysop              | G      | Stärkemarker als Preis; Run ohne Stehlen/Trashen, Zugriff-ICE durch Korp gratis installieren/rezzen.                     |
| CM-R023 | Pug Underwood, Rogue Mechanic         | E      | Bezahlte zusätzliche Aktion ausschließlich für Hardwareinstallation mit echter Aktionsbindung.                           |
| CM-R024 | Headmaster, Wilson Memorial Academy   | G      | Drei Runs auf drei verschiedenen Forts und Connection-Unterhalt als gemeinsame fortsetzbare Sequenz.                     |
| CM-R025 | Jayne, Apprentice Cynic               | E      | Ressourcentrash als Runpreis, Remote-only und Nichttrashen; bedingten HQ-Blick anbinden.                                 |
| CM-R026 | Madame Rousseau's House of Constructs | E      | Trace-Abwehrauszahlung ist vorhanden; gewürfelten statt festen Basislink im Tracefenster ergänzen.                       |
| CM-R027 | Mateo, Apprentice Incompetent         | E      | Hardware als Runpreis und gezieltes Verbot von Schaden-Subroutinenbrüchen; Leavetrigger mit zwei Schadensarten.          |
| CM-R028 | Rusty, Apprentice Vandal              | G      | Permanente Handgrößenreduktion als Preis und gebundener Gratis-Trash einschließlich normalerweise untrashbarer Karten.   |
| CM-R029 | Lars Dali, Consumer Advocate          | E      | Agenda-Schwierigkeit nach bereits gewerteten Titeln; laufende Kosten und tagabhängiger Endzug-Selbsttrash.               |
| CM-R030 | Insider Trading                       | E      | Asset-Agenda-Historie, Punktesumme des letzten Korpzugs und globales Zwei-Kopien-Limit ergänzen.                         |
| CM-R031 | Recombinant Source Code               | E      | Zwei Programme ins Stack zurück, anschließend Programmsuche/Installation mit 2 zweckgebundenen Credits.                  |
| CM-R032 | Vid Rights                            | E      | Frei wählbaren Bad-Publicity-Abbau mit 3 Credits pro tatsächlich entferntem Punkt quotieren.                             |
| CM-R033 | Sympathetic Vibrations                | G      | Gleichnamige ICE-Gruppe bis Zugende derezzen, Rez sperren und dann getrennte kostenlose Rezzes anbieten.                 |
| CM-R034 | What You Don't Know                   | E      | Vollständige ICE-Zielmenge eines Forts aufdecken; bestehende Mehrzielwahl hat keinen ICE-only-All-Filter.                |
| CM-R035 | Requisition Form Rebuild              | E      | Archives-Erfolgsbedingung und bis fünf unterschiedliche Forts mit genau einem Aufdeckziel je Fort.                       |
| CM-R036 | Friend of a Friend of a Friend        | E      | Vorhandene temporäre Programmsuche auf Connection-Ressource erweitern: gratis installieren, am Zugende zurück.           |
| CM-R037 | Spite or Malice?                      | G      | Zugriff durch Markerabbau oder gegenläufige Entwicklungsmarkerwahl mit Korp-Zielentscheidung ersetzen.                   |

## Umgesetztes RIP-Folgepaket: 30 Karten

[Entwurf PR #29](https://github.com/LevelX2/NETGRID/pull/29) ergänzt die 30
Quellkennungen in sechs Gruppen; die Einzelbelege stehen in der
[Gruppendokumentation](../set-design/repeat-intrusion-patterns-rest/).
Der folgende Abgleich dokumentiert die ursprünglich fehlenden Mechaniken,
nicht mehr ausstehende Karten in diesem Branch.

| Quelle   | Karte                        | Klasse | Mechanik des Folgepakets                                                                                                           |
| -------- | ---------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| RIP-C012 | Arena                        | G      | ICE während Begegnungsbeginn aus R&D ersetzen und gratis rezzen; andernfalls oberste Karte offen belassen.                    |
| RIP-C022 | House of Mirrors             | G      | Begegnungsprofil eines anderen ICE kopieren: Stärke, Keywords und Subroutinen, ohne dessen Nebenfähigkeiten.                  |
| RIP-C046 | Corporate Bribery            | G      | Agendapunkt anbieten, Runner-Annahme abwarten, danach vereinbarte Nichtagenden entfernen.                                     |
| RIP-C047 | Corporate Payoff             | G      | Credits anbieten und nur nach Runner-Annahme mit Entfernung einer Karte austauschen.                                          |
| RIP-C048 | Cyber-Psychosis              | E      | Statusmarker würfelt beim Runstart Zielwechsel oder vorzeitiges Jack-out; eigene Entfernkosten.                               |
| RIP-C051 | Public Knowledge             | G      | Spezifische Aufdeckziele anbieten; erst nach Runner-Zustimmung aufdecken und pro Ziel auszahlen.                              |
| RIP-C052 | Selective Recall             | G      | Korp durchsucht gegnerischen Stack und entfernt alle gewählten Namenskopien aus Stack und Installation.                       |
| RIP-C057 | Damage Control Center        | G      | Korp-ICE-Trashschutz, gegnerische Viruswahl, Installationsbündel und Bad-Publicity-Abbau beim Runnertrash.                    |
| RIP-C061 | Insidious Software House     | E      | Auf gegnerische Programminstallation bezahlt reagieren; später markiertes Programm bei Tag trashen.                           |
| RIP-C065 | Murphy                       | E      | Auf bezahlte Programmaktivierungen vor deren Wirkung würfeln und gegebenenfalls die Quelle trashen.                           |
| RIP-C068 | Resource Control             | E      | Pro tatsächlich gezogener Runnerkarte würfeln und ggf. Tag-abhängigen Handdiscard auslösen.                                   |
| RIP-C074 | Roanoke City Grid            | E      | Örtliche Installation mit anschließender Würfel-Entwicklung oder Quellenverlust als eine Sequenz.                             |
| RIP-C075 | Scalper Mattison             | G      | Runlang fortbestehendes absolutes Trashverbot und Rückgabe entwickelter Root-Karten beim Source-Trash.                        |
| RIP-C076 | Shanghai City Grid           | E      | Nach Passage des letzten ICE würfeln, Run am ersten ICE fortsetzen und Jack-out-Preis binden.                                 |
| RIP-R014 | Perpetual Access             | G      | Alle RIP-Vergaben auf eine Nichtbreaker-Quelle umleiten, anschließend Schwellen-Selbsttrash am Runende.                       |
| RIP-R016 | Rifle                        | E      | Stärkegebundener Würfel-Bypass eines Nichtbreakers mit Kernschadenalternative und vollständigem Stealthverlust.               |
| RIP-R026 | Hidden Information           | G      | Korp-Annahme eines konkreten Virusabbau-/Creditangebots als gebundene zweiseitige Wahl.                                       |
| RIP-R029 | Insider Negotiations         | G      | Runner-Agendapunkte gegen angenommenen verdeckten R&D-Mill tauschen.                                                          |
| RIP-R031 | Retraction Offer             | G      | Bad-Publicity-Abbau nur gegen vereinbarte Korp-Zahlung und echte Annahme.                                                     |
| RIP-R040 | HQ Access Shunt              | G      | Persistente Umleitung zentraler Stapelzugriffe aus installierter Hardware; Mehrfach-Shunts brauchen klare Ersatzreihenfolge.  |
| RIP-R042 | R&D Access Shunt             | G      | Wie HQ Access Shunt in Gegenrichtung; logischer Erfolg, tatsächlicher Stapel und Root-Zugriffe sauber trennen.                |
| RIP-R055 | EBM License                  | G      | Hardware-Trash durch Handrückgabe ersetzen; nach gegnerischem Lizenztrash sofort kostenlose Hardwareinstallation.             |
| RIP-R058 | Hollow Victory               | G      | Korp-Bonus einer gerade gewerteten Agenda unterbrechen/unterdrücken; Umfang des Begriffs Bonus vorab klären.                  |
| RIP-R060 | Inside Information           | G      | Genau eine aktuelle ICE-Subroutine gegen [2] und Selbsttrash verhindern, ohne sie zu brechen.                |
| RIP-R062 | Linc, Patchman               | E      | Ersten Meat-Schadenspunkt durchlassen und danach drei pro Zug verhindern; genaue gedruckte Zählregel klären.                  |
| RIP-R063 | Lylewood, Private Operator   | E      | Absolutes Korp-Trashverbot für Hardware statt freiwilliger bezahlter Prevention.                                              |
| RIP-R065 | Nash, Nomad Scout            | E      | Korp darf andere Ressourcen nicht trashen; Ausnahme für alle Nash-Kopien als Legalitätsregel.                                 |
| RIP-R067 | Roberto, Obvious Hacker      | E      | Je Exemplar Startcredit; −2 Basis-Link und Verbot echter Trace-Brüche, aber kein Verbot von Trace oder Verhindern. Korp-Trash für [2] und eine Aktion.                                 |
| RIP-R068 | Sev Lotrim, Crime Boss       | G      | Oberste Heap-Karte direkt wie aus der Hand spielen; Prep danach entfernen statt trashen.                                      |
| RIP-R075 | WNS License                  | G      | Agenda-Siegbedingung sperren, Steals in Bad Publicity umsetzen und Korp-Trashfolge; neuer Sieg-Eligibility-Owner.             |
